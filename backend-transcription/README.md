# Backend de Transcrição - Med Briefing

API para transcrição **100% COMPLETA** de áudios médicos usando Gemini 2.5.

## Características v4.0 (Precisão Máxima)

- **Modelo**: `gemini-2.5-flash` (65K tokens de saída por chunk)
- **Chunks**: 5 minutos (maior precisão que chunks maiores)
- **Overlap**: 1 minuto entre chunks (zero perda nas transições)
- **Processamento**: Chunks em **PARALELO** (4 simultâneos)
- **Validação**: Tamanho mínimo esperado por chunk
- **Preservação**: NÃO remove conteúdo - transcrição LITERAL
- **Fallback**: 4 modelos em cascata
- **Retry**: 3 tentativas por chunk
- **Capacidade**: Até 800K tokens (~33 horas de áudio)

## Configurações

| Parâmetro | Valor | Descrição |
|-----------|-------|-----------|
| `CHUNK_DURATION_MINUTES` | 5 min | Tamanho de cada chunk |
| `OVERLAP_MINUTES` | 1 min | Sobreposição entre chunks |
| `MAX_CONCURRENT_CHUNKS` | 4 | Chunks processados em paralelo |
| `MAX_CHUNKS` | 400 | Máximo de chunks (33+ horas) |
| `MIN_CHARS_PER_MINUTE` | 500 | Mínimo esperado por minuto |

## Instalação Local

```bash
cd backend-transcription

# Criar ambiente virtual
python -m venv venv
source venv/bin/activate  # Linux/Mac
# ou: venv\Scripts\activate  # Windows

# Instalar dependências
pip install -r requirements.txt

# Configurar variáveis
cp .env.example .env
# Editar .env e adicionar GEMINI_API_KEY

# Rodar
uvicorn main:app --reload --port 8000
```

## Endpoints

### Health Check
```bash
GET /health
```

### Iniciar Transcrição
```bash
POST /transcribe
Content-Type: application/json

{
  "audio_url": "https://supabase.../audio.webm",
  "recording_id": "uuid-da-gravacao",
  "patient_name": "Nome do Paciente",
  "duration_seconds": 1800
}

# Retorna:
{
  "job_id": "uuid-do-job",
  "status": "pending",
  "message": "..."
}
```

### Verificar Status
```bash
GET /status/{job_id}

# Retorna:
{
  "job_id": "...",
  "status": "processing|completed|failed",
  "progress": 0-100,
  "message": "...",
  "transcription": "texto completo...",  # quando completed
  "chunks_processed": 3,
  "total_chunks": 5
}
```

## Deploy no Render

1. Push para GitHub
2. Criar Web Service no Render
3. Conectar repositório
4. Configurar variável `GEMINI_API_KEY`
5. Deploy automático

## Modelos Utilizados

| Prioridade | Modelo | Output | Status |
|------------|--------|--------|--------|
| 1 (Principal) | gemini-2.5-flash | 65K tokens | ✅ Estável |
| 2 (Fallback) | gemini-2.5-pro | 65K tokens | ✅ Estável |
| 3 (Fallback) | gemini-1.5-flash | 8K tokens | ✅ Legacy |
| 4 (Fallback) | gemini-1.5-pro | 8K tokens | ✅ Legacy |

**IMPORTANTE**: NÃO usar `gemini-2.0-flash` - tem limite de 8K output que causa truncamento!

## Prompt Otimizado

O prompt foi otimizado para captura 100% literal:
- Transcreve PALAVRA POR PALAVRA
- Inclui interjeições (uhum, né, tá, ah)
- Inclui hesitações e pausas
- Identifica múltiplos participantes
- Marca falas sobrepostas e inaudíveis
