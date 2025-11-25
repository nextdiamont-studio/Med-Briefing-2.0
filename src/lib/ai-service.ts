/**
 * Serviço centralizado de IA com rate limiting e circuit breaker
 * Gerencia todas as chamadas às APIs de IA de forma otimizada
 */

import { analysisRateLimiter, geminiRateLimiter } from './rate-limiter';
import { withCircuitBreaker, getGeminiCircuitStatus, CircuitOpenError } from './circuit-breaker';

// ====================================================
// STATUS E MÉTRICAS
// ====================================================

interface AIServiceStatus {
  isHealthy: boolean;
  activeRequests: number;
  queuedRequests: number;
  lastError?: string;
  lastErrorTime?: number;
}

let lastError: string | undefined;
let lastErrorTime: number | undefined;

/**
 * Retorna o status atual do serviço de IA
 */
export function getAIServiceStatus(): AIServiceStatus {
  return {
    isHealthy: !lastError || (Date.now() - (lastErrorTime || 0)) > 60000,
    activeRequests: geminiRateLimiter.activeCount + analysisRateLimiter.activeCount,
    queuedRequests: geminiRateLimiter.queueLength + analysisRateLimiter.queueLength,
    lastError,
    lastErrorTime,
  };
}

/**
 * Registra um erro no serviço
 */
export function recordAIError(error: string): void {
  lastError = error;
  lastErrorTime = Date.now();
}

/**
 * Limpa o status de erro
 */
export function clearAIError(): void {
  lastError = undefined;
  lastErrorTime = undefined;
}

// ====================================================
// WRAPPERS COM RATE LIMITING
// ====================================================

/**
 * Executa uma análise de performance com rate limiting e circuit breaker
 */
export async function executeWithAnalysisRateLimit<T>(
  fn: () => Promise<T>,
  operationName: string
): Promise<T> {
  // Verificar circuit breaker primeiro
  const circuitStatus = getGeminiCircuitStatus();
  if (!circuitStatus.available) {
    throw new Error(circuitStatus.message);
  }

  console.log(`[AI Service] Enfileirando: ${operationName}`);
  console.log(`[AI Service] Fila atual: ${analysisRateLimiter.queueLength}, Ativos: ${analysisRateLimiter.activeCount}`);

  try {
    const result = await analysisRateLimiter.execute(async () => {
      console.log(`[AI Service] Executando: ${operationName}`);
      // Executar com proteção de circuit breaker
      return withCircuitBreaker(fn);
    });

    clearAIError();
    return result;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    recordAIError(errorMsg);
    throw error;
  }
}

/**
 * Executa uma operação geral de IA com rate limiting e circuit breaker
 */
export async function executeWithGeminiRateLimit<T>(
  fn: () => Promise<T>,
  operationName: string
): Promise<T> {
  // Verificar circuit breaker primeiro
  const circuitStatus = getGeminiCircuitStatus();
  if (!circuitStatus.available) {
    throw new Error(circuitStatus.message);
  }

  console.log(`[AI Service] Enfileirando: ${operationName}`);

  try {
    const result = await geminiRateLimiter.execute(async () => {
      console.log(`[AI Service] Executando: ${operationName}`);
      // Executar com proteção de circuit breaker
      return withCircuitBreaker(fn);
    });

    clearAIError();
    return result;
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    recordAIError(errorMsg);
    throw error;
  }
}

// ====================================================
// HOOK PARA COMPONENTES REACT
// ====================================================

/**
 * Verifica se o serviço de IA está disponível para novas requisições
 */
export function canSubmitAIRequest(): { canSubmit: boolean; reason?: string } {
  // Verificar circuit breaker primeiro
  const circuitStatus = getGeminiCircuitStatus();
  if (!circuitStatus.available) {
    return {
      canSubmit: false,
      reason: circuitStatus.message,
    };
  }

  const status = getAIServiceStatus();

  // Verificar se há muitas requisições na fila
  if (status.queuedRequests >= 5) {
    return {
      canSubmit: false,
      reason: 'Muitas requisições em andamento. Aguarde alguns instantes.',
    };
  }

  // Verificar se houve erro recente (último minuto)
  if (!status.isHealthy && status.lastError) {
    return {
      canSubmit: true, // Permite tentar, mas avisa
      reason: `Aviso: Houve um erro recente (${status.lastError}). A requisição pode falhar.`,
    };
  }

  // Verificar se circuit breaker está em half-open (recuperando)
  if (circuitStatus.state === 'half-open') {
    return {
      canSubmit: true,
      reason: 'Aviso: Serviço em recuperação. Pode haver instabilidade.',
    };
  }

  return { canSubmit: true };
}

// Re-exportar funções úteis do circuit breaker
export { getGeminiCircuitStatus, CircuitOpenError } from './circuit-breaker';
