"""
Servico de Transcricao - AssemblyAI Universal-2
================================================
v3.0 - Rotacionamento de chaves + identificacao de speakers por tempo de fala

FLUXO:
1. Recebe URL do audio (Supabase Storage) — sem download local
2. Seleciona proxima chave via round-robin
3. Submete para AssemblyAI via API REST
4. Em erro 402/429, troca de chave e retenta automaticamente
5. Polling ate completar
6. Identifica Medico/Paciente por tempo total de fala (quem fala mais = Medico)
7. Formata resposta com labels corretos
"""

import os
import asyncio
import aiohttp
from typing import Callable, Optional
from dotenv import load_dotenv

load_dotenv()

# ============================================
# ROTACIONAMENTO DE CHAVES
# ============================================

def _load_keys() -> list[str]:
    keys = []
    for i in range(1, 10):
        k = os.getenv(f"ASSEMBLYAI_API_KEY_{i}", "").strip()
        if k:
            keys.append(k)
    if not keys:
        raise ValueError("Nenhuma ASSEMBLYAI_API_KEY_N configurada!")
    return keys


class KeyRotator:
    def __init__(self, keys: list[str]):
        self._keys = keys
        self._index = 0

    @property
    def current(self) -> str:
        return self._keys[self._index]

    @property
    def current_index(self) -> int:
        return self._index + 1

    @property
    def total(self) -> int:
        return len(self._keys)

    def next(self) -> str:
        self._index = (self._index + 1) % len(self._keys)
        return self._keys[self._index]

    def rotate_on_error(self) -> Optional[str]:
        """Tenta a proxima chave. Retorna None se voltou ao inicio (todas falharam)."""
        original = self._index
        self._index = (self._index + 1) % len(self._keys)
        if self._index == original:
            return None
        return self._keys[self._index]


_rotator = KeyRotator(_load_keys())

print(f"[KeyRotator] {_rotator.total} chave(s) carregada(s)")

# ============================================
# IDENTIFICACAO DE SPEAKERS
# ============================================

ASSEMBLYAI_URL = "https://api.assemblyai.com/v2/transcript"

# Labels para speakers alem de Medico/Paciente
EXTRA_SPEAKER_LABELS = ["Acompanhante", "Secretaria", "Falante E", "Falante F"]


def _build_speaker_map(utterances: list) -> dict:
    """
    Identifica Medico e Paciente pelo tempo total de fala.
    Quem fala mais (em ms) = Medico. Quem fala menos = Paciente.
    Speakers extras recebem labels genericos.
    """
    if not utterances:
        return {}

    # Soma tempo de fala por speaker (end - start em ms)
    tempo_por_speaker: dict[str, int] = {}
    for utt in utterances:
        spk = utt.get("speaker", "A")
        duracao = utt.get("end", 0) - utt.get("start", 0)
        tempo_por_speaker[spk] = tempo_por_speaker.get(spk, 0) + duracao

    # Ordena do maior para o menor tempo de fala
    ranking = sorted(tempo_por_speaker.items(), key=lambda x: x[1], reverse=True)

    print("[AssemblyAI] Tempo de fala por speaker:")
    for spk, ms in ranking:
        print(f"  Speaker {spk}: {ms/1000:.1f}s ({ms/60000:.1f} min)")

    # Monta o mapa dinamico
    speaker_map = {}
    labels = ["Medico", "Paciente"] + EXTRA_SPEAKER_LABELS
    for i, (spk, ms) in enumerate(ranking):
        label = labels[i] if i < len(labels) else f"Falante {spk}"
        speaker_map[spk] = label

    print(f"[AssemblyAI] Mapeamento final: {speaker_map}")
    return speaker_map


def _format_utterances(utterances: list) -> str:
    if not utterances:
        return "[Nenhuma fala detectada]"

    speaker_map = _build_speaker_map(utterances)

    lines = []
    prev_speaker = None
    current_text = []

    for utt in utterances:
        speaker = utt.get("speaker", "A")
        text = utt.get("text", "").strip()

        if not text:
            continue

        if speaker == prev_speaker:
            current_text.append(text)
        else:
            if prev_speaker is not None and current_text:
                prev_label = speaker_map.get(prev_speaker, f"Falante {prev_speaker}")
                lines.append(f"{prev_label}: {' '.join(current_text)}")
            prev_speaker = speaker
            current_text = [text]

    if prev_speaker is not None and current_text:
        last_label = speaker_map.get(prev_speaker, f"Falante {prev_speaker}")
        lines.append(f"{last_label}: {' '.join(current_text)}")

    return "\n".join(lines)


# ============================================
# SERVICO PRINCIPAL
# ============================================

class TranscriptionService:

    async def transcribe_audio(
        self,
        audio_data: bytes = None,
        filename: str = "",
        duration_seconds: Optional[int] = None,
        on_progress: Optional[Callable[[int, int, str], None]] = None,
        audio_url: Optional[str] = None,
    ) -> str:
        if not audio_url and not audio_data:
            raise ValueError("audio_url ou audio_data sao obrigatorios")

        # Avanca para proxima chave (round-robin por requisicao)
        api_key = _rotator.next()
        key_idx = _rotator.current_index

        print("[AssemblyAI] ========================================")
        print(f"[AssemblyAI] INICIANDO TRANSCRICAO v2.0 | Chave #{key_idx}/{_rotator.total}")
        print("[AssemblyAI] Modelo: universal-2 | Idioma: pt | Diarization: ON")
        if audio_url:
            print("[AssemblyAI] Fonte: URL direta (sem download local)")
        else:
            print(f"[AssemblyAI] Fonte: bytes ({len(audio_data)/1024/1024:.1f} MB)")
        print("[AssemblyAI] ========================================")

        if on_progress:
            on_progress(0, 1, "Enviando audio para AssemblyAI...")

        # Tenta com rotacionamento automatico em caso de 402/429
        for attempt in range(_rotator.total):
            try:
                result = await self._transcribe_with_key(
                    api_key, audio_url, audio_data, on_progress
                )
                return result
            except Exception as e:
                err_str = str(e)
                if "402" in err_str or "429" in err_str or "limit" in err_str.lower():
                    next_key = _rotator.rotate_on_error()
                    if next_key is None or attempt == _rotator.total - 1:
                        raise Exception("Todas as chaves AssemblyAI esgotadas ou com rate limit")
                    api_key = next_key
                    print(f"[KeyRotator] Chave esgotada — trocando para #{_rotator.current_index}")
                    continue
                raise

    async def _transcribe_with_key(
        self,
        api_key: str,
        audio_url: Optional[str],
        audio_data: Optional[bytes],
        on_progress: Optional[Callable],
    ) -> str:
        auth_headers = {"Authorization": api_key}

        payload = {
            "language_code": "pt",
            "speech_models": ["universal-2"],
            "speaker_labels": True,
            "punctuate": True,
            "format_text": True,
        }

        async with aiohttp.ClientSession() as session:

            if audio_url:
                payload["audio_url"] = audio_url
                print("[AssemblyAI] Submetendo URL para processamento...")
            else:
                upload_url = await self._upload_bytes(session, audio_data, auth_headers)
                payload["audio_url"] = upload_url

            async with session.post(
                ASSEMBLYAI_URL,
                headers={**auth_headers, "Content-Type": "application/json"},
                json=payload,
                timeout=aiohttp.ClientTimeout(total=30),
            ) as resp:
                if resp.status not in (200, 201):
                    error_text = await resp.text()
                    raise Exception(f"AssemblyAI submit erro {resp.status}: {error_text[:300]}")
                data = await resp.json()
                transcript_id = data["id"]
                print(f"[AssemblyAI] Job criado: {transcript_id}")

            poll_url = f"{ASSEMBLYAI_URL}/{transcript_id}"
            poll_count = 0

            while True:
                await asyncio.sleep(5)
                poll_count += 1

                async with session.get(
                    poll_url,
                    headers=auth_headers,
                    timeout=aiohttp.ClientTimeout(total=30),
                ) as resp:
                    if resp.status != 200:
                        error_text = await resp.text()
                        raise Exception(f"AssemblyAI poll erro {resp.status}: {error_text[:300]}")
                    result = await resp.json()

                status = result.get("status")
                print(f"[AssemblyAI] Poll #{poll_count} | Chave #{_rotator.current_index} | Status: {status}")

                if status == "completed":
                    break
                elif status == "error":
                    raise Exception(f"AssemblyAI erro: {result.get('error', 'desconhecido')}")

                if on_progress:
                    on_progress(0, 1, f"Processando... ({poll_count * 5}s)")

        if on_progress:
            on_progress(1, 1, "Formatando transcricao...")

        audio_duration = result.get("audio_duration", 0)
        print(f"[AssemblyAI] Duracao: {audio_duration:.1f}s ({audio_duration/60:.1f} min)")

        utterances = result.get("utterances") or []
        print(f"[AssemblyAI] Utterances: {len(utterances)}")

        if not utterances:
            transcript = result.get("text", "")
            print("[AssemblyAI] AVISO: Sem utterances, usando transcript simples")
            return transcript or "[Transcricao vazia]"

        speakers = set(u.get("speaker") for u in utterances)
        print(f"[AssemblyAI] Speakers: {len(speakers)} ({sorted(list(speakers))})")

        transcription = _format_utterances(utterances)

        print("[AssemblyAI] ========================================")
        print(f"[AssemblyAI] CONCLUIDO: {len(transcription):,} chars")
        print("[AssemblyAI] ========================================")

        return transcription

    async def _upload_bytes(self, session: aiohttp.ClientSession, audio_data: bytes, auth_headers: dict) -> str:
        print(f"[AssemblyAI] Upload de {len(audio_data)/1024/1024:.1f} MB...")
        async with session.post(
            "https://api.assemblyai.com/v2/upload",
            headers={**auth_headers, "Content-Type": "application/octet-stream"},
            data=audio_data,
            timeout=aiohttp.ClientTimeout(total=180),
        ) as resp:
            if resp.status != 200:
                error_text = await resp.text()
                raise Exception(f"AssemblyAI upload erro {resp.status}: {error_text[:300]}")
            data = await resp.json()
            return data["upload_url"]
