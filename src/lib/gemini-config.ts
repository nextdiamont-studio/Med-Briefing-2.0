/**
 * Configuração Centralizada do Gemini para Med Briefing
 * =====================================================
 * Baseado em: API Power.md + Arquitetura de Guerrilha.md
 *
 * IMPORTANTE: Este arquivo centraliza TODAS as configurações do Gemini
 * para garantir consistência e eliminar alucinações.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { jsonrepair } from 'jsonrepair';

// ============================================
// MODELOS 2026 - ATUALIZADO
// ============================================

/**
 * Modelos disponíveis em ordem de preferência
 * - gemini-2.5-flash: Principal (65K output, estável)
 * - gemini-2.5-pro: Fallback (65K output, mais lento)
 *
 * DEPRECADOS (NÃO USAR):
 * - gemini-2.0-flash-exp: Limite de 8K output - CAUSA TRUNCAMENTO
 * - gemini-1.5-pro: Deprecado
 * - gemini-1.5-flash: Deprecado
 */
export const GEMINI_MODELS = {
  PRIMARY: 'gemini-2.5-flash',
  FALLBACK_1: 'gemini-2.5-pro',
  FALLBACK_2: 'gemini-2.0-flash', // Só se 2.5 falhar
} as const;

export const MODELS_ARRAY = [
  GEMINI_MODELS.PRIMARY,
  GEMINI_MODELS.FALLBACK_1,
  GEMINI_MODELS.FALLBACK_2,
];

// ============================================
// CONFIGURAÇÕES POR TIPO DE ANÁLISE
// ============================================

export const GENERATION_CONFIGS = {
  /**
   * Para análises que precisam de consistência máxima
   * - Briefing SPIN
   * - Performance Analysis
   * - Patient Profile Mapping
   */
  ANALYSIS: {
    temperature: 0.3,        // BAIXA para consistência
    topP: 0.8,
    topK: 40,
    maxOutputTokens: 65536,  // Máximo para 2.5+
    responseMimeType: 'application/json',
  },

  /**
   * Para transcrições (literal, sem criatividade)
   * LIMITE REAL DO GEMINI 2.5: 65.536 tokens de saída
   * ~260.000 caracteres = ~2-3 horas de áudio transcrito
   */
  TRANSCRIPTION: {
    temperature: 0.05,       // MÍNIMA para transcrição 100% literal
    topP: 0.99,              // MÁXIMO para não cortar nada
    topK: 1,                 // Sempre escolhe a palavra mais provável
    maxOutputTokens: 65536,  // Limite real do Gemini 2.5 Flash
  },

  /**
   * Para briefings e relatórios
   */
  BRIEFING: {
    temperature: 0.3,        // Conservadora mas permite alguma variação
    topP: 0.8,
    topK: 40,
    maxOutputTokens: 65536,
    responseMimeType: 'application/json',
  },

  /**
   * Para relatórios de secretária e outros mais simples
   */
  REPORT: {
    temperature: 0.3,
    topP: 0.8,
    topK: 40,
    maxOutputTokens: 65536,
    responseMimeType: 'application/json',
  },
} as const;

// ============================================
// INICIALIZAÇÃO
// ============================================

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.error('[GeminiConfig] VITE_GEMINI_API_KEY não configurada!');
}

export const genAI = GEMINI_API_KEY
  ? new GoogleGenerativeAI(GEMINI_API_KEY)
  : null;

// ============================================
// HEADER ANTI-ALUCINAÇÃO
// ============================================

/**
 * Header que deve ser adicionado no INÍCIO de todos os prompts
 * para prevenir alucinações e garantir leitura completa dos dados
 */
export const ANTI_HALLUCINATION_HEADER = `
╔══════════════════════════════════════════════════════════════╗
║              PROTOCOLO ANTI-ALUCINAÇÃO                        ║
╚══════════════════════════════════════════════════════════════╝

ANTES de analisar, você DEVE:

1. LER 100% do conteúdo fornecido (início, meio e fim)
2. USAR APENAS informações EXPLÍCITAS no conteúdo
3. NUNCA inventar, inferir ou deduzir informações não presentes

═══════════════════════════════════════════════════════════════
REGRAS ABSOLUTAS
═══════════════════════════════════════════════════════════════

PERMITIDO:
- Usar APENAS informações explícitas no conteúdo fornecido
- Retornar "DADO_NAO_FORNECIDO" para campos sem informação
- Copiar trechos literais como prova de leitura

PROIBIDO:
- Inventar nomes, idades, datas ou dados não fornecidos
- Inferir ou deduzir informações não explícitas
- Usar placeholders como [dor], [nome], [valor], [desejo]
- Preencher campos com "não mencionado" sem verificar primeiro

SE ALGUM CAMPO NAO TIVER DADOS EXPLICITOS:
- Retorne: "DADO_NAO_FORNECIDO: [nome do campo]"
- NAO invente informacoes para preencher

═══════════════════════════════════════════════════════════════

`;

// ============================================
// PARSING ROBUSTO (7 CAMADAS)
// ============================================

/**
 * Sistema de parsing JSON com 7 camadas de correção
 * Baseado no framework "Arquitetura de Guerrilha"
 */
export function parseJSONRobust(text: string): any {
  // Camada 1: Parse direto
  try {
    return JSON.parse(text);
  } catch {}

  // Camada 2: Limpar markdown
  try {
    const cleaned = text
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();
    return JSON.parse(cleaned);
  } catch {}

  // Camada 3: Extrair JSON de texto misto
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
  } catch {}

  // Camada 4: Remover caracteres invisíveis
  try {
    const sanitized = text
      .replace(/[\u0000-\u001F]+/g, ' ')
      .replace(/[\u200B-\u200D\uFEFF]/g, '');
    return JSON.parse(sanitized);
  } catch {}

  // Camada 5: Corrigir aspas
  try {
    const fixed = text
      .replace(/'/g, '"')
      .replace(/(\w+):/g, '"$1":');
    return JSON.parse(fixed);
  } catch {}

  // Camada 6: Fechar chaves truncadas
  try {
    let fixed = text;
    const open = (text.match(/{/g) || []).length;
    const close = (text.match(/}/g) || []).length;
    for (let i = 0; i < open - close; i++) fixed += '}';

    const openBrackets = (text.match(/\[/g) || []).length;
    const closeBrackets = (text.match(/\]/g) || []).length;
    for (let i = 0; i < openBrackets - closeBrackets; i++) fixed += ']';

    return JSON.parse(fixed);
  } catch {}

  // Camada 7: jsonrepair (biblioteca externa)
  try {
    return JSON.parse(jsonrepair(text));
  } catch {}

  throw new Error('[GeminiConfig] Parsing JSON falhou em todas as 7 camadas');
}

// ============================================
// CORREÇÃO AGRESSIVA DE VÍRGULAS
// ============================================

/**
 * Corrige vírgulas faltantes em JSON malformado
 */
export function aggressiveCommaFix(jsonText: string): string {
  let fixed = jsonText;

  // Adicionar vírgulas entre strings adjacentes
  fixed = fixed.replace(/"(\s+)"/g, '", "');

  // Adicionar vírgulas entre objetos adjacentes
  fixed = fixed.replace(/}(\s+){/g, '}, {');

  // Adicionar vírgulas entre arrays adjacentes
  fixed = fixed.replace(/\](\s+)\[/g, '], [');

  // Mistos - string seguida de objeto/array
  fixed = fixed.replace(/"(\s+){/g, '", {');
  fixed = fixed.replace(/"(\s+)\[/g, '", [');

  // Mistos - objeto/array seguidos de string
  fixed = fixed.replace(/}(\s+)"/g, '}, "');
  fixed = fixed.replace(/\](\s+)"/g, '], "');

  // Objeto seguido de array e vice-versa
  fixed = fixed.replace(/}(\s+)\[/g, '}, [');
  fixed = fixed.replace(/\](\s+){/g, '], {');

  // Correções com quebra de linha
  fixed = fixed.replace(/}(\s*)\n(\s*){/g, '},\n$2{');
  fixed = fixed.replace(/\](\s*)\n(\s*)\[/g, '],\n$2[');
  fixed = fixed.replace(/"(\s*)\n(\s*)"/g, '",\n$2"');
  fixed = fixed.replace(/}(\s*)\n(\s*)"/g, '},\n$2"');
  fixed = fixed.replace(/"(\s*)\n(\s*){/g, '",\n$2{');

  // Limpeza: remover vírgulas duplicadas
  fixed = fixed.replace(/,+/g, ',');

  // Limpeza: remover trailing commas
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  return fixed;
}

// ============================================
// FUNÇÃO DE ANÁLISE COM FALLBACK
// ============================================

export interface AnalysisResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  model?: string;
  tokensUsed?: {
    input: number;
    output: number;
    total: number;
  };
  finishReason?: string;
}

/**
 * Executa análise com sistema de fallback entre modelos
 * Tenta cada modelo em ordem até obter sucesso
 */
export async function analyzeWithFallback<T>(
  prompt: string,
  configType: keyof typeof GENERATION_CONFIGS = 'ANALYSIS'
): Promise<AnalysisResult<T>> {
  if (!genAI) {
    return { success: false, error: 'API Key não configurada' };
  }

  const config = GENERATION_CONFIGS[configType];

  for (const modelName of MODELS_ARRAY) {
    try {
      console.log(`[GeminiConfig] Tentando modelo: ${modelName}`);

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: config,
      });

      const startTime = Date.now();
      const result = await model.generateContent(prompt);
      const response = await result.response;
      const elapsed = Date.now() - startTime;

      // Verificar truncamento
      const finishReason = response.candidates?.[0]?.finishReason;
      if (finishReason === 'MAX_TOKENS') {
        console.warn(`[GeminiConfig] Resposta truncada com ${modelName}, tentando próximo...`);
        continue;
      }

      // Extrair texto e parsear
      const text = response.text();

      // Aplicar correções antes do parse
      let jsonText = text;
      jsonText = aggressiveCommaFix(jsonText);

      const data = parseJSONRobust(jsonText) as T;

      // Log de sucesso
      const usage = response.usageMetadata;
      console.log(`[GeminiConfig] Sucesso com ${modelName}`, {
        tempo: `${elapsed}ms`,
        tokensIn: usage?.promptTokenCount,
        tokensOut: usage?.candidatesTokenCount,
        finishReason,
      });

      return {
        success: true,
        data,
        model: modelName,
        tokensUsed: usage ? {
          input: usage.promptTokenCount || 0,
          output: usage.candidatesTokenCount || 0,
          total: usage.totalTokenCount || 0,
        } : undefined,
        finishReason,
      };

    } catch (error: any) {
      console.error(`[GeminiConfig] Erro com ${modelName}:`, error.message);
      continue;
    }
  }

  return { success: false, error: 'Todos os modelos falharam' };
}

// ============================================
// ESTIMATIVA DE TOKENS
// ============================================

/**
 * Estima quantidade de tokens em um texto
 * Regra prática: ~4 caracteres = 1 token
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Verifica se o input está dentro dos limites seguros
 * Retorna true se OK, false se muito grande
 */
export function checkTokenLimits(prompt: string, content: string): {
  ok: boolean;
  estimatedTokens: number;
  maxSafe: number;
  warning?: string;
} {
  const total = estimateTokens(prompt) + estimateTokens(content);
  const maxSafe = 900000; // 900K para deixar espaço para output de 65K

  if (total > maxSafe) {
    return {
      ok: false,
      estimatedTokens: total,
      maxSafe,
      warning: `Entrada muito grande: ${total} tokens (limite seguro: ${maxSafe})`,
    };
  }

  if (total > 800000) {
    return {
      ok: true,
      estimatedTokens: total,
      maxSafe,
      warning: `Entrada grande: ${total} tokens - pode haver lentidão`,
    };
  }

  return {
    ok: true,
    estimatedTokens: total,
    maxSafe,
  };
}

// ============================================
// VALIDAÇÃO DE RESPOSTA
// ============================================

/**
 * Verifica se a resposta contém placeholders não preenchidos
 * Retorna lista de placeholders encontrados
 */
export function detectPlaceholders(text: string): string[] {
  const patterns = [
    /\[[\w\s]+\]/g,           // [dor], [nome], etc
    /\([\w\s]+\)/g,           // (dor), (nome), etc
    /\{[\w\s]+\}/g,           // {dor}, {nome}, etc - exceto JSON válido
    /<[\w\s]+>/g,             // <dor>, <nome>, etc
    /\$\{[\w\s]+\}/g,         // ${dor}, ${nome}, etc
    /não mencionado/gi,
    /não encontrado/gi,
    /não disponível/gi,
    /não identificado/gi,
    /a ser definido/gi,
    /placeholder/gi,
  ];

  const found: string[] = [];

  for (const pattern of patterns) {
    const matches = text.match(pattern);
    if (matches) {
      found.push(...matches);
    }
  }

  // Filtrar JSON válido (não são placeholders)
  return found.filter(p => {
    // Se parece com JSON (tem ":" dentro), não é placeholder
    if (p.startsWith('{') && p.includes(':')) return false;
    return true;
  });
}

/**
 * Verifica se há muitos placeholders na resposta
 */
export function validateNoPlaceholders(response: string, maxAllowed: number = 3): {
  valid: boolean;
  placeholders: string[];
  count: number;
} {
  const placeholders = detectPlaceholders(response);
  return {
    valid: placeholders.length <= maxAllowed,
    placeholders,
    count: placeholders.length,
  };
}

// ============================================
// SISTEMA DE RETRY COM EXPONENTIAL BACKOFF
// ============================================

export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  timeoutMs: number;
  fallbackModels: boolean;
}

export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 2000,
  maxDelayMs: 30000,
  timeoutMs: 300000, // 5 minutos
  fallbackModels: true,
};

/**
 * Delay com exponential backoff
 */
function calculateBackoffDelay(attempt: number, config: RetryConfig): number {
  const delay = Math.min(
    config.baseDelayMs * Math.pow(2, attempt),
    config.maxDelayMs
  );
  // Adiciona jitter para evitar thundering herd
  return delay + Math.random() * 1000;
}

/**
 * Promise com timeout
 */
function withTimeout<T>(promise: Promise<T>, timeoutMs: number, errorMsg: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(errorMsg)), timeoutMs)
    ),
  ]);
}

/**
 * Verifica se o erro é recuperável (pode fazer retry)
 */
function isRetryableError(error: any): boolean {
  const message = error?.message?.toLowerCase() || '';

  // Erros de rate limit - SEMPRE retry
  if (message.includes('429') || message.includes('rate limit') || message.includes('quota')) {
    return true;
  }

  // Erros de timeout/rede - retry
  if (message.includes('timeout') || message.includes('network') || message.includes('econnreset')) {
    return true;
  }

  // Erros 5xx do servidor - retry
  if (message.includes('500') || message.includes('502') || message.includes('503') || message.includes('504')) {
    return true;
  }

  // Erros de sobrecarga - retry
  if (message.includes('overloaded') || message.includes('busy')) {
    return true;
  }

  // Erros 4xx (exceto rate limit) - NÃO retry
  if (message.includes('400') || message.includes('401') || message.includes('403') || message.includes('404')) {
    return false;
  }

  // Default: tentar retry
  return true;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: string;
  attempts: number;
  modelUsed?: string;
  lastError?: string;
}

/**
 * Executa uma função com retry e exponential backoff
 * Tenta fallback para outros modelos se configurado
 */
export async function executeWithRetry<T>(
  fn: (modelName: string) => Promise<T>,
  config: Partial<RetryConfig> = {}
): Promise<RetryResult<T>> {
  const cfg: RetryConfig = { ...DEFAULT_RETRY_CONFIG, ...config };

  const modelsToTry = cfg.fallbackModels ? MODELS_ARRAY : [GEMINI_MODELS.PRIMARY];
  let totalAttempts = 0;
  let lastError: string = '';

  for (const modelName of modelsToTry) {
    console.log(`[Retry] Tentando modelo: ${modelName}`);

    for (let attempt = 0; attempt < cfg.maxRetries; attempt++) {
      totalAttempts++;

      try {
        console.log(`[Retry] Tentativa ${attempt + 1}/${cfg.maxRetries} com ${modelName}`);

        const result = await withTimeout(
          fn(modelName),
          cfg.timeoutMs,
          `Timeout após ${cfg.timeoutMs / 1000}s`
        );

        console.log(`[Retry] Sucesso com ${modelName} na tentativa ${attempt + 1}`);

        return {
          success: true,
          data: result,
          attempts: totalAttempts,
          modelUsed: modelName,
        };

      } catch (error: any) {
        lastError = error.message || 'Erro desconhecido';
        console.error(`[Retry] Erro (tentativa ${attempt + 1}):`, lastError);

        // Se não é recuperável, não faz retry
        if (!isRetryableError(error)) {
          console.log(`[Retry] Erro não recuperável, pulando para próximo modelo`);
          break;
        }

        // Se ainda tem tentativas, aguarda antes de retry
        if (attempt < cfg.maxRetries - 1) {
          const delayMs = calculateBackoffDelay(attempt, cfg);
          console.log(`[Retry] Aguardando ${Math.round(delayMs / 1000)}s antes do retry...`);
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
      }
    }

    console.log(`[Retry] Modelo ${modelName} falhou, tentando próximo...`);
  }

  console.error(`[Retry] Todos os modelos falharam após ${totalAttempts} tentativas`);

  return {
    success: false,
    error: `Falha após ${totalAttempts} tentativas: ${lastError}`,
    attempts: totalAttempts,
    lastError,
  };
}

/**
 * Wrapper específico para chamadas do Gemini com retry automático
 */
export async function geminiGenerateWithRetry(
  prompt: string | Array<{ text?: string; fileData?: { mimeType: string; fileUri: string } }>,
  configType: keyof typeof GENERATION_CONFIGS = 'ANALYSIS',
  retryConfig: Partial<RetryConfig> = {}
): Promise<RetryResult<{ text: string; finishReason?: string; usage?: any }>> {
  if (!genAI) {
    return { success: false, error: 'API Key não configurada', attempts: 0 };
  }

  const config = GENERATION_CONFIGS[configType];

  return executeWithRetry(async (modelName) => {
    const model = genAI.getGenerativeModel({
      model: modelName,
      generationConfig: config,
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();
    const finishReason = response.candidates?.[0]?.finishReason;
    const usage = response.usageMetadata;

    // Se truncou, lança erro para tentar com outro modelo
    if (finishReason === 'MAX_TOKENS') {
      throw new Error('Resposta truncada (MAX_TOKENS)');
    }

    return { text, finishReason, usage };
  }, retryConfig);
}

// ============================================
// EXPORT DEFAULT CONFIG
// ============================================

export default {
  genAI,
  GEMINI_MODELS,
  MODELS_ARRAY,
  GENERATION_CONFIGS,
  ANTI_HALLUCINATION_HEADER,
  parseJSONRobust,
  aggressiveCommaFix,
  analyzeWithFallback,
  estimateTokens,
  checkTokenLimits,
  detectPlaceholders,
  validateNoPlaceholders,
  executeWithRetry,
  geminiGenerateWithRetry,
  DEFAULT_RETRY_CONFIG,
  isRetryableError,
};
