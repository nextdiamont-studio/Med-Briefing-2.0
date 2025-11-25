/**
 * KeepAliveService
 *
 * Serviço para manter gravação ativa no iOS Safari SEM precisar de PWA.
 *
 * ============================================================================
 * DOCUMENTAÇÃO DOS WORKAROUNDS iOS
 * ============================================================================
 *
 * PROBLEMA:
 * iOS Safari suspende páginas web para economizar bateria quando:
 * - Usuário troca de aba
 * - Tela é bloqueada
 * - App vai para background
 *
 * TÉCNICAS UTILIZADAS (em ordem de confiabilidade):
 *
 * 1. SCREEN WAKE LOCK API (requestWakeLock)
 *    - Impede a tela de desligar automaticamente
 *    - Disponível: Safari 16.1+ / Chrome 84+
 *    - POR QUE FUNCIONA: API nativa do sistema operacional
 *    - LIMITAÇÃO: Só funciona com tela visível
 *
 * 2. NOSLEEP VIDEO PATTERN (startNoSleepVideo)
 *    - Reproduz vídeo invisível de 1x1 pixel em loop
 *    - POR QUE FUNCIONA: iOS não suspende páginas reproduzindo vídeo
 *    - TÉCNICA: Vídeo WebM minimalista codificado em base64
 *    - LIMITAÇÃO: Pode não funcionar em todos os dispositivos
 *
 * 3. AUDIO COM VOLUME MÍNIMO (startMinimalAudio)
 *    - Oscilador em 20Hz (limite inferior da audição) + Audio element
 *    - Volume 0.01 (1%) - quase inaudível mas detectável pelo iOS
 *    - POR QUE NÃO 0: iOS trata volume=0 como "não tocando áudio"
 *    - POR QUE 20Hz: No limite da audição humana, menos intrusivo
 *
 * 4. ATIVIDADE PERIÓDICA (startPeriodicActivity)
 *    - setInterval a cada 1 segundo mantém event loop ativo
 *    - Re-adquire Wake Lock se necessário
 *    - POR QUE FUNCIONA: iOS não suspende páginas com JS ativo
 *
 * 5. VISIBILITY CHANGE HANDLER (handleVisibilityChange)
 *    - Restaura recursos quando página volta ao foco
 *    - Resume AudioContext se foi suspenso
 *    - Re-adquire Wake Lock
 *
 * IMPORTANTE:
 * - Funciona APENAS enquanto Safari está aberto (pode estar em outra aba)
 * - Se Safari for fechado completamente, gravação para
 * - PWA instalado na home tem melhor suporte para background
 *
 * REFERÊNCIAS:
 * - NoSleep.js: https://github.com/richtr/NoSleep.js
 * - Wake Lock API: https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API
 */

// Detecta iOS
export const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

// Detecta Safari
export const isSafari = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome') && !ua.includes('chromium');
};

interface KeepAliveCallbacks {
  onScreenLockAcquired?: () => void;
  onScreenLockReleased?: () => void;
  onError?: (error: Error) => void;
}

class KeepAliveService {
  private wakeLock: WakeLockSentinel | null = null;
  private noSleepVideo: HTMLVideoElement | null = null;
  private audioElement: HTMLAudioElement | null = null;
  private audioContext: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private keepAliveInterval: NodeJS.Timeout | null = null;
  private isActive: boolean = false;
  private callbacks: KeepAliveCallbacks = {};
  // FIX: Armazena URL do Blob para cleanup adequado (evita memory leak)
  private audioElementBlobUrl: string | null = null;
  // FIX: Flag para controlar se o visibility handler já foi adicionado
  private visibilityHandlerAdded: boolean = false;

  /**
   * Inicializa o servico de keep-alive
   * DEVE ser chamado em resposta a um gesto do usuario (click/touch)
   */
  async start(callbacks?: KeepAliveCallbacks): Promise<boolean> {
    if (this.isActive) {
      console.log('[KeepAlive] Ja esta ativo');
      return true;
    }

    if (callbacks) {
      this.callbacks = callbacks;
    }

    console.log('[KeepAlive] Iniciando servico...');

    try {
      // 1. Tenta Screen Wake Lock (mais confiavel, mas nem sempre disponivel)
      await this.requestWakeLock();

      // 2. Inicia NoSleep video (fallback para iOS)
      this.startNoSleepVideo();

      // 3. Inicia audio com volume minimo
      await this.startMinimalAudio();

      // 4. Inicia ping periodico para manter JS ativo
      this.startPeriodicActivity();

      // 5. Monitora mudancas de visibilidade
      this.setupVisibilityHandler();

      this.isActive = true;
      console.log('[KeepAlive] Servico iniciado com sucesso');
      return true;

    } catch (error) {
      console.error('[KeepAlive] Erro ao iniciar:', error);
      this.callbacks.onError?.(error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  /**
   * Para o servico de keep-alive
   */
  stop(): void {
    console.log('[KeepAlive] Parando servico...');

    // Para Wake Lock
    this.releaseWakeLock();

    // Para NoSleep video
    this.stopNoSleepVideo();

    // Para audio
    this.stopMinimalAudio();

    // Para ping periodico
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }

    // Remove listener de visibilidade
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    // FIX: Reseta flag de visibility handler
    this.visibilityHandlerAdded = false;

    this.isActive = false;
    console.log('[KeepAlive] Servico parado');
  }

  /**
   * Verifica se o servico esta ativo
   */
  getIsActive(): boolean {
    return this.isActive;
  }

  // ==================== SCREEN WAKE LOCK ====================

  private async requestWakeLock(): Promise<void> {
    if (!('wakeLock' in navigator)) {
      console.log('[KeepAlive] Wake Lock API nao suportada');
      return;
    }

    try {
      this.wakeLock = await navigator.wakeLock.request('screen');
      console.log('[KeepAlive] Wake Lock adquirido - tela permanecera ligada');

      this.wakeLock.addEventListener('release', () => {
        console.log('[KeepAlive] Wake Lock liberado');
        this.callbacks.onScreenLockReleased?.();
        this.wakeLock = null;
      });

      this.callbacks.onScreenLockAcquired?.();
    } catch (err) {
      console.warn('[KeepAlive] Nao foi possivel adquirir Wake Lock:', err);
    }
  }

  private async releaseWakeLock(): Promise<void> {
    if (this.wakeLock) {
      try {
        await this.wakeLock.release();
        this.wakeLock = null;
      } catch (err) {
        console.warn('[KeepAlive] Erro ao liberar Wake Lock:', err);
      }
    }
  }

  // ==================== NOSLEEP VIDEO (iOS) ====================

  /**
   * Tecnica NoSleep: Reproduz um video inline em loop
   * O iOS mantem o browser ativo enquanto um video esta tocando
   */
  private startNoSleepVideo(): void {
    if (this.noSleepVideo) return;

    // Cria video com src de dados minimo (video transparente 1x1 pixel)
    // Este e um video WebM minimo codificado em base64
    const webmData = 'data:video/webm;base64,GkXfowEAAAAAAAAfQoaBAUL3gQFC8oEEQvOBCEKChHdlYm1Ch4EEQoWBAhhTgGcBAAAAAAAVkhFNm3RALE27i1OrhBVJqWZTrIHfTbuMU6uEFlSua1OsggEwTbuMU6uEHFO7a1OsggIz7AEBAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVVJJJQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

    this.noSleepVideo = document.createElement('video');
    this.noSleepVideo.setAttribute('playsinline', '');
    this.noSleepVideo.setAttribute('webkit-playsinline', '');
    this.noSleepVideo.setAttribute('muted', '');
    this.noSleepVideo.muted = true;
    this.noSleepVideo.loop = true;
    this.noSleepVideo.src = webmData;

    // Estilo para esconder completamente
    this.noSleepVideo.style.cssText = `
      position: fixed;
      top: -9999px;
      left: -9999px;
      width: 1px;
      height: 1px;
      opacity: 0;
      pointer-events: none;
    `;

    document.body.appendChild(this.noSleepVideo);

    // Tenta reproduzir
    this.noSleepVideo.play().then(() => {
      console.log('[KeepAlive] NoSleep video iniciado');
    }).catch(err => {
      console.warn('[KeepAlive] Nao foi possivel iniciar NoSleep video:', err);
    });
  }

  private stopNoSleepVideo(): void {
    if (this.noSleepVideo) {
      this.noSleepVideo.pause();
      this.noSleepVideo.remove();
      this.noSleepVideo = null;
    }
  }

  // ==================== AUDIO MINIMO ====================

  /**
   * Reproduz audio com volume muito baixo (0.01)
   * Diferente de volume 0, isso faz o iOS detectar como "tocando musica"
   */
  private async startMinimalAudio(): Promise<void> {
    try {
      // Metodo 1: AudioContext com oscilador
      const AudioContextClass = window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      if (AudioContextClass) {
        this.audioContext = new AudioContextClass();

        // Resume se necessario
        if (this.audioContext.state === 'suspended') {
          await this.audioContext.resume();
        }

        // Cria oscilador com frequencia muito baixa (quase inaudivel)
        this.oscillator = this.audioContext.createOscillator();
        this.oscillator.frequency.value = 20; // 20Hz - no limite da audicao humana
        this.oscillator.type = 'sine';

        // Gain com volume MUITO baixo mas NAO zero
        this.gainNode = this.audioContext.createGain();
        this.gainNode.gain.value = 0.01; // 1% - quase inaudivel mas iOS detecta

        this.oscillator.connect(this.gainNode);
        this.gainNode.connect(this.audioContext.destination);
        this.oscillator.start();

        console.log('[KeepAlive] Audio minimo iniciado (oscillator 20Hz, gain 0.01)');
      }

      // Metodo 2: Elemento de audio HTML como backup
      this.startAudioElement();

    } catch (err) {
      console.warn('[KeepAlive] Erro ao iniciar audio minimo:', err);
    }
  }

  private startAudioElement(): void {
    // Gera WAV de silencio (quase - com pequena onda)
    const sampleRate = 44100;
    const duration = 1;
    const numSamples = sampleRate * duration;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    // WAV Header
    this.writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    this.writeString(view, 8, 'WAVE');
    this.writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    this.writeString(view, 36, 'data');
    view.setUint32(40, numSamples * 2, true);

    // Audio data - onda muito suave em vez de silencio total
    for (let i = 0; i < numSamples; i++) {
      // Onda senoidal muito suave (amplitude ~1% do maximo)
      const sample = Math.sin(2 * Math.PI * 20 * i / sampleRate) * 327; // ~1% de 32767
      view.setInt16(44 + i * 2, sample, true);
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    // FIX: Armazena a URL para poder liberar depois (evita memory leak)
    this.audioElementBlobUrl = URL.createObjectURL(blob);

    this.audioElement = new Audio();
    this.audioElement.src = this.audioElementBlobUrl;
    this.audioElement.loop = true;
    this.audioElement.volume = 0.01; // Volume muito baixo
    this.audioElement.setAttribute('playsinline', 'true');
    this.audioElement.setAttribute('webkit-playsinline', 'true');

    this.audioElement.play().then(() => {
      console.log('[KeepAlive] Audio element iniciado');
    }).catch(err => {
      console.warn('[KeepAlive] Nao foi possivel iniciar audio element:', err);
    });
  }

  private writeString(view: DataView, offset: number, string: string): void {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  }

  private stopMinimalAudio(): void {
    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch (e) {}
      this.oscillator = null;
    }

    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch (e) {}
      this.gainNode = null;
    }

    if (this.audioContext) {
      try {
        this.audioContext.close();
      } catch (e) {}
      this.audioContext = null;
    }

    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.src = '';
      this.audioElement = null;
    }

    // FIX: Libera a URL do Blob para evitar memory leak
    if (this.audioElementBlobUrl) {
      URL.revokeObjectURL(this.audioElementBlobUrl);
      this.audioElementBlobUrl = null;
    }
  }

  // ==================== PERIODIC ACTIVITY ====================

  /**
   * Faz pequenas operacoes periodicas para manter o JS ativo
   */
  private startPeriodicActivity(): void {
    if (this.keepAliveInterval) return;

    this.keepAliveInterval = setInterval(() => {
      // Operacao minima para manter o event loop ativo
      const now = Date.now();

      // Verifica se precisa re-adquirir Wake Lock
      if (!this.wakeLock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
        this.requestWakeLock();
      }

      // Log periodico (a cada 30 segundos)
      if (now % 30000 < 1000) {
        console.log('[KeepAlive] Ping - servico ativo');
      }
    }, 1000);

    console.log('[KeepAlive] Atividade periodica iniciada');
  }

  // ==================== VISIBILITY HANDLER ====================

  private handleVisibilityChange = async (): Promise<void> => {
    if (document.visibilityState === 'visible') {
      console.log('[KeepAlive] App voltou ao foco - restaurando recursos');

      // Tenta re-adquirir Wake Lock
      if (!this.wakeLock) {
        await this.requestWakeLock();
      }

      // Resume AudioContext se suspenso
      if (this.audioContext && this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      // Resume NoSleep video
      if (this.noSleepVideo && this.noSleepVideo.paused) {
        this.noSleepVideo.play().catch(() => {});
      }

      // Resume audio element
      if (this.audioElement && this.audioElement.paused) {
        this.audioElement.play().catch(() => {});
      }
    } else {
      console.log('[KeepAlive] App perdeu foco - recursos continuam ativos');
    }
  };

  private setupVisibilityHandler(): void {
    // FIX: Evita adicionar listener duplicado
    if (this.visibilityHandlerAdded) {
      return;
    }
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.visibilityHandlerAdded = true;
  }
}

// Exporta instancia singleton
export const keepAliveService = new KeepAliveService();

// Exporta classe para testes
export { KeepAliveService };
