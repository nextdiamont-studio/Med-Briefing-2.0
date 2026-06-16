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

// ============================================
// CONFIGURAÇÃO DE BACKENDS (com failover)
// ============================================
// Lista de URLs de backend. Se o primeiro falhar ao CRIAR o job
// (Render dormindo, 5xx, timeout, rede), o próximo é tentado.
//
// Configuração via env (qualquer uma das duas):
//   VITE_TRANSCRIPTION_BACKEND_URLS="https://a.onrender.com,https://b.onrender.com"
//   VITE_TRANSCRIPTION_BACKEND_URL="https://a.onrender.com"  (legado, 1 URL)
//
// IMPORTANTE: o failover só ocorre na CRIAÇÃO do job. Como os jobs ficam
// em memória em cada instância do Render, o polling de status SEMPRE usa
// a mesma URL que criou o job (não dá para trocar no meio).

function parseBackendUrls(): string[] {
  const multi = import.meta.env.VITE_TRANSCRIPTION_BACKEND_URLS as string | undefined;
  if (multi && multi.trim()) {
    return multi.split(',').map((s) => s.trim()).filter(Boolean);
  }

  const single = import.meta.env.VITE_TRANSCRIPTION_BACKEND_URL as string | undefined;
  if (single && single.trim()) {
    return [single.trim()];
  }

  // Padrão: os dois Render fornecidos (primário + fallback)
  return [
    'https://med-briefing-api-2-0.onrender.com',
    'https://med-briefing-api-2-0-5aat.onrender.com',
  ];
}

const BACKEND_URLS = parseBackendUrls();

// URL primária (compatibilidade com código existente)
const BACKEND_URL = BACKEND_URLS[0];

// Timeout para a tentativa de CRIAÇÃO do job em cada backend.
// Generoso para não confundir cold start do Render free tier com falha.
const START_TIMEOUT_MS = 90000;

console.log(`[Backend] ${BACKEND_URLS.length} backend(s) configurado(s):`, BACKEND_URLS);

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
 * Verifica se ALGUM backend está disponível.
 * Testa as URLs em ordem e retorna true assim que uma responder OK.
 */
export async function checkBackendHealth(): Promise<boolean> {
  for (let i = 0; i < BACKEND_URLS.length; i++) {
    const url = BACKEND_URLS[i];
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      const response = await fetch(`${url}/health`, {
        method: 'GET',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        console.log(`[Backend] Health check OK (#${i + 1}/${BACKEND_URLS.length}) em ${url}:`, data);
        return true;
      }

      console.warn(`[Backend] Health check #${i + 1} respondeu HTTP ${response.status} (${url})`);
    } catch (error) {
      console.warn(`[Backend] Health check #${i + 1} falhou (${url}):`, error);
    }
  }

  console.warn('[Backend] Nenhum backend respondeu ao health check');
  return false;
}

/**
 * "Acorda" todos os backends em paralelo (cold start do Render free tier).
 * Usa timeout longo para absorver o tempo de boot (~30-60s no free tier).
 * Best-effort: retorna true se ALGUM respondeu OK, mas não é obrigatório
 * para prosseguir (o startTranscription tem timeout próprio de 90s).
 */
export async function wakeBackends(timeoutMs: number = 120000): Promise<boolean> {
  console.log(
    `[Backend] Acordando ${BACKEND_URLS.length} backend(s) (cold start do Render pode levar ~30-60s)...`
  );

  const results = await Promise.all(
    BACKEND_URLS.map(async (url, i) => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const resp = await fetch(`${url}/health`, { method: 'GET', signal: controller.signal });
        clearTimeout(timeoutId);
        if (resp.ok) {
          console.log(`[Backend] Backend #${i + 1} ACORDADO (${url})`);
          return true;
        }
        console.warn(`[Backend] Backend #${i + 1} respondeu HTTP ${resp.status} (${url})`);
        return false;
      } catch (error: any) {
        clearTimeout(timeoutId);
        console.warn(
          `[Backend] Backend #${i + 1} não acordou em ${timeoutMs / 1000}s (${url}):`,
          error?.message || error
        );
        return false;
      }
    })
  );

  return results.some(Boolean);
}

/**
 * Submete a transcrição para UMA URL específica e retorna o job_id.
 * Lança em caso de erro (rede, timeout, HTTP não-OK).
 */
async function submitTranscribe(backendUrl: string, request: TranscriptionRequest): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), START_TIMEOUT_MS);

  try {
    const response = await fetch(`${backendUrl}/transcribe`, {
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
      signal: controller.signal,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Erro desconhecido' }));
      throw new Error(error.detail || `Erro HTTP ${response.status}`);
    }

    const data = await response.json();
    return data.job_id;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Inicia transcrição com failover entre backends.
 * Tenta cada URL em ordem; a primeira que criar o job vence.
 * Retorna o jobId E a backendUrl vencedora — o polling DEVE usar essa mesma URL.
 */
export async function startTranscription(
  request: TranscriptionRequest
): Promise<{ jobId: string; backendUrl: string }> {
  console.log('[Backend] Iniciando transcrição:', request.recordingId);

  let lastError: unknown = null;

  for (let i = 0; i < BACKEND_URLS.length; i++) {
    const backendUrl = BACKEND_URLS[i];
    try {
      console.log(`[Backend] Tentando backend #${i + 1}/${BACKEND_URLS.length}: ${backendUrl}`);
      const jobId = await submitTranscribe(backendUrl, request);
      console.log(`[Backend] Job criado no backend #${i + 1} (${backendUrl}):`, jobId);
      return { jobId, backendUrl };
    } catch (error: any) {
      lastError = error;
      console.warn(
        `[Backend] Backend #${i + 1} falhou (${backendUrl}):`,
        error?.message || error
      );
    }
  }

  throw new Error(
    `Todos os ${BACKEND_URLS.length} backend(s) de transcrição falharam. ` +
      `Último erro: ${(lastError as any)?.message || lastError}`
  );
}

/**
 * Verifica status da transcrição.
 * `backendUrl` deve ser a MESMA URL que criou o job (os jobs ficam em
 * memória em cada instância do Render). Default: backend primário.
 */
export async function getTranscriptionStatus(
  jobId: string,
  backendUrl: string = BACKEND_URL
): Promise<TranscriptionJob> {
  const response = await fetch(`${backendUrl}/status/${jobId}`);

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

  const { jobId, backendUrl } = await startTranscription({
    audioUrl,
    recordingId,
    patientName: options?.patientName,
    durationSeconds: options?.durationSeconds,
  });

  console.log('[Backend] Job ID:', jobId, '| Backend:', backendUrl);

  // 2. Polling até completar
  const pollInterval = 3000; // 3 segundos
  const maxPolls = 600; // ~30 minutos

  for (let i = 0; i < maxPolls; i++) {
    await new Promise(resolve => setTimeout(resolve, pollInterval));

    try {
      const status = await getTranscriptionStatus(jobId, backendUrl);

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
 * Verifica se deve usar o backend (se há pelo menos uma URL configurada)
 */
export function isBackendConfigured(): boolean {
  return BACKEND_URLS.length > 0;
}

/**
 * Retorna a URL do backend primário
 */
export function getBackendUrl(): string {
  return BACKEND_URL;
}

/**
 * Retorna todas as URLs de backend configuradas (primário + fallbacks)
 */
export function getBackendUrls(): string[] {
  return [...BACKEND_URLS];
}

// ============================================
// EXPORT
// ============================================

export default {
  startTranscription,
  getTranscriptionStatus,
  transcribeFromSupabase,
  checkBackendHealth,
  wakeBackends,
  isBackendConfigured,
  getBackendUrl,
  getBackendUrls,
  BACKEND_URL,
  BACKEND_URLS,
};
