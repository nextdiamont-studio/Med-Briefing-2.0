// Tipos para Mapeamento de Perfil do Paciente
// Baseado na adaptação do sistema de Clonagem de Briefing para contexto médico

// ==================================
// TIPOS DO PERFIL COMPORTAMENTAL
// ==================================

export type DISCProfile = 'DOMINANTE' | 'INFLUENTE' | 'ESTAVEL' | 'ANALITICO';

export interface DISCScores {
  dominancia: number;
  influencia: number;
  estabilidade: number;
  conformidade: number;
}

export interface PerfilComportamental {
  perfilIdentificado: DISCProfile;
  perfilSecundario?: DISCProfile;
  descricao: string;
  comoSeComunicar: string;
  scores: DISCScores;
  caracteristicasObservadas: string[];
  evidenciasTexto: string[];
}

// ==================================
// TIPOS DO SPIN
// ==================================

export interface SituacaoSPIN {
  descricao: string;
  profissao?: string;
  estiloVida?: string;
  contextoSocial?: string;
  rotina?: string;
  fatoresAmbientais?: string;
}

export interface ProblemaSPIN {
  problema: string;
  severidade: 'alta' | 'media' | 'baixa';
  duracao?: string;
  areaAfetada: string;
  impactoNaVida: string;
}

export interface ImplicacaoSPIN {
  implicacao: string;
  intensidade: 'alta' | 'media' | 'baixa';
  evidencia?: string;
}

export interface NecessidadeSPIN {
  descricao: string;
  resultadoDesejado: string;
  prazoEsperado?: string;
  motivacaoPrincipal: string;
}

export interface SpinDoPaciente {
  situacao: SituacaoSPIN;
  problemasApresentados: ProblemaSPIN[];
  implicacoesEmocionais: ImplicacaoSPIN[];
  necessidadeDeSolucao: NecessidadeSPIN;
}

// ==================================
// TIPOS DE PERGUNTAS ESTRATÉGICAS
// ==================================

export type TipoSPIN = 'situacao' | 'problema' | 'implicacao' | 'necessidade' | 'compromisso';

export interface PerguntaEstrategica {
  pergunta: string;
  objetivo: string;
  tipoSPIN: TipoSPIN;
  momento: string;
}

// ==================================
// TIPOS DE CASOS RELACIONADOS
// ==================================

export interface CasoRelacionado {
  titulo: string;
  situacaoInicial: string;
  protocoloRealizado: string;
  resultadoAlcancado: string;
  porqueRelevante: string;
  investimento?: string;
}

// ==================================
// TIPOS DE MEDOS E OBJEÇÕES
// ==================================

export interface MedoIdentificado {
  medo: string;
  baseadoEm: string;
  comoTratar: string;
}

export type TipoObjecao = 'preco' | 'tempo' | 'medo' | 'confianca' | 'prioridade' | 'outro';

export interface ObjecaoProvavel {
  objecao: string;
  tipo: TipoObjecao;
  probabilidade: 'alta' | 'media' | 'baixa';
  respostaSugerida: string;
  prevencao?: string;
}

export interface MedosEObjecoes {
  medosIdentificados: MedoIdentificado[];
  objecoesProvaveis: ObjecaoProvavel[];
}

// ==================================
// TIPOS DE OPORTUNIDADES
// ==================================

export type PrioridadeTratamento = 'principal' | 'complementar' | 'futuro';

export interface OportunidadeTratamento {
  protocolo: string;
  motivacao: string;
  prioridade: PrioridadeTratamento;
  valorEstimado?: string;
  problemasRelacionados: string[];
  momentoAbordagem: string;
}

// ==================================
// TIPOS DO RESUMO EXECUTIVO
// ==================================

export interface RiscoPerca {
  nivel: 'alto' | 'medio' | 'baixo';
  fatoresPrincipais: string[];
}

export interface PotencialTicket {
  nivel: 'alto' | 'medio' | 'baixo';
  estimativa?: string;
  fatores: string[];
}

export interface ResumoExecutivo {
  visaoGeral: string;
  pontosAtencao: string[];
  oportunidades: string[];
  estrategiaRecomendada: string;
  riscoPerca: RiscoPerca;
  potencialTicket: PotencialTicket;
  palavrasGatilho: string[];
  objetivosConsulta: string[];
  errosFatais: string[];
}

// ==================================
// TIPOS DO HISTÓRICO E CONTEXTO
// ==================================

export interface InformacoesPessoais {
  profissao?: string;
  estadoCivil?: string;
  filhos?: string;
  estiloVida?: string;
  hobbies?: string;
}

export interface ProcedimentoAnterior {
  procedimento: string;
  quando?: string;
  resultado?: 'satisfatorio' | 'parcial' | 'insatisfatorio';
  observacoes?: string;
}

export interface HistoricoSaude {
  procedimentosAnteriores: ProcedimentoAnterior[];
  contraindicacoes: string[];
  alergias?: string[];
  medicamentosUso?: string[];
}

export interface ExperienciasAnteriores {
  tentativasResolucao: string[];
  locaisVisitados?: string[];
  frustracoes?: string[];
}

export interface Influenciadores {
  quemInfluencia: string[];
  contextoSocial: string;
}

export interface HistoricoContexto {
  informacoesPessoais: InformacoesPessoais;
  historicoSaude: HistoricoSaude;
  experienciasAnteriores: ExperienciasAnteriores;
  influenciadores: Influenciadores;
}

// ==================================
// TIPOS DE METADADOS
// ==================================

export interface MappingMetadata {
  geradoEm: string;
  arquivoOrigem: string;
  tamanhoTextoExtraido: number;
  scoreConfianca: number;
  avisos?: string[];
}

// ==================================
// INTERFACE PRINCIPAL DO MAPEAMENTO
// ==================================

export interface PatientProfileMapping {
  // Dados básicos
  patientName: string;
  patientAge: number;
  dataAnalise: string;
  sourceFile: {
    name: string;
    type: 'pdf' | 'txt';
  };

  // Seções do mapeamento
  perfilComportamental: PerfilComportamental;
  spinDoPaciente: SpinDoPaciente;
  perguntasEstrategicas: PerguntaEstrategica[];
  casosRelacionados: CasoRelacionado[];
  medosEObjecoes: MedosEObjecoes;
  oportunidadesTratamento: OportunidadeTratamento[];
  resumoExecutivo: ResumoExecutivo;
  historicoContexto: HistoricoContexto;

  // Metadados
  metadata: MappingMetadata;
}

// ==================================
// TIPOS PARA BANCO DE DADOS
// ==================================

export interface PatientProfileMappingRow {
  id: string;
  user_id: string;
  patient_name: string;
  patient_age: number;
  disc_profile: DISCProfile;
  disc_profile_secondary: DISCProfile | null;
  source_file_name: string;
  source_file_type: 'pdf' | 'txt' | 'csv';
  source_file_size: number | null;
  mapping_data: PatientProfileMapping;
  confidence_score: number | null;
  warnings: string[] | null;
  status: 'processing' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface PatientProfileMappingInsert {
  user_id: string;
  patient_name: string;
  patient_age: number;
  disc_profile: DISCProfile;
  disc_profile_secondary?: DISCProfile | null;
  source_file_name: string;
  source_file_type: 'pdf' | 'txt' | 'csv';
  source_file_size?: number;
  mapping_data: PatientProfileMapping;
  confidence_score?: number;
  warnings?: string[];
  status?: 'processing' | 'completed' | 'failed';
  error_message?: string;
}

export interface PatientProfileMappingUpdate {
  patient_name?: string;
  patient_age?: number;
  disc_profile?: DISCProfile;
  disc_profile_secondary?: DISCProfile | null;
  mapping_data?: PatientProfileMapping;
  confidence_score?: number;
  warnings?: string[];
  status?: 'processing' | 'completed' | 'failed';
  error_message?: string;
}

// ==================================
// TIPOS PARA REQUEST
// ==================================

export interface AnalyzePatientFileRequest {
  patientName: string;
  patientAge: number;
  fileContent: string;
  fileName: string;
  fileType: 'pdf' | 'txt';
  additionalContext?: string;
}

// ==================================
// TIPOS PARA EXIBIÇÃO
// ==================================

export interface ProfileMappingListItem {
  id: string;
  patientName: string;
  patientAge: number;
  perfilIdentificado: DISCProfile;
  perfilSecundario: DISCProfile | null;
  confidenceScore: number | null;
  status: 'processing' | 'completed' | 'failed';
  createdAt: string;
}

// Cores para badges de perfil DISC
export const DISC_COLORS: Record<DISCProfile, { bg: string; text: string; border: string }> = {
  DOMINANTE: { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-300' },
  INFLUENTE: { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-300' },
  ESTAVEL: { bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-300' },
  ANALITICO: { bg: 'bg-blue-100', text: 'text-blue-800', border: 'border-blue-300' },
};

// Cores para dark mode
export const DISC_COLORS_DARK: Record<DISCProfile, { bg: string; text: string; border: string }> = {
  DOMINANTE: { bg: 'dark:bg-red-900/30', text: 'dark:text-red-300', border: 'dark:border-red-700' },
  INFLUENTE: { bg: 'dark:bg-yellow-900/30', text: 'dark:text-yellow-300', border: 'dark:border-yellow-700' },
  ESTAVEL: { bg: 'dark:bg-green-900/30', text: 'dark:text-green-300', border: 'dark:border-green-700' },
  ANALITICO: { bg: 'dark:bg-blue-900/30', text: 'dark:text-blue-300', border: 'dark:border-blue-700' },
};

// Labels para perfis DISC
export const DISC_LABELS: Record<DISCProfile, { letter: string; name: string; description: string }> = {
  DOMINANTE: { letter: 'D', name: 'Dominante', description: 'Foco em resultados, direto, decisivo' },
  INFLUENTE: { letter: 'I', name: 'Influente', description: 'Sociável, otimista, expressivo' },
  ESTAVEL: { letter: 'S', name: 'Estável', description: 'Paciente, leal, busca segurança' },
  ANALITICO: { letter: 'C', name: 'Analítico', description: 'Detalhista, preciso, cauteloso' },
};
