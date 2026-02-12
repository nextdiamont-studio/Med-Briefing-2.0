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

// REMOVIDO: FearsAnalysis - não é mais usado nas análises
// export interface FearsAnalysis {
//   perfilIdentificado: string;
//   medosIdentificados: string[];
//   estrategiaAbordagem: string;
// }

export interface DominoDaPerda {
  titulo: string; // Ex: "Dominó da Perda"
  descricao: string; // Explicação completa do efeito dominó
  etapasSequencia: {
    numero: number; // Número da etapa
    nome: string; // Nome da etapa
    erro: string; // O que aconteceu de errado
  }[];
}

// REMOVIDO: AnalisePerfilComportamentalDetalhada - não é mais usado nas análises
// export interface AnalisePerfilComportamentalDetalhada {
//   perfilIdentificado: string;
//   analiseAdaptacao: string;
//   recomendacoes: string;
//   frasesRecomendadas: string[];
// }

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
  score: number; // 1-10 (mínimo 1 para permitir nuances)
  maxScore: number; // sempre 10
  whatWentRight: string[];
  improvementOpportunities: string[];
  scriptCorrection: ScriptCorrection;
  crucialDifference: string;
}

export interface PerformanceLostSaleAnalysis {
  executiveSummary: ExecutiveSummary;
  behavioralAnalysis: BehavioralAnalysis;
  // REMOVIDO: fearsAnalysis - não é mais usado
  dominoDaPerda?: DominoDaPerda; // Sequência de erros em cascata (apenas Venda Perdida)
  // REMOVIDO: analisePerfilDetalhada - não é mais usado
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
