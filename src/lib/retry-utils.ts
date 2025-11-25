/**
 * Utilitários de retry com exponential backoff para operações assíncronas
 * Melhora a resiliência em caso de falhas temporárias de rede ou API
 */

export interface RetryOptions {
  /** Número máximo de tentativas (default: 3) */
  maxRetries?: number;
  /** Delay base em ms (default: 1000) */
  baseDelay?: number;
  /** Delay máximo em ms (default: 30000) */
  maxDelay?: number;
  /** Função para determinar se deve tentar novamente baseado no erro */
  shouldRetry?: (error: unknown, attempt: number) => boolean;
  /** Callback chamado antes de cada retry */
  onRetry?: (error: unknown, attempt: number, delay: number) => void;
}

const defaultOptions: Required<RetryOptions> = {
  maxRetries: 3,
  baseDelay: 1000,
  maxDelay: 30000,
  shouldRetry: (error: unknown) => {
    // Retry em erros de rede ou rate limiting
    if (error instanceof Error) {
      const message = error.message.toLowerCase();
      // Erros que valem retry
      if (
        message.includes('network') ||
        message.includes('timeout') ||
        message.includes('rate limit') ||
        message.includes('429') ||
        message.includes('503') ||
        message.includes('502') ||
        message.includes('500')
      ) {
        return true;
      }
    }
    // Por padrão, tenta novamente
    return true;
  },
  onRetry: () => {},
};

/**
 * Executa uma função com retry e exponential backoff
 * @param fn Função assíncrona a ser executada
 * @param options Opções de retry
 * @returns Resultado da função
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const opts = { ...defaultOptions, ...options };
  let lastError: unknown;

  for (let attempt = 0; attempt <= opts.maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Se é a última tentativa ou não deve tentar novamente, lança o erro
      if (attempt === opts.maxRetries || !opts.shouldRetry(error, attempt)) {
        throw error;
      }

      // Calcula delay com exponential backoff + jitter
      const exponentialDelay = opts.baseDelay * Math.pow(2, attempt);
      const jitter = Math.random() * 0.3 * exponentialDelay; // 0-30% jitter
      const delay = Math.min(exponentialDelay + jitter, opts.maxDelay);

      opts.onRetry(error, attempt, delay);

      // Aguarda antes da próxima tentativa
      await sleep(delay);
    }
  }

  throw lastError;
}

/**
 * Versão do withRetry com logging automático
 */
export async function withRetryAndLog<T>(
  fn: () => Promise<T>,
  operationName: string,
  options: RetryOptions = {}
): Promise<T> {
  return withRetry(fn, {
    ...options,
    onRetry: (error, attempt, delay) => {
      console.warn(
        `[${operationName}] Tentativa ${attempt + 1} falhou. Tentando novamente em ${Math.round(delay)}ms...`,
        error instanceof Error ? error.message : error
      );
      options.onRetry?.(error, attempt, delay);
    },
  });
}

/**
 * Sleep helper
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Cria uma versão "retryable" de uma função
 */
export function makeRetryable<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  options: RetryOptions = {}
): (...args: TArgs) => Promise<TResult> {
  return (...args: TArgs) => withRetry(() => fn(...args), options);
}
