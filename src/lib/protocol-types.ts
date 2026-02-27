// Tipos do módulo Protocolo de Consulta (1ª Consulta)

export type ProtocolStatus = 'rascunho' | 'finalizado';
export type ProtocolMode = 'flash' | 'control';

export type NoteCategory =
  | 'procedimento'
  | 'observacao'
  | 'produto'
  | 'recomendacao'
  | 'valor';

export interface ProtocolNote {
  id: string;
  timestamp: string;
  category: NoteCategory;
  content: string;
}

export interface ProtocolData {
  mode: ProtocolMode;
  pacienteNome: string;
  pacienteIdade?: number | null;
  dataConsulta: string;
  status: ProtocolStatus;
  queixaPrincipal: string;
  // Flash mode fields
  procedimentosPlanejados: string[];
  produtosRecomendados: string[];
  observacoesClinicas: string;
  protocoloRecomendado: string;
  valorTotal: string;
  condicoesEspeciais: string;
  proximoRetorno: string;
  anotacoes: ProtocolNote[];
  orientacoesProcedimento: string;
  resumoParaSecretaria: string;
  // Control mode field
  documentoCompleto: string;
}

export const NOTE_CATEGORY_LABELS: Record<NoteCategory, string> = {
  procedimento: 'Procedimento',
  observacao: 'Observação',
  produto: 'Produto',
  recomendacao: 'Recomendação',
  valor: 'Valor',
};

export const NOTE_CATEGORY_COLORS: Record<NoteCategory, { bg: string; text: string; border: string }> = {
  procedimento: {
    bg: 'bg-blue-50 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-400',
    border: 'border-blue-200 dark:border-blue-700',
  },
  observacao: {
    bg: 'bg-yellow-50 dark:bg-yellow-900/30',
    text: 'text-yellow-700 dark:text-yellow-400',
    border: 'border-yellow-200 dark:border-yellow-700',
  },
  produto: {
    bg: 'bg-green-50 dark:bg-green-900/30',
    text: 'text-green-700 dark:text-green-400',
    border: 'border-green-200 dark:border-green-700',
  },
  recomendacao: {
    bg: 'bg-purple-50 dark:bg-purple-900/30',
    text: 'text-purple-700 dark:text-purple-400',
    border: 'border-purple-200 dark:border-purple-700',
  },
  valor: {
    bg: 'bg-emerald-50 dark:bg-emerald-900/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    border: 'border-emerald-200 dark:border-emerald-700',
  },
};

export function createEmptyProtocol(mode: ProtocolMode = 'flash', pacienteNome: string = ''): ProtocolData {
  return {
    mode,
    pacienteNome,
    pacienteIdade: null,
    dataConsulta: new Date().toISOString(),
    status: 'rascunho',
    queixaPrincipal: '',
    procedimentosPlanejados: [],
    produtosRecomendados: [],
    observacoesClinicas: '',
    protocoloRecomendado: '',
    valorTotal: '',
    condicoesEspeciais: '',
    proximoRetorno: '',
    anotacoes: [],
    orientacoesProcedimento: '',
    resumoParaSecretaria: '',
    documentoCompleto: '',
  };
}
