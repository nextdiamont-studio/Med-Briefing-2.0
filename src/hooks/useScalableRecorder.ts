/**
 * useScalableRecorder.ts
 *
 * Hook de gravação de áudio ESCALÁVEL para gravações longas (3+ horas).
 * VERSÃO 10.1 - SEM conversão WAV (mais eficiente)
 *
 * ============================================================================
 * ARQUITETURA DE ESCALA + RESILIÊNCIA
 * ============================================================================
 *
 * Problema original:
 * - Chunks acumulam na RAM (3h = ~345MB)
 * - Conversão WAV carrega tudo de uma vez (~1GB+) - ESTOURO DE MEMÓRIA
 * - Navegador trava ou crasha
 *
 * Solução:
 * - A cada 10 minutos, faz "flush" dos chunks para IndexedDB
 * - Limpa chunks da memória RAM após cada flush
 * - No final, concatena todos os super chunks do IndexedDB
 * - MANTÉM formato WebM/Opus original (SEM conversão WAV)
 * - Download local disponível como fallback
 *
 * Benefícios:
 * - Memória RAM constante (~50MB max, independente da duração)
 * - Suporta gravações de qualquer duração (testado com 3h+)
 * - Recuperação de crash (dados persistidos em IndexedDB)
 * - Arquivos menores (WebM ~28MB/hora vs WAV ~115MB/hora)
 * - Processamento final instantâneo (apenas concatenação)
 *
 * Mantém compatibilidade com:
 * - iOS Safari com manifest.json display: "minimal-ui"
 * - Background recording
 * - PWA instalado
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  audioChunkStorage,
  FLUSH_INTERVAL_SECONDS,
  type StoredChunk
} from '../lib/audio-chunk-storage';
import { AudioUploadQueue } from '../lib/audio-upload-queue';
import { uploadChunk } from '../lib/storage-service';
import { finalizeRecording } from '../lib/finalize-recording-service';
import { createInitialRecording, updateRecordingProgress, deleteInitialRecording } from '../lib/recordings-service';
import { useBackgroundRecording } from './useBackgroundRecording';

// ============================================================================
// TIPOS
// ============================================================================

interface RecordingResult {
  blob: Blob;
  duration: number;
  /** Preenchido quando streaming + finalize-recording foram executados com sucesso.
   *  Indica ao caller que o upload já foi feito server-side e não precisa repetir. */
  finalRecordingId?: string;
  /** Path do arquivo .ogg final no Storage (quando finalRecordingId presente). */
  finalAudioPath?: string;
}

interface UseScalableRecorderOptions {
  /** Callback chamado quando há erro */
  onError?: (error: Error) => void;
  /** Callback chamado após cada flush para IndexedDB */
  onFlush?: (chunkIndex: number, totalDuration: number) => void;
  /** Intervalo de flush em segundos (padrão: 600 = 10 min) */
  flushIntervalSeconds?: number;
  /**
   * Se fornecido, ativa upload em streaming durante a gravação.
   * Cada flush para o IndexedDB também enfileira upload para Supabase Storage.
   * Sem userId, comportamento legado (IndexedDB only). 100% compatível.
   */
  userId?: string;
  /** Concorrência da fila de upload (default 2). */
  uploadConcurrency?: number;
  /** Callback após upload bem-sucedido de um chunk. */
  onChunkUploaded?: (chunkIndex: number) => void;
  /** Callback após falha permanente de upload de um chunk. */
  onChunkUploadFailed?: (chunkIndex: number, error: Error) => void;
  /** Nome do paciente para o registro final (usado pelo finalize-recording). */
  patientName?: string;
  /**
   * Se true E userId presente, chama edge function `finalize-recording` no stop
   * para concatenar chunks em .ogg Opus padronizado. Default: true quando userId presente.
   */
  finalizeOnStop?: boolean;
  /**
   * Se fornecido, esta gravação é um TRECHO RETOMADO da gravação principal
   * indicada. A linha inicial nasce já vinculada (parent_recording_id).
   */
  parentRecordingId?: string | null;
}

interface UseScalableRecorderReturn {
  /** Inicia a gravação */
  startRecording: () => Promise<boolean>;
  /** Para a gravação e retorna o blob de áudio com duração */
  stopRecording: () => Promise<RecordingResult | null>;
  /** Pausa a gravação */
  pauseRecording: () => void;
  /** Retoma a gravação pausada */
  resumeRecording: () => void;
  /** Descarta a gravação atual */
  discardRecording: () => void;
  /** Baixa o áudio localmente (fallback) - suporta arquivos de qualquer tamanho */
  downloadLocally: (blob: Blob, patientName?: string) => Promise<void>;
  /** Indica se está gravando */
  isRecording: boolean;
  /** Indica se está pausado */
  isPaused: boolean;
  /** Indica se está processando (flush ou conversão final) */
  isProcessing: boolean;
  /** Duração atual em segundos */
  duration: number;
  /** Erro atual (se houver) */
  error: string | null;
  /** ID da sessão atual */
  sessionId: string | null;
  /** Número de chunks já salvos em IndexedDB */
  savedChunks: number;
  /** Alias para compatibilidade */
  recordingTime: number;
  /** Chunks com upload streaming pendente na fila (0 se streaming inativo) */
  pendingUploads: number;
}

// ============================================================================
// UTILIDADES
// ============================================================================

const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

const isSafari = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium');
};

const isRunningAsPWA = (): boolean => {
  if ((window.navigator as any).standalone === true) {
    return true;
  }
  if (window.matchMedia('(display-mode: minimal-ui)').matches ||
      window.matchMedia('(display-mode: standalone)').matches) {
    return true;
  }
  return false;
};

// ============================================================================
// PERSISTÊNCIA DE SESSÃO ATIVA (sobrevive a reflash/reload do PWA)
// ============================================================================

/** Chave no localStorage que marca uma gravação em andamento. */
export const ACTIVE_RECORDING_KEY = 'med-briefing:active-recording';

export interface ActiveRecordingMarker {
  sessionId: string;
  patientName?: string;
  startedAt: number;
  userId?: string;
}

/** Marca no localStorage que há uma gravação ativa (para detecção pós-reflash). */
function markActiveRecording(marker: ActiveRecordingMarker): void {
  try {
    localStorage.setItem(ACTIVE_RECORDING_KEY, JSON.stringify(marker));
  } catch {
    /* localStorage indisponível — não é crítico */
  }
}

/** Remove o marcador de gravação ativa (chamado ao parar/descartar com sucesso). */
function clearActiveRecording(): void {
  try {
    localStorage.removeItem(ACTIVE_RECORDING_KEY);
  } catch {
    /* ignore */
  }
}

/** Lê o marcador de gravação ativa, se existir (usado pela recuperação). */
export function readActiveRecording(): ActiveRecordingMarker | null {
  try {
    const raw = localStorage.getItem(ACTIVE_RECORDING_KEY);
    return raw ? (JSON.parse(raw) as ActiveRecordingMarker) : null;
  } catch {
    return null;
  }
}

const getSupportedMimeType = (): string => {
  const types = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/wav',
  ];

  for (const type of types) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }

  return '';
};

/**
 * Concatena múltiplos blobs de áudio WebM em um único blob
 * SEM conversão para WAV - mantém formato original (muito mais eficiente)
 */
async function concatenateWebmBlobs(blobs: Blob[], mimeType: string): Promise<Blob> {
  console.log(`[ScalableRecorder] Concatenando ${blobs.length} blobs WebM...`);

  // Simplesmente concatena os blobs - WebM suporta isso
  const concatenated = new Blob(blobs, { type: mimeType });

  console.log(`[ScalableRecorder] Blob final: ${(concatenated.size / 1024 / 1024).toFixed(2)}MB`);
  return concatenated;
}

/**
 * Gera nome de arquivo para download local
 */
function generateLocalFileName(patientName?: string): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const name = patientName ? patientName.toLowerCase().replace(/[^a-z0-9]/g, '-') : 'gravacao';
  return `consulta_${name}_${timestamp}.webm`;
}

/**
 * Força download do blob como arquivo local (fallback)
 * Suporta arquivos de qualquer tamanho (1GB+) sem limitações
 * Usa File System Access API quando disponível para melhor performance
 */
async function downloadBlobLocally(blob: Blob, fileName: string): Promise<void> {
  const fileSizeMB = (blob.size / (1024 * 1024)).toFixed(2);
  console.log(`[ScalableRecorder] Iniciando download: ${fileName} (${fileSizeMB}MB)`);

  try {
    // Tenta usar File System Access API (mais moderna e eficiente para arquivos grandes)
    if ('showSaveFilePicker' in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: fileName,
          types: [
            {
              description: 'Arquivo de áudio WebM',
              accept: { 'audio/webm': ['.webm'] },
            },
          ],
        });

        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();

        console.log(`[ScalableRecorder] Download concluído via File System API: ${fileName} (${fileSizeMB}MB)`);
        return;
      } catch (fsError: any) {
        // Usuário cancelou ou API não suportada - usa fallback
        if (fsError.name === 'AbortError') {
          console.log('[ScalableRecorder] Usuário cancelou o download');
          return;
        }
        console.log('[ScalableRecorder] File System API não disponível, usando fallback');
      }
    }

    // Fallback: método tradicional com createObjectURL
    // Funciona para qualquer tamanho de arquivo sem limitações
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = fileName;

    // Adiciona ao DOM temporariamente
    document.body.appendChild(a);

    // Dispara o download
    a.click();

    // Cleanup após pequeno delay para garantir que o download iniciou
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);

    console.log(`[ScalableRecorder] Download iniciado via fallback: ${fileName} (${fileSizeMB}MB)`);

  } catch (error) {
    console.error('[ScalableRecorder] Erro no download:', error);

    // Última tentativa: criar link manual
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Não revoga imediatamente para dar tempo do download começar
    setTimeout(() => URL.revokeObjectURL(url), 60000);

    console.log(`[ScalableRecorder] Download via último recurso: ${fileName}`);
  }
}

// ============================================================================
// HOOK PRINCIPAL
// ============================================================================

export function useScalableRecorder(options: UseScalableRecorderOptions = {}): UseScalableRecorderReturn {
  const {
    onError,
    onFlush,
    flushIntervalSeconds = FLUSH_INTERVAL_SECONDS,
    userId,
    uploadConcurrency = 2,
    onChunkUploaded,
    onChunkUploadFailed,
    patientName,
    finalizeOnStop = true,
    parentRecordingId,
  } = options;

  // Estados
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [savedChunks, setSavedChunks] = useState(0);
  const [pendingUploads, setPendingUploads] = useState(0);

  // Callbacks estáveis para o hook de background — referências constantes
  // evitam recriar handleVisibilityChange a cada render (corrige listener zumbi).
  const handleBgEnter = useCallback(() => {
    console.log('[ScalableRecorder] App entrou em background durante gravação');
  }, []);
  const handleBgExit = useCallback(() => {
    console.log('[ScalableRecorder] App voltou do background');
  }, []);
  const handleBgError = useCallback((err: Error) => {
    console.warn('[ScalableRecorder] Erro na proteção de background:', err);
  }, []);

  // Hook de proteção para background (iOS/Safari)
  const {
    startBackgroundProtection,
    stopBackgroundProtection,
  } = useBackgroundRecording({
    onBackgroundEnter: handleBgEnter,
    onBackgroundExit: handleBgExit,
    onError: handleBgError,
  });

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const flushIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedDurationRef = useRef<number>(0);
  const lastFlushTimeRef = useRef<number>(0);
  const chunkIndexRef = useRef<number>(0);
  const sessionIdRef = useRef<string | null>(null);
  const mimeTypeRef = useRef<string>('');
  // id da linha criada no INÍCIO da gravação (Fase 1). null = fluxo antigo.
  const recordingRowIdRef = useRef<string | null>(null);
  // Refs adicionais para corrigir race conditions e closure stale
  const isPausedRef = useRef<boolean>(false);
  const isFlushingRef = useRef<boolean>(false);
  const wakeLockRef = useRef<any>(null);
  const uploadQueueRef = useRef<AudioUploadQueue | null>(null);
  const userIdRef = useRef<string | undefined>(userId);
  const patientNameRef = useRef<string | undefined>(patientName);
  const parentRecordingIdRef = useRef<string | null | undefined>(parentRecordingId);
  useEffect(() => { userIdRef.current = userId; }, [userId]);
  useEffect(() => { patientNameRef.current = patientName; }, [patientName]);
  useEffect(() => { parentRecordingIdRef.current = parentRecordingId; }, [parentRecordingId]);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  /**
   * Faz flush dos chunks acumulados para IndexedDB
   *
   * CORREÇÕES APLICADAS:
   * - BUG #2 (race): captura snapshot dos chunks e zera o ref ANTES do await,
   *   para não perder chunks que cheguem via ondataavailable durante o saveChunk
   * - BUG #3 (lock): isFlushingRef impede duas execuções concorrentes que poderiam
   *   gerar mesmo chunkIndex e sobrescrever um ao outro no IndexedDB
   */
  const flushChunksToStorage = useCallback(async () => {
    if (isFlushingRef.current) {
      console.log('[ScalableRecorder] Flush já em andamento, ignorando concorrência');
      return;
    }
    if (chunksRef.current.length === 0) {
      return;
    }
    if (!sessionIdRef.current) {
      console.error('[ScalableRecorder] Sessão não iniciada');
      return;
    }

    isFlushingRef.current = true;
    setIsProcessing(true);

    // SNAPSHOT + ZERO ANTES DO AWAIT (corrige race condition)
    const chunksToSave = chunksRef.current;
    chunksRef.current = [];
    const reservedChunkIndex = chunkIndexRef.current;
    chunkIndexRef.current += 1;

    try {
      const currentTime = Date.now();
      const mimeType = mimeTypeRef.current || 'audio/webm';

      const superChunk = new Blob(chunksToSave, { type: mimeType });

      console.log(`[ScalableRecorder] Flush #${reservedChunkIndex}: ${chunksToSave.length} chunks = ${(superChunk.size / 1024).toFixed(1)}KB`);

      await audioChunkStorage.saveChunk(
        sessionIdRef.current,
        reservedChunkIndex,
        superChunk,
        mimeType,
        lastFlushTimeRef.current,
        currentTime
      );

      lastFlushTimeRef.current = currentTime;
      setSavedChunks(reservedChunkIndex + 1);

      // STREAMING UPLOAD: se houver userId, enfileira upload em paralelo
      if (userIdRef.current && uploadQueueRef.current && sessionIdRef.current) {
        uploadQueueRef.current.enqueue({
          sessionId: sessionIdRef.current,
          chunkIndex: reservedChunkIndex,
          blob: superChunk,
          mimeType,
        });
        setPendingUploads(uploadQueueRef.current.pending);

        // FASE 1: heartbeat da linha — status 'uploading' + chunk_count +
        // last_chunk_at. Permite à lista mostrar "Enviando…" e ao futuro cron
        // (Fase 2) distinguir gravação viva de abandonada. Best-effort.
        if (recordingRowIdRef.current && userIdRef.current) {
          void updateRecordingProgress({
            userId: userIdRef.current,
            sessionId: sessionIdRef.current,
            chunkCount: reservedChunkIndex + 1,
          });
        }
      }

      onFlush?.(reservedChunkIndex + 1, duration);

      console.log(`[ScalableRecorder] Flush #${reservedChunkIndex} concluído.`);

    } catch (err) {
      console.error('[ScalableRecorder] Erro no flush:', err);
      // Rollback: devolve os chunks ao buffer e reverte chunkIndex
      // (chunks que chegaram durante o await ficam DEPOIS dos antigos preservando ordem)
      chunksRef.current = [...chunksToSave, ...chunksRef.current];
      chunkIndexRef.current = reservedChunkIndex;
    } finally {
      isFlushingRef.current = false;
      setIsProcessing(false);
    }
  }, [duration, onFlush]);

  // ==========================================================================
  // FLUSH EM BACKGROUND — camada crítica para PWA mobile
  // ==========================================================================
  // Quando o app vai para background (visibilitychange→hidden) ou está sendo
  // descartado (pagehide), o iOS/Android pode matar a aba a qualquer instante.
  // Forçamos requestData() para capturar o último trecho de áudio e disparamos
  // um flush imediato dos chunks pendentes para o IndexedDB + upload streaming.
  // Assim, o áudio gravado até esse momento fica persistido mesmo que o PWA
  // recarregue ("reflash") ao voltar para o primeiro plano.
  useEffect(() => {
    if (!isRecording) return;

    const persistNow = () => {
      const mr = mediaRecorderRef.current;
      if (!mr || isPausedRef.current) return;
      try {
        if (mr.state === 'recording') {
          // Força a emissão imediata do buffer atual via ondataavailable
          mr.requestData();
        }
      } catch {
        /* requestData pode lançar se o estado mudou — ignore */
      }
      // Pequeno atraso para o ondataavailable popular chunksRef antes do flush
      setTimeout(() => {
        flushChunksToStorage();
      }, 200);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        persistNow();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', persistNow);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', persistNow);
    };
  }, [isRecording, flushChunksToStorage]);

  /**
   * Limpa todos os recursos
   */
  const cleanup = useCallback(() => {
    // Para o timer de duração
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    // Para o timer de flush
    if (flushIntervalRef.current) {
      clearInterval(flushIntervalRef.current);
      flushIntervalRef.current = null;
    }

    // Para o MediaRecorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        // Ignora erros de cleanup
      }
    }
    mediaRecorderRef.current = null;

    // Para todas as tracks do stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // Libera Wake Lock (mantém tela acesa durante gravação)
    if (wakeLockRef.current) {
      try {
        wakeLockRef.current.release?.().catch(() => {});
      } catch (e) {
        // Ignora
      }
      wakeLockRef.current = null;
    }

    // Reset flags
    isPausedRef.current = false;
    isFlushingRef.current = false;

    // Limpa chunks da memória
    chunksRef.current = [];
  }, []);

  /**
   * Inicia a gravação
   */
  const startRecording = useCallback(async (): Promise<boolean> => {
    setError(null);

    try {
      // Inicializa IndexedDB
      await audioChunkStorage.init();

      // Limpa sessões antigas (mais de 24h)
      await audioChunkStorage.cleanupOldSessions();

      // 1. Solicita permissão do microfone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        }
      });
      streamRef.current = stream;

      // 2. Configura MediaRecorder
      const mimeType = getSupportedMimeType();
      mimeTypeRef.current = mimeType;

      const recorderOptions: MediaRecorderOptions = {
        audioBitsPerSecond: 128000,
      };
      if (mimeType) {
        recorderOptions.mimeType = mimeType;
      }

      const mediaRecorder = new MediaRecorder(stream, recorderOptions);
      mediaRecorderRef.current = mediaRecorder;

      // 3. Cria sessão no IndexedDB
      const newSessionId = audioChunkStorage.generateSessionId();
      sessionIdRef.current = newSessionId;
      setSessionId(newSessionId);
      await audioChunkStorage.createSession(newSessionId, mimeType);

      // Marca a gravação como ativa no localStorage. Sobrevive a um reflash do
      // PWA e permite que a tela de Gravações detecte a sessão e ofereça recuperar.
      markActiveRecording({
        sessionId: newSessionId,
        patientName: patientNameRef.current,
        startedAt: Date.now(),
        userId: userIdRef.current,
      });

      // 3b. Inicializa fila de upload streaming SE userId presente
      if (userIdRef.current) {
        const uid = userIdRef.current;
        uploadQueueRef.current = new AudioUploadQueue(
          async (job) => {
            await uploadChunk(uid, job.sessionId, job.chunkIndex, job.blob, job.mimeType);
          },
          {
            concurrency: uploadConcurrency,
            maxRetries: 3,
            retryBaseDelayMs: 2000,
            onUploadComplete: (job) => {
              setPendingUploads(uploadQueueRef.current?.pending ?? 0);
              onChunkUploaded?.(job.chunkIndex);
            },
            onUploadFailed: (job, err) => {
              setPendingUploads(uploadQueueRef.current?.pending ?? 0);
              console.warn(`[ScalableRecorder] Upload chunk ${job.chunkIndex} falhou definitivamente:`, err.message);
              onChunkUploadFailed?.(job.chunkIndex, err);
            },
          }
        );
        setPendingUploads(0);

        // 3c. FASE 1: cria a linha da gravação JÁ NO INÍCIO (status 'recording'),
        // para que ela apareça na lista no segundo 1 e nunca "suma" se o app
        // fechar antes do finalize. Best-effort: se falhar (migration ainda não
        // aplicada), recordingRowIdRef fica null e seguimos no fluxo antigo.
        recordingRowIdRef.current = await createInitialRecording({
          userId: uid,
          sessionId: newSessionId,
          patientName: patientNameRef.current,
          parentRecordingId: parentRecordingIdRef.current,
        });
        if (recordingRowIdRef.current) {
          console.log(`[ScalableRecorder] Linha inicial criada (status=recording): ${recordingRowIdRef.current}`);
        }
      } else {
        uploadQueueRef.current = null;
        recordingRowIdRef.current = null;
      }

      // 4. Reseta contadores
      chunksRef.current = [];
      chunkIndexRef.current = 0;
      setSavedChunks(0);
      lastFlushTimeRef.current = Date.now();

      // 5. Configura handlers
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onerror = (event: any) => {
        console.error('[ScalableRecorder] MediaRecorder error:', event);
        const errorMsg = 'Erro na gravação de áudio';
        setError(errorMsg);
        onError?.(new Error(errorMsg));
      };

      // 6. Inicia gravação com timeslice de 1 segundo
      mediaRecorder.start(1000);

      // 7. Inicia timer de duração
      startTimeRef.current = Date.now();
      pausedDurationRef.current = 0;
      isPausedRef.current = false;
      setDuration(0);

      // CORREÇÃO: usa isPausedRef em vez de isPaused (evita closure stale)
      durationIntervalRef.current = setInterval(() => {
        if (!isPausedRef.current) {
          const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000) - pausedDurationRef.current;
          setDuration(elapsed);
        }
      }, 1000);

      // 8. Inicia timer de flush periódico (corrigido para usar ref)
      flushIntervalRef.current = setInterval(() => {
        if (!isPausedRef.current) {
          flushChunksToStorage();
        }
      }, flushIntervalSeconds * 1000);

      setIsRecording(true);
      setIsPaused(false);

      // 9. Wake Lock — mantém tela acesa durante gravação no notebook/Android
      // Não substitui useBackgroundRecording (que continua intocado para iOS)
      if ('wakeLock' in navigator) {
        try {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
          console.log('[ScalableRecorder] Wake Lock ativo');
        } catch (e) {
          // Wake Lock não disponível ou negado — não é crítico
        }
      }

      // Inicia proteções de background (crítico para iOS) — INTOCADO
      await startBackgroundProtection();

      // Log informações
      const deviceInfo = {
        isIOS: isIOS(),
        isSafari: isSafari(),
        isPWA: isRunningAsPWA(),
        mimeType: mediaRecorder.mimeType,
        flushInterval: `${flushIntervalSeconds}s`,
        sessionId: newSessionId,
      };
      console.log('[ScalableRecorder] Gravação iniciada com proteção de background', deviceInfo);

      return true;

    } catch (err) {
      console.error('[ScalableRecorder] Erro ao iniciar gravação:', err);
      const errorMsg = err instanceof Error ? err.message : 'Erro ao acessar microfone';
      setError(errorMsg);
      onError?.(err instanceof Error ? err : new Error(errorMsg));
      cleanup();
      return false;
    }
  }, [onError, cleanup, isPaused, flushIntervalSeconds, flushChunksToStorage, startBackgroundProtection]);

  /**
   * Para a gravação e processa o áudio final
   *
   * CORREÇÕES APLICADAS:
   * - Para o flushInterval ANTES de chamar o flush final (evita 2 flushes paralelos)
   * - Aguarda flush em andamento antes de chamar o final (lock cooperativo)
   */
  const stopRecording = useCallback(async (): Promise<RecordingResult | null> => {
    if (!isRecording || !mediaRecorderRef.current) {
      return null;
    }

    // Para o timer de flush ANTES de qualquer outra coisa
    if (flushIntervalRef.current) {
      clearInterval(flushIntervalRef.current);
      flushIntervalRef.current = null;
    }

    setIsProcessing(true);

    return new Promise(async (resolve) => {
      const mediaRecorder = mediaRecorderRef.current!;
      const currentSessionId = sessionIdRef.current;

      mediaRecorder.onstop = async () => {
        try {
          const finalDuration = duration;
          const mimeType = mimeTypeRef.current || 'audio/webm';

          console.log('[ScalableRecorder] Parando gravação...');

          // Aguarda flush em andamento terminar (lock cooperativo, max 5s)
          const flushWaitStart = Date.now();
          while (isFlushingRef.current && Date.now() - flushWaitStart < 5000) {
            await new Promise(r => setTimeout(r, 100));
          }

          // 1. Flush dos chunks restantes na memória
          if (chunksRef.current.length > 0) {
            console.log(`[ScalableRecorder] Flush final: ${chunksRef.current.length} chunks restantes`);
            await flushChunksToStorage();
          }

          // 2. Recupera todos os chunks do IndexedDB
          const storedChunks = await audioChunkStorage.getSessionChunks(currentSessionId!);

          if (storedChunks.length === 0) {
            console.warn('[ScalableRecorder] Nenhum chunk encontrado');
            cleanup();
            setIsRecording(false);
            setIsPaused(false);
            setIsProcessing(false);
            resolve(null);
            return;
          }

          console.log(`[ScalableRecorder] Processando ${storedChunks.length} chunks do IndexedDB...`);

          // 3. Extrai os blobs dos chunks (SEM conversão WAV!)
          const webmBlobs: Blob[] = storedChunks.map(chunk => chunk.blob);

          // 4. Concatena todos os WebMs diretamente (muito mais rápido e sem estouro de memória)
          console.log('[ScalableRecorder] Concatenando WebMs (sem conversão)...');
          const finalWebm = await concatenateWebmBlobs(webmBlobs, mimeType);

          console.log(`[ScalableRecorder] Áudio final: ${(finalWebm.size / 1024 / 1024).toFixed(2)}MB, ${finalDuration}s`);

          // 4b. STREAMING: aguarda fila de upload esvaziar antes de continuar
          let finalRecordingId: string | undefined;
          let finalAudioPath: string | undefined;

          if (uploadQueueRef.current) {
            console.log(`[ScalableRecorder] Aguardando fila de upload: ${uploadQueueRef.current.pending} pendentes`);
            await uploadQueueRef.current.drain(60_000);
            setPendingUploads(uploadQueueRef.current.pending);

            // 4c. FINALIZE: chama edge function para concatenar chunks em .ogg Opus
            if (finalizeOnStop && userIdRef.current && currentSessionId) {
              console.log('[ScalableRecorder] Chamando finalize-recording...');
              const result = await finalizeRecording({
                sessionId: currentSessionId,
                patientName: patientNameRef.current,
                duration: finalDuration,
              });
              if (result.success) {
                finalRecordingId = result.recordingId;
                finalAudioPath = result.audioPath;
                console.log(`[ScalableRecorder] Finalize OK — recordingId=${finalRecordingId}, path=${finalAudioPath}`);
              } else {
                console.warn(`[ScalableRecorder] Finalize falhou (caller pode usar fallback legado): ${result.error}`, result.detail);
              }
            }
          }

          // 5. Marca sessão como processada
          await audioChunkStorage.markSessionProcessed(currentSessionId!);

          // 5b. Remove o marcador de gravação ativa (concluída com sucesso)
          clearActiveRecording();

          // 6. Cleanup
          cleanup();

          // 7. Para proteções de background
          stopBackgroundProtection();

          // 8. Atualiza estados
          setIsRecording(false);
          setIsPaused(false);
          setIsProcessing(false);
          setSessionId(null);
          sessionIdRef.current = null;
          // Linha já consolidada pelo finalize (UPDATE → 'saved'). Limpa o ref.
          recordingRowIdRef.current = null;

          resolve({
            blob: finalWebm,
            duration: finalDuration,
            finalRecordingId,
            finalAudioPath,
          });

        } catch (err) {
          console.error('[ScalableRecorder] Erro ao processar gravação:', err);
          cleanup();
          stopBackgroundProtection();
          setIsRecording(false);
          setIsPaused(false);
          setIsProcessing(false);
          resolve(null);
        }
      };

      // Para a gravação
      if (mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
      }
    });
  }, [isRecording, duration, cleanup, flushChunksToStorage, stopBackgroundProtection]);

  /**
   * Pausa a gravação
   */
  const pauseRecording = useCallback(() => {
    if (!isRecording || isPaused || !mediaRecorderRef.current) {
      return;
    }

    if (mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      isPausedRef.current = true;
      setIsPaused(true);
      console.log('[ScalableRecorder] Gravação pausada');
    }
  }, [isRecording, isPaused]);

  /**
   * Retoma a gravação
   */
  const resumeRecording = useCallback(() => {
    if (!isRecording || !isPaused || !mediaRecorderRef.current) {
      return;
    }

    if (mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      isPausedRef.current = false;
      setIsPaused(false);
      console.log('[ScalableRecorder] Gravação retomada');
    }
  }, [isRecording, isPaused]);

  /**
   * Descarta a gravação atual
   */
  const discardRecording = useCallback(async () => {
    console.log('[ScalableRecorder] Descartando gravação...');

    // Limpa a sessão do IndexedDB
    if (sessionIdRef.current) {
      await audioChunkStorage.clearSession(sessionIdRef.current);
    }

    // FASE 1: descarte intencional → remove a linha inicial para não deixar
    // uma gravação 'recording' órfã na lista. Best-effort.
    if (recordingRowIdRef.current) {
      await deleteInitialRecording(recordingRowIdRef.current);
      recordingRowIdRef.current = null;
    }

    // Remove o marcador de gravação ativa (descarte intencional)
    clearActiveRecording();

    cleanup();
    stopBackgroundProtection();
    setIsRecording(false);
    setIsPaused(false);
    setIsProcessing(false);
    setDuration(0);
    setError(null);
    setSessionId(null);
    setSavedChunks(0);
    sessionIdRef.current = null;
  }, [cleanup, stopBackgroundProtection]);

  // Função wrapper para download local (suporta arquivos de qualquer tamanho)
  const downloadLocally = useCallback(async (blob: Blob, patientName?: string): Promise<void> => {
    const fileName = generateLocalFileName(patientName);
    await downloadBlobLocally(blob, fileName);
  }, []);

  return {
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    discardRecording,
    downloadLocally,
    isRecording,
    isPaused,
    isProcessing,
    duration,
    error,
    sessionId,
    savedChunks,
    recordingTime: duration,
    pendingUploads,
  };
}

// Exporta utilidades para uso externo
export { isIOS, isSafari, isRunningAsPWA, generateLocalFileName, downloadBlobLocally };
