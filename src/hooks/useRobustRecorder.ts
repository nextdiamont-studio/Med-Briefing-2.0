/**
 * useRobustRecorder.ts
 * Hook para gravação de áudio robusta usando AudioWorklet
 *
 * O AudioWorklet roda em uma thread de áudio separada de alta prioridade,
 * permitindo que a gravação continue funcionando mesmo quando:
 * - O usuário troca de aba
 * - O navegador é minimizado
 * - A UI está ocupada
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { float32ChunksToWav, calculateDuration, isAudioWorkletSupported } from '../lib/audio-utils';

interface UseRobustRecorderReturn {
  /** Inicia a gravação */
  startRecording: () => Promise<boolean>;
  /** Para a gravação e retorna o blob de áudio */
  stopRecording: () => Promise<Blob | null>;
  /** Pausa a gravação */
  pauseRecording: () => void;
  /** Retoma a gravação pausada */
  resumeRecording: () => void;
  /** Indica se está gravando */
  isRecording: boolean;
  /** Indica se está pausado */
  isPaused: boolean;
  /** Duração atual em segundos */
  duration: number;
  /** Erro atual (se houver) */
  error: string | null;
  /** Indica se AudioWorklet é suportado */
  isWorkletSupported: boolean;
}

interface UseRobustRecorderOptions {
  /** Taxa de amostragem (padrão: 16000 Hz - otimizado para IA) */
  sampleRate?: number;
  /** Callback chamado quando há erro */
  onError?: (error: Error) => void;
}

export function useRobustRecorder(options: UseRobustRecorderOptions = {}): UseRobustRecorderReturn {
  const { sampleRate = 16000, onError } = options;

  // Estados
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Refs para manter referências estáveis
  const audioContextRef = useRef<AudioContext | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const audioChunksRef = useRef<Float32Array[]>([]);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isWorkletLoadedRef = useRef(false);

  // Verifica suporte ao AudioWorklet
  const isWorkletSupported = isAudioWorkletSupported();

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
    // Para o contador de duração
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    // Desconecta o worklet
    if (workletNodeRef.current) {
      try {
        workletNodeRef.current.port.postMessage('stop');
        workletNodeRef.current.disconnect();
      } catch (e) {
        // Ignora erros de cleanup
      }
      workletNodeRef.current = null;
    }

    // Desconecta a fonte
    if (sourceRef.current) {
      try {
        sourceRef.current.disconnect();
      } catch (e) {
        // Ignora erros de cleanup
      }
      sourceRef.current = null;
    }

    // Para todas as tracks do stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    // Fecha o contexto de áudio
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {
        // Ignora erros de fechamento
      });
      audioContextRef.current = null;
    }

    isWorkletLoadedRef.current = false;
  }, []);

  /**
   * Inicia a gravação
   */
  const startRecording = useCallback(async (): Promise<boolean> => {
    setError(null);

    // Verifica suporte
    if (!isWorkletSupported) {
      const errorMsg = 'AudioWorklet não é suportado neste navegador';
      setError(errorMsg);
      onError?.(new Error(errorMsg));
      return false;
    }

    try {
      // 1. Solicita permissão do microfone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1, // Mono
        }
      });
      streamRef.current = stream;

      // 2. Cria o AudioContext com sample rate específico
      const context = new AudioContext({ sampleRate });
      audioContextRef.current = context;

      // Resume o contexto se necessário (políticas de autoplay)
      if (context.state === 'suspended') {
        await context.resume();
      }

      // 3. Carrega o módulo do AudioWorklet
      if (!isWorkletLoadedRef.current) {
        await context.audioWorklet.addModule('/audio-processor.js');
        isWorkletLoadedRef.current = true;
        console.log('[useRobustRecorder] AudioWorklet carregado com sucesso');
      }

      // 4. Cria a fonte de áudio do stream
      const source = context.createMediaStreamSource(stream);
      sourceRef.current = source;

      // 5. Cria o nó do AudioWorklet
      const workletNode = new AudioWorkletNode(context, 'audio-recorder-processor');
      workletNodeRef.current = workletNode;

      // 6. Limpa chunks anteriores
      audioChunksRef.current = [];

      // 7. Configura listener para receber chunks do worklet
      workletNode.port.onmessage = (event) => {
        const message = event.data;

        if (message.type === 'audio-chunk') {
          audioChunksRef.current.push(message.data);
        } else if (message.type === 'stopped') {
          console.log('[useRobustRecorder] Worklet confirmou parada');
        }
      };

      // 8. Conecta o grafo de áudio
      // Source -> Worklet -> Destination (necessário em alguns navegadores)
      source.connect(workletNode);
      workletNode.connect(context.destination);

      // 9. Envia comando para iniciar gravação no worklet
      workletNode.port.postMessage('start');

      // 10. Inicia contador de duração
      setDuration(0);
      durationIntervalRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);

      // 11. Atualiza estados
      setIsRecording(true);
      setIsPaused(false);

      console.log('[useRobustRecorder] Gravação iniciada com sucesso');
      return true;

    } catch (err) {
      console.error('[useRobustRecorder] Erro ao iniciar gravação:', err);

      const errorMsg = err instanceof Error
        ? err.message
        : 'Erro ao acessar microfone. Verifique as permissões.';

      setError(errorMsg);
      onError?.(err instanceof Error ? err : new Error(errorMsg));
      cleanup();
      return false;
    }
  }, [sampleRate, isWorkletSupported, onError, cleanup]);

  /**
   * Para a gravação e retorna o blob
   */
  const stopRecording = useCallback(async (): Promise<Blob | null> => {
    if (!isRecording) {
      return null;
    }

    // Para o contador de duração
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    // Envia comando de parada para o worklet
    if (workletNodeRef.current) {
      workletNodeRef.current.port.postMessage('stop');
    }

    // Pequeno delay para garantir que o worklet processe o comando
    await new Promise(resolve => setTimeout(resolve, 100));

    // Captura os chunks antes do cleanup
    const chunks = [...audioChunksRef.current];

    // Limpa recursos
    cleanup();

    // Atualiza estados
    setIsRecording(false);
    setIsPaused(false);

    // Verifica se há dados
    if (chunks.length === 0) {
      console.warn('[useRobustRecorder] Nenhum dado de áudio capturado');
      return null;
    }

    // Converte para WAV
    try {
      const wavBlob = float32ChunksToWav(chunks, sampleRate);
      const actualDuration = calculateDuration(chunks, sampleRate);

      console.log('[useRobustRecorder] Gravação finalizada:', {
        chunks: chunks.length,
        totalSamples: chunks.reduce((acc, c) => acc + c.length, 0),
        duration: actualDuration.toFixed(2) + 's',
        blobSize: (wavBlob.size / 1024).toFixed(2) + 'KB'
      });

      return wavBlob;
    } catch (err) {
      console.error('[useRobustRecorder] Erro ao converter áudio:', err);
      setError('Erro ao processar gravação');
      return null;
    }
  }, [isRecording, sampleRate, cleanup]);

  /**
   * Pausa a gravação
   */
  const pauseRecording = useCallback(() => {
    if (!isRecording || isPaused) {
      return;
    }

    // Envia comando de pausa para o worklet
    if (workletNodeRef.current) {
      workletNodeRef.current.port.postMessage('pause');
    }

    // Para o contador de duração
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    setIsPaused(true);
    console.log('[useRobustRecorder] Gravação pausada');
  }, [isRecording, isPaused]);

  /**
   * Retoma a gravação
   */
  const resumeRecording = useCallback(() => {
    if (!isRecording || !isPaused) {
      return;
    }

    // Envia comando de retomada para o worklet
    if (workletNodeRef.current) {
      workletNodeRef.current.port.postMessage('resume');
    }

    // Retoma o contador de duração
    durationIntervalRef.current = setInterval(() => {
      setDuration(prev => prev + 1);
    }, 1000);

    setIsPaused(false);
    console.log('[useRobustRecorder] Gravação retomada');
  }, [isRecording, isPaused]);

  return {
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    isRecording,
    isPaused,
    duration,
    error,
    isWorkletSupported,
  };
}
