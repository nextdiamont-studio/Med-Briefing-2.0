/**
 * placeholder-sanitizer.ts
 *
 * Serviço para detectar e corrigir placeholders genéricos nos relatórios da IA.
 *
 * Problema:
 * - A IA às vezes retorna placeholders como [dor], [desejo], [Nome], etc.
 * - Os prompts proíbem isso, mas a IA pode ignorar ou cometer erros
 *
 * Solução:
 * - Pós-processamento que detecta e substitui placeholders
 * - Usa dados do contexto para preencher com valores reais
 * - Loga warnings para monitoramento
 */

// ============================================================================
// TIPOS
// ============================================================================

export interface SanitizationContext {
  patientName?: string;
  patientAge?: number;
  mainConcern?: string;        // Queixa principal
  additionalInfo?: string;     // Informações adicionais
  doctorName?: string;
  outcome?: string;            // 'Venda Realizada' ou 'Venda Perdida'
}

interface PlaceholderPattern {
  pattern: RegExp;
  replacement: (ctx: SanitizationContext) => string;
  description: string;
}

interface SanitizationResult {
  sanitized: string;
  replacements: number;
  details: Array<{
    original: string;
    replacement: string;
    location: string;
  }>;
}

// ============================================================================
// PADRÕES DE PLACEHOLDERS
// ============================================================================

/**
 * Padrões de placeholders que a IA pode gerar erroneamente
 * Ordenados do mais específico para o mais genérico
 */
const PLACEHOLDER_PATTERNS: PlaceholderPattern[] = [
  // Nome do paciente
  {
    pattern: /\[Nome\]/gi,
    replacement: (ctx) => ctx.patientName || 'paciente',
    description: 'Nome do paciente'
  },
  {
    pattern: /\[nome do paciente\]/gi,
    replacement: (ctx) => ctx.patientName || 'paciente',
    description: 'Nome do paciente'
  },
  {
    pattern: /\[paciente\]/gi,
    replacement: (ctx) => ctx.patientName || 'paciente',
    description: 'Nome do paciente'
  },

  // Dores e problemas
  {
    pattern: /\[dor\]/gi,
    replacement: (ctx) => ctx.mainConcern || 'sua preocupação',
    description: 'Dor/problema do paciente'
  },
  {
    pattern: /\[dor específica\]/gi,
    replacement: (ctx) => ctx.mainConcern || 'sua preocupação específica',
    description: 'Dor específica'
  },
  {
    pattern: /\[problema\]/gi,
    replacement: (ctx) => ctx.mainConcern || 'o problema',
    description: 'Problema'
  },
  {
    pattern: /\[problema específico\]/gi,
    replacement: (ctx) => ctx.mainConcern || 'o problema específico',
    description: 'Problema específico'
  },
  {
    pattern: /\[queixa\]/gi,
    replacement: (ctx) => ctx.mainConcern || 'sua queixa',
    description: 'Queixa'
  },

  // Desejos e resultados
  {
    pattern: /\[desejo\]/gi,
    replacement: (ctx) => 'alcançar os resultados que você deseja',
    description: 'Desejo do paciente'
  },
  {
    pattern: /\[desejo específico\]/gi,
    replacement: (ctx) => 'alcançar exatamente o que você busca',
    description: 'Desejo específico'
  },
  {
    pattern: /\[resultado\]/gi,
    replacement: (ctx) => 'os resultados esperados',
    description: 'Resultado'
  },
  {
    pattern: /\[resultado esperado\]/gi,
    replacement: (ctx) => 'os resultados que você espera',
    description: 'Resultado esperado'
  },

  // Sentimentos e emoções
  {
    pattern: /\[sentimento\]/gi,
    replacement: (ctx) => 'como você se sente',
    description: 'Sentimento'
  },
  {
    pattern: /\[sentimento positivo\]/gi,
    replacement: (ctx) => 'mais confiante e feliz',
    description: 'Sentimento positivo'
  },
  {
    pattern: /\[sentimento negativo\]/gi,
    replacement: (ctx) => 'desconfortável',
    description: 'Sentimento negativo'
  },
  {
    pattern: /\[emoção\]/gi,
    replacement: (ctx) => 'essa emoção',
    description: 'Emoção'
  },

  // Tempo e duração
  {
    pattern: /\[tempo\]/gi,
    replacement: (ctx) => 'algum tempo',
    description: 'Tempo'
  },
  {
    pattern: /\[duração\]/gi,
    replacement: (ctx) => 'esse período',
    description: 'Duração'
  },
  {
    pattern: /\[há quanto tempo\]/gi,
    replacement: (ctx) => 'há algum tempo',
    description: 'Período'
  },

  // Números e quantidades
  {
    pattern: /\[número\]/gi,
    replacement: (ctx) => 'vários',
    description: 'Número'
  },
  {
    pattern: /\[quantidade\]/gi,
    replacement: (ctx) => 'a quantidade adequada',
    description: 'Quantidade'
  },
  {
    pattern: /\[X\]/gi,
    replacement: (ctx) => 'o necessário',
    description: 'Valor X'
  },

  // Situações e contextos
  {
    pattern: /\[situação\]/gi,
    replacement: (ctx) => 'essa situação',
    description: 'Situação'
  },
  {
    pattern: /\[situação específica\]/gi,
    replacement: (ctx) => 'essa situação específica',
    description: 'Situação específica'
  },
  {
    pattern: /\[contexto\]/gi,
    replacement: (ctx) => 'esse contexto',
    description: 'Contexto'
  },
  {
    pattern: /\[área\]/gi,
    replacement: (ctx) => 'essa área',
    description: 'Área'
  },
  {
    pattern: /\[área impactada\]/gi,
    replacement: (ctx) => 'as áreas afetadas',
    description: 'Área impactada'
  },

  // Motivação e objetivos
  {
    pattern: /\[motivação\]/gi,
    replacement: (ctx) => 'sua motivação',
    description: 'Motivação'
  },
  {
    pattern: /\[objetivo\]/gi,
    replacement: (ctx) => 'seu objetivo',
    description: 'Objetivo'
  },
  {
    pattern: /\[meta\]/gi,
    replacement: (ctx) => 'sua meta',
    description: 'Meta'
  },

  // Medos e preocupações
  {
    pattern: /\[medo\]/gi,
    replacement: (ctx) => 'sua preocupação',
    description: 'Medo'
  },
  {
    pattern: /\[receio\]/gi,
    replacement: (ctx) => 'esse receio',
    description: 'Receio'
  },
  {
    pattern: /\[preocupação\]/gi,
    replacement: (ctx) => 'essa preocupação',
    description: 'Preocupação'
  },

  // Procedimentos e tratamentos
  {
    pattern: /\[procedimento\]/gi,
    replacement: (ctx) => 'o procedimento recomendado',
    description: 'Procedimento'
  },
  {
    pattern: /\[tratamento\]/gi,
    replacement: (ctx) => 'o tratamento personalizado',
    description: 'Tratamento'
  },
  {
    pattern: /\[protocolo\]/gi,
    replacement: (ctx) => 'o protocolo',
    description: 'Protocolo'
  },

  // Informações genéricas
  {
    pattern: /\[informação\]/gi,
    replacement: (ctx) => 'essa informação',
    description: 'Informação'
  },
  {
    pattern: /\[dado\]/gi,
    replacement: (ctx) => 'esse dado',
    description: 'Dado'
  },
  {
    pattern: /\[detalhe\]/gi,
    replacement: (ctx) => 'esse detalhe',
    description: 'Detalhe'
  },

  // Valores monetários
  {
    pattern: /R\$\s*\[valor\]/gi,
    replacement: (ctx) => 'o valor do investimento',
    description: 'Valor monetário'
  },
  {
    pattern: /\[valor\]/gi,
    replacement: (ctx) => 'o valor',
    description: 'Valor'
  },
  {
    pattern: /\[preço\]/gi,
    replacement: (ctx) => 'o investimento',
    description: 'Preço'
  },

  // Idade
  {
    pattern: /\[idade\]/gi,
    replacement: (ctx) => ctx.patientAge ? `${ctx.patientAge} anos` : 'sua idade',
    description: 'Idade'
  },
  {
    pattern: /\[IDADE\]/g,
    replacement: (ctx) => ctx.patientAge ? `${ctx.patientAge}` : 'idade',
    description: 'Idade em caps'
  },

  // Profissional/Médico
  {
    pattern: /\[profissional\]/gi,
    replacement: (ctx) => ctx.doctorName || 'o profissional',
    description: 'Profissional'
  },
  {
    pattern: /\[médico\]/gi,
    replacement: (ctx) => ctx.doctorName || 'o médico',
    description: 'Médico'
  },

  // Catch-all para qualquer placeholder restante com texto genérico
  {
    pattern: /\[[\w\s]+\]/g,
    replacement: (ctx) => '',  // Remove placeholders não reconhecidos
    description: 'Placeholder genérico não reconhecido'
  },
];

// ============================================================================
// FUNÇÕES PRINCIPAIS
// ============================================================================

/**
 * Sanitiza uma string removendo/substituindo placeholders genéricos
 */
export function sanitizeText(text: string, context: SanitizationContext): SanitizationResult {
  let sanitized = text;
  const details: SanitizationResult['details'] = [];
  let replacements = 0;

  for (const { pattern, replacement, description } of PLACEHOLDER_PATTERNS) {
    const matches = sanitized.match(pattern);

    if (matches) {
      for (const match of matches) {
        const replacementValue = replacement(context);

        // Só registra se realmente houver mudança
        if (match !== replacementValue) {
          details.push({
            original: match,
            replacement: replacementValue,
            location: description,
          });
          replacements++;
        }
      }

      sanitized = sanitized.replace(pattern, replacement(context));
    }
  }

  // Log para monitoramento
  if (replacements > 0) {
    console.warn(`[PlaceholderSanitizer] ${replacements} placeholders corrigidos:`, details);
  }

  return {
    sanitized,
    replacements,
    details,
  };
}

/**
 * Sanitiza um objeto JSON recursivamente
 */
export function sanitizeObject<T extends Record<string, any>>(
  obj: T,
  context: SanitizationContext
): { sanitized: T; totalReplacements: number } {
  let totalReplacements = 0;

  const sanitize = (value: any): any => {
    if (typeof value === 'string') {
      const result = sanitizeText(value, context);
      totalReplacements += result.replacements;
      return result.sanitized;
    }

    if (Array.isArray(value)) {
      return value.map(item => sanitize(item));
    }

    if (value !== null && typeof value === 'object') {
      const sanitized: Record<string, any> = {};
      for (const [key, val] of Object.entries(value)) {
        sanitized[key] = sanitize(val);
      }
      return sanitized;
    }

    return value;
  };

  const sanitized = sanitize(obj) as T;

  if (totalReplacements > 0) {
    console.warn(`[PlaceholderSanitizer] Total de ${totalReplacements} placeholders corrigidos no objeto`);
  }

  return { sanitized, totalReplacements };
}

/**
 * Verifica se um texto contém placeholders não preenchidos
 */
export function hasPlaceholders(text: string): boolean {
  // Padrão genérico para detectar qualquer texto entre colchetes
  // Exclui instruções válidas como [pausa de X segundos]
  const placeholderPattern = /\[(?!pausa|silêncio|olha|sorri|mantém|pega|anota|mostra)[a-záàâãéèêíïóôõöúçñ\s]+\]/gi;
  return placeholderPattern.test(text);
}

/**
 * Conta quantos placeholders existem em um texto
 */
export function countPlaceholders(text: string): number {
  const placeholderPattern = /\[(?!pausa|silêncio|olha|sorri|mantém|pega|anota|mostra)[a-záàâãéèêíïóôõöúçñ\s]+\]/gi;
  const matches = text.match(placeholderPattern);
  return matches ? matches.length : 0;
}

/**
 * Extrai todos os placeholders de um texto
 */
export function extractPlaceholders(text: string): string[] {
  const placeholderPattern = /\[(?!pausa|silêncio|olha|sorri|mantém|pega|anota|mostra)[a-záàâãéèêíïóôõöúçñ\s]+\]/gi;
  const matches = text.match(placeholderPattern);
  return matches ? [...new Set(matches)] : [];
}

// ============================================================================
// VALIDAÇÃO
// ============================================================================

/**
 * Valida se um relatório/briefing tem muitos placeholders não preenchidos
 * Retorna true se precisar de retry/correção
 */
export function needsPlaceholderCorrection(
  jsonString: string,
  threshold: number = 3
): { needsCorrection: boolean; placeholderCount: number; examples: string[] } {
  const placeholders = extractPlaceholders(jsonString);
  const needsCorrection = placeholders.length > threshold;

  return {
    needsCorrection,
    placeholderCount: placeholders.length,
    examples: placeholders.slice(0, 5), // Primeiros 5 exemplos
  };
}
