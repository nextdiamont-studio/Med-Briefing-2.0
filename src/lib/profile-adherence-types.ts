// Tipos para Análise de Aderência do Mapeamento de Perfil
// Compara o Mapeamento de Perfil do Paciente com a Transcrição Real da Consulta

import type { DISCProfile } from './patient-profile-mapping-types';

// ==================================
// TIPOS PRINCIPAIS
// ==================================

export interface ProfileAdherenceAnalysis {
  // Scores gerais (0-100%)
  overallAdherenceScore: number;
  informationUsageScore: number;
  questionsUsageScore: number;
  objectionHandlingScore: number;
  communicationAlignmentScore: number;

  // Resumo Executivo
  executiveSummary: ProfileAdherenceExecutiveSummary;

  // Análise por Seção do Briefing
  sectionAnalysis: ProfileSectionAnalysis;

  // Palavras-Gatilho
  triggerWordsAnalysis: TriggerWordAnalysis[];

  // Recomendações
  recommendations: ProfileAdherenceRecommendations;

  // Metadados
  metadata: ProfileAdherenceMetadata;
}

// ==================================
// RESUMO EXECUTIVO
// ==================================

export interface ProfileAdherenceExecutiveSummary {
  totalItemsFromBriefing: number;
  totalItemsUsed: number;
  totalItemsMissed: number;
  adherenceLevel: AdherenceLevel;
  keyAchievements: string[];
  criticalMisses: string[];
  overallAssessment: string;
}

export type AdherenceLevel = 'excellent' | 'good' | 'moderate' | 'needs_improvement' | 'poor';

// ==================================
// ANÁLISE POR SEÇÃO
// ==================================

export interface ProfileSectionAnalysis {
  // Perfil Comportamental
  behavioralProfile: BehavioralProfileAnalysis;

  // Perguntas Estratégicas
  strategicQuestions: StrategicQuestionsAnalysis;

  // Casos Relacionados
  relatedCases: RelatedCasesAnalysis;

  // Objeções
  objections: ObjectionsAnalysis;

  // Oportunidades de Tratamento
  treatmentOpportunities: TreatmentOpportunitiesAnalysis;

  // SPIN Analysis
  spinAnalysis: SpinUsageAnalysis;
}

// Perfil Comportamental
export interface BehavioralProfileAnalysis {
  wasUsed: boolean;
  adaptationQuality: string;
  communicationAlignment: number; // 0-100
  evidences: string[];
  feedback: string;
}

// Perguntas Estratégicas
export interface StrategicQuestionsAnalysis {
  totalPlanned: number;
  totalUsed: number;
  usagePercentage: number;
  questionsAnalysis: QuestionAnalysisItem[];
}

export interface QuestionAnalysisItem {
  question: string;
  questionType: string;
  wasUsed: boolean;
  executionQuality?: ExecutionQuality;
  evidence?: string;
  notes?: string;
}

export type ExecutionQuality = 'excellent' | 'good' | 'partial' | 'not_used';

// Casos Relacionados
export interface RelatedCasesAnalysis {
  totalAvailable: number;
  totalMentioned: number;
  usagePercentage: number;
  casesAnalysis: CaseAnalysisItem[];
}

export interface CaseAnalysisItem {
  caseName: string;
  wasMentioned: boolean;
  context?: string;
  effectiveness?: string;
}

// Objeções
export interface ObjectionsAnalysis {
  predictedObjections: number;
  addressedObjections: number;
  handlingPercentage: number;
  objectionsAnalysis: ObjectionAnalysisItem[];
}

export interface ObjectionAnalysisItem {
  objection: string;
  objectionType: string;
  wasPredicted: boolean;
  wasAddressed: boolean;
  responseQuality?: ExecutionQuality;
  responseUsed?: string;
  suggestedResponse?: string;
}

// Oportunidades de Tratamento
export interface TreatmentOpportunitiesAnalysis {
  totalIdentified: number;
  totalPresented: number;
  presentationPercentage: number;
  opportunitiesAnalysis: TreatmentAnalysisItem[];
}

export interface TreatmentAnalysisItem {
  treatment: string;
  priority: string;
  wasPresented: boolean;
  context?: string;
  patientReaction?: string;
}

// SPIN Usage
export interface SpinUsageAnalysis {
  situationExplored: boolean;
  problemsAddressed: boolean;
  implicationsDiscussed: boolean;
  needsIdentified: boolean;
  spinScore: number; // 0-100
  details: string;
}

// ==================================
// PALAVRAS-GATILHO
// ==================================

export interface TriggerWordAnalysis {
  word: string;
  wasUsed: boolean;
  timesUsed: number;
  contexts: string[];
}

// ==================================
// RECOMENDAÇÕES
// ==================================

export interface ProfileAdherenceRecommendations {
  forNextConsultation: string[];
  trainingFocus: string[];
  strengths: string[];
  processImprovements: string[];
}

// ==================================
// METADADOS
// ==================================

export interface ProfileAdherenceMetadata {
  patientName: string;
  patientAge: number;
  discProfile: DISCProfile;
  discProfileSecondary?: DISCProfile;
  mappingId: string;
  recordingId: string;
  recordingName: string;
  analysisDate: string;
  transcriptionLength: number;
}

// ==================================
// TIPOS PARA REQUISIÇÃO
// ==================================

export interface AnalyzeProfileAdherenceRequest {
  mappingData: any; // PatientProfileMapping
  transcription: string;
  patientName: string;
  patientAge: number;
  discProfile: DISCProfile;
  mappingId: string;
  recordingId: string;
  recordingName: string;
}

// ==================================
// TIPOS PARA BANCO DE DADOS
// ==================================

export interface ProfileAdherenceRow {
  id: string;
  user_id: string;
  mapping_id: string;
  recording_id: string;
  patient_name: string;
  adherence_score: number;
  adherence_level: AdherenceLevel;
  analysis_data: ProfileAdherenceAnalysis;
  created_at: string;
  updated_at: string;
}

export interface ProfileAdherenceInsert {
  user_id: string;
  mapping_id: string;
  recording_id: string;
  patient_name: string;
  adherence_score: number;
  adherence_level: AdherenceLevel;
  analysis_data: ProfileAdherenceAnalysis;
}

// ==================================
// HELPERS
// ==================================

export function getAdherenceLevelFromScore(score: number): AdherenceLevel {
  if (score >= 85) return 'excellent';
  if (score >= 70) return 'good';
  if (score >= 50) return 'moderate';
  if (score >= 30) return 'needs_improvement';
  return 'poor';
}

export function getAdherenceLevelDisplay(level: AdherenceLevel): {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
} {
  switch (level) {
    case 'excellent':
      return {
        label: 'Excelente',
        color: 'text-green-700 dark:text-green-400',
        bgColor: 'bg-green-100 dark:bg-green-900/30',
        borderColor: 'border-green-300 dark:border-green-700',
      };
    case 'good':
      return {
        label: 'Bom',
        color: 'text-blue-700 dark:text-blue-400',
        bgColor: 'bg-blue-100 dark:bg-blue-900/30',
        borderColor: 'border-blue-300 dark:border-blue-700',
      };
    case 'moderate':
      return {
        label: 'Moderado',
        color: 'text-yellow-700 dark:text-yellow-400',
        bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
        borderColor: 'border-yellow-300 dark:border-yellow-700',
      };
    case 'needs_improvement':
      return {
        label: 'Precisa Melhorar',
        color: 'text-orange-700 dark:text-orange-400',
        bgColor: 'bg-orange-100 dark:bg-orange-900/30',
        borderColor: 'border-orange-300 dark:border-orange-700',
      };
    case 'poor':
    default:
      return {
        label: 'Baixo',
        color: 'text-red-700 dark:text-red-400',
        bgColor: 'bg-red-100 dark:bg-red-900/30',
        borderColor: 'border-red-300 dark:border-red-700',
      };
  }
}

export function getExecutionQualityDisplay(quality: ExecutionQuality): {
  label: string;
  color: string;
  bgColor: string;
} {
  switch (quality) {
    case 'excellent':
      return {
        label: 'Excelente',
        color: 'text-green-700 dark:text-green-400',
        bgColor: 'bg-green-100 dark:bg-green-900/30',
      };
    case 'good':
      return {
        label: 'Bom',
        color: 'text-blue-700 dark:text-blue-400',
        bgColor: 'bg-blue-100 dark:bg-blue-900/30',
      };
    case 'partial':
      return {
        label: 'Parcial',
        color: 'text-yellow-700 dark:text-yellow-400',
        bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
      };
    case 'not_used':
    default:
      return {
        label: 'Não Usado',
        color: 'text-gray-700 dark:text-gray-400',
        bgColor: 'bg-gray-100 dark:bg-gray-900/30',
      };
  }
}
