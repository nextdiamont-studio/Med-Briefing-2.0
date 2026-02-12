// Tipos para Estudo de Calls (Vendas Realizadas/Perdidas)
// Analisa em profundidade uma consulta com base no Briefing + Transcrição

export interface CallStudyAnalysis {
  // Informações básicas
  patientName: string;
  consultationDate: string;
  analysisDate: string;
  outcome: 'won' | 'lost';

  // Scores gerais (0-100%)
  overallScore: number;
  communicationScore: number;
  rapportScore: number;
  needDiscoveryScore: number;
  objectionHandlingScore: number;
  closingScore: number;

  // Resumo executivo
  executiveSummary: CallStudyExecutiveSummary;

  // Análise de fases da venda
  salesPhases: SalesPhaseAnalysis[];

  // Análise de técnicas de comunicação
  communicationAnalysis: CommunicationAnalysis;

  // Análise de rapport
  rapportAnalysis: RapportAnalysis;

  // Descoberta de necessidades
  needDiscovery: NeedDiscoveryAnalysis;

  // Tratamento de objeções
  objectionHandling: ObjectionHandlingAnalysis;

  // Análise de fechamento
  closingAnalysis: ClosingAnalysis;

  // Oportunidades perdidas
  missedOpportunities: MissedOpportunity[];

  // Momentos críticos da consulta
  criticalMoments: CriticalMoment[];

  // Recomendações personalizadas
  recommendations: CallStudyRecommendations;

  // Metadados
  metadata: CallStudyMetadata;
}

export interface CallStudyExecutiveSummary {
  outcomeReason: string;
  mainStrengths: string[];
  mainWeaknesses: string[];
  improvementAreas: string[];
  overallAssessment: string;
  nextStepSuggestion: string;
}

export interface SalesPhaseAnalysis {
  phaseName: string;
  phaseNumber: number;
  score: number;
  status: 'excellent' | 'good' | 'partial' | 'poor' | 'missed';
  timeSpent: string; // Ex: "5 minutos", "10% da consulta"
  briefingVsReality: BriefingComparison;
  keyActions: PhaseAction[];
  improvements: string[];
  transcript: string; // Trecho relevante da transcrição
}

export interface BriefingComparison {
  plannedApproach: string;
  actualApproach: string;
  adherenceScore: number;
  deviation: 'none' | 'minor' | 'significant';
  deviationImpact: 'positive' | 'neutral' | 'negative';
  notes: string;
}

export interface PhaseAction {
  action: string;
  wasPlanned: boolean;
  wasExecuted: boolean;
  quality: 'excellent' | 'good' | 'partial' | 'poor';
  impact: 'positive' | 'neutral' | 'negative';
  evidence: string;
}

export interface CommunicationAnalysis {
  overallQuality: 'excellent' | 'good' | 'average' | 'needs_improvement' | 'poor';

  // Aspectos positivos
  strengths: CommunicationAspect[];

  // Aspectos a melhorar
  improvements: CommunicationAspect[];

  // Análise de linguagem
  languageAnalysis: {
    tonality: string;
    vocabulary: string;
    persuasionTechniques: string[];
    emotionalConnection: string;
  };

  // Escuta ativa
  activeListening: {
    score: number;
    examples: string[];
    missedCues: string[];
  };

  // Perguntas feitas
  questionAnalysis: {
    openQuestions: number;
    closedQuestions: number;
    followUpQuestions: number;
    qualityAssessment: string;
    examples: string[];
  };
}

export interface CommunicationAspect {
  aspect: string;
  description: string;
  example?: string;
  impact: 'high' | 'medium' | 'low';
}

export interface RapportAnalysis {
  score: number;
  level: 'excellent' | 'good' | 'moderate' | 'weak' | 'none';

  // Técnicas usadas
  techniquesUsed: RapportTechnique[];

  // Conexão emocional
  emotionalConnection: {
    achieved: boolean;
    moments: string[];
    suggestions: string[];
  };

  // Personalização
  personalization: {
    usedPatientInfo: boolean;
    examples: string[];
    missedOpportunities: string[];
  };

  // Confiança
  trustBuilding: {
    credibilityEstablished: boolean;
    techniques: string[];
    improvements: string[];
  };
}

export interface RapportTechnique {
  name: string;
  wasUsed: boolean;
  effectiveness: 'high' | 'medium' | 'low' | 'not_used';
  example?: string;
}

export interface NeedDiscoveryAnalysis {
  score: number;

  // Necessidades identificadas
  identifiedNeeds: IdentifiedNeed[];

  // Necessidades do briefing que foram exploradas
  briefingNeedsExplored: {
    need: string;
    wasExplored: boolean;
    depth: 'deep' | 'surface' | 'not_explored';
    evidence: string;
  }[];

  // Novas necessidades descobertas
  newNeedsDiscovered: string[];

  // Dores exploradas
  painPoints: {
    identified: string[];
    deeplyExplored: string[];
    superficiallyTouched: string[];
    missed: string[];
  };

  // Técnica SPIN
  spinAnalysis: {
    situationQuestions: number;
    problemQuestions: number;
    implicationQuestions: number;
    needPayoffQuestions: number;
    quality: string;
    suggestions: string[];
  };
}

export interface IdentifiedNeed {
  need: string;
  importance: 'critical' | 'important' | 'secondary';
  wasAddressed: boolean;
  addressingQuality: 'excellent' | 'good' | 'partial' | 'poor';
  relatedSolution: string;
}

export interface ObjectionHandlingAnalysis {
  score: number;

  // Objeções enfrentadas
  objectionsFaced: ObjectionFaced[];

  // Técnicas de contorno
  techniquesUsed: ObjectionTechnique[];

  // Análise por tipo de objeção
  byType: {
    priceObjections: ObjectionCategory;
    timeObjections: ObjectionCategory;
    trustObjections: ObjectionCategory;
    needObjections: ObjectionCategory;
    otherObjections: ObjectionCategory;
  };

  // Prevenção de objeções
  objectionPrevention: {
    preventedObjections: string[];
    couldHavePrevented: string[];
  };
}

export interface ObjectionFaced {
  objection: string;
  type: 'price' | 'time' | 'trust' | 'need' | 'competition' | 'other';
  wasPredicted: boolean;
  response: string;
  responseQuality: 'excellent' | 'good' | 'partial' | 'poor';
  outcome: 'overcome' | 'partially_overcome' | 'not_overcome';
  betterApproach?: string;
}

export interface ObjectionTechnique {
  name: string;
  timesUsed: number;
  effectiveness: 'high' | 'medium' | 'low';
  examples: string[];
}

export interface ObjectionCategory {
  count: number;
  handled: number;
  successRate: number;
  mainIssues: string[];
}

export interface ClosingAnalysis {
  score: number;

  // Resultado
  outcome: 'closed' | 'almost_closed' | 'needs_follow_up' | 'lost';

  // Tentativas de fechamento
  closingAttempts: ClosingAttempt[];

  // Sinais de compra
  buyingSignals: {
    identified: string[];
    missed: string[];
    response: string;
  };

  // Técnicas de fechamento
  closingTechniques: {
    technique: string;
    wasUsed: boolean;
    effectiveness: 'high' | 'medium' | 'low' | 'not_used';
    timing: 'appropriate' | 'early' | 'late' | 'not_used';
  }[];

  // Senso de urgência
  urgencyCreation: {
    attempted: boolean;
    technique: string;
    effectiveness: 'high' | 'medium' | 'low';
    suggestions: string[];
  };

  // Próximos passos
  nextSteps: {
    defined: boolean;
    clarity: 'clear' | 'vague' | 'none';
    commitment: boolean;
    description: string;
  };
}

export interface ClosingAttempt {
  moment: string;
  technique: string;
  patientResponse: string;
  outcome: 'success' | 'objection' | 'stall' | 'no';
  analysis: string;
}

export interface MissedOpportunity {
  moment: string;
  type: 'upsell' | 'cross_sell' | 'objection_handling' | 'closing' | 'rapport' | 'need_discovery';
  description: string;
  impact: 'high' | 'medium' | 'low';
  suggestion: string;
  transcript?: string;
}

export interface CriticalMoment {
  timestamp: string; // momento aproximado
  type: 'turning_point' | 'objection' | 'buying_signal' | 'rapport_break' | 'success' | 'missed_opportunity';
  description: string;
  whatHappened: string;
  whatShouldHappen: string;
  impact: 'decisive' | 'significant' | 'moderate';
  transcript: string;
}

export interface CallStudyRecommendations {
  // Prioridades imediatas
  immediateActions: RecommendationItem[];

  // Treinamento específico
  trainingNeeds: RecommendationItem[];

  // Scripts a praticar
  scriptPractice: ScriptPractice[];

  // Técnicas a desenvolver
  techniquesToDevelop: RecommendationItem[];

  // Para próxima consulta com este paciente
  nextConsultationTips: string[];

  // Padrões identificados
  patternsIdentified: {
    positive: string[];
    negative: string[];
    suggestions: string[];
  };
}

export interface RecommendationItem {
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  category: string;
  actionSteps: string[];
}

export interface ScriptPractice {
  situation: string;
  currentApproach: string;
  recommendedScript: string;
  keyPhrases: string[];
  practiceNotes: string;
}

export interface CallStudyMetadata {
  patientName: string;
  briefingId?: string;
  recordingId?: string;
  analysisId?: string;
  consultationDate: string;
  analysisDate: string;
  outcome: 'won' | 'lost';
  consultationDuration?: string;
}

// Tipo para requisição de análise
export interface AnalyzeCallStudyRequest {
  briefingData: any; // BriefingSpin
  transcription: string;
  patientName: string;
  outcome: 'won' | 'lost';
  briefingId?: string;
  recordingId?: string;
  ticketValue?: number;
}
