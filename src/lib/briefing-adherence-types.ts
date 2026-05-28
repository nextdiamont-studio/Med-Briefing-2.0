// Tipos para Análise de Aderência ao Briefing SPIN
// Compara o planejamento (Briefing) com a execução real (Transcrição)

export interface BriefingAdherenceAnalysis {
  // Scores gerais (0-100%)
  overallAdherenceScore: number;
  informationUsageScore: number;
  scriptAdherenceScore: number;
  phaseCompletionScore: number;

  // Resumo executivo
  executiveSummary: AdherenceExecutiveSummary;

  // Análise por fase do briefing
  phaseAnalysis: BriefingPhaseAdherence[];

  // Uso de informações específicas
  informationUsage: InformationUsageAnalysis;

  // Recomendações
  recommendations: AdherenceRecommendations;

  // Metadados
  metadata: AdherenceMetadata;
}

export interface AdherenceExecutiveSummary {
  totalItemsPlanned: number;
  totalItemsExecuted: number;
  totalItemsMissed: number;
  adherenceLevel: 'excellent' | 'good' | 'moderate' | 'needs_improvement' | 'poor';
  keyAchievements: string[];
  criticalMisses: string[];
  overallAssessment: string;
}

export interface BriefingPhaseAdherence {
  phaseNumber: number;
  phaseName: string;
  adherenceScore: number; // 0-100%

  // O que estava planejado vs executado
  plannedActions: PlannedAction[];

  // Comparação de scripts
  scriptComparison: ScriptComparison;

  // Avaliação geral da fase
  phaseAssessment: string;
}

export interface PlannedAction {
  action: string;
  wasExecuted: boolean;
  executionQuality?: 'excellent' | 'good' | 'partial' | 'poor' | 'not_executed';
  evidence?: string; // Trecho da transcrição que comprova
  notes?: string;
}

export interface ScriptComparison {
  plannedScript: string;
  actualScript: string; // Extraído da transcrição
  similarity: number; // 0-100%
  adaptationType: 'literal' | 'adapted' | 'improvised' | 'missed';
  feedback: string;
}

export interface InformationUsageAnalysis {
  // Informações do briefing que foram usadas
  usedFromBriefing: InformationItem[];

  // Informações do briefing que não foram usadas
  missedFromBriefing: InformationItem[];

  // Informações novas que surgiram na consulta
  addedDuringConsultation: string[];

  // Palavras-gatilho
  triggerWordsUsage: TriggerWordUsage[];

  // Objeções previstas vs tratadas
  objectionHandling: ObjectionHandling[];
}

export interface InformationItem {
  category: 'dor_paciente' | 'objecao' | 'plano_acompanhamento' | 'valor' | 'medo' | 'motivacao' | 'outro';
  content: string;
  wasUsed: boolean;
  usageContext?: string;
  importance: 'critical' | 'important' | 'optional';
}

export interface TriggerWordUsage {
  word: string;
  wasUsed: boolean;
  timesUsed: number;
  contexts: string[];
}

export interface ObjectionHandling {
  objection: string;
  wasPredicted: boolean;
  wasAddressed: boolean;
  handlingQuality?: 'excellent' | 'good' | 'partial' | 'poor';
  responseUsed?: string;
}

export interface AdherenceRecommendations {
  forNextConsultation: string[];
  trainingFocus: string[];
  processImprovements: string[];
  strengths: string[];
}

export interface AdherenceMetadata {
  patientName: string;
  briefingDate: string;
  consultationDate: string;
  analysisDate: string;
  briefingId?: string;
  recordingId?: string;
}

// Tipo para requisição de análise
export interface AnalyzeBriefingAdherenceRequest {
  briefingData: any; // BriefingSpin
  transcription: string;
  patientName: string;
  briefingId?: string;
  recordingId?: string;
}
