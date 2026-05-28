"""
Backend de Transcrição - Med Briefing
=====================================
API para processar áudios do Supabase Storage usando Gemini em chunks.

FLUXO:
1. Frontend envia URL do áudio (já no Supabase)
2. Backend baixa o áudio da URL
3. Backend processa em chunks PARALELOS
4. Backend combina e retorna transcrição COMPLETA
5. Backend deleta arquivo temporário

Endpoints:
- POST /transcribe      → Inicia transcrição (recebe URL, retorna job_id)
- GET  /status/{job_id} → Verifica status e pega resultado
- GET  /health          → Health check
"""

import os
import uuid
import asyncio
import aiohttp
from datetime import datetime
from typing import Dict, Optional
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from transcription import TranscriptionService

load_dotenv()

transcription_service = TranscriptionService()
print("[Config] AssemblyAI: ATIVO (universal-2 | diarization nativa)")

# ============================================
# CONFIGURAÇÃO
# ============================================

app = FastAPI(
    title="Med Briefing - Backend de Transcrição",
    description="API para transcrição COMPLETA de áudios médicos usando Gemini 2.5",
    version="3.0.0"
)

# CORS - Permitir frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5740",
        "http://localhost:5741",
        "http://localhost:3000",
        "https://med-briefing.vercel.app",
        "https://*.vercel.app",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Armazenamento em memória dos jobs
jobs: Dict[str, dict] = {}


# ============================================
# MODELOS
# ============================================

class TranscribeRequest(BaseModel):
    """Request para iniciar transcrição"""
    audio_url: str
    recording_id: str
    patient_name: Optional[str] = "Paciente"
    duration_seconds: Optional[int] = None

class TranscribeResponse(BaseModel):
    job_id: str
    status: str
    message: str

class StatusResponse(BaseModel):
    job_id: str
    status: str
    progress: int
    message: str
    transcription: Optional[str] = None
    error: Optional[str] = None
    created_at: str
    completed_at: Optional[str] = None
    chunks_processed: Optional[int] = None
    total_chunks: Optional[int] = None
    recording_id: Optional[str] = None
    engine_used: Optional[str] = None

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

    try:
        jobs[job_id]["status"] = "processing"
        jobs[job_id]["message"] = "Transcrevendo com AssemblyAI..."
        jobs[job_id]["progress"] = 10

        def on_progress(current: int, total: int, message: str):
            progress = 10 + int((current / max(total, 1)) * 85)
            jobs[job_id]["progress"] = min(progress, 95)
            jobs[job_id]["message"] = message
            jobs[job_id]["chunks_processed"] = current
            jobs[job_id]["total_chunks"] = total

        result = await transcription_service.transcribe_audio(
            audio_url=audio_url,
            duration_seconds=duration_seconds,
            on_progress=on_progress,
        )
        jobs[job_id]["engine_used"] = "assemblyai"

        # Sucesso
        jobs[job_id]["status"] = "completed"
        jobs[job_id]["progress"] = 100
        jobs[job_id]["message"] = "Transcricao COMPLETA concluida!"
        jobs[job_id]["transcription"] = result
        jobs[job_id]["completed_at"] = datetime.now().isoformat()

        print(f"[Job {job_id}] CONCLUIDO via gemini: {len(result)} chars")

    except Exception as e:
        print(f"[Job {job_id}] ERRO: {str(e)}")
        import traceback
        traceback.print_exc()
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
        "version": "3.0.0",
        "model": "assemblyai-universal-2",
        "timestamp": datetime.now().isoformat(),
        "jobs_in_memory": len(jobs)
    }

@app.post("/transcribe", response_model=TranscribeResponse)
async def start_transcription(
    request: TranscribeRequest,
    background_tasks: BackgroundTasks
):
    """
    Inicia transcrição COMPLETA de um áudio do Supabase Storage.
    """
    if not request.audio_url:
        raise HTTPException(status_code=400, detail="audio_url é obrigatório")

    if not request.audio_url.startswith(('http://', 'https://')):
        raise HTTPException(status_code=400, detail="audio_url deve ser uma URL válida")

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
        "engine_used": None,
        "recording_id": request.recording_id,
        "patient_name": request.patient_name,
        "audio_url": request.audio_url[:100] + "..."
    }

    print(f"[Job {job_id}] Criado para recording_id={request.recording_id}")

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
        message="Transcrição COMPLETA iniciada! Use GET /status/{job_id} para acompanhar."
    )

@app.get("/status/{job_id}", response_model=StatusResponse)
async def get_status(job_id: str):
    """Retorna status da transcrição."""
    if job_id not in jobs:
        raise HTTPException(status_code=404, detail="Job não encontrado")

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
        total_chunks=job.get("total_chunks"),
        recording_id=job.get("recording_id"),
        engine_used=job.get("engine_used"),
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
# KEEP-ALIVE (evita sleep no Render free tier)
# ============================================

async def _keep_alive_loop():
    """Pinga /health a cada 60s para manter o servidor ativo no Render."""
    self_url = os.getenv("RENDER_EXTERNAL_URL")
    if not self_url:
        return  # Nao estamos no Render — nao faz nada localmente

    await asyncio.sleep(30)  # Aguarda o servidor subir completamente
    print(f"[KeepAlive] Iniciado — pingando {self_url}/health a cada 60s")

    while True:
        try:
            async with aiohttp.ClientSession() as session:
                async with session.get(
                    f"{self_url}/health",
                    timeout=aiohttp.ClientTimeout(total=10)
                ) as resp:
                    print(f"[KeepAlive] Ping OK ({resp.status})")
        except Exception as e:
            print(f"[KeepAlive] Ping falhou: {e}")

        await asyncio.sleep(60)


@app.on_event("startup")
async def startup_event():
    asyncio.create_task(_keep_alive_loop())


# ============================================
# MAIN
# ============================================

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run(app, host="0.0.0.0", port=port)
