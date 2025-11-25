/**
 * ios-background-recorder.ts
 * Proprietary code for background audio capture on iPhone with screen off or out of tab
 *
 * This module provides:
 * - BackgroundAudioRecorder: Main recording class with iOS background support
 * - iOSAudioBypass: Bypass class to keep audio context alive on iOS
 */

// iOS Background Audio Bypass
export class iOSAudioBypass {
  private audio: AudioContext | null = null;
  private source: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private isBypassing: boolean = false;
  private keepAliveInterval: ReturnType<typeof setInterval> | null = null;

  enable(): void {
    if (this.isBypassing) return;

    this.isBypassing = true;

    try {
      // Cria um contexto de áudio persistente
      const AudioContextClass = window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      this.audio = new AudioContextClass();

      // Mantém o contexto ativo
      this.source = this.audio.createOscillator();
      this.gain = this.audio.createGain();

      this.source.connect(this.gain);
      this.gain.connect(this.audio.destination);

      this.source.frequency.value = 18000; // Ultrassom - praticamente inaudível
      this.gain.gain.value = 0.00001; // Volume mínimo

      this.source.start();

      // Previne suspensão com interval
      this.keepAliveInterval = setInterval(() => {
        if (this.audio && this.audio.state === 'suspended') {
          this.audio.resume().catch(() => {});
        }
      }, 500);

      console.log('[iOSAudioBypass] Enabled');
    } catch (error) {
      console.error('[iOSAudioBypass] Error enabling:', error);
      this.isBypassing = false;
    }
  }

  disable(): void {
    this.isBypassing = false;

    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }

    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch (e) {
        // Ignore errors
      }
      this.source = null;
    }

    if (this.gain) {
      this.gain.disconnect();
      this.gain = null;
    }

    if (this.audio) {
      this.audio.close().catch(() => {});
      this.audio = null;
    }

    console.log('[iOSAudioBypass] Disabled');
  }

  isEnabled(): boolean {
    return this.isBypassing;
  }
}

// Callbacks interface
interface BackgroundAudioRecorderCallbacks {
  onDataAvailable?: (data: Blob) => void;
  onError?: (error: Error) => void;
  onStop?: (blob: Blob) => void;
}

// Main Background Audio Recorder Class
export class BackgroundAudioRecorder {
  private mediaRecorder: MediaRecorder | null = null;
  private audioContext: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private isRecording: boolean = false;
  private chunks: Blob[] = [];
  private silentAudio: HTMLAudioElement | null = null;
  private keepAliveWorker: Worker | null = null;
  private keepAliveInterval: ReturnType<typeof setInterval> | null = null;
  private wakeLock: WakeLockSentinel | null = null;
  private swRegistration: ServiceWorkerRegistration | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private callbacks: BackgroundAudioRecorderCallbacks = {};

  constructor(callbacks?: BackgroundAudioRecorderCallbacks) {
    if (callbacks) {
      this.callbacks = callbacks;
    }
  }

  async startRecording(): Promise<boolean> {
    if (this.isRecording) {
      console.log('[BackgroundAudioRecorder] Already recording');
      return true;
    }

    try {
      // Configuração específica para iOS
      const constraints: MediaStreamConstraints = {
        audio: {
          channelCount: 1,
          sampleRate: 44100,
          sampleSize: 16,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        },
        video: false
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);

      // Determina o mimeType suportado
      let mimeType = 'audio/webm';
      if (MediaRecorder.isTypeSupported('audio/mp4')) {
        mimeType = 'audio/mp4';
      } else if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
        mimeType = 'audio/webm;codecs=opus';
      }

      // Configura o MediaRecorder para chunks pequenos
      this.mediaRecorder = new MediaRecorder(this.stream, {
        mimeType: mimeType,
        bitsPerSecond: 128000
      });

      this.chunks = [];

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.chunks.push(event.data);
          this.callbacks.onDataAvailable?.(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: mimeType });
        this.callbacks.onStop?.(blob);
      };

      this.mediaRecorder.onerror = (event) => {
        console.error('[BackgroundAudioRecorder] MediaRecorder error:', event);
        this.callbacks.onError?.(new Error('MediaRecorder error'));
      };

      // Mantém o stream ativo
      this.keepAlive(this.stream);

      // Configura o Service Worker
      await this.setupServiceWorker();

      // Inicia a gravação em chunks de 1 segundo
      this.mediaRecorder.start(1000);

      this.isRecording = true;

      // Mantém o áudio ativo quando o app vai para background
      this.setupBackgroundMode();

      console.log('[BackgroundAudioRecorder] Recording started');
      return true;

    } catch (error) {
      console.error('[BackgroundAudioRecorder] Error starting recording:', error);
      this.callbacks.onError?.(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  private async setupServiceWorker(): Promise<void> {
    if ('serviceWorker' in navigator) {
      try {
        // Tenta registrar o service worker dedicado para background audio
        this.swRegistration = await navigator.serviceWorker.register('/background-audio-sw.js');

        // Espera o service worker estar ativo
        const sw = this.swRegistration.active || this.swRegistration.waiting || this.swRegistration.installing;
        if (sw) {
          sw.postMessage({ type: 'START_AUDIO' });
          console.log('[BackgroundAudioRecorder] Service worker registered and notified');
        }
      } catch (error) {
        console.warn('[BackgroundAudioRecorder] Service worker registration failed:', error);
        // Continua sem service worker
      }
    }
  }

  private keepAlive(stream: MediaStream): void {
    try {
      // Mantém o stream ativo com um tom inaudível
      const AudioContextClass = window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      this.audioContext = new AudioContextClass();
      this.oscillator = this.audioContext.createOscillator();
      this.gainNode = this.audioContext.createGain();

      this.oscillator.connect(this.gainNode);
      this.gainNode.connect(this.audioContext.destination);

      this.oscillator.frequency.value = 20000; // Frequência inaudível (ultrassom)
      this.gainNode.gain.value = 0.0001; // Volume mínimo

      this.oscillator.start();

      // Mantém o contexto ativo
      this.keepAliveInterval = setInterval(() => {
        if (this.audioContext && this.audioContext.state === 'suspended') {
          this.audioContext.resume().catch(() => {});
        }
      }, 1000);

      console.log('[BackgroundAudioRecorder] Keep-alive audio context initialized');
    } catch (error) {
      console.warn('[BackgroundAudioRecorder] Keep-alive initialization failed:', error);
    }
  }

  private setupBackgroundMode(): void {
    // Previne o iOS de suspender o app
    this.requestWakeLock();

    // Detecta quando o app vai para background
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    // Detecta quando a tela é desligada
    window.addEventListener('blur', this.handleBlur);

    // Previne unload durante gravação
    window.addEventListener('beforeunload', this.handleBeforeUnload);
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden' && this.isRecording) {
      console.log('[BackgroundAudioRecorder] App going to background, enabling iOS mode');
      this.iosBackgroundMode();
    }
  };

  private handleBlur = (): void => {
    if (this.isRecording) {
      console.log('[BackgroundAudioRecorder] Window blur, enabling iOS mode');
      this.iosBackgroundMode();
    }
  };

  private handleBeforeUnload = (e: BeforeUnloadEvent): void => {
    if (this.isRecording) {
      // Mantém o áudio ativo
      e.preventDefault();
      e.returnValue = '';
    }
  };

  private async requestWakeLock(): Promise<void> {
    try {
      if ('wakeLock' in navigator) {
        this.wakeLock = await navigator.wakeLock.request('screen');
        console.log('[BackgroundAudioRecorder] Wake lock acquired');

        this.wakeLock.addEventListener('release', () => {
          console.log('[BackgroundAudioRecorder] Wake lock released, attempting to re-acquire');
          if (this.isRecording) {
            this.requestWakeLock();
          }
        });
      }
    } catch (err) {
      console.warn('[BackgroundAudioRecorder] Wake lock failed, using iOS fallback:', err);
      // Fallback para iOS
      this.iosBackgroundMode();
    }
  }

  private iosBackgroundMode(): void {
    // Técnica específica para iOS
    let counter = 0;

    // Mantém o processador ativo com web worker
    try {
      const workerCode = `setInterval(() => postMessage("ping"), 100)`;
      const blob = new Blob([workerCode], { type: 'text/javascript' });
      const workerUrl = URL.createObjectURL(blob);

      if (this.keepAliveWorker) {
        this.keepAliveWorker.terminate();
      }

      this.keepAliveWorker = new Worker(workerUrl);

      this.keepAliveWorker.onmessage = () => {
        counter++;

        // Requisição fetch para manter o contexto (a cada 100 pings = 10 segundos)
        if (counter % 100 === 0) {
          fetch(window.location.href + '?keepalive=' + Date.now(), {
            method: 'HEAD',
            keepalive: true
          }).catch(() => {});
        }
      };

      console.log('[BackgroundAudioRecorder] iOS background worker started');
    } catch (error) {
      console.warn('[BackgroundAudioRecorder] Worker creation failed:', error);
    }

    // Toca um som inaudível periodicamente
    this.playSilentSound();
  }

  private playSilentSound(): void {
    // Data URI de um WAV muito curto e silencioso
    const silentWavBase64 = 'UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

    this.silentAudio = new Audio(`data:audio/wav;base64,${silentWavBase64}`);
    this.silentAudio.volume = 0.001;
    this.silentAudio.loop = true;

    // Importante para iOS
    this.silentAudio.setAttribute('playsinline', 'true');
    (this.silentAudio as HTMLAudioElement & { webkitPlaysinline: boolean }).webkitPlaysinline = true;

    // Tenta tocar
    this.silentAudio.play().catch(() => {
      console.warn('[BackgroundAudioRecorder] Silent audio play failed');
    });

    // Também toca periodicamente para garantir
    const playInterval = setInterval(() => {
      if (this.isRecording && this.silentAudio) {
        this.silentAudio.play().catch(() => {});
      } else {
        clearInterval(playInterval);
      }
    }, 1000);

    console.log('[BackgroundAudioRecorder] Silent sound player started');
  }

  async stopRecording(): Promise<Blob | null> {
    if (!this.isRecording || !this.mediaRecorder) {
      return null;
    }

    return new Promise((resolve) => {
      if (!this.mediaRecorder) {
        resolve(null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
        const blob = new Blob(this.chunks, { type: mimeType });
        this.callbacks.onStop?.(blob);
        this.cleanup();
        resolve(blob);
      };

      this.mediaRecorder.stop();
      this.isRecording = false;

      console.log('[BackgroundAudioRecorder] Recording stopped');
    });
  }

  private cleanup(): void {
    // Remove event listeners
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('beforeunload', this.handleBeforeUnload);

    // Para o keep-alive interval
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }

    // Para o worker
    if (this.keepAliveWorker) {
      this.keepAliveWorker.terminate();
      this.keepAliveWorker = null;
    }

    // Para o áudio silencioso
    if (this.silentAudio) {
      this.silentAudio.pause();
      this.silentAudio.src = '';
      this.silentAudio = null;
    }

    // Para o oscilador
    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch (e) {
        // Ignore
      }
      this.oscillator = null;
    }

    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }

    // Fecha o contexto de áudio
    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    // Para as tracks do stream
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    // Libera o wake lock
    if (this.wakeLock) {
      this.wakeLock.release().catch(() => {});
      this.wakeLock = null;
    }

    // Notifica service worker
    if (this.swRegistration?.active) {
      this.swRegistration.active.postMessage({ type: 'STOP_AUDIO' });
    }

    this.mediaRecorder = null;
    this.chunks = [];

    console.log('[BackgroundAudioRecorder] Cleanup completed');
  }

  getIsRecording(): boolean {
    return this.isRecording;
  }
}

// Singleton instances for easy use
export const iosAudioBypass = new iOSAudioBypass();
export const backgroundAudioRecorder = new BackgroundAudioRecorder();

// Type declarations for Wake Lock API
declare global {
  interface Navigator {
    wakeLock?: {
      request(type: 'screen'): Promise<WakeLockSentinel>;
    };
  }

  interface WakeLockSentinel extends EventTarget {
    readonly released: boolean;
    readonly type: 'screen';
    release(): Promise<void>;
  }
}
