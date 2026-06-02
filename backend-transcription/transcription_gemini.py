"""
Servico de Transcricao - Gemini 2.5 Flash com Chunking Rapido
=============================================================
v12.0 - Chunks de 10min, 8 paralelos, sem overlap — target: 3-5 minutos
"""

import os
import io
import asyncio
import aiohttp
from typing import Callable, Optional, List
from dataclasses import dataclass

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

MODELS = [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
]

CHUNK_DURATION_MINUTES = 10
MAX_CONCURRENT_CHUNKS = 8
MAX_CHUNKS = 400
MAX_RETRIES = 2
RETRY_DELAY_BASE = 2
MIN_CHUNK_CHARS = 500

EXT_TO_MIME = {
    ".webm": "audio/webm",
    ".wav":  "audio/wav",
    ".mp3":  "audio/mpeg",
    ".ogg":  "audio/ogg",
    ".flac": "audio/flac",
    ".m4a":  "audio/mp4",
}

CT_TO_EXT = {
    "audio/webm":  ".webm",
    "audio/wav":   ".wav",
    "audio/wave":  ".wav",
    "audio/mpeg":  ".mp3",
    "audio/mp3":   ".mp3",
    "audio/ogg":   ".ogg",
    "audio/flac":  ".flac",
    "audio/mp4":   ".m4a",
}


def get_prompt(chunk_idx: int, total_chunks: int, start_min: float, end_min: float) -> str:
    return f"""TAREFA: TRANSCRICAO LITERAL E COMPLETA

Transcreva o trecho de {start_min:.1f} ate {end_min:.1f} minutos deste audio de consulta medica.
Parte {chunk_idx + 1} de {total_chunks}.

REGRAS:
- Transcreva palavra por palavra, sem resumir
- Inclua "uhum", "ne", "ta", hesitacoes, risos [risos], inaudiveis [inaudivel]
- Formato obrigatorio:

Medico: [fala completa]
Paciente: [fala completa]
Acompanhante: [fala completa] (se houver)

INICIO DA TRANSCRICAO:
"""


@dataclass
class ChunkResult:
    chunk_index: int
    start_minute: float
    end_minute: float
    text: str
    success: bool


class GeminiTranscriptionService:

    def __init__(self):
        if not GEMINI_API_KEY:
            raise ValueError("GEMINI_API_KEY nao configurada!")
        from google import genai
        self._client = genai.Client(api_key=GEMINI_API_KEY)

    async def transcribe_audio(
        self,
        audio_url: str,
        duration_seconds: Optional[int] = None,
        on_progress: Optional[Callable[[int, int, str], None]] = None,
    ) -> str:
        print("[Gemini] ========================================")
        print("[Gemini] v12.0 | 10min chunks | 8 paralelos | sem overlap")
        print("[Gemini] ========================================")

        if on_progress:
            on_progress(0, 3, "Baixando audio...")

        audio_data, ext = await self._download_audio(audio_url)
        mime_type = EXT_TO_MIME.get(ext, "audio/webm")

        if on_progress:
            on_progress(1, 3, "Enviando para Gemini File API...")

        file_ref = await self._upload_and_wait(audio_data, mime_type)

        try:
            duration_min = (duration_seconds / 60) if duration_seconds else (len(audio_data) / 32000) / 60

            chunks_info = []
            current_start = 0.0
            i = 0
            while current_start < duration_min:
                end_min = min(current_start + CHUNK_DURATION_MINUTES, duration_min)
                chunks_info.append({"index": i, "start": current_start, "end": end_min})
                print(f"[Gemini]   Chunk {i+1}: {current_start:.1f}min - {end_min:.1f}min")
                current_start += CHUNK_DURATION_MINUTES
                i += 1
                if i >= MAX_CHUNKS:
                    break

            total_chunks = len(chunks_info)
            print(f"[Gemini] {duration_min:.1f} min | {total_chunks} chunks | {MAX_CONCURRENT_CHUNKS} paralelos")

            chunk_results = await self._process_parallel(
                file_ref, mime_type, chunks_info, total_chunks, on_progress
            )

            final_text = self._merge(chunk_results)
            successful = sum(1 for r in chunk_results if r and r.success)
            print(f"[Gemini] CONCLUIDO: {len(final_text):,} chars | {successful}/{total_chunks} OK")
            return final_text

        finally:
            try:
                await self._client.aio.files.delete(name=file_ref.name)
                print("[Gemini] Arquivo deletado da File API")
            except Exception:
                pass

    async def _download_audio(self, url: str) -> tuple[bytes, str]:
        async with aiohttp.ClientSession() as session:
            async with session.get(url, timeout=aiohttp.ClientTimeout(total=120)) as resp:
                if resp.status != 200:
                    raise Exception(f"Erro ao baixar audio: HTTP {resp.status}")
                ct = resp.headers.get("Content-Type", "audio/webm")
                data = await resp.read()
        ext = CT_TO_EXT.get(ct.split(";")[0].strip(), ".webm")
        print(f"[Gemini] Download: {len(data)/1024/1024:.1f} MB ({ct})")
        return data, ext

    async def _upload_and_wait(self, audio_data: bytes, mime_type: str):
        from google.genai import types
        print(f"[Gemini] Upload ({len(audio_data)/1024/1024:.1f} MB)...")
        file_ref = await self._client.aio.files.upload(
            file=io.BytesIO(audio_data),
            config=types.UploadFileConfig(mime_type=mime_type, display_name="med-audio"),
        )
        print(f"[Gemini] URI: {file_ref.uri}")
        for _ in range(60):
            if file_ref.state.name == "ACTIVE":
                break
            await asyncio.sleep(2)
            file_ref = await self._client.aio.files.get(name=file_ref.name)
        if file_ref.state.name != "ACTIVE":
            raise Exception(f"Arquivo nao ficou ACTIVE: {file_ref.state}")
        print("[Gemini] ACTIVE — iniciando chunks")
        return file_ref

    async def _process_parallel(self, file_ref, mime_type, chunks_info, total_chunks, on_progress):
        completed = 0
        semaphore = asyncio.Semaphore(MAX_CONCURRENT_CHUNKS)

        async def process_one(info):
            nonlocal completed
            async with semaphore:
                idx = info["index"]
                result = await self._transcribe_chunk(file_ref, mime_type, idx, total_chunks, info["start"], info["end"])
                completed += 1
                if on_progress:
                    on_progress(completed, total_chunks, f"Transcrevendo: {completed}/{total_chunks}")
                print(f"[Chunk {idx+1}] {'OK' if result.success else 'FALHOU'}: {len(result.text):,} chars")
                return result

        raw = await asyncio.gather(*[process_one(i) for i in chunks_info], return_exceptions=True)

        results = []
        for i, r in enumerate(raw):
            if isinstance(r, Exception):
                results.append(ChunkResult(i, chunks_info[i]["start"], chunks_info[i]["end"], f"[Erro chunk {i+1}]", False))
            else:
                results.append(r)
        return results

    async def _transcribe_chunk(self, file_ref, mime_type, chunk_idx, total_chunks, start_min, end_min) -> ChunkResult:
        from google.genai import types
        prompt = get_prompt(chunk_idx, total_chunks, start_min, end_min)

        for model_name in MODELS:
            for attempt in range(MAX_RETRIES):
                try:
                    response = await self._client.aio.models.generate_content(
                        model=model_name,
                        contents=[
                            types.Part.from_uri(file_uri=file_ref.uri, mime_type=mime_type),
                            prompt,
                        ],
                        config=types.GenerateContentConfig(
                            temperature=0.1,
                            max_output_tokens=65536,
                            safety_settings=[
                                types.SafetySetting(category="HARM_CATEGORY_HARASSMENT",        threshold="BLOCK_NONE"),
                                types.SafetySetting(category="HARM_CATEGORY_HATE_SPEECH",       threshold="BLOCK_NONE"),
                                types.SafetySetting(category="HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold="BLOCK_NONE"),
                                types.SafetySetting(category="HARM_CATEGORY_DANGEROUS_CONTENT", threshold="BLOCK_NONE"),
                            ],
                        ),
                    )

                    if response.text and len(response.text) > MIN_CHUNK_CHARS:
                        return ChunkResult(chunk_idx, start_min, end_min, response.text.strip(), True)

                except Exception as e:
                    print(f"[Chunk {chunk_idx+1}] Erro {model_name} tentativa {attempt+1}: {e}")
                    if attempt < MAX_RETRIES - 1:
                        await asyncio.sleep(RETRY_DELAY_BASE * (attempt + 1))

        return ChunkResult(chunk_idx, start_min, end_min, f"[Erro no trecho {start_min:.0f}-{end_min:.0f}min]", False)

    def _merge(self, results: List[ChunkResult]) -> str:
        valid = sorted([r for r in results if r and r.text and len(r.text) > 10], key=lambda r: r.chunk_index)
        if not valid:
            return "[Nenhum chunk transcrito]"
        merged = "\n\n".join(r.text for r in valid)
        print(f"[Merge] {len(valid)} chunks combinados — {len(merged):,} chars")
        return merged
