// Types for Secretary Closing Report - Fechamento para Secretaria (Etapas 11-15)

/**
 * Etapa 11: Casos e Resultados
 * Foco: Comprovar com transformacoes reais
 */
export interface SecretaryClosingCasosResultados {
  casosRelevantes: string[]; // Casos antes/depois relevantes mencionados
  historiasEmocionais: string[]; // Historias emocionais contadas
  conexaoComPaciente: string; // Como conectar os casos com o perfil da paciente
}

/**
 * Etapa 12: Ancoragem de Valor
 * Foco: Quebrar objecoes ANTES do preco
 */
export interface SecretaryClosingAncoragemValor {
  valorPercebido: string; // Valor emocional/transformacao que o paciente busca
  argumentosROI: string[]; // Argumentos de retorno sobre investimento emocional
  quebraObjecoes: {
    objecao: string;
    argumento: string;
  }[];
  baratoSaiCaro: string; // Argumento "barato que sai caro" personalizado
}

/**
 * Etapa 13: Condicao Especial
 * Foco: Criar urgencia e transparencia
 */
export interface SecretaryClosingCondicaoEspecial {
  valorCheio: string; // Valor original/ancoragem
  valorComDesconto: string; // Valor com condicao especial
  abatimentoConsulta: string; // Valor da consulta abatido
  valorFinal: string; // Valor final
  urgencia: string; // Motivo para fechar hoje
  condicoes: string[]; // Condicoes especiais oferecidas
}

/**
 * Etapa 14: Pergunta de Fechamento
 * Foco: Silencio estrategico
 */
export interface SecretaryClosingPerguntaFechamento {
  perguntaPrincipal: string; // "Como ficaria bom para voce?"
  observacoesLinguagemCorporal: string[]; // O que observar na paciente
  dicasSilencio: string[]; // Dicas para manter silencio estrategico
}

/**
 * Etapa 15: Fechamento Assumptivo
 * Foco: Nao perguntar "quer comprar?"
 */
export interface SecretaryClosingFechamentoAssumptivo {
  proximosPassos: string[]; // Passos para organizar pagamento
  agendamentoProximaEtapa: string; // Quando agendar proxima etapa
  frasesReforco: string[]; // Frases para reforcar a decisao
  expectativaPositiva: string; // Criar expectativa positiva
}

/**
 * Script de Fechamento Completo
 */
export interface SecretaryClosingScript {
  abertura: string; // Como iniciar a conversa de fechamento
  transicaoParaPreco: string; // Como transicionar para falar de preco
  apresentacaoValores: string; // Script para apresentar valores
  respostaObjecoes: {
    objecao: string;
    resposta: string;
  }[];
  fechamento: string; // Script de fechamento final
}

/**
 * Relatorio Completo de Fechamento para Secretaria
 */
export interface SecretaryClosingReport {
  // Cabecalho
  pacienteNome: string;
  protocolo: string;
  dataConsulta: string;

  // Resumo Executivo
  resumoExecutivo: {
    perfilPaciente: string;
    principalDor: string;
    principalDesejo: string;
    nivelUrgencia: 'Alta' | 'Media' | 'Baixa';
    probabilidadeFechamento: 'Alta' | 'Media' | 'Baixa';
  };

  // Etapas 11-15
  etapa11_casosResultados: SecretaryClosingCasosResultados;
  etapa12_ancoragemValor: SecretaryClosingAncoragemValor;
  etapa13_condicaoEspecial: SecretaryClosingCondicaoEspecial;
  etapa14_perguntaFechamento: SecretaryClosingPerguntaFechamento;
  etapa15_fechamentoAssumptivo: SecretaryClosingFechamentoAssumptivo;

  // Script Pronto
  scriptFechamento: SecretaryClosingScript;

  // Alertas e Dicas
  alertas: string[]; // Pontos de atencao
  dicasFinais: string[]; // Dicas para a secretaria
}

// Input para geracao do relatorio
export interface SecretaryClosingInput {
  patientName: string;
  transcript: string;
  protocol?: string;
  value?: string;
}
