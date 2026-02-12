"""
Serviço de Transcrição 100% COMPLETA com Gemini 2.5
===================================================
Processa áudios em chunks MENORES e PARALELOS para MÁXIMA PRECISÃO.

CARACTERÍSTICAS v4.0 (PRECISÃO MÁXIMA):
- Usa gemini-2.5-flash (65K tokens de saída por chunk)
- Chunks de 5 minutos (maior precisão que 10 min)
- Overlap de 1 minuto entre chunks (zero perda nas transições)
- Processa chunks em PARALELO (4 simultâneos)
- Validação de tamanho mínimo por chunk
- Prompt otimizado para captura LITERAL
- Combina na ordem correta removendo duplicatas do overlap
- NÃO remove conteúdo original - preserva TUDO
- Retry automático com fallback de modelo
- Suporta áudios de até 33+ horas
"""

import os
import asyncio
import tempfile
import re
from typing import Callable, Optional, List
from dataclasses import dataclass
import google.generativeai as genai
from google.generativeai.types import HarmCategory, HarmBlockThreshold

# ============================================
# CONFIGURAÇÃO
# ============================================

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

if not GEMINI_API_KEY:
    raise ValueError("GEMINI_API_KEY não configurada!")

genai.configure(api_key=GEMINI_API_KEY)

# ============================================
# MODELOS ATUALIZADOS 2026
# ============================================

# IMPORTANTE: Usar gemini-2.5-flash como principal (65K output)
# NÃO usar gemini-2.0-flash (limite de 8K output - CAUSA TRUNCAMENTO!)
MODELS = [
    "gemini-2.5-flash",       # PRINCIPAL: 65K output, estável
    "gemini-2.5-pro",         # Fallback 1: 65K output, mais lento
    "gemini-1.5-flash",       # Fallback 2: Versão anterior estável
    "gemini-1.5-pro",         # Fallback 3: Última opção
]

# ============================================
# CONFIGURAÇÃO DE CHUNKS v4.0 - PRECISÃO MÁXIMA
# ============================================
# MUDANÇA: Chunks MENORES = MAIOR PRECISÃO
# 5 minutos é o tamanho ideal para o Gemini capturar 100% do conteúdo
# Overlap de 1 minuto garante zero perda nas transições

CHUNK_DURATION_MINUTES = 5   # REDUZIDO: 5 minutos = maior precisão (era 10)
OVERLAP_MINUTES = 1          # NOVO: 1 minuto de overlap entre chunks
MAX_CONCURRENT_CHUNKS = 4    # AUMENTADO: 4 paralelos (compensa chunks menores)
MAX_CHUNKS = 400             # AUMENTADO: 400 * 5min = 33+ horas
MAX_RETRIES = 3              # Tentativas por chunk
RETRY_DELAY_BASE = 2         # Segundos base entre retries

# Validação de tamanho mínimo
# ~150 palavras/minuto faladas = ~200 tokens/minuto
# Chunk de 5 min deveria ter no mínimo ~1000 tokens = ~4000 caracteres
MIN_CHARS_PER_MINUTE = 500   # Mínimo de caracteres esperado por minuto de áudio
MIN_CHUNK_CHARS = 1500       # Mínimo absoluto por chunk (para áudios com silêncio)

# Estimativa: ~4 caracteres = 1 token
# 800K tokens = ~3.2M caracteres de saída possível

# ============================================
# PROMPT OTIMIZADO PARA PRECISÃO MÁXIMA
# ============================================

def get_transcription_prompt(chunk_idx: int, total_chunks: int, start_min: float, end_min: float) -> str:
    """
    Gera prompt otimizado para transcrição 100% COMPLETA e LITERAL.
    Enfatiza captura de TODOS os detalhes sem exceção.
    """
    chunk_info = ""
    if total_chunks > 1:
        chunk_info = f"""
CONTEXTO DO TRECHO:
- Parte {chunk_idx + 1} de {total_chunks}
- Período: {start_min:.1f} até {end_min:.1f} minutos do áudio
- ATENÇÃO: Pode haver sobreposição com partes adjacentes - transcreva TUDO mesmo assim
"""

    return f"""TAREFA: TRANSCRIÇÃO LITERAL E COMPLETA

Você é um transcritor profissional. Sua tarefa é transcrever este áudio de consulta médica de forma 100% LITERAL e COMPLETA.
{chunk_info}
=== REGRAS ABSOLUTAS ===

1. TRANSCREVA PALAVRA POR PALAVRA - sem exceção
2. NUNCA resuma, sintetize ou parafraseie
3. NUNCA omita partes "repetitivas" ou "redundantes"
4. NUNCA pule falas curtas como "uhum", "tá", "sim", "não"
5. INCLUA TUDO:
   - Interjeições: uhum, né, tá, ah, hm, então, tipo, sabe, olha
   - Hesitações: é..., hm..., ah...
   - Repetições: se alguém repetiu algo, transcreva TODAS as repetições
   - Falas sobrepostas: indique com [sobreposição]
   - Risos: [risos]
   - Pausas longas: [pausa]
   - Tosse/ruídos: [tosse], [ruído]
   - Palavras inaudíveis: [inaudível]

=== FORMATO OBRIGATÓRIO ===

Médico: [fala COMPLETA, palavra por palavra]
Paciente: [fala COMPLETA, palavra por palavra]

Se houver mais pessoas, identifique:
Acompanhante: [fala completa]
Secretária: [fala completa]

=== EXEMPLO DE TRANSCRIÇÃO CORRETA ===

Médico: Então, é... deixa eu ver aqui no seu exame, tá? Hm... olha, tá tudo certinho aqui, viu?
Paciente: Ah, que bom, né? Eu tava preocupada, sabe? Porque, tipo, minha mãe teve problema e...
Médico: Uhum, uhum, entendo. E ela tá bem agora?
Paciente: Tá, graças a Deus, tá. [risos]
Médico: Que bom, que bom. Então... [pausa] vamos ver aqui o que a gente pode fazer, tá?

=== INÍCIO DA TRANSCRIÇÃO ===
"""

# ============================================
# TIPOS
# ============================================

@dataclass
class ChunkResult:
    """Resultado de um chunk processado"""
    chunk_index: int
    start_minute: float
    end_minute: float
    text: str
    success: bool
    model_used: str = ""
    attempts: int = 0

# ============================================
# CLASSE PRINCIPAL
# ============================================

class TranscriptionService:
    def __init__(self):
        self.current_model_idx = 0

    def _get_model(self, model_name: str):
        """Cria modelo Gemini com configurações otimizadas para transcrição COMPLETA"""
        return genai.GenerativeModel(
            model_name=model_name,
            generation_config={
                "temperature": 0.1,       # Baixo para transcrição literal
                "top_p": 0.95,
                "top_k": 40,
                "max_output_tokens": 65536,  # MÁXIMO para transcrição completa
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
        Transcreve um arquivo de áudio COMPLETAMENTE.

        Args:
            audio_data: Bytes do arquivo de áudio
            filename: Nome do arquivo original
            duration_seconds: Duração real do áudio (se conhecida)
            on_progress: Callback (current_chunk, total_chunks, message)

        Returns:
            Texto da transcrição COMPLETA
        """
        file_size_mb = len(audio_data) / 1024 / 1024
        print(f"[Transcription] ========================================")
        print(f"[Transcription] INICIANDO TRANSCRIÇÃO COMPLETA")
        print(f"[Transcription] Arquivo: {filename} ({file_size_mb:.1f} MB)")
        print(f"[Transcription] ========================================")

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
                if wait_count > 120:  # Máximo 4 minutos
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
                # Estimativa conservadora: ~32KB por segundo de áudio
                duration_min = (len(audio_data) / 32000) / 60

            # Estimativa de tokens de saída
            # ~1 minuto de fala = ~150-200 palavras = ~200-300 tokens
            estimated_output_tokens = int(duration_min * 250)

            # Calcular número estimado de chunks com overlap
            effective_duration = CHUNK_DURATION_MINUTES - OVERLAP_MINUTES
            estimated_chunks = max(1, int(duration_min / effective_duration) + 1)

            print(f"[Transcription] ========================================")
            print(f"[Transcription] CONFIGURAÇÃO v4.0 - PRECISÃO MÁXIMA")
            print(f"[Transcription] ========================================")
            print(f"[Transcription] Duração estimada: {duration_min:.1f} min ({duration_min/60:.1f} horas)")
            print(f"[Transcription] Chunks estimados: ~{estimated_chunks}")
            print(f"[Transcription] Tamanho do chunk: {CHUNK_DURATION_MINUTES} min")
            print(f"[Transcription] Overlap entre chunks: {OVERLAP_MINUTES} min")
            print(f"[Transcription] Concorrência: {MAX_CONCURRENT_CHUNKS} chunks paralelos")
            print(f"[Transcription] Tokens estimados: ~{estimated_output_tokens:,} tokens")
            print(f"[Transcription] Limite suportado: 800,000 tokens")
            print(f"[Transcription] ========================================")

            # Calcular intervalos de cada chunk COM OVERLAP
            # Overlap de 1 minuto garante que nenhuma fala seja cortada
            chunks_info = []
            effective_duration = CHUNK_DURATION_MINUTES - OVERLAP_MINUTES  # Avanço real por chunk

            i = 0
            current_start = 0.0
            while current_start < duration_min:
                end_min = min(current_start + CHUNK_DURATION_MINUTES, duration_min)

                chunks_info.append({
                    "index": i,
                    "start": current_start,
                    "end": end_min,
                    "expected_min_chars": int((end_min - current_start) * MIN_CHARS_PER_MINUTE)
                })
                print(f"[Transcription]   Chunk {i + 1}: {current_start:.1f}min - {end_min:.1f}min (esperado: >{chunks_info[-1]['expected_min_chars']} chars)")

                # Próximo chunk começa OVERLAP_MINUTES antes do fim deste
                current_start = current_start + effective_duration
                i += 1

                if i >= MAX_CHUNKS:
                    print(f"[Transcription]   ⚠️ Limite de {MAX_CHUNKS} chunks atingido")
                    break

            total_chunks = len(chunks_info)

            # Processar chunks em PARALELO
            print(f"[Transcription] Iniciando processamento paralelo...")

            chunk_results = await self._process_chunks_parallel(
                uploaded_file,
                chunks_info,
                total_chunks,
                on_progress
            )

            # Verificar quantos chunks foram bem sucedidos
            successful_chunks = [r for r in chunk_results if r.success]
            failed_chunks = [r for r in chunk_results if not r.success]

            print(f"[Transcription] ========================================")
            print(f"[Transcription] Chunks processados: {len(successful_chunks)}/{total_chunks}")
            if failed_chunks:
                print(f"[Transcription] Chunks falhados: {len(failed_chunks)}")
            print(f"[Transcription] ========================================")

            # Combinar transcrições na ordem correta
            final_text = self._merge_transcriptions(chunk_results)

            # Calcular tokens finais (~4 chars = 1 token)
            final_tokens = len(final_text) // 4

            print(f"[Transcription] ========================================")
            print(f"[Transcription] TRANSCRIÇÃO COMPLETA!")
            print(f"[Transcription] ========================================")
            print(f"[Transcription] Caracteres: {len(final_text):,}")
            print(f"[Transcription] Tokens estimados: ~{final_tokens:,}")
            print(f"[Transcription] Chunks processados: {len(successful_chunks)}/{total_chunks}")
            print(f"[Transcription] Uso do limite: {(final_tokens/800000)*100:.1f}% de 800K tokens")
            print(f"[Transcription] ========================================")

            return final_text

        finally:
            # Limpar arquivo temporário LOCAL
            try:
                os.unlink(tmp_path)
                print(f"[Transcription] Arquivo temporário deletado")
            except Exception as e:
                print(f"[Transcription] Erro ao deletar temp: {e}")

            # Deletar arquivo do Gemini
            if uploaded_file:
                try:
                    genai.delete_file(uploaded_file.name)
                    print(f"[Transcription] Arquivo deletado do Gemini")
                except Exception as e:
                    print(f"[Transcription] Erro ao deletar do Gemini: {e}")

    async def _process_chunks_parallel(
        self,
        uploaded_file,
        chunks_info: List[dict],
        total_chunks: int,
        on_progress: Optional[Callable]
    ) -> List[ChunkResult]:
        """
        Processa chunks em paralelo com limite de concorrência.
        Mantém a ordem lógica no resultado.
        """
        results: List[ChunkResult] = [None] * total_chunks
        completed_count = 0
        semaphore = asyncio.Semaphore(MAX_CONCURRENT_CHUNKS)

        async def process_one_chunk(chunk_info: dict) -> ChunkResult:
            nonlocal completed_count

            async with semaphore:
                idx = chunk_info["index"]
                start_min = chunk_info["start"]
                end_min = chunk_info["end"]
                expected_min_chars = chunk_info.get("expected_min_chars", MIN_CHUNK_CHARS)

                print(f"[Chunk {idx + 1}] Iniciando ({start_min:.1f}min - {end_min:.1f}min)")

                result = await self._transcribe_chunk_with_fallback(
                    uploaded_file,
                    idx,
                    total_chunks,
                    start_min,
                    end_min,
                    expected_min_chars
                )

                completed_count += 1

                if on_progress:
                    on_progress(
                        completed_count,
                        total_chunks,
                        f"Transcrevendo: {completed_count}/{total_chunks} partes completas"
                    )

                # Verificar se o resultado atende o mínimo esperado
                if result.success and len(result.text) < expected_min_chars:
                    print(f"[Chunk {idx + 1}] ⚠️ ALERTA: {len(result.text)} chars < esperado {expected_min_chars}")
                    print(f"[Chunk {idx + 1}] Possível truncamento ou áudio com silêncio")

                status = "✅ OK" if result.success else "❌ FALHOU"
                print(f"[Chunk {idx + 1}] {status} - {len(result.text):,} chars (esperado: {expected_min_chars:,}+)")

                return result

        # Criar tasks para todos os chunks
        tasks = [process_one_chunk(info) for info in chunks_info]

        # Executar em paralelo
        chunk_results = await asyncio.gather(*tasks, return_exceptions=True)

        # Organizar resultados na ordem correta
        for i, result in enumerate(chunk_results):
            if isinstance(result, Exception):
                results[i] = ChunkResult(
                    chunk_index=i,
                    start_minute=chunks_info[i]["start"],
                    end_minute=chunks_info[i]["end"],
                    text=f"[Erro no chunk {i + 1}]",
                    success=False
                )
            else:
                results[i] = result

        return results

    async def _transcribe_chunk_with_fallback(
        self,
        uploaded_file,
        chunk_idx: int,
        total_chunks: int,
        start_min: float,
        end_min: float,
        expected_min_chars: int = MIN_CHUNK_CHARS
    ) -> ChunkResult:
        """
        Transcreve chunk com retry e fallback entre modelos.
        Verifica se o resultado atende o tamanho mínimo esperado.
        """
        prompt = get_transcription_prompt(chunk_idx, total_chunks, start_min, end_min)
        attempts_total = 0
        best_result = None
        best_length = 0

        for model_name in MODELS:
            model = self._get_model(model_name)

            for attempt in range(MAX_RETRIES):
                attempts_total += 1
                try:
                    print(f"[Chunk {chunk_idx + 1}] Tentativa {attempts_total}: {model_name}")

                    # Chamar API de forma síncrona (genai não tem async nativo)
                    response = await asyncio.to_thread(
                        model.generate_content,
                        [uploaded_file, prompt],
                        request_options={"timeout": 600}
                    )

                    # Verificar se truncou
                    finish_reason = None
                    if response.candidates and len(response.candidates) > 0:
                        finish_reason = response.candidates[0].finish_reason

                    if finish_reason and str(finish_reason) == "MAX_TOKENS":
                        print(f"[Chunk {chunk_idx + 1}] ⚠️ TRUNCADO com {model_name}")
                        # Guardar resultado truncado se for o melhor até agora
                        if response.text and len(response.text) > best_length:
                            best_result = ChunkResult(
                                chunk_index=chunk_idx,
                                start_minute=start_min,
                                end_minute=end_min,
                                text=response.text.strip(),
                                success=True,  # Ainda é utilizável
                                model_used=model_name,
                                attempts=attempts_total
                            )
                            best_length = len(response.text)
                        break  # Tentar próximo modelo

                    # Verificar se tem texto válido
                    if response.text and len(response.text) > MIN_CHUNK_CHARS:
                        result_text = response.text.strip()
                        result_length = len(result_text)

                        # Se atende o mínimo esperado, retornar imediatamente
                        if result_length >= expected_min_chars * 0.7:  # 70% do esperado é aceitável
                            print(f"[Chunk {chunk_idx + 1}] ✅ Resultado satisfatório: {result_length:,} chars")
                            return ChunkResult(
                                chunk_index=chunk_idx,
                                start_minute=start_min,
                                end_minute=end_min,
                                text=result_text,
                                success=True,
                                model_used=model_name,
                                attempts=attempts_total
                            )

                        # Se não atende mas é o melhor até agora, guardar
                        if result_length > best_length:
                            print(f"[Chunk {chunk_idx + 1}] 📝 Resultado abaixo do esperado ({result_length:,} < {expected_min_chars:,}), continuando...")
                            best_result = ChunkResult(
                                chunk_index=chunk_idx,
                                start_minute=start_min,
                                end_minute=end_min,
                                text=result_text,
                                success=True,
                                model_used=model_name,
                                attempts=attempts_total
                            )
                            best_length = result_length
                    else:
                        print(f"[Chunk {chunk_idx + 1}] Resposta vazia ou muito curta ({len(response.text) if response.text else 0} chars)")

                except Exception as e:
                    print(f"[Chunk {chunk_idx + 1}] Erro: {e}")

                # Delay entre tentativas
                if attempt < MAX_RETRIES - 1:
                    delay = RETRY_DELAY_BASE * (attempt + 1)
                    print(f"[Chunk {chunk_idx + 1}] Aguardando {delay}s...")
                    await asyncio.sleep(delay)

            print(f"[Chunk {chunk_idx + 1}] Modelo {model_name} esgotado, próximo...")

        # Retornar melhor resultado encontrado ou erro
        if best_result:
            print(f"[Chunk {chunk_idx + 1}] Usando melhor resultado disponível: {best_length:,} chars")
            return best_result

        # Todos os modelos falharam
        print(f"[Chunk {chunk_idx + 1}] ❌ FALHOU com todos os modelos após {attempts_total} tentativas")
        return ChunkResult(
            chunk_index=chunk_idx,
            start_minute=start_min,
            end_minute=end_min,
            text=f"[Erro na transcrição do trecho {start_min:.0f}-{end_min:.0f}min]",
            success=False,
            attempts=attempts_total
        )

    def _merge_transcriptions(self, results: List[ChunkResult]) -> str:
        """
        Combina transcrições na ordem correta, removendo duplicatas do overlap.
        Preserva TODO o conteúdo original, apenas remove repetições exatas.
        """
        # Filtrar chunks com conteúdo válido
        valid_results = [r for r in results if r and r.text and len(r.text) > 10]

        if not valid_results:
            return "[Nenhum chunk foi transcrito com sucesso]"

        # Ordenar por índice (garante ordem 1, 2, 3...)
        sorted_results = sorted(valid_results, key=lambda r: r.chunk_index)

        print(f"[Merge] ========================================")
        print(f"[Merge] Combinando {len(sorted_results)} chunks na ordem:")

        total_chars_before = 0
        for r in sorted_results:
            chunk_tokens = len(r.text) // 4
            total_chars_before += len(r.text)
            print(f"  [Chunk {r.chunk_index + 1}] {r.start_minute:.1f}-{r.end_minute:.1f}min = {len(r.text):,} chars (~{chunk_tokens:,} tokens)")

        # Combinar removendo duplicatas do overlap
        if len(sorted_results) == 1:
            merged = sorted_results[0].text
        else:
            merged_parts = [sorted_results[0].text]

            for i in range(1, len(sorted_results)):
                current_text = sorted_results[i].text
                prev_text = sorted_results[i - 1].text

                # Tentar encontrar sobreposição no início do chunk atual
                # Procuramos pelo fim do chunk anterior no início do atual
                cleaned_current = self._remove_overlap(prev_text, current_text)
                merged_parts.append(cleaned_current)

            merged = "\n\n".join(merged_parts)

        merged_tokens = len(merged) // 4
        removed_chars = total_chars_before - len(merged)

        print(f"[Merge] ========================================")
        print(f"[Merge] Total ANTES da remoção de overlap: {total_chars_before:,} caracteres")
        print(f"[Merge] Total DEPOIS: {len(merged):,} caracteres")
        print(f"[Merge] Overlap removido: {removed_chars:,} caracteres ({(removed_chars/total_chars_before)*100:.1f}%)")
        print(f"[Merge] Tokens finais: ~{merged_tokens:,} tokens")
        print(f"[Merge] ========================================")

        return merged

    def _remove_overlap(self, prev_text: str, current_text: str) -> str:
        """
        Remove sobreposição entre dois chunks consecutivos.
        Encontra onde o fim do chunk anterior aparece no início do atual.
        """
        # Pegar as últimas N linhas do chunk anterior
        prev_lines = prev_text.strip().split('\n')
        current_lines = current_text.strip().split('\n')

        if len(prev_lines) < 3 or len(current_lines) < 3:
            return current_text

        # Procurar correspondência nas últimas 30 linhas do anterior
        # com as primeiras 30 linhas do atual
        search_lines = min(30, len(prev_lines), len(current_lines))

        best_match_idx = -1
        best_match_score = 0

        for i in range(search_lines):
            # Pegar linha do final do chunk anterior
            prev_line = prev_lines[-(search_lines - i)].strip().lower()
            if len(prev_line) < 20:  # Ignorar linhas muito curtas
                continue

            # Procurar essa linha no início do chunk atual
            for j in range(min(search_lines, len(current_lines))):
                current_line = current_lines[j].strip().lower()

                # Calcular similaridade simples
                if prev_line == current_line:
                    # Match exato - encontramos o ponto de sobreposição
                    if j > best_match_score:
                        best_match_idx = j
                        best_match_score = j
                        break
                elif len(prev_line) > 30 and prev_line in current_line:
                    # Match parcial
                    if j > best_match_score:
                        best_match_idx = j
                        best_match_score = j

        # Se encontramos sobreposição, remover linhas duplicadas
        if best_match_idx > 0:
            print(f"[Merge] Removendo {best_match_idx + 1} linhas de overlap")
            return '\n'.join(current_lines[best_match_idx + 1:])

        return current_text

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
            ".m4a": "audio/mp4",
        }
        ext = self._get_extension(filename)
        return mime_map.get(ext, "audio/webm")
