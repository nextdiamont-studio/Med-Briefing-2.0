/**
 * Serviço de Transcrição via Backend Python
 * ==========================================
 * Envia URL do áudio (Supabase) para backend Python local/Render
 *
 * FLUXO:
 * 1. Áudio já está no Supabase Storage (upload feito anteriormente)
 * 2. Frontend envia URL do áudio + recording_id para o backend
 * 3. Backend baixa, processa e retorna transcrição
 * 4. Frontend faz polling para pegar resultado
 */

// URL do backend - Render em produção
const BACKEND_URL = import.meta.env.VITE_TRANSCRIPTION_BACKEND_URL
  || 'https://med-briefing-api.onrender.com';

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

export interface TranscriptionProgress {
  stage: 'uploading' | 'processing' | 'completed' | 'failed';
  progress: number;
  message: string;
  currentChunk?: number;
  totalChunks?: number;
}

// ============================================
// FUNÇÕES PRINCIPAIS
// ============================================

/**
 * Verifica se o backend está disponível
 */
export async function checkBackendHealth(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(`${BACKEND_URL}/health`, {
      method: 'GET',
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      console.log('[Backend] Health check OK:', data);
      return true;
    }

    return false;
  } catch (error) {
    console.warn('[Backend] Health check falhou:', error);
    return false;
  }
}

/**
 * Inicia transcrição enviando URL do áudio
 */
export async function startTranscription(request: TranscriptionRequest): Promise<string> {
  console.log('[Backend] Iniciando transcrição:', request.recordingId);
  console.log('[Backend] URL do backend:', BACKEND_URL);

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
    const error = await response.json().catch(() => ({ detail: 'Erro desconhecido' }));
    throw new Error(error.detail || `Erro HTTP ${response.status}`);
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
    throw new Error(`Erro ao verificar status: HTTP ${response.status}`);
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
 */
export async function transcribeFromSupabase(
  audioUrl: string,
  recordingId: string,
  options?: {
    patientName?: string;
    durationSeconds?: number;
  },
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<string> {
  console.log('[Backend] ========================================');
  console.log('[Backend] INICIANDO TRANSCRIÇÃO VIA BACKEND');
  console.log('[Backend] ========================================');
  console.log('[Backend] Recording ID:', recordingId);
  console.log('[Backend] Audio URL:', audioUrl.substring(0, 80) + '...');

  // 1. Iniciar transcrição
  onProgress?.({
    stage: 'uploading',
    progress: 5,
    message: 'Enviando para o servidor...',
  });

  const jobId = await startTranscription({
    audioUrl,
    recordingId,
    patientName: options?.patientName,
    durationSeconds: options?.durationSeconds,
  });

  console.log('[Backend] Job ID:', jobId);

  // 2. Polling até completar
  const pollInterval = 3000; // 3 segundos
  const maxPolls = 600; // ~30 minutos

  for (let i = 0; i < maxPolls; i++) {
    await new Promise(resolve => setTimeout(resolve, pollInterval));

    try {
      const status = await getTranscriptionStatus(jobId);

      // Callback de progresso
      onProgress?.({
        stage: status.status === 'completed' ? 'completed' :
               status.status === 'failed' ? 'failed' : 'processing',
        progress: status.progress,
        message: status.message,
        currentChunk: status.chunksProcessed,
        totalChunks: status.totalChunks,
      });

      // Log detalhado
      if (status.chunksProcessed && status.totalChunks) {
        console.log(`[Backend] Chunk ${status.chunksProcessed}/${status.totalChunks} - ${status.progress}%`);
      }

      // Verificar status final
      if (status.status === 'completed') {
        console.log('[Backend] ========================================');
        console.log('[Backend] TRANSCRIÇÃO CONCLUÍDA!');
        console.log('[Backend] Caracteres:', status.transcription?.length || 0);
        console.log('[Backend] ========================================');
        return status.transcription || '';
      }

      if (status.status === 'failed') {
        console.error('[Backend] FALHOU:', status.error);
        throw new Error(status.error || 'Transcrição falhou no servidor');
      }

    } catch (error: any) {
      // Se for erro de rede, continuar tentando
      if (error.message?.includes('fetch') || error.message?.includes('network') || error.name === 'TypeError') {
        console.warn('[Backend] Erro de rede, tentando novamente em 5s...');
        await new Promise(resolve => setTimeout(resolve, 2000));
        continue;
      }
      throw error;
    }
  }

  throw new Error('Timeout: transcrição demorou mais de 30 minutos');
}

/**
 * Verifica se deve usar o backend (se está configurado e disponível)
 */
export function isBackendConfigured(): boolean {
  return !!BACKEND_URL;
}

/**
 * Retorna a URL do backend configurada
 */
export function getBackendUrl(): string {
  return BACKEND_URL;
}

// ============================================
// EXPORT
// ============================================

export default {
  startTranscription,
  getTranscriptionStatus,
  transcribeFromSupabase,
  checkBackendHealth,
  isBackendConfigured,
  getBackendUrl,
  BACKEND_URL,
};
