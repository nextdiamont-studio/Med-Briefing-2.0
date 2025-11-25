/**
 * Circuit Breaker Pattern para proteção contra falhas em cascata
 *
 * Estados:
 * - CLOSED: Normal, requisições passam
 * - OPEN: Circuito aberto, requisições falham imediatamente
 * - HALF_OPEN: Testando se o serviço voltou
 */

export type CircuitState = 'closed' | 'open' | 'half-open';

export interface CircuitBreakerOptions {
  /** Número de falhas para abrir o circuito (default: 3) */
  failureThreshold?: number;
  /** Tempo em ms para tentar novamente após abrir (default: 30000 - 30s) */
  resetTimeout?: number;
  /** Tempo em ms para considerar uma falha como "recente" (default: 60000 - 1min) */
  failureWindow?: number;
  /** Callback quando o estado muda */
  onStateChange?: (state: CircuitState, previousState: CircuitState) => void;
}

const defaultOptions: Required<Omit<CircuitBreakerOptions, 'onStateChange'>> = {
  failureThreshold: 3,
  resetTimeout: 30000,
  failureWindow: 60000,
};

export class CircuitBreaker {
  private state: CircuitState = 'closed';
  private failures: number[] = []; // Timestamps das falhas
  private lastFailureTime = 0;
  private readonly options: Required<Omit<CircuitBreakerOptions, 'onStateChange'>> & Pick<CircuitBreakerOptions, 'onStateChange'>;

  constructor(options: CircuitBreakerOptions = {}) {
    this.options = { ...defaultOptions, ...options };
  }

  /**
   * Executa uma função protegida pelo circuit breaker
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    // Verificar estado do circuito
    if (this.state === 'open') {
      // Verificar se passou o tempo de reset
      if (Date.now() - this.lastFailureTime >= this.options.resetTimeout) {
        this.transition('half-open');
      } else {
        throw new CircuitOpenError(
          'Serviço temporariamente indisponível. Tente novamente em alguns segundos.',
          this.getRemainingResetTime()
        );
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  /**
   * Registra sucesso e potencialmente fecha o circuito
   */
  private onSuccess(): void {
    if (this.state === 'half-open') {
      this.transition('closed');
    }
    // Limpar falhas antigas
    this.cleanOldFailures();
  }

  /**
   * Registra falha e potencialmente abre o circuito
   */
  private onFailure(): void {
    const now = Date.now();
    this.failures.push(now);
    this.lastFailureTime = now;

    // Limpar falhas antigas
    this.cleanOldFailures();

    // Verificar se deve abrir o circuito
    if (this.state === 'half-open') {
      this.transition('open');
    } else if (this.state === 'closed' && this.failures.length >= this.options.failureThreshold) {
      this.transition('open');
    }
  }

  /**
   * Remove falhas antigas (fora da janela de tempo)
   */
  private cleanOldFailures(): void {
    const cutoff = Date.now() - this.options.failureWindow;
    this.failures = this.failures.filter(t => t > cutoff);
  }

  /**
   * Transição de estado
   */
  private transition(newState: CircuitState): void {
    if (this.state !== newState) {
      const previousState = this.state;
      this.state = newState;

      if (newState === 'closed') {
        this.failures = [];
      }

      console.log(`[CircuitBreaker] Estado: ${previousState} -> ${newState}`);
      this.options.onStateChange?.(newState, previousState);
    }
  }

  /**
   * Retorna o estado atual do circuito
   */
  getState(): CircuitState {
    // Verificar se deve transicionar para half-open
    if (this.state === 'open' && Date.now() - this.lastFailureTime >= this.options.resetTimeout) {
      return 'half-open';
    }
    return this.state;
  }

  /**
   * Retorna tempo restante até reset (em ms)
   */
  getRemainingResetTime(): number {
    if (this.state !== 'open') return 0;
    const elapsed = Date.now() - this.lastFailureTime;
    return Math.max(0, this.options.resetTimeout - elapsed);
  }

  /**
   * Retorna estatísticas do circuit breaker
   */
  getStats(): { state: CircuitState; failures: number; remainingResetTime: number } {
    return {
      state: this.getState(),
      failures: this.failures.length,
      remainingResetTime: this.getRemainingResetTime(),
    };
  }

  /**
   * Reset manual do circuito
   */
  reset(): void {
    this.transition('closed');
  }
}

/**
 * Erro lançado quando o circuito está aberto
 */
export class CircuitOpenError extends Error {
  constructor(message: string, public remainingResetTime: number) {
    super(message);
    this.name = 'CircuitOpenError';
  }
}

// ====================================================
// INSTÂNCIA PARA API GEMINI
// ====================================================

export const geminiCircuitBreaker = new CircuitBreaker({
  failureThreshold: 3,
  resetTimeout: 30000, // 30 segundos
  failureWindow: 60000, // 1 minuto
  onStateChange: (state, previousState) => {
    if (state === 'open') {
      console.warn('[Gemini Circuit] ⚠️ Circuito ABERTO - API pode estar com problemas');
    } else if (state === 'closed' && previousState === 'half-open') {
      console.log('[Gemini Circuit] ✅ Circuito FECHADO - API voltou ao normal');
    }
  },
});

/**
 * Executa função com proteção de circuit breaker para Gemini
 */
export async function withCircuitBreaker<T>(fn: () => Promise<T>): Promise<T> {
  return geminiCircuitBreaker.execute(fn);
}

/**
 * Verifica se o serviço Gemini está disponível
 */
export function isGeminiAvailable(): boolean {
  return geminiCircuitBreaker.getState() !== 'open';
}

/**
 * Retorna informações sobre o estado do circuit breaker
 */
export function getGeminiCircuitStatus(): {
  available: boolean;
  state: CircuitState;
  message: string;
  retryInSeconds?: number;
} {
  const stats = geminiCircuitBreaker.getStats();

  if (stats.state === 'open') {
    const retryInSeconds = Math.ceil(stats.remainingResetTime / 1000);
    return {
      available: false,
      state: stats.state,
      message: `Serviço temporariamente indisponível. Tente novamente em ${retryInSeconds} segundos.`,
      retryInSeconds,
    };
  }

  if (stats.state === 'half-open') {
    return {
      available: true,
      state: stats.state,
      message: 'Serviço em recuperação. Pode haver instabilidade.',
    };
  }

  return {
    available: true,
    state: stats.state,
    message: 'Serviço disponível.',
  };
}
