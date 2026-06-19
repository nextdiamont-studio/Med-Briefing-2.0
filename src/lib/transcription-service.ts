/**
 * Transcription Service - Transcrição de áudio
 * =============================================
 *
 * DOIS MÉTODOS DISPONÍVEIS:
 *
 * 1. Google Cloud Speech-to-Text (RECOMENDADO)
 *    - Especializado em transcrição
 *    - Sem loops ou alucinações
 *    - Identificação automática de falantes
 *    - Mais rápido e confiável
 *
 * 2. Gemini API (fallback)
 *    - Usa quando Speech-to-Text não está configurado
 *    - Pode ter problemas de loop em áudios longos
 *
 * CONFIGURAÇÃO:
 * - VITE_GOOGLE_SPEECH_API_KEY: Usa Speech-to-Text
 * - VITE_GEMINI_API_KEY: Usa Gemini (fallback)
 */
import { supabase } from './supabase';
import { genAI, GEMINI_MODELS, executeWithRetry, DEFAULT_RETRY_CONFIG, RetryConfig } from './gemini-config';
import {
  uploadAudioToGemini,
  deleteFileFromGemini,
  formatFileSize,
  UploadedFile,
} from './gemini-file-service';
import {
  transcribeWithSpeechToText,
  isSpeechToTextConfigured,
  DEFAULT_SPEECH_CONFIG,
} from './speech-to-text-service';
import {
  transcribeFromSupabase,
  wakeBackends,
  isBackendConfigured,
  getBackendUrl,
} from './backend-transcription-service';
import { getRecordingSegments } from './recordings-service';
import { selectTranscribableSegments, joinTranscriptionParts } from './recording-lifecycle';

// ====================================================
// SELETOR DE MÉTODO DE TRANSCRIÇÃO
// ====================================================

export type TranscriptionMethod = 'auto' | 'backend' | 'speech-to-text' | 'gemini';

/**
 * Verifica qual método de transcrição está disponível
 * Ordem de prioridade: Backend Python > Speech-to-Text > Gemini
 */
export async function getAvailableTranscriptionMethod(): Promise<TranscriptionMethod> {
  // 1. Backend Python (Render) — PREFERÊNCIA ABSOLUTA quando configurado.
  //    Os Render free tier dormem; em vez de descartá-los por um health check
  //    curto (cold start ~30-60s), nós os ACORDAMOS e usamos o backend de
  //    qualquer forma. O startTranscription tem failover entre URLs + timeout
  //    de 90s, suficiente para absorver o boot. Assim NÃO desviamos para
  //    Speech-to-Text só porque o Render estava dormindo.
  if (isBackendConfigured()) {
    const awake = await wakeBackends();
    if (awake) {
      console.log('[Transcription] Backend Python ACORDADO em:', getBackendUrl());
    } else {
      console.warn(
        '[Transcription] Render não respondeu ao warm-up, mas seguindo com o backend mesmo assim (timeout de 90s + failover no submit)'
      );
    }
    return 'backend';
  }

  // 2. Tentar Speech-to-Text
  if (isSpeechToTextConfigured()) {
    return 'speech-to-text';
  }

  // 3. Fallback para Gemini
  if (genAI) {
    return 'gemini';
  }

  throw new Error('Nenhum serviço de transcrição disponível');
}

/**
 * Transcreve áudio usando o melhor método disponível
 * Prioridade: Backend Python > Speech-to-Text > Gemini
 */
export async function transcribeAudioAuto(
  recordingId: string,
  onProgress?: (progress: TranscriptionProgress) => void,
  preferredMethod: TranscriptionMethod = 'auto'
): Promise<TranscriptionResult> {
  // Determinar método
  const method = preferredMethod === 'auto'
    ? await getAvailableTranscriptionMethod()
    : preferredMethod;

  console.log(`[Transcription] Método selecionado: ${method}`);

  // Executar transcrição baseado no método
  if (method === 'backend') {
    // Usar Backend Python (RECOMENDADO - sem loops)
    console.log('[Transcription] Usando Backend Python');
    return transcribeWithBackendService(recordingId, onProgress);
  } else if (method === 'speech-to-text') {
    // Usar Google Cloud Speech-to-Text
    console.log('[Transcription] Usando Google Cloud Speech-to-Text');
    return transcribeWithSpeechToText(recordingId, DEFAULT_SPEECH_CONFIG, onProgress);
  } else {
    // Usar Gemini (fallback)
    console.log('[Transcription] Usando Gemini API (fallback)');
    return transcribeAudio(recordingId, onProgress);
  }
}

/**
 * Transcreve usando o Backend Python
 */
async function transcribeWithBackendService(
  recordingId: string,
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<TranscriptionResult> {
  // 1. Buscar gravação no banco
  const { data: recording, error: recordingError } = await supabase
    .from('recordings')
    .select('*')
    .eq('id', recordingId)
    .single();

  if (recordingError || !recording) {
    throw new Error('Gravação não encontrada');
  }

  // 2. Buscar TODOS os trechos (principal + retomados) e transcrever cada um.
  //    A junção é por TEXTO (não por bytes de áudio) — evita o bug do
  //    multi-header WebM/MP4. Sem trechos retomados, é uma lista de 1.
  const segments = await getRecordingSegments(recordingId);
  const usableSegments = selectTranscribableSegments(segments);
  if (usableSegments.length === 0) {
    throw new Error('Nenhum áudio disponível para transcrição');
  }

  console.log(`[Transcription] ${usableSegments.length} trecho(s) para transcrever`);

  // 3. Transcrever cada trecho via backend, na ordem, e unir o texto
  const parts: string[] = [];
  for (let i = 0; i < usableSegments.length; i++) {
    const seg = usableSegments[i];
    const { data: segUrl } = supabase.storage
      .from('recordings')
      .getPublicUrl(seg.audio_file_path);

    const partProgress = onProgress
      ? (p: TranscriptionProgress) =>
          onProgress({
            ...p,
            message:
              usableSegments.length > 1
                ? `Trecho ${i + 1}/${usableSegments.length} — ${p.message}`
                : p.message,
          })
      : undefined;

    const part = await transcribeFromSupabase(
      segUrl.publicUrl,
      seg.id,
      { patientName: recording.name, durationSeconds: seg.duration_seconds ?? undefined },
      partProgress
    );
    parts.push(part);
  }

  const transcriptionText = joinTranscriptionParts(parts);

  // 4. Download removido - apenas salva no Storage
  // downloadAsTxt(transcriptionText, recording.name);

  // 5. Salvar no Storage
  const { transcriptionUrl, transcriptionFilePath } = await uploadTranscriptionToStorage(
    recording.user_id,
    recording.name,
    transcriptionText
  );

  // 6. Atualizar registro no banco
  await supabase
    .from('recordings')
    .update({
      transcription_url: transcriptionUrl,
      transcription_text: transcriptionText,
      status: 'completed',
      error_message: null,
    })
    .eq('id', recordingId);

  return {
    transcriptionText,
    transcriptionUrl,
    transcriptionFilePath,
    duration: recording.duration_seconds,
  };
}

// ====================================================
// CONFIGURAÇÃO DE CHUNKS
// ====================================================

const CHUNK_CONFIG = {
  // Duração de cada chunk em minutos
  // 10 min = transcrição detalhada, 6 chunks por hora de áudio
  // Cada chunk de 10 min usa ~10-15k tokens (bem abaixo do limite de 65k)
  CHUNK_DURATION_MINUTES: 10,

  // Delay entre requisições em ms (evita rate limit)
  // 2 segundos é suficiente para não bater no rate limit
  DELAY_BETWEEN_CHUNKS_MS: 2000,

  // Sobreposição entre chunks em segundos (para não cortar falas)
  // 30 segundos de overlap garante continuidade
  OVERLAP_SECONDS: 30,

  // Máximo de chunks (segurança)
  // 120 chunks = 20 horas de áudio em blocos de 10 min
  MAX_CHUNKS: 120,
};

// ====================================================
// TIPOS
// ====================================================

export interface TranscriptionResult {
  transcriptionText: string;
  transcriptionUrl: string;
  transcriptionFilePath: string;
  duration?: number;
  chunksProcessed?: number;
}

export interface TranscriptionProgress {
  stage: 'downloading' | 'converting' | 'transcribing' | 'uploading' | 'saving';
  progress: number;
  message: string;
  currentChunk?: number;
  totalChunks?: number;
}

interface ChunkResult {
  chunkIndex: number;
  startMinute: number;
  endMinute: number;
  text: string;
  tokensUsed?: number;
}

// ====================================================
// FUNÇÕES AUXILIARES
// ====================================================

/**
 * LIMPEZA MÍNIMA - Apenas remove caracteres de prompt vazado óbvios
 * PRESERVA todo o conteúdo da transcrição
 */
function removePromptLeakage(text: string): string {
  let cleaned = text;
  const originalLength = text.length;

  // APENAS remover blocos de instruções do sistema (caracteres especiais Unicode)
  const systemBlockPatterns = [
    /█+[^█]*█+/g,                              // Blocos com █
    /╔[═╗╚╝║\s\S]*?╝/g,                        // Caixas Unicode completas
    /═{5,}/g,                                   // Linhas longas de ═
  ];

  for (const pattern of systemBlockPatterns) {
    cleaned = cleaned.replace(pattern, '');
  }

  // Limpeza básica de formatação
  cleaned = cleaned
    .replace(/\n{4,}/g, '\n\n\n')  // Máximo 3 quebras
    .replace(/^\s+|\s+$/g, '')     // Trim
    .replace(/  +/g, ' ');         // Espaços duplos

  const removed = originalLength - cleaned.length;
  if (removed > 50) {
    console.log(`[Transcription] Limpeza básica: ${removed} chars removidos`);
  }

  return cleaned;
}

/**
 * Remove timestamps - DESABILITADO para preservar conteúdo
 * Mantido apenas para compatibilidade
 */
function removeInconsistentTimestamps(text: string): string {
  // DESABILITADO - Não remove mais timestamps
  // O Gemini pode usar timestamps úteis para contexto
  return text;
}

/**
 * DETECÇÃO MÍNIMA DE LOOPS
 * Apenas remove loops EXTREMOS (mesma palavra 10+ vezes seguidas)
 * PRESERVA todo o restante do conteúdo
 */
function removeRepetitionLoops(text: string): string {
  if (text.length < 200) return text;

  let cleaned = text;
  const originalLength = text.length;

  // APENAS remover loops EXTREMOS: mesma palavra 10+ vezes seguidas
  // Ex: "não não não não não não não não não não não"
  const extremeWordLoopRegex = /(\b\w{2,}\b)(?:[\s,.\-]*\1){9,}/gi;
  let match;

  while ((match = extremeWordLoopRegex.exec(cleaned)) !== null) {
    const fullMatch = match[0];
    const word = match[1];

    // Manter apenas 2 ocorrências
    cleaned = cleaned.replace(fullMatch, `${word} ${word}`);
    console.log(`[Transcription] Loop extremo removido: "${word}" (${fullMatch.length} chars)`);
    extremeWordLoopRegex.lastIndex = 0;
  }

  const removed = originalLength - cleaned.length;
  if (removed > 100) {
    console.log(`[Transcription] Loops removidos: ${removed} chars`);
  }

  return cleaned;
}

/**
 * Remove conteúdo duplicado - DESABILITADO
 * Preserva todo o conteúdo para não perder falas
 */
function removeDuplicateContent(text: string): string {
  // DESABILITADO - Não remove duplicatas
  // Falas podem parecer duplicadas mas ser partes diferentes da consulta
  return text;
}

/**
 * Limpa texto truncado - DESABILITADO
 * Preserva todo o conteúdo
 */
function cleanTruncatedEnding(text: string): string {
  // DESABILITADO - Não remove texto do final
  return text.trim();
}

/**
 * Faz download do áudio do Storage do Supabase
 */
async function downloadAudioFromStorage(audioFilePath: string): Promise<Blob> {
  console.log('[Transcription] Baixando audio:', audioFilePath);

  const { data, error } = await supabase.storage
    .from('recordings')
    .download(audioFilePath);

  if (error) {
    throw new Error(`Erro ao baixar áudio: ${error.message}`);
  }

  console.log('[Transcription] Audio baixado:', formatFileSize(data.size));
  return data;
}

/**
 * Upload de transcrição para o Storage
 */
async function uploadTranscriptionToStorage(
  userId: string,
  recordingName: string,
  transcriptionText: string
): Promise<{ transcriptionUrl: string; transcriptionFilePath: string }> {
  const sanitizedName = recordingName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .substring(0, 100);

  const fileName = `${userId}/${Date.now()}-${sanitizedName}.txt`;

  console.log('[Transcription] Salvando transcricao:', fileName);

  const blob = new Blob([transcriptionText], { type: 'text/plain;charset=utf-8' });

  const { error } = await supabase.storage
    .from('transcriptions')
    .upload(fileName, blob, {
      contentType: 'text/plain;charset=utf-8',
      upsert: false,
    });

  if (error) {
    throw new Error(`Erro ao salvar transcrição: ${error.message}`);
  }

  const { data: { publicUrl } } = supabase.storage
    .from('transcriptions')
    .getPublicUrl(fileName);

  return {
    transcriptionUrl: publicUrl,
    transcriptionFilePath: fileName,
  };
}

/**
 * Baixa a transcrição como arquivo TXT localmente
 */
function downloadAsTxt(text: string, name: string): void {
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
  const filename = `transcricao_${name.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.txt`;

  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  console.log('[Transcription] TXT baixado:', filename);
}

/**
 * Formata minutos para string de tempo (ex: "1h30min" ou "10min30s")
 */
function formatTimeRange(startMin: number, endMin: number): string {
  const formatMin = (m: number) => {
    const totalSeconds = Math.round(m * 60);
    const hours = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;

    if (hours > 0) {
      return secs > 0 ? `${hours}h${mins}min${secs}s` : (mins > 0 ? `${hours}h${mins}min` : `${hours}h`);
    }
    return secs > 0 ? `${mins}min${secs}s` : `${mins}min`;
  };
  return `${formatMin(startMin)} - ${formatMin(endMin)}`;
}

/**
 * Delay assíncrono
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calcula quantos chunks são necessários baseado na duração do áudio
 * Retorna array com tempo em MINUTOS (start/end)
 * IMPORTANTE: Gera TODOS os chunks necessários (1 até N)
 */
function calculateChunks(durationSeconds: number): Array<{ start: number; end: number }> {
  const durationMinutes = Math.ceil(durationSeconds / 60);
  const chunkDurationMin = CHUNK_CONFIG.CHUNK_DURATION_MINUTES;
  const overlapMin = CHUNK_CONFIG.OVERLAP_SECONDS / 60; // Converter segundos para minutos

  const chunks: Array<{ start: number; end: number }> = [];
  let currentStartMin = 0;

  console.log(`[Transcription] Calculando chunks para ${durationMinutes} minutos de áudio`);
  console.log(`[Transcription] Duração de cada chunk: ${chunkDurationMin} min, overlap: ${overlapMin * 60}s`);

  while (currentStartMin < durationMinutes) {
    const currentEndMin = Math.min(currentStartMin + chunkDurationMin, durationMinutes);

    // Só adicionar chunk se tiver conteúdo significativo (pelo menos 30 segundos)
    if (currentEndMin - currentStartMin >= 0.5) {
      chunks.push({
        start: Math.round(currentStartMin * 10) / 10, // Arredondar para 1 casa decimal
        end: Math.round(currentEndMin * 10) / 10
      });
      console.log(`[Transcription] Chunk ${chunks.length} criado: ${currentStartMin.toFixed(1)}min - ${currentEndMin.toFixed(1)}min`);
    }

    // Próximo chunk começa com sobreposição (30 segundos = 0.5 min antes do fim)
    const nextStart = currentEndMin - overlapMin;

    // Se o próximo início cobriria menos de 1 minuto de conteúdo novo, parar
    if (nextStart >= durationMinutes - 0.5) {
      console.log(`[Transcription] Último chunk alcançado (próximo início: ${nextStart.toFixed(1)}min)`);
      break;
    }

    currentStartMin = nextStart;

    // Limite de segurança
    if (chunks.length >= CHUNK_CONFIG.MAX_CHUNKS) {
      console.warn(`[Transcription] Atingido limite máximo de chunks: ${CHUNK_CONFIG.MAX_CHUNKS}`);
      break;
    }
  }

  console.log(`[Transcription] ======================================`);
  console.log(`[Transcription] TOTAL: ${chunks.length} chunks calculados`);
  console.log(`[Transcription] Cobertura: ${chunks[0]?.start || 0}min até ${chunks[chunks.length - 1]?.end || 0}min`);
  console.log(`[Transcription] ======================================`);

  return chunks;
}

/**
 * Converte minutos decimais para formato legível (ex: 9.5 -> "9 minutos e 30 segundos")
 */
function formatMinutesReadable(minutes: number): string {
  const totalSeconds = Math.round(minutes * 60);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;

  if (secs === 0) return `${mins} minutos`;
  return `${mins} minutos e ${secs} segundos`;
}

/**
 * Gera o prompt de transcrição para um chunk específico
 * PROMPT SIMPLES E DIRETO - foco em transcrever TUDO
 */
function getChunkPrompt(chunkIndex: number, totalChunks: number, startMin: number, endMin: number): string {
  // Informação de trecho para áudios divididos
  let chunkInfo = '';
  if (totalChunks > 1) {
    const startSec = Math.round(startMin * 60);
    const endSec = Math.round(endMin * 60);
    chunkInfo = `Este é o trecho ${chunkIndex + 1} de ${totalChunks} (${startSec}s até ${endSec}s do áudio).
`;
  }

  // Prompt simples e direto
  return `Transcreva COMPLETAMENTE esta consulta médica em português brasileiro.

${chunkInfo}
FORMATO:
Médico: [fala do médico]
Paciente: [fala do paciente]

IMPORTANTE:
- Transcreva TODAS as falas, palavra por palavra
- Inclua interjeições (uhum, né, tá, ah, hm)
- Inclua hesitações e pausas naturais
- Não resuma nem omita nenhuma parte
- Diferencie claramente quem está falando

Transcrição completa:`;
}

/**
 * Configuração de retry específica para transcrição
 * Mais tolerante que o padrão pois transcrições são longas
 */
const TRANSCRIPTION_RETRY_CONFIG: Partial<RetryConfig> = {
  maxRetries: 4,
  baseDelayMs: 3000,
  maxDelayMs: 60000,
  timeoutMs: 600000, // 10 minutos por chunk
  fallbackModels: true,
};

/**
 * Transcreve um único chunk do áudio COM RETRY ROBUSTO
 * Usa executeWithRetry para fallback automático entre modelos
 */
async function transcribeChunk(
  uploadedFile: UploadedFile,
  chunkIndex: number,
  totalChunks: number,
  startMin: number,
  endMin: number
): Promise<ChunkResult> {
  if (!genAI) {
    throw new Error('API Key do Gemini não configurada');
  }

  console.log(`[Transcription] Chunk ${chunkIndex + 1}/${totalChunks}: ${formatTimeRange(startMin, endMin)}`);

  const prompt = getChunkPrompt(chunkIndex, totalChunks, startMin, endMin);
  const startTime = Date.now();

  // Usar sistema de retry com fallback entre modelos
  const retryResult = await executeWithRetry<{
    rawText: string;
    usage: any;
    finishReason: string | undefined;
  }>(async (modelName) => {
    console.log(`[Transcription] Usando modelo: ${modelName}`);

    const model = genAI!.getGenerativeModel({
      model: modelName,
      generationConfig: {
        temperature: 0.05,
        topP: 0.99,
        topK: 1,
        maxOutputTokens: 65536,
      },
    });

    const result = await model.generateContent([
      {
        fileData: {
          mimeType: uploadedFile.mimeType,
          fileUri: uploadedFile.uri,
        },
      },
      { text: prompt },
    ]);

    const response = result.response;
    const rawText = response.text();
    const finishReason = response.candidates?.[0]?.finishReason;

    // Se truncou, lança erro para tentar outro modelo
    if (finishReason === 'MAX_TOKENS') {
      console.warn(`[Transcription] Chunk ${chunkIndex + 1} truncado com ${modelName}`);
      throw new Error('Resposta truncada (MAX_TOKENS)');
    }

    // Se texto muito curto, pode ter dado erro (limite baixo para não rejeitar conteúdo válido)
    if (rawText.length < 20) {
      console.warn(`[Transcription] Chunk ${chunkIndex + 1} muito curto (${rawText.length} chars)`);
      throw new Error('Resposta muito curta, possível erro');
    }

    return {
      rawText,
      usage: response.usageMetadata,
      finishReason,
    };
  }, TRANSCRIPTION_RETRY_CONFIG);

  const elapsed = Math.round((Date.now() - startTime) / 1000);

  // Se falhou após todas as tentativas
  if (!retryResult.success || !retryResult.data) {
    console.error(`[Transcription] Chunk ${chunkIndex + 1} falhou após ${retryResult.attempts} tentativas`);
    return {
      chunkIndex,
      startMinute: startMin,
      endMinute: endMin,
      text: `[Erro na transcrição do trecho ${formatTimeRange(startMin, endMin)}: ${retryResult.lastError || 'erro desconhecido'}]`,
      tokensUsed: 0,
    };
  }

  const { rawText, usage, finishReason } = retryResult.data;

  // PRESERVAR conteúdo original - apenas limpeza mínima
  const text = rawText.trim();

  console.log(`[Transcription] Chunk ${chunkIndex + 1} concluído:`, {
    tempo: `${elapsed}s`,
    caracteres: text.length,
    tokensOut: usage?.candidatesTokenCount,
    finishReason,
    modelUsado: retryResult.modelUsed,
    tentativas: retryResult.attempts,
  });

  return {
    chunkIndex,
    startMinute: startMin,
    endMinute: endMin,
    text,
    tokensUsed: usage?.candidatesTokenCount,
  };
}

/**
 * Combina chunks na ordem correta
 * VERSÃO SIMPLIFICADA: Não remove conteúdo, apenas concatena
 */
function mergeChunkTranscriptions(chunks: (ChunkResult | null)[]): string {
  // Filtrar chunks válidos (não null)
  const validChunks = chunks.filter((c): c is ChunkResult => c !== null && c.text && c.text.length > 0);

  console.log(`[Merge] Chunks válidos: ${validChunks.length}/${chunks.length}`);

  if (validChunks.length === 0) return '';
  if (validChunks.length === 1) return validChunks[0].text;

  // Ordenar por índice para manter ordem lógica (1, 2, 3...)
  const sorted = [...validChunks].sort((a, b) => a.chunkIndex - b.chunkIndex);

  console.log(`[Merge] Ordem de merge:`);
  sorted.forEach((c, i) => {
    console.log(`  [${i + 1}] Chunk ${c.chunkIndex + 1} (${c.startMinute}min-${c.endMinute}min) = ${c.text.length} chars`);
  });

  // Simplesmente concatenar todos os chunks na ordem correta
  // NÃO remove sobreposições para preservar todo o conteúdo
  const merged = sorted.map(c => c.text.trim()).join('\n\n');

  console.log(`[Merge] Texto final: ${merged.length} caracteres`);
  console.log(`[Merge] Soma dos chunks: ${sorted.reduce((sum, c) => sum + c.text.length, 0)} caracteres`);

  return merged;
}

// ====================================================
// FUNÇÃO PRINCIPAL - TRANSCRIÇÃO COM CHUNKS PARALELOS
// ====================================================

/**
 * Limita concorrência de promises - VERSÃO ROBUSTA
 * Executa até `limit` promises ao mesmo tempo
 * Se um chunk falha, continua processando os outros
 * Retorna resultados na ordem correta (índice 0, 1, 2, 3...)
 */
async function promiseAllWithConcurrency<T>(
  tasks: (() => Promise<T>)[],
  limit: number,
  onTaskComplete?: (completed: number, total: number) => void
): Promise<T[]> {
  const results: (T | null)[] = new Array(tasks.length).fill(null);
  const errors: Map<number, Error> = new Map();
  let currentIndex = 0;
  let completedCount = 0;

  async function runNext(): Promise<void> {
    while (currentIndex < tasks.length) {
      const index = currentIndex++;

      try {
        console.log(`[Concurrency] Executando task ${index + 1}/${tasks.length}`);
        results[index] = await tasks[index]();
        console.log(`[Concurrency] Task ${index + 1} CONCLUÍDA`);
      } catch (error: any) {
        console.error(`[Concurrency] Task ${index + 1} FALHOU:`, error.message);
        errors.set(index, error);
        // NÃO propaga erro - continua processando outros chunks
      }

      completedCount++;
      onTaskComplete?.(completedCount, tasks.length);
    }
  }

  // Iniciar workers paralelos
  const numWorkers = Math.min(limit, tasks.length);
  console.log(`[Concurrency] Iniciando ${numWorkers} workers para ${tasks.length} tasks`);

  const workers = Array(numWorkers)
    .fill(null)
    .map(() => runNext());

  await Promise.all(workers);

  // Log de resumo
  console.log(`[Concurrency] Concluído: ${completedCount - errors.size}/${tasks.length} sucesso, ${errors.size} erros`);

  // Se todos falharam, lançar erro
  if (errors.size === tasks.length) {
    const firstError = errors.get(0) || new Error('Todos os chunks falharam');
    throw firstError;
  }

  // Retornar resultados (chunks que falharam terão valor null)
  return results as T[];
}

/**
 * Transcreve áudio usando Gemini File API
 * Sistema de chunks PARALELOS para áudios longos
 * - Processa múltiplos chunks ao mesmo tempo (com limite de concorrência)
 * - Mantém ordem lógica (1, 2, 3, 4...)
 * - Só baixa arquivo após TODOS os chunks completos
 */
export async function transcribeAudio(
  recordingId: string,
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<TranscriptionResult> {
  console.log('[Transcription] === INICIANDO (SISTEMA DE CHUNKS PARALELOS) ===');
  console.log('[Transcription] ID:', recordingId);

  let uploadedFile: UploadedFile | null = null;

  try {
    // 1. Buscar gravação
    onProgress?.({ stage: 'downloading', progress: 5, message: 'Buscando gravação...' });

    const { data: recording, error: recordingError } = await supabase
      .from('recordings')
      .select('*')
      .eq('id', recordingId)
      .single();

    if (recordingError || !recording) {
      throw new Error('Gravação não encontrada');
    }

    console.log('[Transcription] Gravacao:', recording.name);
    console.log('[Transcription] Duracao:', recording.duration_seconds, 'segundos');

    // 2. Download do áudio
    onProgress?.({ stage: 'downloading', progress: 10, message: 'Baixando áudio...' });

    const audioBlob = await downloadAudioFromStorage(recording.audio_file_path);

    // 3. Verificar API
    if (!genAI) {
      throw new Error('API Key do Gemini não configurada');
    }

    // 4. Upload para Gemini File API (uma única vez)
    onProgress?.({ stage: 'converting', progress: 15, message: 'Enviando para o Gemini...' });

    console.log('[Transcription] Fazendo upload para Gemini...');

    uploadedFile = await uploadAudioToGemini(
      audioBlob,
      `audio_${Date.now()}`,
      audioBlob.type || 'audio/webm',
      (p) => console.log(`[Transcription] Upload: ${p.message}`)
    );

    if (!uploadedFile) {
      throw new Error('Falha no upload para o Gemini');
    }

    console.log('[Transcription] Upload OK:', uploadedFile.uri);

    // 5. Calcular chunks baseado na duração
    const durationSeconds = recording.duration_seconds || 3600; // Default 1h se não souber
    const chunks = calculateChunks(durationSeconds);
    const totalChunks = chunks.length;

    console.log(`[Transcription] Áudio de ${Math.round(durationSeconds / 60)} minutos`);
    console.log(`[Transcription] Dividido em ${totalChunks} chunk(s)`);
    console.log(`[Transcription] Chunks detalhados:`);
    chunks.forEach((c, i) => {
      console.log(`  [Chunk ${i + 1}] ${c.start}min - ${c.end}min`);
    });

    // 6. Criar tasks para cada chunk (na ordem 1, 2, 3...)
    const startTime = Date.now();
    const CONCURRENCY_LIMIT = 2; // Máximo 2 chunks simultâneos para evitar rate limit

    console.log(`[Transcription] Iniciando transcrição paralela (concorrência: ${CONCURRENCY_LIMIT})...`);

    // Criar array de funções que serão executadas em paralelo
    const chunkTasks = chunks.map((chunk, i) => {
      return async (): Promise<ChunkResult> => {
        console.log(`[Transcription] Iniciando chunk ${i + 1}/${totalChunks} (${chunk.start}min - ${chunk.end}min)`);

        // Pequeno delay escalonado para não sobrecarregar API
        if (i > 0) {
          const staggerDelay = (i % CONCURRENCY_LIMIT) * 1000; // 0s, 1s, 0s, 1s...
          if (staggerDelay > 0) {
            await delay(staggerDelay);
          }
        }

        const result = await transcribeChunk(
          uploadedFile!,
          i,
          totalChunks,
          chunk.start,
          chunk.end
        );

        console.log(`[Transcription] Chunk ${i + 1}/${totalChunks} COMPLETO (${result.text.length} chars)`);
        return result;
      };
    });

    // Executar chunks em paralelo com limite de concorrência
    // Mantém a ordem lógica no array de resultados
    const chunkResults = await promiseAllWithConcurrency<ChunkResult>(
      chunkTasks,
      CONCURRENCY_LIMIT,
      (completed, total) => {
        const transcriptionProgress = 20 + Math.round((completed / total) * 60);
        onProgress?.({
          stage: 'transcribing',
          progress: transcriptionProgress,
          message: `Transcrevendo: ${completed}/${total} partes completas...`,
          currentChunk: completed,
          totalChunks: total,
        });
      }
    );

    const totalElapsed = Math.round((Date.now() - startTime) / 1000);
    const successfulChunks = chunkResults.filter((r): r is ChunkResult => r !== null);
    const failedChunks = chunkResults.filter(r => r === null).length;

    console.log(`[Transcription] === PROCESSAMENTO DE CHUNKS CONCLUÍDO ===`);
    console.log(`[Transcription] Tempo total: ${totalElapsed}s`);
    console.log(`[Transcription] Sucesso: ${successfulChunks.length}/${totalChunks} chunks`);
    if (failedChunks > 0) {
      console.warn(`[Transcription] FALHAS: ${failedChunks} chunks não foram transcritos`);
    }
    console.log(`[Transcription] Chunks na ordem:`);
    chunkResults.forEach((r, i) => {
      if (r) {
        console.log(`  [${i + 1}] Chunk ${r.chunkIndex + 1}: ${r.startMinute}min-${r.endMinute}min = ${r.text.length} chars ✓`);
      } else {
        console.log(`  [${i + 1}] Chunk ${i + 1}: FALHOU ✗`);
      }
    });

    // 7. Combinar resultados dos chunks
    onProgress?.({ stage: 'transcribing', progress: 80, message: 'Combinando transcrições...' });

    const mergedTranscription = mergeChunkTranscriptions(chunkResults);

    console.log('[Transcription] Transcrição combinada:', mergedTranscription.length, 'caracteres');

    const totalTokens = chunkResults
      .filter((c): c is ChunkResult => c !== null)
      .reduce((sum, c) => sum + (c.tokensUsed || 0), 0);
    console.log('[Transcription] Total tokens de saída:', totalTokens);

    // 8. Pós-processamento MÍNIMO - Preservar todo o conteúdo
    console.log('[Transcription] Iniciando pós-processamento mínimo...');
    console.log('[Transcription] Tamanho antes:', mergedTranscription.length, 'caracteres');

    let transcriptionText = mergedTranscription;

    // 8.1 Limpeza mínima de formatação apenas
    transcriptionText = removePromptLeakage(transcriptionText);  // Agora só remove Unicode especial
    transcriptionText = removeRepetitionLoops(transcriptionText); // Agora só remove loops EXTREMOS

    // 8.2 Limpeza básica de formatação
    transcriptionText = transcriptionText
      .replace(/\n{4,}/g, '\n\n\n')  // Máximo 3 quebras de linha
      .replace(/  +/g, ' ')          // Remover espaços duplos
      .trim();

    console.log('[Transcription] Tamanho após limpeza:', transcriptionText.length, 'caracteres');

    const percentRemoved = ((mergedTranscription.length - transcriptionText.length) / mergedTranscription.length * 100).toFixed(1);
    console.log(`[Transcription] Remoção: ${percentRemoved}% (deve ser < 5%)`);

    if (parseFloat(percentRemoved) > 10) {
      console.warn('[Transcription] AVISO: Mais de 10% do conteúdo foi removido - verificar funções de limpeza');
    }

    // 9. Deletar arquivo temporário do Gemini
    deleteFileFromGemini(uploadedFile.name).catch(() => {});
    uploadedFile = null;

    if (!transcriptionText || transcriptionText.length < 10) {
      throw new Error('Transcrição vazia');
    }

    // 10. Baixar TXT (SOMENTE após TODOS os chunks processados e combinados)
    console.log('[Transcription] ========================================');
    console.log('[Transcription] TODOS OS CHUNKS COMPLETOS E COMBINADOS');
    console.log('[Transcription] Iniciando download do arquivo final...');
    console.log('[Transcription] ========================================');
    downloadAsTxt(transcriptionText, recording.name);

    // 11. Salvar no Supabase
    onProgress?.({ stage: 'uploading', progress: 85, message: 'Salvando...' });

    const { transcriptionUrl, transcriptionFilePath } = await uploadTranscriptionToStorage(
      recording.user_id,
      recording.name,
      transcriptionText
    );

    // 12. Atualizar registro
    onProgress?.({ stage: 'saving', progress: 95, message: 'Finalizando...' });

    await supabase
      .from('recordings')
      .update({
        transcription_url: transcriptionUrl,
        transcription_text: transcriptionText,
        status: 'completed',
        error_message: null,
      })
      .eq('id', recordingId);

    onProgress?.({ stage: 'saving', progress: 100, message: 'Concluído!' });

    console.log('[Transcription] === SUCESSO ===');
    console.log('[Transcription] Chunks processados:', totalChunks);
    console.log('[Transcription] Caracteres finais:', transcriptionText.length);
    console.log('[Transcription] Tokens totais:', totalTokens);

    return {
      transcriptionText,
      transcriptionUrl,
      transcriptionFilePath,
      duration: recording.duration_seconds || undefined,
      chunksProcessed: totalChunks,
    };

  } catch (error: any) {
    console.error('[Transcription] ERRO:', error.message);

    // Limpar arquivo do Gemini em caso de erro
    if (uploadedFile) {
      deleteFileFromGemini(uploadedFile.name).catch(() => {});
    }

    await supabase
      .from('recordings')
      .update({
        status: 'failed',
        error_message: error.message,
      })
      .eq('id', recordingId)
      .catch(() => {});

    throw error;
  }
}

/**
 * Download de transcrição do Storage
 */
export async function downloadTranscription(transcriptionFilePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('transcriptions')
    .download(transcriptionFilePath);

  if (error) throw new Error('Erro ao baixar transcrição');

  return await data.text();
}

/**
 * Obter URL pública de transcrição
 */
export function getTranscriptionPublicUrl(transcriptionFilePath: string): string {
  const { data } = supabase.storage
    .from('transcriptions')
    .getPublicUrl(transcriptionFilePath);

  return data.publicUrl;
}
