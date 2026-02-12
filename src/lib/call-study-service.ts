// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash + anti-alucinação
import type { BriefingSpin } from './types';
import type {
  CallStudyAnalysis,
  AnalyzeCallStudyRequest,
} from './call-study-types';
import {
  genAI,
  GEMINI_MODELS,
  ANTI_HALLUCINATION_HEADER,
} from './gemini-config';

/**
 * Analisa uma call de venda em profundidade comparando Briefing + Transcrição
 */
export async function analyzeCallStudy(
  request: AnalyzeCallStudyRequest
): Promise<CallStudyAnalysis> {
  const { briefingData, transcription, patientName, outcome, briefingId, recordingId, ticketValue } = request;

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

  const prompt = buildPrompt(briefingData, transcription, patientName, outcome, ticketValue);

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  // Extrair e parsear JSON
  const analysis = parseResponse(responseText);

  // Adicionar metadados
  analysis.metadata = {
    patientName,
    briefingId,
    recordingId,
    consultationDate: new Date().toISOString(),
    analysisDate: new Date().toISOString(),
    outcome,
  };

  return analysis;
}

function buildPrompt(
  briefing: BriefingSpin,
  transcription: string,
  patientName: string,
  outcome: 'won' | 'lost',
  ticketValue?: number
): string {
  const outcomeText = outcome === 'won' ? 'VENDA REALIZADA' : 'VENDA PERDIDA';

  return `
Você é um especialista em análise de vendas consultivas em medicina estética.

Sua tarefa é fazer um ESTUDO PROFUNDO de uma call de venda, analisando o BRIEFING DE PLANEJAMENTO junto com a TRANSCRIÇÃO REAL da consulta.

## RESULTADO DA VENDA: ${outcomeText}
${ticketValue ? `## VALOR DO TICKET: R$ ${ticketValue.toLocaleString('pt-BR')}` : ''}

## BRIEFING PLANEJADO (ANTES DA CONSULTA):
${JSON.stringify(briefing, null, 2)}

## TRANSCRIÇÃO DA CONSULTA REAL:
${transcription}

## PACIENTE: ${patientName}

## INSTRUÇÕES DETALHADAS PARA ANÁLISE:

### 1. SCORES GERAIS (0-100%)
Analise e pontue cada área:
- **overallScore**: Score geral da performance na venda
- **communicationScore**: Qualidade da comunicação
- **rapportScore**: Construção de rapport e conexão
- **needDiscoveryScore**: Descoberta de necessidades
- **objectionHandlingScore**: Tratamento de objeções
- **closingScore**: Técnica de fechamento

### 2. RESUMO EXECUTIVO
Forneça:
- Razão principal do resultado (${outcomeText})
- 3-5 pontos fortes principais
- 3-5 pontos fracos principais
- Áreas de melhoria prioritárias
- Avaliação geral em 2-3 parágrafos
- Sugestão para próximo passo com este paciente

### 3. ANÁLISE DE FASES DA VENDA
Para cada fase importante (abertura, descoberta, apresentação, objeções, fechamento):
- Score específico
- Status: excellent/good/partial/poor/missed
- Tempo aproximado gasto
- Comparação: o que estava no briefing vs o que foi feito
- Ações-chave executadas
- Sugestões de melhoria
- Trecho relevante da transcrição

### 4. ANÁLISE DE COMUNICAÇÃO
Avalie:
- Qualidade geral da comunicação
- Pontos fortes com exemplos
- Pontos a melhorar com exemplos
- Tonalidade e vocabulário
- Técnicas de persuasão usadas
- Conexão emocional
- Escuta ativa (score + exemplos)
- Análise de perguntas (abertas vs fechadas, follow-ups)

### 5. ANÁLISE DE RAPPORT
Avalie:
- Score de rapport
- Técnicas usadas (espelhamento, validação, empatia, etc.)
- Conexão emocional alcançada?
- Personalização (usou informações do paciente?)
- Construção de confiança

### 6. DESCOBERTA DE NECESSIDADES
Analise:
- Necessidades identificadas e se foram endereçadas
- Necessidades do briefing que foram exploradas
- Novas necessidades descobertas
- Dores exploradas (profundamente vs superficialmente)
- Análise SPIN (quantidade de cada tipo de pergunta)

### 7. TRATAMENTO DE OBJEÇÕES
Detalhe:
- Cada objeção enfrentada
- Se foi prevista no briefing
- Resposta dada e sua qualidade
- Resultado (superada, parcialmente, não superada)
- Técnicas de contorno usadas
- Objeções que poderiam ter sido prevenidas

### 8. ANÁLISE DE FECHAMENTO
Avalie:
- Resultado final
- Tentativas de fechamento feitas
- Sinais de compra identificados vs perdidos
- Técnicas de fechamento usadas
- Criação de urgência
- Próximos passos definidos

### 9. OPORTUNIDADES PERDIDAS
Liste cada oportunidade não aproveitada:
- Momento
- Tipo (upsell, cross-sell, objeção, fechamento, rapport, descoberta)
- Descrição
- Impacto potencial
- O que deveria ter sido feito

### 10. MOMENTOS CRÍTICOS
Identifique momentos decisivos:
- Pontos de virada
- Objeções importantes
- Sinais de compra
- Rupturas de rapport
- Sucessos importantes
- Para cada um: o que aconteceu vs o que deveria ter acontecido

### 11. RECOMENDAÇÕES PERSONALIZADAS
Forneça:
- 3-5 ações imediatas prioritárias
- Necessidades de treinamento específico
- 2-3 scripts para praticar
- Técnicas a desenvolver
- Dicas para próxima consulta com este paciente
- Padrões identificados (positivos e negativos)

## REGRAS IMPORTANTES:

1. Seja ESPECÍFICO - cite trechos reais da transcrição
2. Compare sempre BRIEFING vs REALIDADE
3. Para ${outcomeText}, identifique os fatores determinantes
4. Não seja genérico - use dados concretos
5. Scripts recomendados devem ser práticos e específicos
6. Considere que adaptações inteligentes são positivas
7. Foque nas lições práticas e acionáveis

## FORMATO DE RESPOSTA:

Retorne APENAS um JSON válido seguindo esta estrutura:

{
  "patientName": "${patientName}",
  "consultationDate": "${new Date().toISOString()}",
  "analysisDate": "${new Date().toISOString()}",
  "outcome": "${outcome}",
  "overallScore": number,
  "communicationScore": number,
  "rapportScore": number,
  "needDiscoveryScore": number,
  "objectionHandlingScore": number,
  "closingScore": number,
  "executiveSummary": {
    "outcomeReason": string,
    "mainStrengths": string[],
    "mainWeaknesses": string[],
    "improvementAreas": string[],
    "overallAssessment": string,
    "nextStepSuggestion": string
  },
  "salesPhases": [
    {
      "phaseName": string,
      "phaseNumber": number,
      "score": number,
      "status": "excellent" | "good" | "partial" | "poor" | "missed",
      "timeSpent": string,
      "briefingVsReality": {
        "plannedApproach": string,
        "actualApproach": string,
        "adherenceScore": number,
        "deviation": "none" | "minor" | "significant",
        "deviationImpact": "positive" | "neutral" | "negative",
        "notes": string
      },
      "keyActions": [
        {
          "action": string,
          "wasPlanned": boolean,
          "wasExecuted": boolean,
          "quality": "excellent" | "good" | "partial" | "poor",
          "impact": "positive" | "neutral" | "negative",
          "evidence": string
        }
      ],
      "improvements": string[],
      "transcript": string
    }
  ],
  "communicationAnalysis": {
    "overallQuality": "excellent" | "good" | "average" | "needs_improvement" | "poor",
    "strengths": [{ "aspect": string, "description": string, "example": string, "impact": "high" | "medium" | "low" }],
    "improvements": [{ "aspect": string, "description": string, "example": string, "impact": "high" | "medium" | "low" }],
    "languageAnalysis": {
      "tonality": string,
      "vocabulary": string,
      "persuasionTechniques": string[],
      "emotionalConnection": string
    },
    "activeListening": {
      "score": number,
      "examples": string[],
      "missedCues": string[]
    },
    "questionAnalysis": {
      "openQuestions": number,
      "closedQuestions": number,
      "followUpQuestions": number,
      "qualityAssessment": string,
      "examples": string[]
    }
  },
  "rapportAnalysis": {
    "score": number,
    "level": "excellent" | "good" | "moderate" | "weak" | "none",
    "techniquesUsed": [{ "name": string, "wasUsed": boolean, "effectiveness": "high" | "medium" | "low" | "not_used", "example": string }],
    "emotionalConnection": { "achieved": boolean, "moments": string[], "suggestions": string[] },
    "personalization": { "usedPatientInfo": boolean, "examples": string[], "missedOpportunities": string[] },
    "trustBuilding": { "credibilityEstablished": boolean, "techniques": string[], "improvements": string[] }
  },
  "needDiscovery": {
    "score": number,
    "identifiedNeeds": [{ "need": string, "importance": "critical" | "important" | "secondary", "wasAddressed": boolean, "addressingQuality": "excellent" | "good" | "partial" | "poor", "relatedSolution": string }],
    "briefingNeedsExplored": [{ "need": string, "wasExplored": boolean, "depth": "deep" | "surface" | "not_explored", "evidence": string }],
    "newNeedsDiscovered": string[],
    "painPoints": { "identified": string[], "deeplyExplored": string[], "superficiallyTouched": string[], "missed": string[] },
    "spinAnalysis": { "situationQuestions": number, "problemQuestions": number, "implicationQuestions": number, "needPayoffQuestions": number, "quality": string, "suggestions": string[] }
  },
  "objectionHandling": {
    "score": number,
    "objectionsFaced": [{ "objection": string, "type": "price" | "time" | "trust" | "need" | "competition" | "other", "wasPredicted": boolean, "response": string, "responseQuality": "excellent" | "good" | "partial" | "poor", "outcome": "overcome" | "partially_overcome" | "not_overcome", "betterApproach": string }],
    "techniquesUsed": [{ "name": string, "timesUsed": number, "effectiveness": "high" | "medium" | "low", "examples": string[] }],
    "byType": {
      "priceObjections": { "count": number, "handled": number, "successRate": number, "mainIssues": string[] },
      "timeObjections": { "count": number, "handled": number, "successRate": number, "mainIssues": string[] },
      "trustObjections": { "count": number, "handled": number, "successRate": number, "mainIssues": string[] },
      "needObjections": { "count": number, "handled": number, "successRate": number, "mainIssues": string[] },
      "otherObjections": { "count": number, "handled": number, "successRate": number, "mainIssues": string[] }
    },
    "objectionPrevention": { "preventedObjections": string[], "couldHavePrevented": string[] }
  },
  "closingAnalysis": {
    "score": number,
    "outcome": "closed" | "almost_closed" | "needs_follow_up" | "lost",
    "closingAttempts": [{ "moment": string, "technique": string, "patientResponse": string, "outcome": "success" | "objection" | "stall" | "no", "analysis": string }],
    "buyingSignals": { "identified": string[], "missed": string[], "response": string },
    "closingTechniques": [{ "technique": string, "wasUsed": boolean, "effectiveness": "high" | "medium" | "low" | "not_used", "timing": "appropriate" | "early" | "late" | "not_used" }],
    "urgencyCreation": { "attempted": boolean, "technique": string, "effectiveness": "high" | "medium" | "low", "suggestions": string[] },
    "nextSteps": { "defined": boolean, "clarity": "clear" | "vague" | "none", "commitment": boolean, "description": string }
  },
  "missedOpportunities": [
    {
      "moment": string,
      "type": "upsell" | "cross_sell" | "objection_handling" | "closing" | "rapport" | "need_discovery",
      "description": string,
      "impact": "high" | "medium" | "low",
      "suggestion": string,
      "transcript": string
    }
  ],
  "criticalMoments": [
    {
      "timestamp": string,
      "type": "turning_point" | "objection" | "buying_signal" | "rapport_break" | "success" | "missed_opportunity",
      "description": string,
      "whatHappened": string,
      "whatShouldHappen": string,
      "impact": "decisive" | "significant" | "moderate",
      "transcript": string
    }
  ],
  "recommendations": {
    "immediateActions": [{ "title": string, "description": string, "priority": "high" | "medium" | "low", "category": string, "actionSteps": string[] }],
    "trainingNeeds": [{ "title": string, "description": string, "priority": "high" | "medium" | "low", "category": string, "actionSteps": string[] }],
    "scriptPractice": [{ "situation": string, "currentApproach": string, "recommendedScript": string, "keyPhrases": string[], "practiceNotes": string }],
    "techniquesToDevelop": [{ "title": string, "description": string, "priority": "high" | "medium" | "low", "category": string, "actionSteps": string[] }],
    "nextConsultationTips": string[],
    "patternsIdentified": { "positive": string[], "negative": string[], "suggestions": string[] }
  },
  "metadata": {}
}
`;
}

function parseResponse(responseText: string): CallStudyAnalysis {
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
    console.error('Erro ao parsear resposta de estudo de call:', error);
    console.error('Resposta:', jsonStr.substring(0, 500));

    // Retornar análise padrão em caso de erro
    return getDefaultAnalysis();
  }
}

function getDefaultAnalysis(): CallStudyAnalysis {
  return {
    patientName: '',
    consultationDate: new Date().toISOString(),
    analysisDate: new Date().toISOString(),
    outcome: 'lost',
    overallScore: 0,
    communicationScore: 0,
    rapportScore: 0,
    needDiscoveryScore: 0,
    objectionHandlingScore: 0,
    closingScore: 0,
    executiveSummary: {
      outcomeReason: 'Não foi possível analisar a call',
      mainStrengths: [],
      mainWeaknesses: ['Erro na análise'],
      improvementAreas: [],
      overallAssessment: 'Ocorreu um erro ao analisar o estudo da call.',
      nextStepSuggestion: 'Tente novamente mais tarde.',
    },
    salesPhases: [],
    communicationAnalysis: {
      overallQuality: 'poor',
      strengths: [],
      improvements: [],
      languageAnalysis: {
        tonality: '',
        vocabulary: '',
        persuasionTechniques: [],
        emotionalConnection: '',
      },
      activeListening: {
        score: 0,
        examples: [],
        missedCues: [],
      },
      questionAnalysis: {
        openQuestions: 0,
        closedQuestions: 0,
        followUpQuestions: 0,
        qualityAssessment: '',
        examples: [],
      },
    },
    rapportAnalysis: {
      score: 0,
      level: 'none',
      techniquesUsed: [],
      emotionalConnection: { achieved: false, moments: [], suggestions: [] },
      personalization: { usedPatientInfo: false, examples: [], missedOpportunities: [] },
      trustBuilding: { credibilityEstablished: false, techniques: [], improvements: [] },
    },
    needDiscovery: {
      score: 0,
      identifiedNeeds: [],
      briefingNeedsExplored: [],
      newNeedsDiscovered: [],
      painPoints: { identified: [], deeplyExplored: [], superficiallyTouched: [], missed: [] },
      spinAnalysis: { situationQuestions: 0, problemQuestions: 0, implicationQuestions: 0, needPayoffQuestions: 0, quality: '', suggestions: [] },
    },
    objectionHandling: {
      score: 0,
      objectionsFaced: [],
      techniquesUsed: [],
      byType: {
        priceObjections: { count: 0, handled: 0, successRate: 0, mainIssues: [] },
        timeObjections: { count: 0, handled: 0, successRate: 0, mainIssues: [] },
        trustObjections: { count: 0, handled: 0, successRate: 0, mainIssues: [] },
        needObjections: { count: 0, handled: 0, successRate: 0, mainIssues: [] },
        otherObjections: { count: 0, handled: 0, successRate: 0, mainIssues: [] },
      },
      objectionPrevention: { preventedObjections: [], couldHavePrevented: [] },
    },
    closingAnalysis: {
      score: 0,
      outcome: 'lost',
      closingAttempts: [],
      buyingSignals: { identified: [], missed: [], response: '' },
      closingTechniques: [],
      urgencyCreation: { attempted: false, technique: '', effectiveness: 'low', suggestions: [] },
      nextSteps: { defined: false, clarity: 'none', commitment: false, description: '' },
    },
    missedOpportunities: [],
    criticalMoments: [],
    recommendations: {
      immediateActions: [],
      trainingNeeds: [],
      scriptPractice: [],
      techniquesToDevelop: [],
      nextConsultationTips: [],
      patternsIdentified: { positive: [], negative: [], suggestions: [] },
    },
    metadata: {
      patientName: '',
      consultationDate: '',
      analysisDate: new Date().toISOString(),
      outcome: 'lost',
    },
  };
}

/**
 * Retorna cor e label para o score
 */
export function getScoreDisplay(score: number): {
  color: string;
  bgColor: string;
  label: string;
} {
  if (score >= 85) {
    return {
      color: 'text-green-700 dark:text-green-400',
      bgColor: 'bg-green-100 dark:bg-green-900/30',
      label: 'Excelente',
    };
  }
  if (score >= 70) {
    return {
      color: 'text-blue-700 dark:text-blue-400',
      bgColor: 'bg-blue-100 dark:bg-blue-900/30',
      label: 'Bom',
    };
  }
  if (score >= 50) {
    return {
      color: 'text-yellow-700 dark:text-yellow-400',
      bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
      label: 'Moderado',
    };
  }
  if (score >= 30) {
    return {
      color: 'text-orange-700 dark:text-orange-400',
      bgColor: 'bg-orange-100 dark:bg-orange-900/30',
      label: 'Precisa Melhorar',
    };
  }
  return {
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    label: 'Baixo',
  };
}

/**
 * Retorna cor para outcome
 */
export function getOutcomeDisplay(outcome: 'won' | 'lost'): {
  color: string;
  bgColor: string;
  label: string;
  icon: string;
} {
  if (outcome === 'won') {
    return {
      color: 'text-green-700 dark:text-green-400',
      bgColor: 'bg-green-100 dark:bg-green-900/30',
      label: 'Venda Realizada',
      icon: '✓',
    };
  }
  return {
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    label: 'Venda Perdida',
    icon: '✗',
  };
}
