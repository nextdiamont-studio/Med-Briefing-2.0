# Back Audio de Guerrilha

## Arquitetura de Transcrição Backend para Med Briefing

```
┌─────────────────┐                        ┌──────────────────┐
│                 │  1. Upload áudio       │                  │
│   FRONTEND      │ ─────────────────────► │  SUPABASE        │
│   Med Briefing  │ ◄───────────────────── │  STORAGE         │
│                 │    URL do áudio        │                  │
└────────┬────────┘                        └────────┬─────────┘
         │                                          │
         │ 2. POST /transcribe                      │
         │    { audio_url, recording_id }           │
         ▼                                          │
┌─────────────────────────────────────┐             │
│                                     │             │
│   BACKEND PYTHON (Render)           │◄────────────┘
│                                     │  3. Download áudio
│   - FastAPI                         │
│   - Gemini API                      │  4. Processa em chunks
│   - Processamento em Chunks         │
│   - Deleta áudio após processar     │  5. Retorna transcrição
│                                     │
└─────────────────────────────────────┘

FLUXO:
1. Frontend faz upload do áudio para Supabase Storage
2. Frontend envia URL do áudio para o Backend
3. Backend baixa o áudio da URL pública do Supabase
4. Backend processa em chunks com Gemini
5. Backend deleta arquivo local e retorna transcrição
6. Frontend recebe transcrição via polling GET /status/{id}
```

---

## 1. Estrutura do Projeto Backend

Crie uma pasta `backend-transcription/` com esta estrutura:

```
backend-transcription/
├── main.py              # API FastAPI
├── transcription.py     # Lógica de transcrição
├── requirements.txt     # Dependências
├── render.yaml          # Config do Render
└── .env.example         # Variáveis de ambiente
```

---

## 2. Arquivo: `requirements.txt`

```txt
fastapi==0.109.0
uvicorn[standard]==0.27.0
python-multipart==0.0.6
google-generativeai==0.3.2
python-dotenv==1.0.0
aiofiles==23.2.1
pydantic==2.5.3
```

---

## 3. Arquivo: `main.py`

```python
"""
Backend de Transcrição - Med Briefing
=====================================
API para processar áudios do Supabase Storage usando Gemini em chunks.

FLUXO:
1. Frontend envia URL do áudio (já no Supabase)
2. Backend baixa o áudio da URL
3. Backend processa em chunks
4. Backend deleta arquivo local
5. Backend retorna transcrição

Endpoints:
- POST /transcribe      → Inicia transcrição (recebe URL, retorna job_id)
- GET  /status/{job_id} → Verifica status e pega resultado
- GET  /health          → Health check
"""

import os
import uuid
import asyncio
import aiohttp
import tempfile
from datetime import datetime
from typing import Dict, Optional
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from transcription import TranscriptionService

load_dotenv()

# ============================================
# CONFIGURAÇÃO
# ============================================

app = FastAPI(
    title="Med Briefing - Backend de Transcrição",
    description="API para transcrição de áudios médicos usando Gemini",
    version="2.0.0"
)

# CORS - Permitir frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:3000",
        "https://med-briefing.vercel.app",
        "https://*.vercel.app",
        "*",  # Em produção, especifique os domínios
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Armazenamento em memória dos jobs (em produção, use Redis)
jobs: Dict[str, dict] = {}

# Serviço de transcrição
transcription_service = TranscriptionService()

# ============================================
# MODELOS
# ============================================

class TranscribeRequest(BaseModel):
    """Request para iniciar transcrição"""
    audio_url: str          # URL pública do áudio no Supabase
    recording_id: str       # ID da gravação no banco (para atualizar depois)
    patient_name: Optional[str] = "Paciente"
    duration_seconds: Optional[int] = None

class TranscribeResponse(BaseModel):
    job_id: str
    status: str
    message: str

class StatusResponse(BaseModel):
    job_id: str
    status: str  # pending, processing, completed, failed
    progress: int  # 0-100
    message: str
    transcription: Optional[str] = None
    error: Optional[str] = None
    created_at: str
    completed_at: Optional[str] = None
    chunks_processed: Optional[int] = None
    total_chunks: Optional[int] = None
    recording_id: Optional[str] = None

# ============================================
# FUNÇÕES AUXILIARES
# ============================================

async def download_audio_from_url(url: str) -> tuple[bytes, str]:
    """
    Baixa áudio de uma URL (Supabase Storage).
    Retorna: (bytes do áudio, extensão do arquivo)
    """
    print(f"[Download] Baixando áudio de: {url[:100]}...")

    async with aiohttp.ClientSession() as session:
        async with session.get(url) as response:
            if response.status != 200:
                raise Exception(f"Erro ao baixar áudio: HTTP {response.status}")

            content_type = response.headers.get('Content-Type', 'audio/webm')
            audio_data = await response.read()

            # Determinar extensão
            ext_map = {
                'audio/webm': '.webm',
                'audio/wav': '.wav',
                'audio/wave': '.wav',
                'audio/mpeg': '.mp3',
                'audio/mp3': '.mp3',
                'audio/ogg': '.ogg',
                'audio/flac': '.flac',
            }
            ext = ext_map.get(content_type.split(';')[0], '.webm')

            print(f"[Download] Concluído: {len(audio_data) / 1024 / 1024:.1f} MB, tipo: {content_type}")

            return audio_data, ext

# ============================================
# PROCESSAMENTO EM BACKGROUND
# ============================================

async def process_transcription(job_id: str, audio_url: str, recording_id: str, duration_seconds: Optional[int]):
    """Processa transcrição em background"""
    temp_file = None

    try:
        jobs[job_id]["status"] = "processing"
        jobs[job_id]["message"] = "Baixando áudio do Supabase..."
        jobs[job_id]["progress"] = 5

        # 1. Baixar áudio da URL
        audio_data, ext = await download_audio_from_url(audio_url)

        jobs[job_id]["message"] = "Áudio baixado, iniciando transcrição..."
        jobs[job_id]["progress"] = 10

        # 2. Callback para atualizar progresso
        def on_progress(current_chunk: int, total_chunks: int, message: str):
            # Progresso de 10% a 95% durante transcrição
            progress = 10 + int((current_chunk / total_chunks) * 85)
            jobs[job_id]["progress"] = min(progress, 95)
            jobs[job_id]["message"] = message
            jobs[job_id]["chunks_processed"] = current_chunk
            jobs[job_id]["total_chunks"] = total_chunks

        # 3. Executar transcrição
        result = await transcription_service.transcribe_audio(
            audio_data=audio_data,
            filename=f"audio_{recording_id}{ext}",
            duration_seconds=duration_seconds,
            on_progress=on_progress
        )

        # 4. Sucesso!
        jobs[job_id]["status"] = "completed"
        jobs[job_id]["progress"] = 100
        jobs[job_id]["message"] = "Transcrição concluída!"
        jobs[job_id]["transcription"] = result
        jobs[job_id]["completed_at"] = datetime.now().isoformat()

        print(f"[Job {job_id}] Concluído: {len(result)} caracteres")

    except Exception as e:
        # Falha
        print(f"[Job {job_id}] ERRO: {str(e)}")
        jobs[job_id]["status"] = "failed"
        jobs[job_id]["message"] = f"Erro: {str(e)}"
        jobs[job_id]["error"] = str(e)
        jobs[job_id]["completed_at"] = datetime.now().isoformat()

# ============================================
# ENDPOINTS
# ============================================

@app.get("/health")
async def health_check():
    """Health check para o Render"""
    return {
        "status": "healthy",
        "service": "med-briefing-transcription",
        "version": "2.0.0",
        "timestamp": datetime.now().isoformat(),
        "jobs_in_memory": len(jobs)
    }

@app.post("/transcribe", response_model=TranscribeResponse)
async def start_transcription(
    request: TranscribeRequest,
    background_tasks: BackgroundTasks
):
    """
    Inicia transcrição de um áudio do Supabase Storage.

    Body JSON:
    - audio_url: URL pública do áudio no Supabase
    - recording_id: ID da gravação no banco
    - patient_name: Nome do paciente (opcional)
    - duration_seconds: Duração em segundos (opcional, melhora estimativa)

    Retorna:
    - job_id: Use para consultar status em GET /status/{job_id}
    """
    # Validar URL
    if not request.audio_url:
        raise HTTPException(status_code=400, detail="audio_url é obrigatório")

    if not request.audio_url.startswith(('http://', 'https://')):
        raise HTTPException(status_code=400, detail="audio_url deve ser uma URL válida")

    # Criar job
    job_id = str(uuid.uuid4())
    jobs[job_id] = {
        "job_id": job_id,
        "status": "pending",
        "progress": 0,
        "message": "Aguardando processamento...",
        "transcription": None,
        "error": None,
        "created_at": datetime.now().isoformat(),
        "completed_at": None,
        "chunks_processed": 0,
        "total_chunks": 0,
        "recording_id": request.recording_id,
        "patient_name": request.patient_name,
        "audio_url": request.audio_url[:100] + "..."  # Log parcial
    }

    print(f"[Job {job_id}] Criado para recording_id={request.recording_id}")

    # Iniciar processamento em background
    background_tasks.add_task(
        process_transcription,
        job_id,
        request.audio_url,
        request.recording_id,
        request.duration_seconds
    )

    return TranscribeResponse(
        job_id=job_id,
        status="pending",
        message="Transcrição iniciada! Use GET /status/{job_id} para acompanhar."
    )

@app.get("/status/{job_id}", response_model=StatusResponse)
async def get_status(job_id: str):
    """
    Retorna status da transcrição.

    Status possíveis:
    - pending: Aguardando processamento
    - processing: Em andamento (veja progress)
    - completed: Concluído (transcription contém o texto)
    - failed: Falhou (error contém o motivo)
    """
    if job_id not in jobs:
        raise HTTPException(
            status_code=404,
            detail="Job não encontrado"
        )

    job = jobs[job_id]

    return StatusResponse(
        job_id=job["job_id"],
        status=job["status"],
        progress=job["progress"],
        message=job["message"],
        transcription=job["transcription"],
        error=job["error"],
        created_at=job["created_at"],
        completed_at=job["completed_at"],
        chunks_processed=job.get("chunks_processed"),
        total_chunks=job.get("total_chunks")
    )

@app.delete("/job/{job_id}")
async def delete_job(job_id: str):
    """Remove um job da memória"""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job não encontrado")

    del jobs[job_id]
    return {"message": "Job removido"}

@app.get("/jobs")
async def list_jobs():
    """Lista todos os jobs (para debug)"""
    return {
        "total": len(jobs),
        "jobs": [
            {
                "job_id": j["job_id"],
                "status": j["status"],
                "progress": j["progress"],
                "created_at": j["created_at"]
            }
            for j in jobs.values()
        ]
    }

# ============================================
# MAIN
# ============================================

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
```

---

## 4. Arquivo: `transcription.py`

```python
"""
Serviço de Transcrição com Gemini
=================================
Processa áudios longos em chunks para evitar timeout e loops.

CARACTERÍSTICAS:
- Baixa áudio de URL (Supabase)
- Processa em chunks de 10 minutos
- Retry automático com fallback de modelo
- Limpeza agressiva de loops
- Deleta arquivos temporários após uso
"""

import os
import asyncio
import tempfile
import re
from typing import Callable, Optional
import google.generativeai as genai
from google.generativeai.types import HarmCategory, HarmBlockThreshold

# ============================================
# CONFIGURAÇÃO
# ============================================

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY não configurada!")

genai.configure(api_key=GEMINI_API_KEY)

# Modelos (em ordem de preferência)
MODELS = [
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
]

# Configuração de chunks
CHUNK_DURATION_MINUTES = 10  # Cada chunk = 10 minutos
MAX_RETRIES = 3              # Tentativas por chunk
RETRY_DELAY_BASE = 5         # Segundos base entre retries

# ============================================
# PROMPT ANTI-LOOP AGRESSIVO
# ============================================

TRANSCRIPTION_PROMPT = """TRANSCRITOR DE CONSULTA MÉDICA

REGRAS:
- Transcreva APENAS falas reais do áudio
- Formato: "Médico: fala" ou "Paciente: fala"
- NUNCA repita palavras/frases em sequência
- NUNCA escreva instruções ou comentários
- Se ouvir repetição, escreva UMA vez e continue

TRANSCRIÇÃO:

Médico:"""

# ============================================
# CLASSE PRINCIPAL
# ============================================

class TranscriptionService:
    def __init__(self):
        self.current_model_idx = 0

    def _get_model(self, model_name: str):
        """Cria modelo Gemini com configurações otimizadas"""
        return genai.GenerativeModel(
            model_name=model_name,
            generation_config={
                "temperature": 0.05,  # Baixíssimo para transcrição literal
                "top_p": 0.95,
                "top_k": 40,
                "max_output_tokens": 65536,
            },
            safety_settings={
                HarmCategory.HARM_CATEGORY_HARASSMENT: HarmBlockThreshold.BLOCK_NONE,
                HarmCategory.HARM_CATEGORY_HATE_SPEECH: HarmBlockThreshold.BLOCK_NONE,
                HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT: HarmBlockThreshold.BLOCK_NONE,
                HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT: HarmBlockThreshold.BLOCK_NONE,
            }
        )

    async def transcribe_audio(
        self,
        audio_data: bytes,
        filename: str,
        duration_seconds: Optional[int] = None,
        on_progress: Optional[Callable[[int, int, str], None]] = None
    ) -> str:
        """
        Transcreve um arquivo de áudio completo.

        Args:
            audio_data: Bytes do arquivo de áudio
            filename: Nome do arquivo original
            duration_seconds: Duração real do áudio (se conhecida)
            on_progress: Callback (current_chunk, total_chunks, message)

        Returns:
            Texto da transcrição completa
        """
        file_size_mb = len(audio_data) / 1024 / 1024
        print(f"[Transcription] Iniciando: {filename} ({file_size_mb:.1f} MB)")

        # Salvar temporariamente
        ext = self._get_extension(filename)
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(audio_data)
            tmp_path = tmp.name

        uploaded_file = None

        try:
            # Upload para Gemini File API
            print("[Transcription] Fazendo upload para Gemini File API...")
            uploaded_file = genai.upload_file(
                tmp_path,
                mime_type=self._get_mime_type(filename)
            )

            # Aguardar processamento
            wait_count = 0
            while uploaded_file.state.name == "PROCESSING":
                wait_count += 1
                if wait_count > 60:  # Máximo 2 minutos
                    raise Exception("Timeout aguardando processamento do arquivo")
                print(f"[Transcription] Aguardando processamento... ({wait_count * 2}s)")
                await asyncio.sleep(2)
                uploaded_file = genai.get_file(uploaded_file.name)

            if uploaded_file.state.name == "FAILED":
                raise Exception("Falha no upload do arquivo para o Gemini")

            print(f"[Transcription] Upload OK: {uploaded_file.uri}")

            # Calcular chunks baseado na duração
            if duration_seconds:
                duration_min = duration_seconds / 60
            else:
                # Estimativa: ~32KB por segundo de áudio (qualidade média)
                duration_min = (len(audio_data) / 32000) / 60

            total_chunks = max(1, int(duration_min / CHUNK_DURATION_MINUTES) + 1)

            # Limitar chunks para evitar processamento infinito
            total_chunks = min(total_chunks, 30)  # Máximo ~5 horas

            print(f"[Transcription] Duração estimada: {duration_min:.1f} min")
            print(f"[Transcription] Chunks a processar: {total_chunks}")

            # Transcrever em chunks
            transcriptions = []

            for chunk_idx in range(total_chunks):
                start_min = chunk_idx * CHUNK_DURATION_MINUTES
                end_min = min((chunk_idx + 1) * CHUNK_DURATION_MINUTES, duration_min)

                if on_progress:
                    on_progress(
                        chunk_idx + 1,
                        total_chunks,
                        f"Transcrevendo {start_min:.0f}-{end_min:.0f} min ({chunk_idx + 1}/{total_chunks})..."
                    )

                # Transcrever chunk com retry e fallback de modelo
                chunk_text = await self._transcribe_chunk_with_fallback(
                    uploaded_file,
                    chunk_idx,
                    total_chunks,
                    start_min,
                    end_min
                )

                if chunk_text:
                    cleaned = self._clean_transcription(chunk_text)
                    if cleaned and len(cleaned) > 50:
                        transcriptions.append(cleaned)
                        print(f"[Transcription] Chunk {chunk_idx + 1}: {len(cleaned)} chars")

                # Delay entre chunks
                if chunk_idx < total_chunks - 1:
                    await asyncio.sleep(2)

            # Combinar transcrições
            final_text = self._merge_transcriptions(transcriptions)

            # Limpeza final agressiva
            final_text = self._aggressive_cleanup(final_text)

            print(f"[Transcription] CONCLUÍDO: {len(final_text)} caracteres")

            return final_text

        finally:
            # Limpar arquivo temporário LOCAL
            try:
                os.unlink(tmp_path)
                print(f"[Transcription] Arquivo temporário deletado: {tmp_path}")
            except Exception as e:
                print(f"[Transcription] Erro ao deletar temp: {e}")

            # Deletar arquivo do Gemini
            if uploaded_file:
                try:
                    genai.delete_file(uploaded_file.name)
                    print(f"[Transcription] Arquivo deletado do Gemini")
                except Exception as e:
                    print(f"[Transcription] Erro ao deletar do Gemini: {e}")

    async def _transcribe_chunk_with_fallback(
        self,
        uploaded_file,
        chunk_idx: int,
        total_chunks: int,
        start_min: float,
        end_min: float
    ) -> Optional[str]:
        """
        Transcreve chunk com retry e fallback entre modelos.
        Tenta cada modelo até 3 vezes antes de passar pro próximo.
        """
        prompt = self._get_chunk_prompt(chunk_idx, total_chunks, start_min, end_min)

        for model_name in MODELS:
            model = self._get_model(model_name)

            for attempt in range(MAX_RETRIES):
                try:
                    print(f"[Transcription] Chunk {chunk_idx + 1}: {model_name}, tentativa {attempt + 1}")

                    response = model.generate_content(
                        [uploaded_file, prompt],
                        request_options={"timeout": 600}
                    )

                    if response.text and len(response.text) > 50:
                        # Verificar se não é loop de prompt
                        if "TRANSCRITOR" not in response.text and "[fala" not in response.text:
                            return response.text
                        else:
                            print(f"[Transcription] Resposta contém vazamento de prompt, retry...")

                except Exception as e:
                    print(f"[Transcription] Erro: {e}")

                # Delay exponencial entre tentativas
                if attempt < MAX_RETRIES - 1:
                    delay = RETRY_DELAY_BASE * (attempt + 1)
                    print(f"[Transcription] Aguardando {delay}s...")
                    await asyncio.sleep(delay)

            print(f"[Transcription] Modelo {model_name} falhou, tentando próximo...")

        print(f"[Transcription] Chunk {chunk_idx + 1} falhou com todos os modelos")
        return None

    def _get_chunk_prompt(self, chunk_idx: int, total_chunks: int, start_min: float, end_min: float) -> str:
        """Gera prompt mínimo para chunk"""
        if total_chunks == 1:
            return TRANSCRIPTION_PROMPT

        # Instrução de tempo curta
        if chunk_idx == 0:
            time_info = f"[0 a {end_min:.0f} min]"
        elif chunk_idx == total_chunks - 1:
            time_info = f"[{start_min:.0f} min até fim]"
        else:
            time_info = f"[{start_min:.0f} a {end_min:.0f} min]"

        return f"{time_info}\n{TRANSCRIPTION_PROMPT}"

    def _clean_transcription(self, text: str) -> str:
        """Remove vazamentos de prompt e lixo"""
        if not text:
            return ""

        cleaned = text

        # Padrões de vazamento de prompt
        bad_patterns = [
            r"TRANSCRITOR.*?MÉDICA",
            r"REGRAS:.*?continue",
            r"FORMATO:.*?fala",
            r"TRANSCRIÇÃO:",
            r"\[Transcreva.*?\]",
            r"\[\d+ a \d+ min\]",
            r"\[\d+ min até fim\]",
            r"Médico: \[fala.*?\]",
            r"Paciente: \[fala.*?\]",
        ]

        for pattern in bad_patterns:
            cleaned = re.sub(pattern, "", cleaned, flags=re.IGNORECASE | re.DOTALL)

        # Remover linhas vazias múltiplas
        cleaned = re.sub(r'\n{3,}', '\n\n', cleaned)

        return cleaned.strip()

    def _aggressive_cleanup(self, text: str) -> str:
        """Limpeza final agressiva de loops e repetições"""
        if not text:
            return ""

        cleaned = text

        # 1. Remover palavras repetidas 3+ vezes em sequência
        cleaned = re.sub(r'\b(\w+)(?:[\s,]+\1){2,}\b', r'\1', cleaned, flags=re.IGNORECASE)

        # 2. Remover frases repetidas (mesma linha 2+ vezes)
        lines = cleaned.split('\n')
        seen = set()
        unique_lines = []
        for line in lines:
            normalized = line.strip().lower()
            if normalized and len(normalized) > 20:
                if normalized not in seen:
                    seen.add(normalized)
                    unique_lines.append(line)
            else:
                unique_lines.append(line)

        cleaned = '\n'.join(unique_lines)

        # 3. Remover blocos de prompt que vazaram
        if "TRANSCRITOR" in cleaned or "REGRAS:" in cleaned:
            # Encontrar primeira fala real e cortar antes
            match = re.search(r'(Médico|Paciente):\s*[A-Za-zÀ-ú]', cleaned)
            if match:
                cleaned = cleaned[match.start():]

        return cleaned.strip()

    def _merge_transcriptions(self, transcriptions: list) -> str:
        """Combina transcrições removendo sobreposições"""
        if not transcriptions:
            return ""

        if len(transcriptions) == 1:
            return transcriptions[0]

        merged = transcriptions[0]

        for i in range(1, len(transcriptions)):
            current = transcriptions[i]

            # Procurar sobreposição
            overlap_size = 150
            prev_tail = merged[-overlap_size:] if len(merged) > overlap_size else merged
            curr_head = current[:overlap_size] if len(current) > overlap_size else current

            best_overlap = ""
            for length in range(30, min(len(prev_tail), len(curr_head))):
                candidate = prev_tail[-length:]
                if candidate in curr_head:
                    best_overlap = candidate

            if best_overlap and len(best_overlap) > 30:
                idx = current.find(best_overlap)
                merged += "\n\n" + current[idx + len(best_overlap):]
            else:
                merged += "\n\n" + current

        return merged.strip()

    def _get_extension(self, filename: str) -> str:
        """Retorna extensão do arquivo"""
        ext = os.path.splitext(filename)[1].lower()
        return ext if ext else ".webm"

    def _get_mime_type(self, filename: str) -> str:
        """Retorna MIME type baseado na extensão"""
        mime_map = {
            ".wav": "audio/wav",
            ".mp3": "audio/mpeg",
            ".webm": "audio/webm",
            ".ogg": "audio/ogg",
            ".flac": "audio/flac",
        }
        ext = self._get_extension(filename)
        return mime_map.get(ext, "audio/webm")
```

---

## 5. Arquivo: `render.yaml`

```yaml
services:
  - type: web
    name: med-briefing-transcription
    env: python
    region: oregon
    plan: starter  # ou standard para mais recursos
    buildCommand: pip install -r requirements.txt
    startCommand: uvicorn main:app --host 0.0.0.0 --port $PORT
    healthCheckPath: /health
    envVars:
      - key: GEMINI_API_KEY
        sync: false  # Configurar manualmente no dashboard
      - key: PYTHON_VERSION
        value: 3.11.0
```

---

## 6. Arquivo: `.env.example`

```env
# API Key do Gemini
# Obtenha em: https://makersuite.google.com/app/apikey
GEMINI_API_KEY=sua-api-key-aqui

# Porta (Render define automaticamente)
PORT=8000
```

---

## 7. Deploy no Render

### Passo 1: Criar Repositório

```bash
# Na pasta backend-transcription/
git init
git add .
git commit -m "Backend de transcrição"

# Criar repo no GitHub e fazer push
git remote add origin https://github.com/seu-usuario/med-briefing-backend.git
git push -u origin main
```

### Passo 2: Configurar no Render

1. Acesse [render.com](https://render.com)
2. Clique em **New** → **Web Service**
3. Conecte seu repositório GitHub
4. Configure:
   - **Name**: `med-briefing-transcription`
   - **Environment**: `Python 3`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
5. Em **Environment Variables**, adicione:
   - `GEMINI_API_KEY` = sua chave do Gemini

### Passo 3: Deploy

Clique em **Create Web Service**. O Render fará o deploy automaticamente.

URL do seu backend: `https://med-briefing-transcription.onrender.com`

---

## 8. Integração com Frontend

### Novo serviço no frontend: `src/lib/backend-transcription-service.ts`

```typescript
/**
 * Serviço de Transcrição via Backend
 * ==================================
 * Envia URL do áudio (Supabase) para backend Python no Render
 *
 * FLUXO:
 * 1. Áudio já está no Supabase Storage (upload feito anteriormente)
 * 2. Frontend envia URL do áudio + recording_id para o backend
 * 3. Backend baixa, processa e retorna transcrição
 * 4. Frontend faz polling para pegar resultado
 */

const BACKEND_URL = import.meta.env.VITE_TRANSCRIPTION_BACKEND_URL
  || 'https://med-briefing-transcription.onrender.com';

// ============================================
// TIPOS
// ============================================

export interface TranscriptionRequest {
  audioUrl: string;       // URL pública do áudio no Supabase
  recordingId: string;    // ID da gravação no banco
  patientName?: string;   // Nome do paciente (opcional)
  durationSeconds?: number; // Duração em segundos (opcional)
}

export interface TranscriptionJob {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  message: string;
  transcription?: string;
  error?: string;
  chunksProcessed?: number;
  totalChunks?: number;
}

// ============================================
// FUNÇÕES PRINCIPAIS
// ============================================

/**
 * Inicia transcrição enviando URL do áudio
 */
export async function startTranscription(request: TranscriptionRequest): Promise<string> {
  console.log('[Backend] Iniciando transcrição:', request.recordingId);

  const response = await fetch(`${BACKEND_URL}/transcribe`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      audio_url: request.audioUrl,
      recording_id: request.recordingId,
      patient_name: request.patientName || 'Paciente',
      duration_seconds: request.durationSeconds,
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.detail || 'Erro ao iniciar transcrição');
  }

  const data = await response.json();
  console.log('[Backend] Job criado:', data.job_id);

  return data.job_id;
}

/**
 * Verifica status da transcrição
 */
export async function getTranscriptionStatus(jobId: string): Promise<TranscriptionJob> {
  const response = await fetch(`${BACKEND_URL}/status/${jobId}`);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Job não encontrado');
    }
    throw new Error('Erro ao verificar status');
  }

  const data = await response.json();

  return {
    jobId: data.job_id,
    status: data.status,
    progress: data.progress,
    message: data.message,
    transcription: data.transcription,
    error: data.error,
    chunksProcessed: data.chunks_processed,
    totalChunks: data.total_chunks,
  };
}

/**
 * Transcreve áudio do Supabase com polling automático
 *
 * @param audioUrl - URL pública do áudio no Supabase Storage
 * @param recordingId - ID da gravação no banco de dados
 * @param options - Opções adicionais
 * @param onProgress - Callback de progresso
 */
export async function transcribeFromSupabase(
  audioUrl: string,
  recordingId: string,
  options?: {
    patientName?: string;
    durationSeconds?: number;
  },
  onProgress?: (progress: number, message: string) => void
): Promise<string> {
  // 1. Iniciar transcrição
  const jobId = await startTranscription({
    audioUrl,
    recordingId,
    patientName: options?.patientName,
    durationSeconds: options?.durationSeconds,
  });

  // 2. Polling até completar
  const pollInterval = 3000; // 3 segundos
  const maxPolls = 600; // ~30 minutos (áudios longos podem demorar)

  for (let i = 0; i < maxPolls; i++) {
    await new Promise(resolve => setTimeout(resolve, pollInterval));

    try {
      const status = await getTranscriptionStatus(jobId);

      // Callback de progresso
      onProgress?.(status.progress, status.message);

      // Log detalhado
      if (status.chunksProcessed && status.totalChunks) {
        console.log(`[Backend] Chunk ${status.chunksProcessed}/${status.totalChunks} - ${status.progress}%`);
      }

      // Verificar status final
      if (status.status === 'completed') {
        console.log('[Backend] Transcrição concluída!');
        return status.transcription || '';
      }

      if (status.status === 'failed') {
        throw new Error(status.error || 'Transcrição falhou no servidor');
      }

    } catch (error: any) {
      // Se for erro de rede, continuar tentando
      if (error.message.includes('fetch') || error.message.includes('network')) {
        console.warn('[Backend] Erro de rede, tentando novamente...');
        continue;
      }
      throw error;
    }
  }

  throw new Error('Timeout: transcrição demorou mais de 30 minutos');
}

/**
 * Verifica se o backend está disponível
 */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${BACKEND_URL}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000), // 5 segundos timeout
    });

    if (response.ok) {
      const data = await response.json();
      console.log('[Backend] Health check OK:', data);
      return true;
    }

    return false;
  } catch {
    console.warn('[Backend] Health check falhou');
    return false;
  }
}

// ============================================
// EXPORT
// ============================================

export default {
  startTranscription,
  getTranscriptionStatus,
  transcribeFromSupabase,
  checkBackendHealth,
  BACKEND_URL,
};
```

### Adicionar no `.env` do frontend:

```env
# URL do backend de transcrição (Render)
VITE_TRANSCRIPTION_BACKEND_URL=https://med-briefing-transcription.onrender.com
```

---

## 9. Uso no Código

### Exemplo: Transcrever gravação já salva no Supabase

```typescript
import { transcribeFromSupabase, checkBackendHealth } from './lib/backend-transcription-service';
import { supabase } from './lib/supabase';

// Em um componente ou hook:
async function handleTranscribe(recordingId: string) {
  try {
    // 1. Verificar se backend está disponível
    const isBackendOk = await checkBackendHealth();
    if (!isBackendOk) {
      throw new Error('Backend de transcrição indisponível');
    }

    // 2. Buscar dados da gravação
    const { data: recording, error } = await supabase
      .from('recordings')
      .select('*')
      .eq('id', recordingId)
      .single();

    if (error || !recording) {
      throw new Error('Gravação não encontrada');
    }

    // 3. Obter URL pública do áudio
    const { data: urlData } = supabase.storage
      .from('recordings')
      .getPublicUrl(recording.audio_file_path);

    const audioUrl = urlData.publicUrl;

    // 4. Iniciar transcrição no backend
    setIsTranscribing(true);

    const transcription = await transcribeFromSupabase(
      audioUrl,
      recordingId,
      {
        patientName: recording.name,
        durationSeconds: recording.duration_seconds,
      },
      (progress, message) => {
        // Callback de progresso
        setProgress(progress);
        setStatusMessage(message);
      }
    );

    // 5. Salvar transcrição no banco
    await supabase
      .from('recordings')
      .update({
        transcription_text: transcription,
        status: 'completed',
      })
      .eq('id', recordingId);

    console.log('Transcrição concluída:', transcription.length, 'caracteres');
    setTranscript(transcription);

  } catch (error: any) {
    console.error('Erro na transcrição:', error);
    setError(error.message);
  } finally {
    setIsTranscribing(false);
  }
}
```

### Exemplo: Integração com o hook existente

```typescript
// Em useAnalysisManager.ts ou similar:

import { transcribeFromSupabase, checkBackendHealth } from './backend-transcription-service';

// Dentro do hook:
const transcribeWithBackend = useCallback(async (recordingId: string) => {
  // Verificar backend
  const backendAvailable = await checkBackendHealth();

  if (!backendAvailable) {
    // Fallback para Gemini direto se backend não estiver disponível
    console.warn('Backend indisponível, usando Gemini direto...');
    return transcribeWithGemini(recordingId);
  }

  // Buscar gravação
  const recording = state.savedRecordings.find(r => r.supabaseId === recordingId);
  if (!recording?.audioUrl) {
    throw new Error('URL do áudio não encontrada');
  }

  // Transcrever via backend
  return transcribeFromSupabase(
    recording.audioUrl,
    recordingId,
    {
      patientName: recording.patientName,
      durationSeconds: recording.duration,
    },
    (progress, message) => {
      // Atualizar UI
      setState(prev => ({
        ...prev,
        transcriptionProgress: progress,
        transcriptionMessage: message,
      }));
    }
  );
}, [state.savedRecordings]);
```

---

## 10. Vantagens desta Arquitetura

| Aspecto | Frontend Direto | Backend Python + Supabase |
|---------|----------------|---------------------------|
| **Timeout** | 30s browser | Ilimitado |
| **API Key** | Exposta no JS | Segura no servidor |
| **Retry** | Limitado | Robusto com fallback |
| **Processamento** | Bloqueia UI | Background |
| **Upload** | 2x (browser→Supabase, browser→API) | 1x (apenas Supabase) |
| **Memória** | Limitada (browser) | Escalável (servidor) |
| **Logs** | Console browser | Servidor (persistente) |
| **Fila** | Não suporta | Múltiplos jobs simultâneos |
| **Custo Render** | - | $0 (free) / $7/mês (starter) |

### Por que URL do Supabase?

1. **Menos Upload**: Áudio já está no Supabase, não precisa enviar de novo
2. **Mais Rápido**: Backend só baixa o que precisa processar
3. **Menos Banda**: Frontend não precisa fazer upload grande
4. **Mais Confiável**: URL pública é estável, não expira
5. **Cleanup Automático**: Backend deleta arquivo local após processar

---

## 11. Checklist de Deploy

- [ ] Criar pasta `backend-transcription/`
- [ ] Copiar os 4 arquivos acima
- [ ] Criar repositório no GitHub
- [ ] Fazer push do código
- [ ] Criar conta no Render (grátis)
- [ ] Conectar repositório GitHub
- [ ] Adicionar `GEMINI_API_KEY` nas variáveis de ambiente
- [ ] Deploy!
- [ ] Testar: `GET https://seu-app.onrender.com/health`
- [ ] Adicionar URL no frontend: `VITE_TRANSCRIPTION_BACKEND_URL`

---

## 12. Comandos Úteis

```bash
# Testar localmente
cd backend-transcription
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Testar endpoints
curl http://localhost:8000/health
curl -X POST -F "file=@audio.webm" http://localhost:8000/transcribe
curl http://localhost:8000/status/{job_id}
```

---

**Pronto! Backend de Guerrilha configurado.**
