// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash + anti-alucinação
import type { BriefingSpin } from './types';
import type {
  BriefingAdherenceAnalysis,
  AnalyzeBriefingAdherenceRequest,
} from './briefing-adherence-types';
import {
  genAI,
  GEMINI_MODELS,
  ANTI_HALLUCINATION_HEADER,
} from './gemini-config';

/**
 * Analisa a aderência entre um Briefing SPIN e a transcrição de uma consulta
 */
export async function analyzeBriefingAdherence(
  request: AnalyzeBriefingAdherenceRequest
): Promise<BriefingAdherenceAnalysis> {
  const { briefingData, transcription, patientName, briefingId, recordingId } = request;

  // GUERRILHA MED BRIEFING: Verificar API Key
  if (!genAI) {
    throw new Error('API Key do Gemini não configurada');
  }

  // GUERRILHA MED BRIEFING: Modelo atualizado + configuração anti-alucinação
  const model = genAI.getGenerativeModel({
    model: GEMINI_MODELS.PRIMARY, // gemini-2.5-flash (65K output)
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 65536,
      responseMimeType: 'application/json',
    },
  });

  const prompt = buildPrompt(briefingData, transcription, patientName);

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  // Extrair e parsear JSON
  const analysis = parseResponse(responseText);

  // Adicionar metadados
  analysis.metadata = {
    patientName,
    briefingDate: new Date().toISOString(),
    consultationDate: new Date().toISOString(),
    analysisDate: new Date().toISOString(),
    briefingId,
    recordingId,
  };

  return analysis;
}

function buildPrompt(
  briefing: BriefingSpin,
  transcription: string,
  patientName: string
): string {
  return `
Você é um especialista em análise de vendas consultivas médicas.

Sua tarefa é comparar um BRIEFING DE PLANEJAMENTO (criado ANTES da consulta) com a TRANSCRIÇÃO REAL da consulta para medir a ADERÊNCIA - ou seja, quanto do que foi planejado foi realmente executado.

## BRIEFING PLANEJADO:
${JSON.stringify(briefing, null, 2)}

## TRANSCRIÇÃO DA CONSULTA REAL:
${transcription}

## PACIENTE: ${patientName}

## INSTRUÇÕES DETALHADAS:

### 1. ANÁLISE DE SCORES (0-100%):

- **overallAdherenceScore**: Score geral de aderência ao plano
- **informationUsageScore**: % de informações do briefing que foram usadas
- **scriptAdherenceScore**: % de scripts que foram seguidos (literal ou adaptado)
- **phaseCompletionScore**: % de fases que foram executadas adequadamente

### 2. RESUMO EXECUTIVO:

Analise e forneça:
- Quantidade de itens planejados vs executados
- Nível de aderência: "excellent" (>85%), "good" (70-85%), "moderate" (50-70%), "needs_improvement" (30-50%), "poor" (<30%)
- 3-5 conquistas principais (o que foi bem executado)
- 3-5 falhas críticas (o que faltou de importante)
- Avaliação geral em 2-3 frases

### 3. ANÁLISE POR FASE:

Para cada fase do briefing:
- Score de aderência (0-100%)
- Lista de ações planejadas e se foram executadas
- Qualidade da execução: "excellent", "good", "partial", "poor", "not_executed"
- Evidência da transcrição quando disponível
- Comparação entre script planejado e o que foi realmente dito
- Tipo de adaptação: "literal" (seguiu exatamente), "adapted" (adaptou mas manteve essência), "improvised" (improvisou), "missed" (não fez)

### 4. USO DE INFORMAÇÕES:

Identifique:
- Cada informação específica do briefing (dores, medos, objeções, plano de acompanhamento, valores)
- Se foi USADA, PARCIALMENTE USADA ou NÃO USADA
- Categoria: "dor_paciente", "objecao", "plano_acompanhamento", "valor", "medo", "motivacao", "outro"
- Importância: "critical", "important", "optional"
- Contexto de uso (se aplicável)

Para PALAVRAS-GATILHO do briefing:
- Verificar se cada palavra foi usada
- Quantas vezes foi usada
- Em quais contextos

Para OBJEÇÕES previstas:
- Se foram abordadas
- Qualidade do tratamento

### 5. RECOMENDAÇÕES:

Forneça:
- 3-5 pontos para focar na próxima consulta
- 2-4 pontos de treinamento específico
- 2-3 melhorias no processo de planejamento
- 2-4 pontos fortes a manter

## REGRAS IMPORTANTES:

1. Seja ESPECÍFICO - cite trechos reais da transcrição como evidência
2. Não seja genérico - use dados concretos do briefing e da transcrição
3. Adaptações inteligentes são POSITIVAS - o médico não precisa seguir literalmente
4. Omissões de informações CRÍTICAS são NEGATIVAS
5. Informações NOVAS que o médico descobriu durante a consulta são NEUTRAS/POSITIVAS
6. Considere que a transcrição pode ter erros - seja flexível com palavras similares

## FORMATO DE RESPOSTA:

Retorne APENAS um JSON válido no seguinte formato:

{
  "overallAdherenceScore": number,
  "informationUsageScore": number,
  "scriptAdherenceScore": number,
  "phaseCompletionScore": number,
  "executiveSummary": {
    "totalItemsPlanned": number,
    "totalItemsExecuted": number,
    "totalItemsMissed": number,
    "adherenceLevel": "excellent" | "good" | "moderate" | "needs_improvement" | "poor",
    "keyAchievements": string[],
    "criticalMisses": string[],
    "overallAssessment": string
  },
  "phaseAnalysis": [
    {
      "phaseNumber": number,
      "phaseName": string,
      "adherenceScore": number,
      "plannedActions": [
        {
          "action": string,
          "wasExecuted": boolean,
          "executionQuality": "excellent" | "good" | "partial" | "poor" | "not_executed",
          "evidence": string,
          "notes": string
        }
      ],
      "scriptComparison": {
        "plannedScript": string,
        "actualScript": string,
        "similarity": number,
        "adaptationType": "literal" | "adapted" | "improvised" | "missed",
        "feedback": string
      },
      "phaseAssessment": string
    }
  ],
  "informationUsage": {
    "usedFromBriefing": [
      {
        "category": string,
        "content": string,
        "wasUsed": boolean,
        "usageContext": string,
        "importance": "critical" | "important" | "optional"
      }
    ],
    "missedFromBriefing": [...],
    "addedDuringConsultation": string[],
    "triggerWordsUsage": [
      {
        "word": string,
        "wasUsed": boolean,
        "timesUsed": number,
        "contexts": string[]
      }
    ],
    "objectionHandling": [
      {
        "objection": string,
        "wasPredicted": boolean,
        "wasAddressed": boolean,
        "handlingQuality": "excellent" | "good" | "partial" | "poor",
        "responseUsed": string
      }
    ]
  },
  "recommendations": {
    "forNextConsultation": string[],
    "trainingFocus": string[],
    "processImprovements": string[],
    "strengths": string[]
  },
  "metadata": {}
}
`;
}

function parseResponse(responseText: string): BriefingAdherenceAnalysis {
  // Tentar extrair JSON do texto
  let jsonStr = responseText;

  // Remover markdown code blocks se existirem
  const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch) {
    jsonStr = jsonMatch[1];
  }

  // Limpar caracteres problemáticos
  jsonStr = jsonStr
    .replace(/[\x00-\x1F\x7F]/g, '') // Remove caracteres de controle
    .replace(/,(\s*[}\]])/g, '$1') // Remove vírgulas trailing
    .trim();

  try {
    return JSON.parse(jsonStr);
  } catch (error) {
    console.error('Erro ao parsear resposta de aderência:', error);
    console.error('Resposta:', jsonStr.substring(0, 500));

    // Retornar análise padrão em caso de erro
    return getDefaultAnalysis();
  }
}

function getDefaultAnalysis(): BriefingAdherenceAnalysis {
  return {
    overallAdherenceScore: 0,
    informationUsageScore: 0,
    scriptAdherenceScore: 0,
    phaseCompletionScore: 0,
    executiveSummary: {
      totalItemsPlanned: 0,
      totalItemsExecuted: 0,
      totalItemsMissed: 0,
      adherenceLevel: 'poor',
      keyAchievements: [],
      criticalMisses: ['Não foi possível analisar a aderência'],
      overallAssessment: 'Ocorreu um erro ao analisar a aderência ao briefing.',
    },
    phaseAnalysis: [],
    informationUsage: {
      usedFromBriefing: [],
      missedFromBriefing: [],
      addedDuringConsultation: [],
      triggerWordsUsage: [],
      objectionHandling: [],
    },
    recommendations: {
      forNextConsultation: [],
      trainingFocus: [],
      processImprovements: [],
      strengths: [],
    },
    metadata: {
      patientName: '',
      briefingDate: '',
      consultationDate: '',
      analysisDate: new Date().toISOString(),
    },
  };
}

/**
 * Calcula o nível de aderência baseado no score
 */
export function getAdherenceLevel(
  score: number
): 'excellent' | 'good' | 'moderate' | 'needs_improvement' | 'poor' {
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 50) return 'moderate';
  if (score >= 30) return 'needs_improvement';
  return 'poor';
}

/**
 * Retorna cor e label para o nível de aderência
 */
export function getAdherenceLevelDisplay(level: string): {
  color: string;
  bgColor: string;
  label: string;
} {
  switch (level) {
    case 'excellent':
      return {
        color: 'text-green-700 dark:text-green-400',
        bgColor: 'bg-green-100 dark:bg-green-900/30',
        label: 'Excelente',
      };
    case 'good':
      return {
        color: 'text-blue-700 dark:text-blue-400',
        bgColor: 'bg-blue-100 dark:bg-blue-900/30',
        label: 'Bom',
      };
    case 'moderate':
      return {
        color: 'text-yellow-700 dark:text-yellow-400',
        bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
        label: 'Moderado',
      };
    case 'needs_improvement':
      return {
        color: 'text-orange-700 dark:text-orange-400',
        bgColor: 'bg-orange-100 dark:bg-orange-900/30',
        label: 'Precisa Melhorar',
      };
    case 'poor':
    default:
      return {
        color: 'text-red-700 dark:text-red-400',
        bgColor: 'bg-red-100 dark:bg-red-900/30',
        label: 'Baixo',
      };
  }
}
