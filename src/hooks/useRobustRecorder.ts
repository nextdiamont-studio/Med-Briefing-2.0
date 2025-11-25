/**
 * useRobustRecorder.ts
 * Hook para gravação de áudio robusta usando AudioWorklet
 *
 * O AudioWorklet roda em uma thread de áudio separada de alta prioridade,
 * permitindo que a gravação continue funcionando mesmo quando:
 * - O usuário troca de aba
 * - O navegador é minimizado
 * - A UI está ocupada
 *
 * OTIMIZADO PARA SAFARI/iOS:
 * - Usa webkitAudioContext como fallback
 * - Sample rate 44100 Hz para Safari (exigência do iOS)
 * - GainNode com volume 0.01 para manter thread de áudio viva (iOS detecta como "tocando")
 *
 * GRAVAÇÃO SEM PWA (iOS Safari):
 * - KeepAliveService: Wake Lock + NoSleep video + Audio mínimo
 * - Funciona enquanto Safari está aberto (mesmo em outra aba)
 * - MediaSession API para controles na lock screen
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { float32ChunksToWav, calculateDuration, isAudioWorkletSupported } from '../lib/audio-utils';
import { backgroundAudioService, isIOS as checkIsIOS, isSafari as checkIsSafari } from '../lib/background-audio-service';
import { keepAliveService } from '../lib/keep-alive-service';
import { iosAudioBypass } from '../lib/ios-background-recorder';

// Detecta se é Safari ou iOS
const isSafari = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium');
};

const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

// Obtém o AudioContext correto (com fallback para webkit)
const getAudioContextClass = (): typeof AudioContext => {
  return window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
};

interface StopRecordingResult {
  blob: Blob;
  duration: number;
}

interface UseRobustRecorderReturn {
  /** Inicia a gravação */
  startRecording: () => Promise<boolean>;
  /** Para a gravação e retorna o blob de áudio com duração */
  stopRecording: () => Promise<StopRecordingResult | null>;
  /** Pausa a gravação */
  pauseRecording: () => void;
  /** Retoma a gravação pausada */
  resumeRecording: () => void;
  /** Descarta a gravação atual sem salvar */
  discardRecording: () => void;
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
  /** Duração da gravação em segundos (alias para duration) */
  recordingTime: number;
}

interface UseRobustRecorderOptions {
  /** Taxa de amostragem (padrão: automático - 44100 para Safari, 16000 para outros) */
  sampleRate?: number;
  /** Callback chamado quando há erro */
  onError?: (error: Error) => void;
  /** Habilita gravação em background no iOS (requer PWA) */
  enableBackgroundRecording?: boolean;
}

export function useRobustRecorder(options: UseRobustRecorderOptions = {}): UseRobustRecorderReturn {
  // Safari/iOS exige sample rate de 44100 ou 48000 Hz
  const isAppleDevice = isSafari() || isIOS();
  const defaultSampleRate = isAppleDevice ? 44100 : 16000;
  const {
    sampleRate = defaultSampleRate,
    onError,
    enableBackgroundRecording = true, // Habilitado por padrão
  } = options;

  // Ref para controlar se o background audio foi inicializado
  const backgroundAudioInitializedRef = useRef(false);

  // Ref para controlar se o keep-alive foi inicializado
  const keepAliveInitializedRef = useRef(false);

  // Guarda o sample rate efetivo usado (pode mudar baseado no contexto)
  const effectiveSampleRateRef = useRef<number>(sampleRate);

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
  const gainNodeRef = useRef<GainNode | null>(null); // Para hack do Safari/iOS
  const audioChunksRef = useRef<Float32Array[]>([]);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const isWorkletLoadedRef = useRef(false);
  // FIX: Ref para listener de mudança de permissão do microfone
  const permissionStatusRef = useRef<PermissionStatus | null>(null);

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

    // FIX: Remove listener de mudança de permissão do microfone
    if (permissionStatusRef.current) {
      permissionStatusRef.current.onchange = null;
      permissionStatusRef.current = null;
    }

    // Remove classes CSS de gravação ativa
    document.documentElement.classList.remove('recording-active');
    document.body.classList.remove('recording-active');

    // Para o iOS Audio Bypass
    if (iosAudioBypass.isEnabled()) {
      iosAudioBypass.disable();
      console.log('[useRobustRecorder] iOS Audio Bypass desativado');
    }

    // Notifica o Service Worker para parar
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration('/background-audio-sw.js')
        .then(reg => {
          if (reg?.active) {
            reg.active.postMessage({ type: 'STOP_AUDIO' });
          }
        })
        .catch(() => {});
    }

    // Para o áudio em background (iOS)
    if (backgroundAudioInitializedRef.current) {
      backgroundAudioService.stop();
      console.log('[useRobustRecorder] Background audio parado');
    }

    // Para o keep-alive service (iOS sem PWA)
    if (keepAliveInitializedRef.current) {
      keepAliveService.stop();
      keepAliveInitializedRef.current = false;
      console.log('[useRobustRecorder] Keep-alive service parado');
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

    // Desconecta o GainNode (hack Safari/iOS)
    if (gainNodeRef.current) {
      try {
        gainNodeRef.current.disconnect();
      } catch (e) {
        // Ignora erros de cleanup
      }
      gainNodeRef.current = null;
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
      // 1. Solicita permissão do microfone com configurações otimizadas
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1, // Mono - voz não precisa de estéreo
        }
      });
      streamRef.current = stream;

      // FIX: Monitora mudanças de permissão do microfone (ex: revogação mid-gravação)
      try {
        if ('permissions' in navigator) {
          const permissionStatus = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          permissionStatusRef.current = permissionStatus;

          permissionStatus.onchange = () => {
            if (permissionStatus.state === 'denied') {
              console.error('[useRobustRecorder] Permissão do microfone revogada durante gravação');
              setError('Permissão do microfone foi revogada. A gravação será interrompida.');
              onError?.(new Error('Microphone permission revoked'));
              cleanup();
              setIsRecording(false);
              setIsPaused(false);
            }
          };
        }
      } catch (permError) {
        // Permissions API pode não estar disponível em todos os navegadores
        console.warn('[useRobustRecorder] Não foi possível monitorar permissões:', permError);
      }

      // 2. Cria o AudioContext com fallback para webkit (Safari)
      const AudioContextClass = getAudioContextClass();
      const context = new AudioContextClass({ sampleRate });
      audioContextRef.current = context;

      // Guarda o sample rate efetivo (pode diferir do solicitado)
      effectiveSampleRateRef.current = context.sampleRate;
      console.log(`[useRobustRecorder] Sample rate: solicitado=${sampleRate}, efetivo=${context.sampleRate}`);

      // Resume o contexto se necessário (Safari às vezes inicia suspenso)
      if (context.state === 'suspended') {
        await context.resume();
      }

      // 3. Carrega o módulo do AudioWorklet
      if (!isWorkletLoadedRef.current) {
        try {
          await context.audioWorklet.addModule('/audio-processor.js');
          isWorkletLoadedRef.current = true;
          console.log('[useRobustRecorder] AudioWorklet carregado com sucesso');
        } catch (e) {
          throw new Error('Não foi possível carregar o processador de áudio. Verifique se o arquivo está na pasta public.');
        }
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
      // FIX: Trata todos os tipos de mensagens incluindo erros e warnings
      workletNode.port.onmessage = (event) => {
        const message = event.data;

        switch (message.type) {
          case 'audio-chunk':
            audioChunksRef.current.push(message.data);
            break;

          case 'started':
            console.log('[useRobustRecorder] Worklet confirmou início');
            break;

          case 'stopped':
            console.log('[useRobustRecorder] Worklet confirmou parada', message.stats);
            break;

          case 'paused':
            console.log('[useRobustRecorder] Worklet confirmou pausa');
            break;

          case 'resumed':
            console.log('[useRobustRecorder] Worklet confirmou retomada');
            break;

          case 'warning':
            // FIX: Trata warnings do AudioWorklet (ex: microfone sem dados)
            console.warn('[useRobustRecorder] Warning do Worklet:', message.message);
            // Não define error para warnings, apenas loga
            break;

          case 'error':
            // FIX: Trata erros do AudioWorklet
            console.error('[useRobustRecorder] Erro do Worklet:', message.message);
            setError(message.message);
            onError?.(new Error(message.message));
            break;

          default:
            console.log('[useRobustRecorder] Mensagem do Worklet:', message);
        }
      };

      // 8. Conecta o grafo de áudio
      source.connect(workletNode);

      // HACK CRUCIAL PARA SAFARI/iOS:
      // O grafo de áudio precisa estar conectado ao destino final para processar,
      // senão o iOS pausa o processamento para economizar bateria.
      // Solução: Conectamos a um GainNode com volume MUITO baixo (0.01).
      // IMPORTANTE: Volume 0 não funciona bem no iOS - precisa ser > 0 para iOS detectar como "tocando áudio"
      const zeroGain = context.createGain();
      zeroGain.gain.value = 0.01; // Volume muito baixo mas > 0 - iOS detecta como áudio ativo
      gainNodeRef.current = zeroGain;

      workletNode.connect(zeroGain);
      zeroGain.connect(context.destination);

      // 9. Envia comando para iniciar gravação no worklet
      workletNode.port.postMessage('start');

      // 10. Inicia KeepAlive service para iOS (funciona SEM PWA)
      // Este é o principal mecanismo para manter a gravação ativa no iOS Safari
      if (enableBackgroundRecording && isAppleDevice) {
        try {
          // Adiciona classes CSS para manter app ativo
          document.documentElement.classList.add('recording-active');
          document.body.classList.add('recording-active');

          // Inicia o iOS Audio Bypass (ultrassom para manter contexto vivo)
          iosAudioBypass.enable();
          console.log('[useRobustRecorder] iOS Audio Bypass ativado');

          // Inicia o KeepAliveService (Wake Lock + NoSleep Video + Audio mínimo)
          if (!keepAliveInitializedRef.current) {
            await keepAliveService.start({
              onScreenLockAcquired: () => {
                console.log('[useRobustRecorder] Tela mantida ligada');
              },
              onScreenLockReleased: () => {
                console.log('[useRobustRecorder] Wake Lock liberado - tentando re-adquirir');
              },
              onError: (err) => {
                console.warn('[useRobustRecorder] Erro no keep-alive:', err);
              }
            });
            keepAliveInitializedRef.current = true;
            console.log('[useRobustRecorder] KeepAlive service iniciado para iOS');
          }

          // Também inicia o BackgroundAudioService para redundância
          if (!backgroundAudioInitializedRef.current) {
            await backgroundAudioService.initialize({
              onPause: () => {
                console.log('[useRobustRecorder] MediaSession: pause solicitado');
              },
              onStop: () => {
                console.log('[useRobustRecorder] MediaSession: stop solicitado');
              },
              onError: (err) => {
                console.warn('[useRobustRecorder] Erro no background audio:', err);
              }
            });
            backgroundAudioInitializedRef.current = true;
          }
          await backgroundAudioService.start();
          backgroundAudioService.updateMetadata('Gravando Consulta', 'Med Briefing');
          console.log('[useRobustRecorder] Background audio iniciado para iOS');

          // Registra o Service Worker de background audio
          if ('serviceWorker' in navigator) {
            try {
              const swReg = await navigator.serviceWorker.register('/background-audio-sw.js');
              const sw = swReg.active || swReg.waiting || swReg.installing;
              if (sw) {
                sw.postMessage({ type: 'START_AUDIO' });
                console.log('[useRobustRecorder] Background audio SW notificado');
              }
            } catch (swError) {
              console.warn('[useRobustRecorder] Background SW registration failed:', swError);
            }
          }
        } catch (bgError) {
          console.warn('[useRobustRecorder] Não foi possível iniciar serviços de background:', bgError);
          // Não é crítico - gravação continua sem serviços de background
        }
      }

      // 11. Inicia contador de duração
      setDuration(0);
      durationIntervalRef.current = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);

      // 12. Atualiza estados
      setIsRecording(true);
      setIsPaused(false);

      const deviceInfo = isAppleDevice ? '(Safari/iOS detectado)' : '(Chrome/Firefox)';
      console.log(`[useRobustRecorder] Gravação iniciada com sucesso ${deviceInfo}`);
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
  }, [sampleRate, isWorkletSupported, isAppleDevice, onError, cleanup, enableBackgroundRecording]);

  /**
   * Para a gravação e retorna o blob com duração
   */
  const stopRecording = useCallback(async (): Promise<StopRecordingResult | null> => {
    if (!isRecording) {
      return null;
    }

    // Captura a duração atual antes de parar o timer
    const finalDuration = duration;

    // Para o contador de duração
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }

    // Envia comando de parada para o worklet
    if (workletNodeRef.current) {
      workletNodeRef.current.port.postMessage('stop');
    }

    // Pequeno delay para garantir que o último chunk do buffer chegue
    await new Promise(resolve => setTimeout(resolve, 100));

    // Captura os chunks e o sample rate efetivo antes do cleanup
    const chunks = [...audioChunksRef.current];
    const finalSampleRate = effectiveSampleRateRef.current;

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

    // Converte para WAV usando o sample rate efetivo
    try {
      const wavBlob = float32ChunksToWav(chunks, finalSampleRate);
      const actualDuration = calculateDuration(chunks, finalSampleRate);

      console.log('[useRobustRecorder] Gravação finalizada:', {
        chunks: chunks.length,
        totalSamples: chunks.reduce((acc, c) => acc + c.length, 0),
        sampleRate: finalSampleRate,
        duration: actualDuration.toFixed(2) + 's',
        blobSize: (wavBlob.size / 1024).toFixed(2) + 'KB'
      });

      return {
        blob: wavBlob,
        duration: finalDuration > 0 ? finalDuration : Math.round(actualDuration),
      };
    } catch (err) {
      console.error('[useRobustRecorder] Erro ao converter áudio:', err);
      setError('Erro ao processar gravação');
      return null;
    }
  }, [isRecording, duration, cleanup]);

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

  /**
   * Descarta a gravação atual sem salvar
   */
  const discardRecording = useCallback(() => {
    console.log('[useRobustRecorder] Descartando gravação');

    // Limpa recursos de áudio
    cleanup();

    // Limpa chunks de áudio acumulados
    audioChunksRef.current = [];

    // Reseta estados
    setIsRecording(false);
    setIsPaused(false);
    setDuration(0);
    setError(null);

    console.log('[useRobustRecorder] Gravação descartada');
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
    isWorkletSupported,
    // Alias para compatibilidade com RecordingInterface
    recordingTime: duration,
  };
}
