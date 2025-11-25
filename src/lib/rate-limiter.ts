/**
 * Rate Limiter para controlar requisições simultâneas e proteger APIs
 * Previne sobrecarga e erros 429 (Too Many Requests)
 */

interface QueuedRequest<T> {
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: unknown) => void;
  priority: number;
}

export class RateLimiter {
  private queue: QueuedRequest<unknown>[] = [];
  private running = 0;
  private readonly maxConcurrent: number;
  private readonly minInterval: number;
  private lastExecutionTime = 0;

  /**
   * @param maxConcurrent Número máximo de requisições simultâneas (default: 2)
   * @param minInterval Intervalo mínimo entre requisições em ms (default: 500)
   */
  constructor(maxConcurrent = 2, minInterval = 500) {
    this.maxConcurrent = maxConcurrent;
    this.minInterval = minInterval;
  }

  /**
   * Executa uma função respeitando os limites de rate
   * @param fn Função assíncrona a ser executada
   * @param priority Prioridade (maior = mais urgente, default: 0)
   */
  async execute<T>(fn: () => Promise<T>, priority = 0): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        execute: fn as () => Promise<unknown>,
        resolve: resolve as (value: unknown) => void,
        reject,
        priority,
      });

      // Ordenar por prioridade (maior primeiro)
      this.queue.sort((a, b) => b.priority - a.priority);

      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.running >= this.maxConcurrent || this.queue.length === 0) {
      return;
    }

    // Verificar intervalo mínimo
    const now = Date.now();
    const timeSinceLastExecution = now - this.lastExecutionTime;

    if (timeSinceLastExecution < this.minInterval) {
      setTimeout(() => this.processQueue(), this.minInterval - timeSinceLastExecution);
      return;
    }

    const request = this.queue.shift();
    if (!request) return;

    this.running++;
    this.lastExecutionTime = Date.now();

    try {
      const result = await request.execute();
      request.resolve(result);
    } catch (error) {
      request.reject(error);
    } finally {
      this.running--;
      // Processar próximo item após intervalo mínimo
      setTimeout(() => this.processQueue(), this.minInterval);
    }
  }

  /**
   * Retorna o número de requisições na fila
   */
  get queueLength(): number {
    return this.queue.length;
  }

  /**
   * Retorna o número de requisições em execução
   */
  get activeCount(): number {
    return this.running;
  }

  /**
   * Limpa a fila (requisições pendentes serão rejeitadas)
   */
  clear(): void {
    const pendingRequests = [...this.queue];
    this.queue = [];
    pendingRequests.forEach(req => {
      req.reject(new Error('Rate limiter queue cleared'));
    });
  }
}

// ====================================================
// INSTÂNCIAS PRÉ-CONFIGURADAS
// ====================================================

/**
 * Rate limiter para chamadas à API Gemini
 * Limita a 2 requisições simultâneas com 1 segundo de intervalo
 */
export const geminiRateLimiter = new RateLimiter(2, 1000);

/**
 * Rate limiter para operações de análise (mais restritivo)
 * Limita a 1 requisição por vez com 2 segundos de intervalo
 */
export const analysisRateLimiter = new RateLimiter(1, 2000);

/**
 * Helper para usar rate limiter com funções
 */
export function withRateLimit<TArgs extends unknown[], TResult>(
  limiter: RateLimiter,
  fn: (...args: TArgs) => Promise<TResult>,
  priority = 0
): (...args: TArgs) => Promise<TResult> {
  return (...args: TArgs) => limiter.execute(() => fn(...args), priority);
}
