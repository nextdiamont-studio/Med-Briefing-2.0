// Storage Service - Upload e gerenciamento de arquivos no Supabase Storage
// VERSÃO 11.0 - Upload DIRETO para Supabase (sem limite de 50MB)
//
// MUDANÇAS:
// - Limite aumentado para 100GB
// - Suporte a audio/mp4 (Safari/iOS)
// - Validação flexível de MIME types
// - Extensão automática baseada no tipo
// - Upload direto do cliente para Supabase (não passa pelo backend)
//
import { supabase } from './supabase';

// ====================================================
// CONSTANTES
// ====================================================

const STORAGE_BUCKETS = {
  RECORDINGS: 'recordings',
  TRANSCRIPTIONS: 'transcriptions',
} as const;

const MAX_FILE_SIZE = {
  AUDIO: 107374182400, // 100GB - limite configurado no Supabase (suporta gravacoes longas 3+ horas)
  TRANSCRIPTION: 107374182400, // 100GB - limite configurado no Supabase
} as const;

const ALLOWED_AUDIO_TYPES = [
  'audio/webm',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
  'audio/mp4',      // Safari/iOS grava neste formato
  'audio/x-m4a',    // Alternativa M4A
  'audio/aac',      // AAC puro
  'audio/flac',     // FLAC lossless
  'audio/x-wav',    // Alternativa WAV
  'audio/wave',     // Alternativa WAV
  'video/mp4',      // Alguns navegadores reportam como video/mp4
  'video/webm',     // WebM pode ser detectado como video mesmo sendo só áudio
  '',               // Alguns blobs não têm tipo definido
];

/**
 * Normaliza o MIME type para um formato aceito pelo Supabase Storage
 * Converte tipos de vídeo para equivalentes de áudio
 */
function normalizeAudioMimeType(mimeType: string | undefined): string {
  if (!mimeType) return 'audio/webm';

  const type = mimeType.toLowerCase();

  // Mapeamento de tipos de vídeo para áudio
  const mimeTypeMap: Record<string, string> = {
    'video/webm': 'audio/webm',
    'video/mp4': 'audio/mp4',
    'video/ogg': 'audio/ogg',
    'audio/x-wav': 'audio/wav',
    'audio/wave': 'audio/wav',
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
  };

  // Se tiver mapeamento, usa o mapeado
  if (mimeTypeMap[type]) {
    console.log(`[Storage] Normalizing MIME type: ${type} -> ${mimeTypeMap[type]}`);
    return mimeTypeMap[type];
  }

  // Se já é um tipo de áudio válido, retorna como está
  if (type.startsWith('audio/')) {
    return type;
  }

  // Fallback para audio/webm
  console.log(`[Storage] Unknown MIME type "${type}", using fallback: audio/webm`);
  return 'audio/webm';
}

// Configuração de retry
const RETRY_CONFIG = {
  maxRetries: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
} as const;

// ====================================================
// TIPOS
// ====================================================

export interface UploadResult {
  audioUrl: string;
  filePath: string;
  fileSize: number;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface UploadOptions {
  onProgress?: (progress: UploadProgress) => void;
  onRetry?: (attempt: number, error: Error) => void;
  maxRetries?: number;
}

// ====================================================
// UTILIDADES DE RETRY
// ====================================================

/**
 * Sleep com Promise
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Calcula delay com backoff exponencial
 */
function calculateBackoffDelay(attempt: number): number {
  const delay = RETRY_CONFIG.initialDelayMs * Math.pow(RETRY_CONFIG.backoffMultiplier, attempt);
  return Math.min(delay, RETRY_CONFIG.maxDelayMs);
}

/**
 * Executa uma função com retry e backoff exponencial
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  options: {
    maxRetries?: number;
    onRetry?: (attempt: number, error: Error) => void;
  } = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? RETRY_CONFIG.maxRetries;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < maxRetries) {
        const delay = calculateBackoffDelay(attempt);
        console.log(`[Storage] Tentativa ${attempt + 1}/${maxRetries + 1} falhou. Retry em ${delay}ms...`);
        options.onRetry?.(attempt + 1, lastError);
        await sleep(delay);
      }
    }
  }

  throw lastError;
}

// ====================================================
// VALIDAÇÕES
// ====================================================

/**
 * Valida se o arquivo de áudio está dentro dos limites permitidos
 * VERSÃO 11.0 - Validação flexível para aceitar todos os formatos de áudio
 */
function validateAudioFile(audioBlob: Blob): void {
  // Validar tamanho (100GB)
  if (audioBlob.size > MAX_FILE_SIZE.AUDIO) {
    const maxSizeGB = (MAX_FILE_SIZE.AUDIO / 1024 / 1024 / 1024).toFixed(0);
    const fileSizeMB = (audioBlob.size / 1024 / 1024).toFixed(2);
    throw new Error(
      `Arquivo muito grande (${fileSizeMB}MB). Tamanho máximo: ${maxSizeGB}GB`
    );
  }

  // Validar se não está vazio
  if (audioBlob.size === 0) {
    throw new Error('Arquivo de áudio vazio');
  }

  // Validar tipo MIME - FLEXÍVEL
  // Se o tipo estiver vazio ou undefined, aceita (alguns navegadores não definem)
  // Se começar com "audio/" ou "video/", aceita
  const mimeType = audioBlob.type || '';
  const isAudioOrVideo = mimeType.startsWith('audio/') || mimeType.startsWith('video/');
  const isInAllowedList = ALLOWED_AUDIO_TYPES.includes(mimeType);
  const isEmpty = mimeType === '';

  if (!isAudioOrVideo && !isInAllowedList && !isEmpty) {
    console.warn(`[Storage] Tipo MIME não reconhecido: ${mimeType}, tentando upload mesmo assim...`);
    // NÃO lança erro - tenta o upload de qualquer forma
  }

  console.log(`[Storage] Validação OK: ${(audioBlob.size / 1024 / 1024).toFixed(2)}MB, tipo: ${mimeType || 'não definido'}`);
}

/**
 * Sanitiza o nome do arquivo removendo caracteres especiais
 */
function sanitizeFileName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100); // Limitar tamanho do nome
}

/**
 * Determina a extensão do arquivo baseado no MIME type
 */
function getExtensionFromMimeType(mimeType: string): string {
  const mimeToExt: Record<string, string> = {
    'audio/webm': 'webm',
    'audio/wav': 'wav',
    'audio/mp3': 'mp3',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg',
    'audio/mp4': 'm4a',
    'audio/x-m4a': 'm4a',
    'audio/aac': 'aac',
    'video/mp4': 'mp4',
    'application/octet-stream': 'webm', // fallback
  };

  return mimeToExt[mimeType] || 'webm';
}

/**
 * Gera um nome de arquivo único com timestamp
 */
function generateFileName(userId: string, recordingName: string, mimeType: string = ''): string {
  const sanitizedName = sanitizeFileName(recordingName);
  const timestamp = Date.now();
  const extension = getExtensionFromMimeType(mimeType);
  return `${userId}/${timestamp}-${sanitizedName}.${extension}`;
}

// ====================================================
// FUNÇÕES DE UPLOAD
// ====================================================

/**
 * Upload de gravação de áudio para o Supabase Storage
 * COM retry automático e backoff exponencial
 *
 * @param userId - ID do usuário
 * @param recordingName - Nome da gravação
 * @param audioBlob - Blob do áudio
 * @param options - Opções de upload (onProgress, onRetry, maxRetries)
 * @returns URL pública, caminho do arquivo e tamanho
 */
export async function uploadRecording(
  userId: string,
  recordingName: string,
  audioBlob: Blob,
  options: UploadOptions = {}
): Promise<UploadResult> {
  console.log('[Storage] Starting upload process...');
  console.log('[Storage] User ID:', userId);
  console.log('[Storage] Recording name:', recordingName);
  console.log('[Storage] File size:', (audioBlob.size / 1024 / 1024).toFixed(2), 'MB');
  console.log('[Storage] File type:', audioBlob.type);

  // 1. Validar arquivo
  validateAudioFile(audioBlob);

  // 2. Determinar contentType (normalizar para tipo de áudio aceito pelo Supabase)
  const contentType = normalizeAudioMimeType(audioBlob.type);
  console.log('[Storage] Normalized content type:', contentType);

  // 3. Criar novo Blob com o MIME type correto (força o tipo de áudio)
  // Isso é necessário porque o Supabase valida o tipo interno do Blob
  const normalizedBlob = new Blob([audioBlob], { type: contentType });
  console.log('[Storage] New blob type:', normalizedBlob.type);

  // 4. Gerar nome único do arquivo com extensão correta
  const fileName = generateFileName(userId, recordingName, contentType);
  console.log('[Storage] Generated file name:', fileName);

  // 5. Upload para Supabase Storage COM RETRY
  const result = await withRetry(
    async () => {
      const { data, error } = await supabase.storage
        .from(STORAGE_BUCKETS.RECORDINGS)
        .upload(fileName, normalizedBlob, {
          contentType: contentType,
          upsert: true, // Permite sobrescrever em caso de retry
          cacheControl: '3600',
        });

      if (error) {
        console.error('[Storage] Upload error:', error);
        throw new Error(`Falha no upload: ${error.message}`);
      }

      return data;
    },
    {
      maxRetries: options.maxRetries ?? RETRY_CONFIG.maxRetries,
      onRetry: options.onRetry,
    }
  );

  console.log('[Storage] Upload successful:', result.path);

  // 4. Gerar URL pública
  const { data: { publicUrl } } = supabase.storage
    .from(STORAGE_BUCKETS.RECORDINGS)
    .getPublicUrl(fileName);

  console.log('[Storage] Public URL:', publicUrl);

  return {
    audioUrl: publicUrl,
    filePath: fileName,
    fileSize: audioBlob.size,
  };
}

/**
 * Upload de gravação de consulta (wrapper para uploadRecording)
 * COM retry automático e backoff exponencial
 * Mantém compatibilidade com código existente
 */
export async function uploadConsultationRecording(
  userId: string,
  patientName: string,
  audioBlob: Blob,
  options: UploadOptions = {}
): Promise<UploadResult> {
  const recordingName = `consulta_${patientName}`;
  return uploadRecording(userId, recordingName, audioBlob, options);
}

/**
 * Download de arquivo de transcrição
 * @param filePath - Caminho do arquivo no storage
 * @returns Conteúdo do arquivo
 */
export async function downloadTranscription(filePath: string): Promise<string> {
  try {
    const { data, error } = await supabase.storage
      .from('transcriptions')
      .download(filePath);

    if (error) throw error;

    const text = await data.text();
    return text;
  } catch (error) {
    console.error('[Storage] Error downloading transcription:', error);
    throw new Error('Falha ao baixar transcrição');
  }
}

/**
 * Deletar gravação e transcrição associada
 * @param audioFilePath - Caminho do áudio
 * @param transcriptionFilePath - Caminho da transcrição (opcional)
 */
export async function deleteRecording(
  audioFilePath: string,
  transcriptionFilePath?: string
): Promise<void> {
  try {
    // Deletar áudio
    const { error: audioError } = await supabase.storage
      .from('recordings')
      .remove([audioFilePath]);

    if (audioError) {
      console.error('[Storage] Error deleting audio:', audioError);
    }

    // Deletar transcrição se existir
    if (transcriptionFilePath) {
      const { error: transcriptionError } = await supabase.storage
        .from('transcriptions')
        .remove([transcriptionFilePath]);

      if (transcriptionError) {
        console.error('[Storage] Error deleting transcription:', transcriptionError);
      }
    }

    console.log('[Storage] Files deleted successfully');
  } catch (error) {
    console.error('[Storage] Error in deleteRecording:', error);
    throw error;
  }
}

/**
 * Obter URL de download de transcrição
 * @param filePath - Caminho do arquivo
 * @returns URL para download
 */
export function getTranscriptionDownloadUrl(filePath: string): string {
  const { data } = supabase.storage
    .from('transcriptions')
    .getPublicUrl(filePath);

  return data.publicUrl;
}

// ====================================================
// CHUNKS DE GRAVAÇÃO — Upload em streaming durante gravação longa
// ====================================================

const RECORDINGS_CHUNKS_BUCKET = 'recordings-chunks';

export interface UploadChunkResult {
  path: string;
  size: number;
}

/**
 * Faz upload de um chunk individual de áudio para o bucket de chunks temporários.
 * Path: <userId>/<sessionId>/chunk_<NNNNN>.<ext>
 * Usado pela fila de upload streaming do useScalableRecorder.
 */
export async function uploadChunk(
  userId: string,
  sessionId: string,
  chunkIndex: number,
  blob: Blob,
  mimeType: string
): Promise<UploadChunkResult> {
  if (!userId) throw new Error('userId obrigatório');
  if (!sessionId) throw new Error('sessionId obrigatório');
  if (chunkIndex < 0) throw new Error('chunkIndex inválido');
  if (!blob || blob.size === 0) throw new Error('blob vazio');

  const normalizedMime = normalizeAudioMimeType(mimeType);
  const ext = normalizedMime.includes('mp4') ? 'mp4'
    : normalizedMime.includes('ogg') ? 'ogg'
    : normalizedMime.includes('wav') ? 'wav'
    : 'webm';

  const paddedIndex = String(chunkIndex).padStart(5, '0');
  const path = `${userId}/${sessionId}/chunk_${paddedIndex}.${ext}`;

  const { error } = await supabase.storage
    .from(RECORDINGS_CHUNKS_BUCKET)
    .upload(path, blob, {
      contentType: normalizedMime,
      upsert: true,
      cacheControl: '3600',
    });

  if (error) {
    throw new Error(`Upload chunk falhou: ${error.message}`);
  }

  return { path, size: blob.size };
}

/**
 * Lista chunks de uma sessão (usado pela edge function finalize-recording
 * e pelo hook de recovery).
 */
export async function listSessionChunks(
  userId: string,
  sessionId: string
): Promise<Array<{ name: string; size?: number }>> {
  const { data, error } = await supabase.storage
    .from(RECORDINGS_CHUNKS_BUCKET)
    .list(`${userId}/${sessionId}`, {
      sortBy: { column: 'name', order: 'asc' },
    });
  if (error) throw error;
  return data || [];
}

/**
 * Remove todos os chunks de uma sessão (cleanup após finalize ou descarte manual).
 */
export async function removeSessionChunks(
  userId: string,
  sessionId: string
): Promise<void> {
  const chunks = await listSessionChunks(userId, sessionId);
  if (chunks.length === 0) return;
  const paths = chunks.map(c => `${userId}/${sessionId}/${c.name}`);
  const { error } = await supabase.storage
    .from(RECORDINGS_CHUNKS_BUCKET)
    .remove(paths);
  if (error) throw error;
}
