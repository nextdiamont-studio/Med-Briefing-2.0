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

export interface FearsAnalysis {
  perfilIdentificado: string; // Ex: "DOMINANTE / ANALÍTICO / ESTÁVEL"
  medosIdentificados: string[]; // Lista de 4-6 medos identificados
  estrategiaAbordagem: string; // Parágrafo com estratégia recomendada
}

export interface DominoDaPerda {
  titulo: string; // Ex: "Dominó da Perda"
  descricao: string; // Explicação completa do efeito dominó
  etapasSequencia: {
    numero: number; // Número da etapa
    nome: string; // Nome da etapa
    erro: string; // O que aconteceu de errado
  }[];
}

export interface AnalisePerfilComportamentalDetalhada {
  perfilIdentificado: string; // Ex: "Estável-Influente"
  analiseAdaptacao: string; // Como o closer se adaptou (ou não)
  recomendacoes: string; // Recomendações para futuras interações
  frasesRecomendadas: string[]; // Frases específicas para o perfil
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
  fearsAnalysis?: FearsAnalysis; // Análise de medos identificados
  dominoDaPerda?: DominoDaPerda; // NOVO: Sequência de erros em cascata
  analisePerfilDetalhada?: AnalisePerfilComportamentalDetalhada; // NOVO: Análise detalhada do perfil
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
