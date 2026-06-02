/**
 * useSimpleRecorder.ts
 *
 * Hook de gravacao de audio SIMPLIFICADO para iOS Safari.
 *
 * ============================================================================
 * NOVA ABORDAGEM: minimal-ui
 * ============================================================================
 *
 * Em vez de usar workarounds complexos (oscillators, web workers, nosleep video),
 * esta implementacao depende do manifest.json com display: "minimal-ui".
 *
 * POR QUE FUNCIONA:
 * - minimal-ui mantem a barra de endereco do Safari visivel
 * - iOS trata o PWA como uma "aba do Safari" em vez de app nativo
 * - Safari ja tem permissao para audio em background
 * - Resultado: gravacao continua funcionando com tela bloqueada
 *
 * VANTAGENS:
 * - Codigo 10x mais simples
 * - Menos bugs e edge cases
 * - Menor consumo de bateria (sem oscillators/workers rodando)
 * - Mais confiavel que os workarounds
 *
 * REQUISITOS:
 * - manifest.json com "display": "minimal-ui"
 * - App instalado na home screen (PWA)
 * - iOS 14.5+ para AudioWorklet ou iOS 11+ para MediaRecorder
 */

import { useState, useRef, useCallback, useEffect } from 'react';

// ============================================================================
// TIPOS
// ============================================================================

interface RecordingResult {
  blob: Blob;
  duration: number;
}

interface UseSimpleRecorderOptions {
  /** Callback chamado quando ha erro */
  onError?: (error: Error) => void;
}

interface UseSimpleRecorderReturn {
  /** Inicia a gravacao */
  startRecording: () => Promise<boolean>;
  /** Para a gravacao e retorna o blob de audio com duracao */
  stopRecording: () => Promise<RecordingResult | null>;
  /** Pausa a gravacao */
  pauseRecording: () => void;
  /** Retoma a gravacao pausada */
  resumeRecording: () => void;
  /** Descarta a gravacao atual */
  discardRecording: () => void;
  /** Indica se esta gravando */
  isRecording: boolean;
  /** Indica se esta pausado */
  isPaused: boolean;
  /** Duracao atual em segundos */
  duration: number;
  /** Erro atual (se houver) */
  error: string | null;
  /** Alias para compatibilidade */
  recordingTime: number;
}

// ============================================================================
// UTILIDADES
// ============================================================================

/**
 * Detecta se e iOS
 */
const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

/**
 * Detecta se e Safari
 */
const isSafari = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium');
};

/**
 * Detecta se esta rodando como PWA
 */
const isRunningAsPWA = (): boolean => {
  // iOS
  if ((window.navigator as any).standalone === true) {
    return true;
  }
  // Android/Desktop
  if (window.matchMedia('(display-mode: minimal-ui)').matches ||
      window.matchMedia('(display-mode: standalone)').matches) {
    return true;
  }
  return false;
};

/**
 * Obtem o melhor mimeType suportado
 */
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

  // Fallback - deixa o browser escolher
  return '';
};

/**
 * Converte qualquer audio para WAV (necessario para transcricao)
 */
async function convertToWav(blob: Blob, targetSampleRate: number = 16000): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const reader = new FileReader();

    reader.onload = async () => {
      try {
        const arrayBuffer = reader.result as ArrayBuffer;
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

        // Resample se necessario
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

// ============================================================================
// HOOK PRINCIPAL
// ============================================================================

export function useSimpleRecorder(options: UseSimpleRecorderOptions = {}): UseSimpleRecorderReturn {
  const { onError } = options;

  // Estados
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedDurationRef = useRef<number>(0);
  // Evita closure stale no timer (estado isPaused ficava preso no valor inicial)
  const isPausedRef = useRef<boolean>(false);
  // Timestamp de quando a pausa começou, para acumular pausedDurationRef ao retomar
  const pauseStartRef = useRef<number>(0);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, []);

  /**
   * Limpa todos os recursos
   */
  const cleanup = useCallback(() => {
    // Para o timer
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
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

    // Limpa chunks
    chunksRef.current = [];

    // Reset flags de pausa
    isPausedRef.current = false;
    pauseStartRef.current = 0;
  }, []);

  /**
   * Inicia a gravacao
   */
  const startRecording = useCallback(async (): Promise<boolean> => {
    setError(null);

    try {
      // 1. Solicita permissao do microfone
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
      const options: MediaRecorderOptions = {
        audioBitsPerSecond: 128000,
      };
      if (mimeType) {
        options.mimeType = mimeType;
      }

      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      // 3. Configura handlers
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onerror = (event: any) => {
        console.error('[SimpleRecorder] MediaRecorder error:', event);
        const errorMsg = 'Erro na gravacao de audio';
        setError(errorMsg);
        onError?.(new Error(errorMsg));
      };

      // 4. Inicia gravacao
      // timeslice de 1 segundo para ter chunks frequentes
      mediaRecorder.start(1000);

      // 5. Inicia timer de duracao
      startTimeRef.current = Date.now();
      pausedDurationRef.current = 0;
      pauseStartRef.current = 0;
      isPausedRef.current = false;
      setDuration(0);

      durationIntervalRef.current = setInterval(() => {
        if (!isPausedRef.current) {
          const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000) - pausedDurationRef.current;
          setDuration(elapsed);
        }
      }, 1000);

      setIsRecording(true);
      setIsPaused(false);

      // Log informacoes do dispositivo
      const deviceInfo = {
        isIOS: isIOS(),
        isSafari: isSafari(),
        isPWA: isRunningAsPWA(),
        mimeType: mediaRecorder.mimeType,
      };
      console.log('[SimpleRecorder] Gravacao iniciada', deviceInfo);

      return true;

    } catch (err) {
      console.error('[SimpleRecorder] Erro ao iniciar gravacao:', err);
      const errorMsg = err instanceof Error ? err.message : 'Erro ao acessar microfone';
      setError(errorMsg);
      onError?.(err instanceof Error ? err : new Error(errorMsg));
      cleanup();
      return false;
    }
  }, [onError, cleanup, isPaused]);

  /**
   * Para a gravacao
   */
  const stopRecording = useCallback(async (): Promise<RecordingResult | null> => {
    if (!isRecording || !mediaRecorderRef.current) {
      return null;
    }

    return new Promise((resolve) => {
      const mediaRecorder = mediaRecorderRef.current!;

      mediaRecorder.onstop = async () => {
        try {
          // Captura duracao final
          const finalDuration = duration;

          // Junta todos os chunks
          const mimeType = mediaRecorder.mimeType || 'audio/webm';
          const rawBlob = new Blob(chunksRef.current, { type: mimeType });

          console.log('[SimpleRecorder] Gravacao bruta:', {
            size: (rawBlob.size / 1024).toFixed(2) + 'KB',
            type: rawBlob.type,
            duration: finalDuration,
          });

          // Converte para WAV (necessario para transcricao com Gemini)
          let wavBlob: Blob;
          try {
            // Usa 16000 Hz para transcricao otimizada
            wavBlob = await convertToWav(rawBlob, 16000);
            console.log('[SimpleRecorder] Convertido para WAV:', {
              size: (wavBlob.size / 1024).toFixed(2) + 'KB',
            });
          } catch (conversionError) {
            console.warn('[SimpleRecorder] Falha na conversao WAV, usando original:', conversionError);
            wavBlob = rawBlob;
          }

          // Cleanup
          cleanup();

          // Atualiza estados
          setIsRecording(false);
          setIsPaused(false);

          resolve({
            blob: wavBlob,
            duration: finalDuration,
          });

        } catch (err) {
          console.error('[SimpleRecorder] Erro ao processar gravacao:', err);
          cleanup();
          setIsRecording(false);
          setIsPaused(false);
          resolve(null);
        }
      };

      // Para a gravacao
      if (mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
      }
    });
  }, [isRecording, duration, cleanup]);

  /**
   * Pausa a gravacao
   */
  const pauseRecording = useCallback(() => {
    if (!isRecording || isPaused || !mediaRecorderRef.current) {
      return;
    }

    if (mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.pause();
      isPausedRef.current = true;
      pauseStartRef.current = Date.now();
      setIsPaused(true);
      console.log('[SimpleRecorder] Gravacao pausada');
    }
  }, [isRecording, isPaused]);

  /**
   * Retoma a gravacao
   */
  const resumeRecording = useCallback(() => {
    if (!isRecording || !isPaused || !mediaRecorderRef.current) {
      return;
    }

    if (mediaRecorderRef.current.state === 'paused') {
      mediaRecorderRef.current.resume();
      isPausedRef.current = false;
      // Acumula o tempo que ficou pausado para não somar à duração final
      if (pauseStartRef.current > 0) {
        pausedDurationRef.current += Math.floor((Date.now() - pauseStartRef.current) / 1000);
        pauseStartRef.current = 0;
      }
      setIsPaused(false);
      console.log('[SimpleRecorder] Gravacao retomada');
    }
  }, [isRecording, isPaused]);

  /**
   * Descarta a gravacao
   */
  const discardRecording = useCallback(() => {
    console.log('[SimpleRecorder] Descartando gravacao');
    cleanup();
    setIsRecording(false);
    setIsPaused(false);
    setDuration(0);
    setError(null);
  }, [cleanup]);

  return {
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    discardRecording,
    isRecording,
    isPaused,
    duration,
    error,
    recordingTime: duration,
  };
}

// Exporta utilidades para uso externo
export { isIOS, isSafari, isRunningAsPWA };
