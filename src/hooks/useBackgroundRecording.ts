/**
 * useBackgroundRecording.ts
 *
 * Hook para manter gravação de áudio funcionando em background no iOS/Safari
 *
 * TÉCNICAS UTILIZADAS:
 * 1. Áudio silencioso em loop - Mantém o app "tocando mídia" para iOS não suspender
 * 2. Web Locks API - Previne que a tab seja descartada
 * 3. Wake Lock API - Mantém a tela acordada (quando disponível)
 * 4. Service Worker communication - Mantém o SW ativo
 * 5. Visibility change handling - Gerencia transições foreground/background
 */

import { useRef, useCallback, useEffect } from 'react';

// Detecta dispositivos Apple
const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

const isSafari = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium');
};

const isAppleDevice = (): boolean => isIOS() || isSafari();

interface UseBackgroundRecordingOptions {
  onBackgroundEnter?: () => void;
  onBackgroundExit?: () => void;
  onError?: (error: Error) => void;
}

interface UseBackgroundRecordingReturn {
  /** Inicia proteções de background (chamar quando iniciar gravação) */
  startBackgroundProtection: () => Promise<void>;
  /** Para proteções de background (chamar quando parar gravação) */
  stopBackgroundProtection: () => void;
  /** Indica se o app está em background */
  isInBackground: boolean;
  /** Indica se as proteções estão ativas */
  isProtectionActive: boolean;
}

export function useBackgroundRecording(
  options: UseBackgroundRecordingOptions = {}
): UseBackgroundRecordingReturn {
  const { onBackgroundEnter, onBackgroundExit, onError } = options;

  // Refs para controle
  const silentAudioRef = useRef<HTMLAudioElement | null>(null);
  const wakeLockRef = useRef<any>(null);
  const webLockRef = useRef<any>(null);
  const isProtectionActiveRef = useRef(false);
  const isInBackgroundRef = useRef(false);
  const keepAliveIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const swRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);
  // Ref que sempre aponta para a versão atual de handleVisibilityChange.
  // O listener registrado no DOM é estável (stableVisibilityHandler), evitando
  // listeners zumbi quando handleVisibilityChange é recriado a cada render.
  const visibilityHandlerRef = useRef<() => void>(() => {});

  /**
   * Cria e configura o elemento de áudio silencioso
   */
  const setupSilentAudio = useCallback((): HTMLAudioElement => {
    if (silentAudioRef.current) {
      return silentAudioRef.current;
    }

    const audio = new Audio('/silence.mp3');
    audio.loop = true;
    audio.volume = 0.01; // Volume mínimo mas não zero (iOS pode otimizar zero)
    audio.muted = false;
    audio.playsInline = true;
    (audio as any).webkitPlaysinline = true;

    // Importante: define atributos para iOS
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');

    silentAudioRef.current = audio;
    return audio;
  }, []);

  /**
   * Inicia o áudio silencioso
   */
  const startSilentAudio = useCallback(async () => {
    try {
      const audio = setupSilentAudio();

      // Tenta reproduzir
      await audio.play();
      console.log('[BackgroundRecording] Áudio silencioso iniciado');

      // Monitora se o áudio parou inesperadamente
      audio.onpause = () => {
        if (isProtectionActiveRef.current) {
          console.log('[BackgroundRecording] Áudio pausou, reiniciando...');
          audio.play().catch(() => {});
        }
      };

      audio.onended = () => {
        if (isProtectionActiveRef.current) {
          console.log('[BackgroundRecording] Áudio terminou, reiniciando...');
          audio.currentTime = 0;
          audio.play().catch(() => {});
        }
      };

    } catch (err) {
      console.warn('[BackgroundRecording] Erro ao iniciar áudio silencioso:', err);
      // Não é crítico, continua sem
    }
  }, [setupSilentAudio]);

  /**
   * Para o áudio silencioso
   */
  const stopSilentAudio = useCallback(() => {
    if (silentAudioRef.current) {
      silentAudioRef.current.pause();
      silentAudioRef.current.onpause = null;
      silentAudioRef.current.onended = null;
      silentAudioRef.current = null;
      console.log('[BackgroundRecording] Áudio silencioso parado');
    }
  }, []);

  /**
   * Solicita Wake Lock (mantém tela ligada)
   */
  const requestWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
      console.log('[BackgroundRecording] Wake Lock API não disponível');
      return;
    }

    try {
      wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
      console.log('[BackgroundRecording] Wake Lock adquirido');

      wakeLockRef.current.addEventListener('release', () => {
        console.log('[BackgroundRecording] Wake Lock liberado');
        // Tenta readquirir se ainda estiver gravando
        if (isProtectionActiveRef.current && !document.hidden) {
          requestWakeLock();
        }
      });
    } catch (err) {
      console.warn('[BackgroundRecording] Erro ao adquirir Wake Lock:', err);
    }
  }, []);

  /**
   * Libera Wake Lock
   */
  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      console.log('[BackgroundRecording] Wake Lock liberado manualmente');
    }
  }, []);

  /**
   * Solicita Web Lock (previne descarte da tab)
   */
  const requestWebLock = useCallback(async () => {
    if (!('locks' in navigator)) {
      console.log('[BackgroundRecording] Web Locks API não disponível');
      return;
    }

    try {
      // Cria um lock que será mantido enquanto a gravação estiver ativa
      (navigator as any).locks.request(
        'med-briefing-recording-lock',
        { mode: 'exclusive', ifAvailable: true },
        async (lock: any) => {
          if (lock) {
            console.log('[BackgroundRecording] Web Lock adquirido');
            webLockRef.current = lock;

            // Mantém o lock ativo enquanto isProtectionActiveRef for true
            return new Promise<void>((resolve) => {
              const checkInterval = setInterval(() => {
                if (!isProtectionActiveRef.current) {
                  clearInterval(checkInterval);
                  resolve();
                }
              }, 1000);
            });
          }
        }
      );
    } catch (err) {
      console.warn('[BackgroundRecording] Erro ao adquirir Web Lock:', err);
    }
  }, []);

  /**
   * Notifica Service Worker sobre estado da gravação
   */
  const notifyServiceWorker = useCallback(async (type: 'RECORDING_START' | 'RECORDING_STOP') => {
    try {
      // Tenta usar o background-audio-sw
      if (!swRegistrationRef.current) {
        swRegistrationRef.current = await navigator.serviceWorker.getRegistration('/background-audio-sw.js');
      }

      // Se não encontrar o específico, usa o principal
      if (!swRegistrationRef.current) {
        swRegistrationRef.current = await navigator.serviceWorker.ready;
      }

      if (swRegistrationRef.current?.active) {
        swRegistrationRef.current.active.postMessage({ type });
        console.log(`[BackgroundRecording] Notificado SW: ${type}`);
      }
    } catch (err) {
      console.warn('[BackgroundRecording] Erro ao notificar SW:', err);
    }
  }, []);

  /**
   * Inicia keep-alive para manter comunicação com SW
   */
  const startKeepAlive = useCallback(() => {
    if (keepAliveIntervalRef.current) return;

    keepAliveIntervalRef.current = setInterval(async () => {
      if (!isProtectionActiveRef.current) return;

      try {
        const registration = await navigator.serviceWorker.ready;
        if (registration?.active) {
          registration.active.postMessage({ type: 'PING' });
        }
      } catch (err) {
        // Ignora erros de ping
      }
    }, 15000); // A cada 15 segundos

    console.log('[BackgroundRecording] Keep-alive iniciado');
  }, []);

  /**
   * Para keep-alive
   */
  const stopKeepAlive = useCallback(() => {
    if (keepAliveIntervalRef.current) {
      clearInterval(keepAliveIntervalRef.current);
      keepAliveIntervalRef.current = null;
      console.log('[BackgroundRecording] Keep-alive parado');
    }
  }, []);

  /**
   * Handler para mudança de visibilidade
   */
  const handleVisibilityChange = useCallback(() => {
    if (!isProtectionActiveRef.current) return;

    if (document.hidden) {
      // App foi para background
      isInBackgroundRef.current = true;
      console.log('[BackgroundRecording] App em background');
      onBackgroundEnter?.();

      // Em iOS, tenta garantir que o áudio continua
      if (isAppleDevice() && silentAudioRef.current) {
        silentAudioRef.current.play().catch(() => {});
      }
    } else {
      // App voltou para foreground
      isInBackgroundRef.current = false;
      console.log('[BackgroundRecording] App em foreground');
      onBackgroundExit?.();

      // Readquire Wake Lock se necessário
      if (isProtectionActiveRef.current) {
        requestWakeLock();
      }
    }
  }, [onBackgroundEnter, onBackgroundExit, requestWakeLock]);

  // Mantém o ref sincronizado com a versão mais recente do handler.
  useEffect(() => {
    visibilityHandlerRef.current = handleVisibilityChange;
  }, [handleVisibilityChange]);

  // Handler estável registrado no DOM — referência nunca muda, então o
  // removeEventListener sempre remove exatamente o listener que foi adicionado.
  const stableVisibilityHandler = useCallback(() => {
    visibilityHandlerRef.current?.();
  }, []);

  /**
   * Inicia todas as proteções de background
   */
  const startBackgroundProtection = useCallback(async () => {
    if (isProtectionActiveRef.current) {
      console.log('[BackgroundRecording] Proteção já ativa');
      return;
    }

    console.log('[BackgroundRecording] Iniciando proteções de background...');
    isProtectionActiveRef.current = true;

    try {
      // 1. Inicia áudio silencioso (crítico para iOS)
      if (isAppleDevice()) {
        await startSilentAudio();
      }

      // 2. Solicita Wake Lock
      await requestWakeLock();

      // 3. Solicita Web Lock
      await requestWebLock();

      // 4. Notifica Service Worker
      await notifyServiceWorker('RECORDING_START');

      // 5. Inicia keep-alive
      startKeepAlive();

      // 6. Adiciona listener de visibilidade (handler estável evita zumbis)
      document.addEventListener('visibilitychange', stableVisibilityHandler);

      // 7. Adiciona classe CSS para animação keepalive
      document.documentElement.classList.add('recording-active');
      document.body.classList.add('recording-active');

      console.log('[BackgroundRecording] Todas as proteções ativadas');

    } catch (err) {
      console.error('[BackgroundRecording] Erro ao iniciar proteções:', err);
      onError?.(err instanceof Error ? err : new Error('Erro ao iniciar proteções de background'));
    }
  }, [
    startSilentAudio,
    requestWakeLock,
    requestWebLock,
    notifyServiceWorker,
    startKeepAlive,
    stableVisibilityHandler,
    onError
  ]);

  /**
   * Para todas as proteções de background
   */
  const stopBackgroundProtection = useCallback(() => {
    if (!isProtectionActiveRef.current) {
      return;
    }

    console.log('[BackgroundRecording] Parando proteções de background...');
    isProtectionActiveRef.current = false;
    isInBackgroundRef.current = false;

    // 1. Para áudio silencioso
    stopSilentAudio();

    // 2. Libera Wake Lock
    releaseWakeLock();

    // 3. Web Lock será liberado automaticamente

    // 4. Notifica Service Worker
    notifyServiceWorker('RECORDING_STOP');

    // 5. Para keep-alive
    stopKeepAlive();

    // 6. Remove listener de visibilidade (mesma referência estável adicionada)
    document.removeEventListener('visibilitychange', stableVisibilityHandler);

    // 7. Remove classe CSS
    document.documentElement.classList.remove('recording-active');
    document.body.classList.remove('recording-active');

    console.log('[BackgroundRecording] Todas as proteções desativadas');
  }, [
    stopSilentAudio,
    releaseWakeLock,
    notifyServiceWorker,
    stopKeepAlive,
    stableVisibilityHandler
  ]);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      stopBackgroundProtection();
    };
  }, [stopBackgroundProtection]);

  return {
    startBackgroundProtection,
    stopBackgroundProtection,
    isInBackground: isInBackgroundRef.current,
    isProtectionActive: isProtectionActiveRef.current,
  };
}

export { isIOS, isSafari, isAppleDevice };
