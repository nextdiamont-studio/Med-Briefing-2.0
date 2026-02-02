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
import { useBackgroundRecording } from './useBackgroundRecording';

// ============================================================================
// TIPOS
// ============================================================================

interface RecordingResult {
  blob: Blob;
  duration: number;
}

interface UseScalableRecorderOptions {
  /** Callback chamado quando há erro */
  onError?: (error: Error) => void;
  /** Callback chamado após cada flush para IndexedDB */
  onFlush?: (chunkIndex: number, totalDuration: number) => void;
  /** Intervalo de flush em segundos (padrão: 600 = 10 min) */
  flushIntervalSeconds?: number;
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
    flushIntervalSeconds = FLUSH_INTERVAL_SECONDS
  } = options;

  // Estados
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [savedChunks, setSavedChunks] = useState(0);

  // Hook de proteção para background (iOS/Safari)
  const {
    startBackgroundProtection,
    stopBackgroundProtection,
  } = useBackgroundRecording({
    onBackgroundEnter: () => {
      console.log('[ScalableRecorder] App entrou em background durante gravação');
    },
    onBackgroundExit: () => {
      console.log('[ScalableRecorder] App voltou do background');
    },
    onError: (err) => {
      console.warn('[ScalableRecorder] Erro na proteção de background:', err);
    }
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

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  /**
   * Faz flush dos chunks acumulados para IndexedDB
   */
  const flushChunksToStorage = useCallback(async () => {
    if (chunksRef.current.length === 0) {
      console.log('[ScalableRecorder] Nenhum chunk para flush');
      return;
    }

    if (!sessionIdRef.current) {
      console.error('[ScalableRecorder] Sessão não iniciada');
      return;
    }

    setIsProcessing(true);

    try {
      const currentTime = Date.now();
      const mimeType = mimeTypeRef.current || 'audio/webm';

      // Consolida chunks em um super chunk
      const superChunk = new Blob(chunksRef.current, { type: mimeType });

      console.log(`[ScalableRecorder] Flush: ${chunksRef.current.length} chunks = ${(superChunk.size / 1024).toFixed(1)}KB`);

      // Salva no IndexedDB
      await audioChunkStorage.saveChunk(
        sessionIdRef.current,
        chunkIndexRef.current,
        superChunk,
        mimeType,
        lastFlushTimeRef.current,
        currentTime
      );

      // Atualiza referências
      chunkIndexRef.current += 1;
      lastFlushTimeRef.current = currentTime;
      setSavedChunks(chunkIndexRef.current);

      // IMPORTANTE: Limpa chunks da memória
      chunksRef.current = [];

      // Callback
      onFlush?.(chunkIndexRef.current, duration);

      console.log(`[ScalableRecorder] Flush ${chunkIndexRef.current} concluído. Memória liberada.`);

    } catch (err) {
      console.error('[ScalableRecorder] Erro no flush:', err);
      // Não limpa chunks se falhar - tenta novamente no próximo intervalo
    } finally {
      setIsProcessing(false);
    }
  }, [duration, onFlush]);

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
      setDuration(0);

      durationIntervalRef.current = setInterval(() => {
        if (!isPaused) {
          const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000) - pausedDurationRef.current;
          setDuration(elapsed);
        }
      }, 1000);

      // 8. Inicia timer de flush periódico
      flushIntervalRef.current = setInterval(() => {
        if (!isPaused) {
          flushChunksToStorage();
        }
      }, flushIntervalSeconds * 1000);

      setIsRecording(true);
      setIsPaused(false);

      // Inicia proteções de background (crítico para iOS)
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
   */
  const stopRecording = useCallback(async (): Promise<RecordingResult | null> => {
    if (!isRecording || !mediaRecorderRef.current) {
      return null;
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

          // 5. Marca sessão como processada
          await audioChunkStorage.markSessionProcessed(currentSessionId!);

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

          resolve({
            blob: finalWebm,
            duration: finalDuration,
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
  };
}

// Exporta utilidades para uso externo
export { isIOS, isSafari, isRunningAsPWA, generateLocalFileName, downloadBlobLocally };
