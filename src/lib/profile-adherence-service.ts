// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash + anti-alucinação
import type { PatientProfileMapping, PatientProfileMappingRow, DISCProfile } from './patient-profile-mapping-types';
import type {
  ProfileAdherenceAnalysis,
  AnalyzeProfileAdherenceRequest,
  AdherenceLevel,
  ProfileAdherenceExecutiveSummary,
  ProfileSectionAnalysis,
  ProfileAdherenceRecommendations,
  TriggerWordAnalysis,
} from './profile-adherence-types';
import { getAdherenceLevelFromScore } from './profile-adherence-types';
import { supabase } from './supabase';
import {
  genAI,
  GEMINI_MODELS,
  ANTI_HALLUCINATION_HEADER,
} from './gemini-config';

// ====================================================
// FUNÇÃO PRINCIPAL
// ====================================================

/**
 * Analisa a aderência entre um Mapeamento de Perfil e a transcrição de uma consulta
 */
export async function analyzeProfileAdherence(
  request: AnalyzeProfileAdherenceRequest
): Promise<ProfileAdherenceAnalysis> {
  const {
    mappingData,
    transcription,
    patientName,
    patientAge,
    discProfile,
    mappingId,
    recordingId,
    recordingName,
  } = request;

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
  const prompt = buildProfileAdherencePrompt(mappingData, transcription, patientName);

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  const analysis = parseProfileAdherenceResponse(responseText);

  // Adicionar metadados
  analysis.metadata = {
    patientName,
    patientAge,
    discProfile,
    discProfileSecondary: mappingData.perfilComportamental?.perfilSecundario,
    mappingId,
    recordingId,
    recordingName,
    analysisDate: new Date().toISOString(),
    transcriptionLength: transcription.length,
  };

  return analysis;
}

// ====================================================
// CONSTRUÇÃO DO PROMPT
// ====================================================

function buildProfileAdherencePrompt(
  mapping: PatientProfileMapping,
  transcription: string,
  patientName: string
): string {
  return `
Você é um especialista em análise de vendas consultivas médicas.

Sua tarefa é comparar um MAPEAMENTO DE PERFIL DO PACIENTE (criado previamente com base em dados do paciente) com a TRANSCRIÇÃO REAL da consulta para medir a ADERÊNCIA - ou seja, quanto do que foi planejado/mapeado foi realmente utilizado durante a consulta.

## MAPEAMENTO DE PERFIL DO PACIENTE:
${JSON.stringify(mapping, null, 2)}

## TRANSCRIÇÃO DA CONSULTA REAL:
${transcription}

## PACIENTE: ${patientName}

## INSTRUÇÕES DETALHADAS:

### 1. ANÁLISE DE SCORES (0-100%):

- **overallAdherenceScore**: Score geral de aderência ao mapeamento
- **informationUsageScore**: % de informações do mapeamento que foram usadas
- **questionsUsageScore**: % de perguntas estratégicas que foram feitas
- **objectionHandlingScore**: % de objeções previstas que foram tratadas
- **communicationAlignmentScore**: % de alinhamento com o perfil DISC (comunicação adaptada)

### 2. RESUMO EXECUTIVO:

Analise e forneça:
- Quantidade de itens do mapeamento vs usados
- Nível de aderência: "excellent" (>85%), "good" (70-85%), "moderate" (50-70%), "needs_improvement" (30-50%), "poor" (<30%)
- 3-5 conquistas principais (o que foi bem executado)
- 3-5 falhas críticas (o que faltou de importante)
- Avaliação geral em 2-3 frases

### 3. ANÁLISE POR SEÇÃO:

Para cada seção do mapeamento, analise:

#### Perfil Comportamental (DISC):
- O médico adaptou a comunicação ao perfil?
- Quais adaptações foram aplicadas?
- Evidências na transcrição

#### Perguntas Estratégicas:
- Quantas perguntas planejadas foram usadas
- Qualidade da execução de cada uma
- Evidências na transcrição

#### Casos Relacionados:
- Quantos casos foram mencionados
- Contexto de uso

#### Objeções:
- Quantas objeções previstas apareceram
- Qualidade do tratamento
- Respostas usadas

#### Oportunidades de Tratamento:
- Quantos tratamentos foram apresentados
- Como foram abordados

#### SPIN (Situação, Problema, Implicação, Necessidade):
- Os pontos de situação foram explorados?
- Os problemas foram aprofundados?
- As implicações foram discutidas?
- As necessidades foram identificadas?

### 4. PALAVRAS-GATILHO:

Para cada palavra-gatilho do mapeamento:
- Se foi usada
- Quantas vezes
- Em quais contextos

### 5. RECOMENDAÇÕES:

Forneça:
- 3-5 pontos para focar na próxima consulta
- 2-4 pontos de treinamento específico
- 2-4 pontos fortes a manter
- 2-3 melhorias no processo

## REGRAS IMPORTANTES:

1. Seja ESPECÍFICO - cite trechos reais da transcrição como evidência
2. Não seja genérico - use dados concretos do mapeamento e da transcrição
3. Adaptações inteligentes são POSITIVAS - o médico não precisa seguir literalmente
4. Omissões de informações CRÍTICAS são NEGATIVAS
5. Considere que a transcrição pode ter erros - seja flexível com palavras similares
6. O perfil DISC é importante - verifique se a comunicação foi adaptada ao estilo do paciente

## FORMATO DE RESPOSTA:

Retorne APENAS um JSON válido no seguinte formato:

{
  "overallAdherenceScore": number,
  "informationUsageScore": number,
  "questionsUsageScore": number,
  "objectionHandlingScore": number,
  "communicationAlignmentScore": number,
  "executiveSummary": {
    "totalItemsFromBriefing": number,
    "totalItemsUsed": number,
    "totalItemsMissed": number,
    "adherenceLevel": "excellent" | "good" | "moderate" | "needs_improvement" | "poor",
    "keyAchievements": string[],
    "criticalMisses": string[],
    "overallAssessment": string
  },
  "sectionAnalysis": {
    "behavioralProfile": {
      "wasUsed": boolean,
      "adaptationQuality": string,
      "communicationAlignment": number,
      "evidences": string[],
      "feedback": string
    },
    "strategicQuestions": {
      "totalPlanned": number,
      "totalUsed": number,
      "usagePercentage": number,
      "questionsAnalysis": [
        {
          "question": string,
          "questionType": string,
          "wasUsed": boolean,
          "executionQuality": "excellent" | "good" | "partial" | "not_used",
          "evidence": string,
          "notes": string
        }
      ]
    },
    "relatedCases": {
      "totalAvailable": number,
      "totalMentioned": number,
      "usagePercentage": number,
      "casesAnalysis": [
        {
          "caseName": string,
          "wasMentioned": boolean,
          "context": string,
          "effectiveness": string
        }
      ]
    },
    "objections": {
      "predictedObjections": number,
      "addressedObjections": number,
      "handlingPercentage": number,
      "objectionsAnalysis": [
        {
          "objection": string,
          "objectionType": string,
          "wasPredicted": boolean,
          "wasAddressed": boolean,
          "responseQuality": "excellent" | "good" | "partial" | "not_used",
          "responseUsed": string,
          "suggestedResponse": string
        }
      ]
    },
    "treatmentOpportunities": {
      "totalIdentified": number,
      "totalPresented": number,
      "presentationPercentage": number,
      "opportunitiesAnalysis": [
        {
          "treatment": string,
          "priority": string,
          "wasPresented": boolean,
          "context": string,
          "patientReaction": string
        }
      ]
    },
    "spinAnalysis": {
      "situationExplored": boolean,
      "problemsAddressed": boolean,
      "implicationsDiscussed": boolean,
      "needsIdentified": boolean,
      "spinScore": number,
      "details": string
    }
  },
  "triggerWordsAnalysis": [
    {
      "word": string,
      "wasUsed": boolean,
      "timesUsed": number,
      "contexts": string[]
    }
  ],
  "recommendations": {
    "forNextConsultation": string[],
    "trainingFocus": string[],
    "strengths": string[],
    "processImprovements": string[]
  },
  "metadata": {}
}
`;
}

// ====================================================
// PARSER DA RESPOSTA
// ====================================================

function parseProfileAdherenceResponse(responseText: string): ProfileAdherenceAnalysis {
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
    const parsed = JSON.parse(jsonStr);
    return validateAndFillDefaults(parsed);
  } catch (error) {
    console.error('Erro ao parsear resposta de aderência ao perfil:', error);
    console.error('Resposta:', jsonStr.substring(0, 500));
    return getDefaultAnalysis();
  }
}

function validateAndFillDefaults(parsed: any): ProfileAdherenceAnalysis {
  return {
    overallAdherenceScore: parsed.overallAdherenceScore ?? 0,
    informationUsageScore: parsed.informationUsageScore ?? 0,
    questionsUsageScore: parsed.questionsUsageScore ?? 0,
    objectionHandlingScore: parsed.objectionHandlingScore ?? 0,
    communicationAlignmentScore: parsed.communicationAlignmentScore ?? 0,
    executiveSummary: parsed.executiveSummary ?? getDefaultExecutiveSummary(),
    sectionAnalysis: parsed.sectionAnalysis ?? getDefaultSectionAnalysis(),
    triggerWordsAnalysis: parsed.triggerWordsAnalysis ?? [],
    recommendations: parsed.recommendations ?? getDefaultRecommendations(),
    metadata: parsed.metadata ?? {},
  };
}

function getDefaultAnalysis(): ProfileAdherenceAnalysis {
  return {
    overallAdherenceScore: 0,
    informationUsageScore: 0,
    questionsUsageScore: 0,
    objectionHandlingScore: 0,
    communicationAlignmentScore: 0,
    executiveSummary: getDefaultExecutiveSummary(),
    sectionAnalysis: getDefaultSectionAnalysis(),
    triggerWordsAnalysis: [],
    recommendations: getDefaultRecommendations(),
    metadata: {
      patientName: '',
      patientAge: 0,
      discProfile: 'ANALITICO',
      mappingId: '',
      recordingId: '',
      recordingName: '',
      analysisDate: new Date().toISOString(),
      transcriptionLength: 0,
    },
  };
}

function getDefaultExecutiveSummary(): ProfileAdherenceExecutiveSummary {
  return {
    totalItemsFromBriefing: 0,
    totalItemsUsed: 0,
    totalItemsMissed: 0,
    adherenceLevel: 'poor',
    keyAchievements: [],
    criticalMisses: ['Não foi possível analisar a aderência'],
    overallAssessment: 'Ocorreu um erro ao analisar a aderência ao mapeamento de perfil.',
  };
}

function getDefaultSectionAnalysis(): ProfileSectionAnalysis {
  return {
    behavioralProfile: {
      wasUsed: false,
      adaptationQuality: '',
      communicationAlignment: 0,
      evidences: [],
      feedback: '',
    },
    strategicQuestions: {
      totalPlanned: 0,
      totalUsed: 0,
      usagePercentage: 0,
      questionsAnalysis: [],
    },
    relatedCases: {
      totalAvailable: 0,
      totalMentioned: 0,
      usagePercentage: 0,
      casesAnalysis: [],
    },
    objections: {
      predictedObjections: 0,
      addressedObjections: 0,
      handlingPercentage: 0,
      objectionsAnalysis: [],
    },
    treatmentOpportunities: {
      totalIdentified: 0,
      totalPresented: 0,
      presentationPercentage: 0,
      opportunitiesAnalysis: [],
    },
    spinAnalysis: {
      situationExplored: false,
      problemsAddressed: false,
      implicationsDiscussed: false,
      needsIdentified: false,
      spinScore: 0,
      details: '',
    },
  };
}

function getDefaultRecommendations(): ProfileAdherenceRecommendations {
  return {
    forNextConsultation: [],
    trainingFocus: [],
    strengths: [],
    processImprovements: [],
  };
}

// ====================================================
// FUNÇÕES DE BANCO DE DADOS
// ====================================================

/**
 * Salva uma análise de aderência no banco de dados
 */
export async function saveProfileAdherenceAnalysis(
  userId: string,
  analysis: ProfileAdherenceAnalysis
): Promise<string> {
  const { data, error } = await supabase
    .from('profile_adherence_analyses')
    .insert({
      user_id: userId,
      mapping_id: analysis.metadata.mappingId,
      recording_id: analysis.metadata.recordingId,
      patient_name: analysis.metadata.patientName,
      adherence_score: Math.round(analysis.overallAdherenceScore),
      adherence_level: getAdherenceLevelFromScore(analysis.overallAdherenceScore),
      analysis_data: analysis,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

/**
 * Busca análises de aderência por mapeamento
 */
export async function getProfileAdherenceByMappingId(
  mappingId: string
): Promise<ProfileAdherenceAnalysis[]> {
  const { data, error } = await supabase
    .from('profile_adherence_analyses')
    .select('analysis_data')
    .eq('mapping_id', mappingId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data?.map((row) => row.analysis_data) || [];
}

/**
 * Busca análises de aderência do usuário
 */
export async function getUserProfileAdherenceAnalyses(
  userId: string
): Promise<ProfileAdherenceAnalysis[]> {
  const { data, error } = await supabase
    .from('profile_adherence_analyses')
    .select('analysis_data')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data?.map((row) => row.analysis_data) || [];
}

/**
 * Deleta uma análise de aderência
 */
export async function deleteProfileAdherenceAnalysis(analysisId: string): Promise<void> {
  const { error } = await supabase
    .from('profile_adherence_analyses')
    .delete()
    .eq('id', analysisId);

  if (error) throw error;
}

// ====================================================
// HELPERS DE EXIBIÇÃO
// ====================================================

/**
 * Retorna cor e ícone para o score de aderência
 */
export function getAdherenceScoreDisplay(score: number): {
  color: string;
  bgColor: string;
  icon: string;
} {
  if (score >= 85) {
    return {
      color: 'text-green-600 dark:text-green-400',
      bgColor: 'bg-green-100 dark:bg-green-900/30',
      icon: '🎯',
    };
  }
  if (score >= 70) {
    return {
      color: 'text-blue-600 dark:text-blue-400',
      bgColor: 'bg-blue-100 dark:bg-blue-900/30',
      icon: '✓',
    };
  }
  if (score >= 50) {
    return {
      color: 'text-yellow-600 dark:text-yellow-400',
      bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
      icon: '⚠️',
    };
  }
  if (score >= 30) {
    return {
      color: 'text-orange-600 dark:text-orange-400',
      bgColor: 'bg-orange-100 dark:bg-orange-900/30',
      icon: '⚡',
    };
  }
  return {
    color: 'text-red-600 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    icon: '❌',
  };
}

/**
 * Calcula estatísticas resumidas da análise
 */
export function calculateAdherenceStats(analysis: ProfileAdherenceAnalysis): {
  totalItems: number;
  usedItems: number;
  missedItems: number;
  usagePercentage: number;
  questionsUsed: string;
  objectionsHandled: string;
  casesUsed: string;
  treatmentsPresented: string;
} {
  const { sectionAnalysis, executiveSummary } = analysis;

  const questionsUsed = `${sectionAnalysis.strategicQuestions.totalUsed}/${sectionAnalysis.strategicQuestions.totalPlanned}`;
  const objectionsHandled = `${sectionAnalysis.objections.addressedObjections}/${sectionAnalysis.objections.predictedObjections}`;
  const casesUsed = `${sectionAnalysis.relatedCases.totalMentioned}/${sectionAnalysis.relatedCases.totalAvailable}`;
  const treatmentsPresented = `${sectionAnalysis.treatmentOpportunities.totalPresented}/${sectionAnalysis.treatmentOpportunities.totalIdentified}`;

  return {
    totalItems: executiveSummary.totalItemsFromBriefing,
    usedItems: executiveSummary.totalItemsUsed,
    missedItems: executiveSummary.totalItemsMissed,
    usagePercentage: executiveSummary.totalItemsFromBriefing > 0
      ? Math.round((executiveSummary.totalItemsUsed / executiveSummary.totalItemsFromBriefing) * 100)
      : 0,
    questionsUsed,
    objectionsHandled,
    casesUsed,
    treatmentsPresented,
  };
}
