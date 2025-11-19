// Types for Performance Analysis - Lost Sale

export interface ExecutiveSummary {
  focusImediato: string;
  focusProximaCall: string;
}

export interface BehavioralAnalysis {
  profileIdentified: string; // "Estável", "Influente", "Dominante", "Conforme"
  patientDescription: string;
  professionalAdaptation: string;
  communicationRecommendations: {
    keyPhrases: string[];
    keyWords: string[];
  };
}

export interface CriticalObservations {
  essentialControlPoints: string[];
  fatalErrors: string[];
}

export interface ScriptCorrection {
  whatWasSaid: string;
  whatShouldHaveBeenSaid: string;
}

export interface StageAnalysis {
  stageNumber: number;
  stageName: string;
  score: number; // 0-10
  maxScore: number; // sempre 10
  whatWentRight: string[];
  improvementOpportunities: string[];
  scriptCorrection: ScriptCorrection;
  crucialDifference: string;
}

export interface PerformanceLostSaleAnalysis {
  executiveSummary: ExecutiveSummary;
  behavioralAnalysis: BehavioralAnalysis;
  criticalObservations: CriticalObservations;
  stages: StageAnalysis[];
}

export interface AnalyzePerformanceRequest {
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  transcript: string;
  ticketValue?: string;
  doctorName?: string; // Nome do médico para personalizar scripts (ex: "Dr. João Silva")
}
