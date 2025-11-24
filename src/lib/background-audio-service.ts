/**
 * BackgroundAudioService
 *
 * Serviço para manter a gravação de áudio ativa em background no iOS/Safari.
 *
 * COMO FUNCIONA:
 * O iOS suspende JavaScript de apps web quando vão para background.
 * A única exceção é quando há áudio sendo reproduzido.
 *
 * Este serviço:
 * 1. Cria e toca um áudio silencioso em loop
 * 2. Configura MediaSession API para controles na tela de bloqueio
 * 3. Mantém o app "vivo" enquanto grava
 *
 * REQUISITOS:
 * - App deve estar instalado como PWA (Add to Home Screen)
 * - Usuário deve interagir com a página antes (click/touch)
 * - iOS 14.5+ para melhor suporte
 */

// Detecta se é iOS
export const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

// Detecta se é Safari
export const isSafari = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium');
};

// Detecta se está rodando como PWA instalada
export const isRunningAsPWA = (): boolean => {
  // iOS Safari standalone mode
  if ('standalone' in window.navigator) {
    return (window.navigator as Navigator & { standalone: boolean }).standalone === true;
  }
  // Android/Chrome PWA
  if (window.matchMedia('(display-mode: standalone)').matches) {
    return true;
  }
  // Fallback: check if no browser UI
  return window.matchMedia('(display-mode: fullscreen)').matches;
};

// Interface para callbacks
interface BackgroundAudioCallbacks {
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
  onError?: (error: Error) => void;
}

class BackgroundAudioService {
  private audioContext: AudioContext | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isPlaying: boolean = false;
  private callbacks: BackgroundAudioCallbacks = {};

  /**
   * Inicializa o serviço de áudio em background
   */
  async initialize(callbacks?: BackgroundAudioCallbacks): Promise<boolean> {
    if (callbacks) {
      this.callbacks = callbacks;
    }

    try {
      // Método 1: Usar AudioContext com oscilador silencioso (mais confiável)
      await this.initializeAudioContext();

      // Método 2: Criar elemento de áudio como fallback
      this.initializeAudioElement();

      // Configura MediaSession para controles na lock screen
      this.setupMediaSession();

      console.log('[BackgroundAudio] Serviço inicializado com sucesso');
      return true;
    } catch (error) {
      console.error('[BackgroundAudio] Erro ao inicializar:', error);
      this.callbacks.onError?.(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  /**
   * Inicializa AudioContext com oscilador silencioso
   */
  private async initializeAudioContext(): Promise<void> {
    const AudioContextClass = window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    if (!AudioContextClass) {
      throw new Error('AudioContext não suportado');
    }

    this.audioContext = new AudioContextClass();

    // Cria oscilador com frequência muito baixa (inaudível)
    this.oscillator = this.audioContext.createOscillator();
    this.oscillator.frequency.value = 1; // 1Hz - inaudível
    this.oscillator.type = 'sine';

    // Cria gain node com volume zero
    this.gainNode = this.audioContext.createGain();
    this.gainNode.gain.value = 0.001; // Praticamente silencioso

    // Conecta: oscilador -> gain -> destino
    this.oscillator.connect(this.gainNode);
    this.gainNode.connect(this.audioContext.destination);

    console.log('[BackgroundAudio] AudioContext configurado');
  }

  /**
   * Inicializa elemento de áudio HTML como fallback
   */
  private initializeAudioElement(): void {
    // Cria áudio silencioso usando data URI (WAV de 1 segundo de silêncio)
    const silentWavDataUri = this.generateSilentWavDataUri();

    this.audioElement = new Audio();
    this.audioElement.src = silentWavDataUri;
    this.audioElement.loop = true;
    this.audioElement.volume = 0.01; // Volume muito baixo
    this.audioElement.muted = false; // NÃO pode estar muted no iOS

    // Importante para iOS
    this.audioElement.setAttribute('playsinline', 'true');
    this.audioElement.setAttribute('webkit-playsinline', 'true');

    // Event listeners
    this.audioElement.addEventListener('play', () => {
      console.log('[BackgroundAudio] Áudio HTML iniciou');
    });

    this.audioElement.addEventListener('pause', () => {
      console.log('[BackgroundAudio] Áudio HTML pausou');
      // Tenta retomar automaticamente se ainda deveria estar tocando
      if (this.isPlaying) {
        this.audioElement?.play().catch(() => {});
      }
    });

    this.audioElement.addEventListener('error', (e) => {
      console.error('[BackgroundAudio] Erro no áudio HTML:', e);
    });

    console.log('[BackgroundAudio] Elemento de áudio configurado');
  }

  /**
   * Gera um WAV de silêncio como Data URI
   */
  private generateSilentWavDataUri(): string {
    const sampleRate = 44100;
    const duration = 1; // 1 segundo
    const numSamples = sampleRate * duration;
    const numChannels = 1;
    const bitsPerSample = 16;

    const blockAlign = numChannels * (bitsPerSample / 8);
    const byteRate = sampleRate * blockAlign;
    const dataSize = numSamples * blockAlign;

    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // WAV Header
    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    this.writeString(view, 8, 'WAVE');
    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    this.writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // Dados de áudio (silêncio = zeros)
    // Já está zerado por padrão no ArrayBuffer

    // Converte para base64
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64 = btoa(binary);

    return `data:audio/wav;base64,${base64}`;
  }

  private writeString(view: DataView, offset: number, string: string): void {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  /**
   * Configura MediaSession API para controles na tela de bloqueio
   */
  private setupMediaSession(): void {
    if (!('mediaSession' in navigator)) {
      console.warn('[BackgroundAudio] MediaSession não suportado');
      return;
    }

    // Metadata que aparece na lock screen
    navigator.mediaSession.metadata = new MediaMetadata({
      title: 'Gravando Consulta',
      artist: 'Med Briefing',
      album: 'Gravação de Áudio',
      artwork: [
        { src: '/icons/icon.svg', sizes: '512x512', type: 'image/svg+xml' },
        { src: '/favicon.svg', sizes: '512x512', type: 'image/svg+xml' },
      ]
    });

    // Handlers para controles de mídia
    navigator.mediaSession.setActionHandler('play', () => {
      console.log('[BackgroundAudio] MediaSession: play');
      this.callbacks.onPlay?.();
    });

    navigator.mediaSession.setActionHandler('pause', () => {
      console.log('[BackgroundAudio] MediaSession: pause');
      this.callbacks.onPause?.();
    });

    navigator.mediaSession.setActionHandler('stop', () => {
      console.log('[BackgroundAudio] MediaSession: stop');
      this.callbacks.onStop?.();
    });

    console.log('[BackgroundAudio] MediaSession configurado');
  }

  /**
   * Inicia a reprodução de áudio silencioso (mantém app vivo em background)
   */
  async start(): Promise<boolean> {
    if (this.isPlaying) {
      console.log('[BackgroundAudio] Já está tocando');
      return true;
    }

    try {
      // Inicia AudioContext se suspenso
      if (this.audioContext?.state === 'suspended') {
        await this.audioContext.resume();
      }

      // Inicia oscilador
      if (this.oscillator && this.audioContext) {
        try {
          this.oscillator.start();
        } catch (e) {
          // Oscilador já pode ter sido iniciado antes
          // Cria um novo
          this.oscillator = this.audioContext.createOscillator();
          this.oscillator.frequency.value = 1;
          this.oscillator.type = 'sine';
          if (this.gainNode) {
            this.oscillator.connect(this.gainNode);
          }
          this.oscillator.start();
        }
      }

      // Inicia elemento de áudio HTML
      if (this.audioElement) {
        try {
          await this.audioElement.play();
        } catch (e) {
          console.warn('[BackgroundAudio] Não foi possível iniciar áudio HTML:', e);
          // Não é crítico se AudioContext funcionar
        }
      }

      // Atualiza MediaSession
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }

      this.isPlaying = true;
      console.log('[BackgroundAudio] Áudio silencioso iniciado');
      return true;

    } catch (error) {
      console.error('[BackgroundAudio] Erro ao iniciar:', error);
      this.callbacks.onError?.(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  /**
   * Para a reprodução de áudio silencioso
   */
  stop(): void {
    try {
      // Para oscilador
      if (this.oscillator) {
        try {
          this.oscillator.stop();
        } catch (e) {
          // Pode já estar parado
        }
        this.oscillator.disconnect();
        this.oscillator = null;
      }

      // Para elemento de áudio
      if (this.audioElement) {
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
      }

      // Atualiza MediaSession
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }

      this.isPlaying = false;
      console.log('[BackgroundAudio] Áudio silencioso parado');

    } catch (error) {
      console.error('[BackgroundAudio] Erro ao parar:', error);
    }
  }

  /**
   * Atualiza os metadados exibidos na lock screen
   */
  updateMetadata(title: string, subtitle?: string): void {
    if (!('mediaSession' in navigator)) return;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: title,
      artist: subtitle || 'Med Briefing',
      album: 'Gravação de Áudio',
      artwork: [
        { src: '/icons/icon.svg', sizes: '512x512', type: 'image/svg+xml' },
        { src: '/favicon.svg', sizes: '512x512', type: 'image/svg+xml' },
      ]
    });
  }

  /**
   * Verifica se o áudio está tocando
   */
  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Limpa todos os recursos
   */
  cleanup(): void {
    this.stop();

    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }

    if (this.audioContext) {
      this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }

    if (this.audioElement) {
      this.audioElement.src = '';
      this.audioElement = null;
    }

    console.log('[BackgroundAudio] Recursos limpos');
  }
}

// Exporta instância singleton
export const backgroundAudioService = new BackgroundAudioService();

// Exporta classe para testes
export { BackgroundAudioService };
