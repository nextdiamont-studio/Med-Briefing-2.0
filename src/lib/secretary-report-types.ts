// Types for Secretary Report - Relatório de Fechamento para Secretária

export interface SecretaryReportDorPrincipal {
  oQueMaisIncomoda: string;
  impactoEmocional: string;
}

export interface SecretaryReportDesejoSonho {
  oQueElaQuer: string;
  motivacao: string;
}

export interface SecretaryReportObjecaoPrincipal {
  tipo: string; // Ex: "Preço", "Tempo", "Medo", "Precisa consultar"
  descricao: string;
  comoContornar: string; // Mini-narrativa/argumento pronto
}

export interface SecretaryReportObjecaoSecundaria {
  objecao: string;
  argumento: string;
}

export interface SecretaryReportObjecoes {
  principalPreocupacao: SecretaryReportObjecaoPrincipal;
  objecoesSecundarias: SecretaryReportObjecaoSecundaria[];
}

export interface SecretaryReportPerfilPaciente {
  tipo: 'Analítica' | 'Emocional' | 'Dominante' | 'Estável';
  tomadorDecisao: 'Ela mesma' | 'Ele mesmo' | 'Cônjuge' | 'Família' | 'Outro';
  urgencia: 'Alta' | 'Média' | 'Baixa';
  motivoUrgencia?: string; // Se alta, qual evento próximo
}

export interface SecretaryReportCondicaoEspecial {
  valorCheio: string;
  valorDesconto: string;
  detalhes: string; // Ex: "Consulta já abatida | Válido apenas HOJE"
}

export interface SecretaryReportEstrategiaFechamento {
  oQueFoiAceito: string[];
  condicaoEspecial: SecretaryReportCondicaoEspecial;
  urgenciaFechamento: string;
}

export interface SecretaryReport {
  // Cabeçalho
  pacienteNome: string;
  protocolo: string;
  valor: string;

  // Seções
  dorPrincipal: SecretaryReportDorPrincipal;
  desejoSonho: SecretaryReportDesejoSonho;
  objecoes: SecretaryReportObjecoes;
  perfilPaciente: SecretaryReportPerfilPaciente;
  estrategiaFechamento: SecretaryReportEstrategiaFechamento;
}

// Input para geração do relatório
export interface SecretaryReportInput {
  patientName: string;
  transcript: string;
  // Campos opcionais - se não fornecidos, a IA extrai da transcrição
  protocol?: string;
  value?: string;
}
