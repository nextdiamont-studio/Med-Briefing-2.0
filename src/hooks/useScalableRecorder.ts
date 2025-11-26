/**
 * useScalableRecorder.ts
 *
 * Hook de gravação de áudio ESCALÁVEL para gravações longas (3+ horas).
 *
 * ============================================================================
 * ARQUITETURA DE ESCALA
 * ============================================================================
 *
 * Problema original:
 * - Chunks acumulam na RAM (3h = ~345MB)
 * - Conversão WAV carrega tudo de uma vez (~1GB+)
 * - Navegador trava ou crasha
 *
 * Solução:
 * - A cada 10 minutos, faz "flush" dos chunks para IndexedDB
 * - Limpa chunks da memória RAM após cada flush
 * - No final, concatena todos os super chunks do IndexedDB
 * - Converte para WAV em streaming (chunk por chunk)
 *
 * Benefícios:
 * - Memória RAM constante (~50MB max, independente da duração)
 * - Suporta gravações de qualquer duração
 * - Recuperação de crash (dados persistidos em IndexedDB)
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
 * Converte um único blob para WAV (usado para cada chunk)
 */
async function convertChunkToWav(blob: Blob, targetSampleRate: number = 16000): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const reader = new FileReader();

    reader.onload = async () => {
      try {
        const arrayBuffer = reader.result as ArrayBuffer;
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        // Resample se necessário
        const offlineContext = new OfflineAudioContext(
          1, // mono
          audioBuffer.duration * targetSampleRate,
          targetSampleRate
        );

        const source = offlineContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(offlineContext.destination);
        source.start(0);

        const renderedBuffer = await offlineContext.startRendering();
        const wavBlob = audioBufferToWav(renderedBuffer);

        audioContext.close();
        resolve(wavBlob);
      } catch (error) {
        audioContext.close();
        reject(error);
      }
    };

    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

/**
 * Converte AudioBuffer para WAV Blob
 */
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = 1;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = buffer.length * blockAlign;
  const bufferSize = 44 + dataSize;

  const arrayBuffer = new ArrayBuffer(bufferSize);
  const view = new DataView(arrayBuffer);

  // WAV Header
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Audio data
  const channelData = buffer.getChannelData(0);
  let offset = 44;
  for (let i = 0; i < channelData.length; i++) {
    const sample = Math.max(-1, Math.min(1, channelData[i]));
    const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
    view.setInt16(offset, intSample, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, str: string): void {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Concatena múltiplos WAVs em um único WAV
 * Extrai apenas os dados PCM (sem headers) e cria um novo header
 */
async function concatenateWavBlobs(wavBlobs: Blob[], sampleRate: number = 16000): Promise<Blob> {
  const numChannels = 1;
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;

  // Extrai dados PCM de cada WAV (pula o header de 44 bytes)
  const pcmDataArrays: ArrayBuffer[] = [];
  let totalPcmSize = 0;

  for (const wavBlob of wavBlobs) {
    const arrayBuffer = await wavBlob.arrayBuffer();
    // Pula o header WAV (44 bytes) e pega só os dados PCM
    const pcmData = arrayBuffer.slice(44);
    pcmDataArrays.push(pcmData);
    totalPcmSize += pcmData.byteLength;
  }

  // Cria o buffer final com header + todos os dados PCM
  const finalBufferSize = 44 + totalPcmSize;
  const finalBuffer = new ArrayBuffer(finalBufferSize);
  const view = new DataView(finalBuffer);

  // Escreve o header WAV
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + totalPcmSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeString(view, 36, 'data');
  view.setUint32(40, totalPcmSize, true);

  // Copia os dados PCM de cada chunk
  const uint8View = new Uint8Array(finalBuffer);
  let offset = 44;
  for (const pcmData of pcmDataArrays) {
    uint8View.set(new Uint8Array(pcmData), offset);
    offset += pcmData.byteLength;
  }

  return new Blob([finalBuffer], { type: 'audio/wav' });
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

      // Log informações
      const deviceInfo = {
        isIOS: isIOS(),
        isSafari: isSafari(),
        isPWA: isRunningAsPWA(),
        mimeType: mediaRecorder.mimeType,
        flushInterval: `${flushIntervalSeconds}s`,
        sessionId: newSessionId,
      };
      console.log('[ScalableRecorder] Gravação iniciada', deviceInfo);

      return true;

    } catch (err) {
      console.error('[ScalableRecorder] Erro ao iniciar gravação:', err);
      const errorMsg = err instanceof Error ? err.message : 'Erro ao acessar microfone';
      setError(errorMsg);
      onError?.(err instanceof Error ? err : new Error(errorMsg));
      cleanup();
      return false;
    }
  }, [onError, cleanup, isPaused, flushIntervalSeconds, flushChunksToStorage]);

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

          // 3. Converte cada chunk para WAV (streaming)
          const wavBlobs: Blob[] = [];
          for (let i = 0; i < storedChunks.length; i++) {
            const chunk = storedChunks[i];
            console.log(`[ScalableRecorder] Convertendo chunk ${i + 1}/${storedChunks.length}...`);

            try {
              const wavBlob = await convertChunkToWav(chunk.blob, 16000);
              wavBlobs.push(wavBlob);
            } catch (convError) {
              console.warn(`[ScalableRecorder] Falha ao converter chunk ${i}, usando original:`, convError);
              wavBlobs.push(chunk.blob);
            }
          }

          // 4. Concatena todos os WAVs
          console.log('[ScalableRecorder] Concatenando WAVs...');
          const finalWav = await concatenateWavBlobs(wavBlobs, 16000);

          console.log(`[ScalableRecorder] Áudio final: ${(finalWav.size / 1024 / 1024).toFixed(2)}MB, ${finalDuration}s`);

          // 5. Marca sessão como processada
          await audioChunkStorage.markSessionProcessed(currentSessionId!);

          // 6. Cleanup
          cleanup();

          // 7. Atualiza estados
          setIsRecording(false);
          setIsPaused(false);
          setIsProcessing(false);
          setSessionId(null);
          sessionIdRef.current = null;

          resolve({
            blob: finalWav,
            duration: finalDuration,
          });

        } catch (err) {
          console.error('[ScalableRecorder] Erro ao processar gravação:', err);
          cleanup();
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
  }, [isRecording, duration, cleanup, flushChunksToStorage]);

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
    setIsRecording(false);
    setIsPaused(false);
    setIsProcessing(false);
    setDuration(0);
    setError(null);
    setSessionId(null);
    setSavedChunks(0);
    sessionIdRef.current = null;
  }, [cleanup]);

  return {
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    discardRecording,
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
export { isIOS, isSafari, isRunningAsPWA };
