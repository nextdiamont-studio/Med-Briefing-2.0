// ============================================================================
// MOCK DATA — Payload completo de cada tipo de relatório
// ============================================================================
// Estrutura "analysisData" que os viewers expandidos consomem.
// Edite livremente: scores, forças, fases SPIN, etc.
// ============================================================================

import type { ReportType } from './gestao'

// ----------------------------------------------------------------------------
// MAPEAMENTO DE PERFIL (DISC)
// ----------------------------------------------------------------------------
export interface DISCAnalysisData {
  perfilDominante: 'Dominante' | 'Influente' | 'Estável' | 'Analítico'
  perfilSecundario?: string
  confidenceScore: number       // 0-100
  estilo: string
  dimensions: { D: number; I: number; S: number; C: number }  // soma = 100
  resumo: string
  forcas: string[]
  desafios: string[]
  estiloComunicacao: string
  motivadores: string[]
  objecoes: { titulo: string; descricao: string }[]
  estrategiasVenda: { titulo: string; passos: string[] }[]
  alertas: string[]
}

// ----------------------------------------------------------------------------
// BRIEFING SPIN
// ----------------------------------------------------------------------------
export interface SPINAnalysisData {
  scoreGeral: number              // 0-10
  estagioAtual: 'Situação' | 'Problema' | 'Implicação' | 'Necessidade Explícita'
  urgencia: 'Baixa' | 'Média' | 'Alta'
  resumoExecutivo: string
  dorPrincipal: string
  desejoSonho: string
  medos: { medo: string; intensidade: 'baixa' | 'média' | 'alta' }[]
  perfilComportamental: string
  fases: {
    nome: 'Situação' | 'Problema' | 'Implicação' | 'Necessidade'
    score: number
    insights: string[]
    falas: { quem: 'paciente' | 'médico'; texto: string }[]
    recomendacao: string
  }[]
}

// ----------------------------------------------------------------------------
// PERFORMANCE ANALYSIS
// ----------------------------------------------------------------------------
export interface PerformanceAnalysisData {
  resultado: 'Venda Realizada' | 'Venda Perdida' | 'Em Negociação'
  scoreMedio: number
  ticketValor: number
  perfilDISC: string
  resumoExecutivo: string
  pontosFortes: string[]
  pontosMelhorar: string[]
  dominioPerda?: {
    momento: string
    causa: string
    impacto: string
  }
  fases: {
    nome: string
    score: number
    duracaoSegundos: number
    pontosBons: string[]
    pontosFracos: string[]
  }[]
  scriptCorrection?: { trecho: string; sugestao: string }[]
}

// ----------------------------------------------------------------------------
// PROTOCOLO
// ----------------------------------------------------------------------------
export interface ProtocolAnalysisData {
  procedimento: string
  dataInicio: string
  duracaoEstimada: string
  status: 'ativo' | 'concluído' | 'pausado'
  medicacoes: { nome: string; posologia: string; duracao: string }[]
  cuidados: string[]
  restricoes: string[]
  retornos: { quando: string; objetivo: string }[]
  sinaisAlerta: string[]
  observacoesMedico: string
}

// ----------------------------------------------------------------------------
// SECRETARY REPORT
// ----------------------------------------------------------------------------
export interface SecretaryAnalysisData {
  origemContato: string
  motivoConsulta: string
  expectativas: string[]
  objecoesPrevistas: string[]
  perfilFinanceiro: 'Conservador' | 'Moderado' | 'Liberal'
  npsAnterior?: number
  indicacoes?: number
  observacoes: string
  pontosAtencao: string[]
}

// ============================================================================
// DADOS COMPLETOS POR REPORT ID
// ============================================================================
// Mapeia o ID do MockReport para o seu analysisData completo.
// ============================================================================

export const REPORT_FULL_DATA: Record<string, any> = {
  // ==========================================================================
  // r1 — Mapeamento DISC Maria Silva
  // ==========================================================================
  r1: {
    type: 'patient_profile_mapping',
    data: {
      perfilDominante: 'Influente',
      perfilSecundario: 'Estável',
      confidenceScore: 87,
      estilo: 'Relacional',
      dimensions: { D: 22, I: 38, S: 24, C: 16 },
      resumo: 'Maria apresenta perfil predominantemente Influente com componente Estável. É uma comunicadora natural, valoriza relacionamentos genuínos e prioriza experiências em consultas. Toma decisões com base em sentimentos e endossos sociais, mais que em dados frios. Sua segunda dimensão (Estável) reforça a busca por segurança e previsibilidade nos tratamentos.',
      forcas: [
        'Comunicativa e envolvente — cria vínculo rapidamente',
        'Otimista quanto ao tratamento e ao prognóstico',
        'Aberta a indicações para familiares e amigos',
        'Boa adesão a tratamentos onde o médico transmite cuidado pessoal',
        'Receptiva a tecnologias quando apresentadas com narrativa humana',
      ],
      desafios: [
        'Pode subestimar riscos por excesso de otimismo',
        'Decisões podem ser impulsivas se houver pressa emocional',
        'Tende a evitar conversas difíceis sobre prognóstico',
        'Sensível a desaprovação social — pode esconder não-aderência',
      ],
      estiloComunicacao: 'Prefere conversa fluida, exemplos concretos e histórias de outros pacientes. Evite jargão técnico, gráficos densos e tom autoritário. Use linguagem afetiva ("o seu coração", não "a função cardíaca"). Sorrisos e perguntas abertas geram engajamento alto.',
      motivadores: [
        'Aprovação social — quer ser percebida como cuidadosa consigo',
        'Sentir-se especial e única para o médico',
        'Relacionamento de longo prazo com a clínica',
        'Histórias de sucesso de outros pacientes',
      ],
      objecoes: [
        {
          titulo: 'Preço alto',
          descricao: 'Reagirá com hesitação inicial mas cederá se houver narrativa de valor emocional. Não traga planilha — traga depoimentos.',
        },
        {
          titulo: 'Tempo de tratamento',
          descricao: 'Quer resultado rápido. Mostre marcos intermediários ("em 15 dias você já sente diferença") para sustentar engajamento.',
        },
      ],
      estrategiasVenda: [
        {
          titulo: 'Use depoimentos como prova social',
          passos: [
            'Conte caso de outra paciente com perfil similar',
            'Mostre antes/depois com consentimento',
            'Mencione que ela recomendou para a melhor amiga',
          ],
        },
        {
          titulo: 'Foque no resultado emocional, não técnico',
          passos: [
            'Pergunte: "Como você quer se sentir após o tratamento?"',
            'Espelhe a resposta usando as mesmas palavras',
            'Conecte o procedimento à emoção final',
          ],
        },
        {
          titulo: 'Garanta acompanhamento próximo pós-procedimento',
          passos: [
            'Ofereça WhatsApp direto para dúvidas nos primeiros 7 dias',
            'Agende retorno antes de ela sair da consulta',
            'Mensagem manual no aniversário do procedimento',
          ],
        },
      ],
      alertas: [
        'Não use argumentos puramente racionais — ela desconecta',
        'Evite pressão direta — gera resistência passiva',
        'Cuidado com promessas excessivas — ela ouvirá tudo como compromisso',
      ],
    },
  },

  // ==========================================================================
  // r2 — Briefing SPIN Maria Silva (consulta 12/05)
  // ==========================================================================
  r2: {
    type: 'briefing_spin',
    data: {
      scoreGeral: 8.2,
      estagioAtual: 'Necessidade Explícita',
      urgencia: 'Alta',
      resumoExecutivo: 'Consulta de retorno com queixa nova (tontura matinal). Paciente já é cliente fiel — alta abertura. Dor principal vinculada a medo de AVC após perda recente do pai. Excelente trabalho de Investigação. Implicação foi construída com sensibilidade. Necessidade explícita verbalizada pela paciente. Indicado: protocolo de ajuste medicamentoso + acompanhamento neurológico.',
      dorPrincipal: 'Tontura matinal recorrente há 3 semanas, com episódios mais intensos ao levantar da cama. Sente medo de cair sozinha em casa.',
      desejoSonho: 'Voltar a caminhar com a neta no parque sem medo de tontura. Sentir-se segura sozinha em casa.',
      medos: [
        { medo: 'Sofrer AVC como o pai sofreu (faleceu há 8 meses)', intensidade: 'alta' },
        { medo: 'Cair em casa e ficar sem socorro', intensidade: 'alta' },
        { medo: 'Ter que parar de trabalhar', intensidade: 'média' },
        { medo: 'Tomar medicação contínua o resto da vida', intensidade: 'baixa' },
      ],
      perfilComportamental: 'Influente — quer falar, quer ser ouvida, quer sentir cuidado. Não interrompa cedo demais.',
      fases: [
        {
          nome: 'Situação',
          score: 9.0,
          insights: ['Coleta de contexto excelente', 'Identificação de mudança recente (perda do pai)', 'Histórico clínico bem revisado'],
          falas: [
            { quem: 'médico', texto: 'Maria, conte-me como você tem se sentido desde nossa última consulta em fevereiro.' },
            { quem: 'paciente', texto: 'Doutor, foi um período difícil... perdi meu pai em setembro, sabe?' },
            { quem: 'médico', texto: 'Sinto muito, Maria. Como tem sido lidar com isso?' },
          ],
          recomendacao: 'Manter abordagem empática. Validar o luto antes de avançar para sintomas.',
        },
        {
          nome: 'Problema',
          score: 8.5,
          insights: ['Identificação clara da tontura', 'Quantificação de frequência (3 semanas, episódios diários)', 'Conexão emocional explorada'],
          falas: [
            { quem: 'médico', texto: 'E essa tontura, quando começou?' },
            { quem: 'paciente', texto: 'Foi exatamente quando completou 6 meses do meu pai... acho que é nervoso, mas tenho medo.' },
            { quem: 'médico', texto: 'Esse medo, o que ele te diz?' },
            { quem: 'paciente', texto: 'Que pode ser AVC. Igual ao do meu pai...' },
          ],
          recomendacao: 'Excelente. A paciente verbalizou o medo central espontaneamente.',
        },
        {
          nome: 'Implicação',
          score: 7.8,
          insights: ['Implicações exploradas: medo de cair, isolamento, impacto familiar', 'Conexão com a neta foi gatilho emocional', 'Faltou explorar impacto financeiro'],
          falas: [
            { quem: 'médico', texto: 'O que você deixou de fazer por causa da tontura?' },
            { quem: 'paciente', texto: 'Não consigo mais levar minha neta no parque... ela me chama todo sábado e eu invento desculpa.' },
            { quem: 'médico', texto: 'E como isso te faz sentir?' },
            { quem: 'paciente', texto: '*chora* Sinto que estou envelhecendo de uma vez.' },
          ],
          recomendacao: 'Momento de alta carga emocional bem manejado. Conexão com a neta deve ser usada no plano terapêutico como motivador.',
        },
        {
          nome: 'Necessidade',
          score: 8.5,
          insights: ['Paciente verbalizou necessidade de "se sentir segura"', 'Aceitou plano proposto sem objeções', 'Aderência prevista: alta'],
          falas: [
            { quem: 'médico', texto: 'Maria, o que você precisaria para se sentir segura de novo?' },
            { quem: 'paciente', texto: 'Saber que isso é controlável. Que não vou cair. Que vou voltar a passear com a Lulu.' },
            { quem: 'médico', texto: 'Vou te propor um caminho que une investigação rápida e ajuste imediato. Topa?' },
            { quem: 'paciente', texto: 'Topo, doutor. Confio em você.' },
          ],
          recomendacao: 'Fechar consulta com plano escrito em papel para ela levar. Reforço visual gera segurança no perfil Influente.',
        },
      ],
    },
  },

  // ==========================================================================
  // r3 — Performance Maria Silva (12/05)
  // ==========================================================================
  r3: {
    type: 'performance_analysis',
    data: {
      resultado: 'Venda Realizada',
      scoreMedio: 8.5,
      ticketValor: 2800,
      perfilDISC: 'Influente',
      resumoExecutivo: 'Consulta de excelência. Médico ancorou perfeitamente no estado emocional da paciente (luto), construiu necessidade explícita e fechou tratamento de alto valor (R$ 2.800 em procedimento + ajuste medicamentoso). Único ponto de melhoria: não explorou implicação financeira que poderia ampliar ticket adicional via pacote anual.',
      pontosFortes: [
        'Empatia genuína no início da consulta — paciente sentiu acolhimento',
        'Excelente uso da fase de Investigação (Situação + Problema)',
        'Implicação construída sem pressionar — paciente verbalizou medo espontaneamente',
        'Fechamento limpo, sem desconto ou negociação prolongada',
        'Plano de cuidado entregue por escrito (gatilho de segurança no perfil I)',
      ],
      pontosMelhorar: [
        'Não criou urgência financeira (poderia ter oferecido pacote com economia)',
        'Pouca exploração de indicação para familiares (perfil I é alta indicação)',
        'Não agendou retorno antes de a paciente sair — chance perdida de fidelização',
      ],
      fases: [
        {
          nome: 'Abertura e contexto',
          score: 9.0,
          duracaoSegundos: 180,
          pontosBons: ['Acolhimento humano sem ser superficial', 'Validação do luto antes de avançar'],
          pontosFracos: [],
        },
        {
          nome: 'Investigação',
          score: 8.7,
          duracaoSegundos: 420,
          pontosBons: ['Perguntas abertas e em sequência lógica', 'Conexão com vida da paciente (neta)'],
          pontosFracos: ['Faltou explorar custos atuais do problema (financeiro/social)'],
        },
        {
          nome: 'Apresentação da solução',
          score: 8.3,
          duracaoSegundos: 240,
          pontosBons: ['Linguagem acessível, sem jargão', 'Plano escrito em papel'],
          pontosFracos: ['Não vinculou cada item do plano ao desejo verbalizado pela paciente'],
        },
        {
          nome: 'Fechamento',
          score: 8.0,
          duracaoSegundos: 90,
          pontosBons: ['Sem hesitação no momento do valor', 'Paciente aceitou sem contraproposta'],
          pontosFracos: ['Não agendou retorno antes de ela sair', 'Não ofereceu pacote anual'],
        },
      ],
      scriptCorrection: [
        {
          trecho: '"Bom, então vamos com esse tratamento, ok?"',
          sugestao: '"Maria, esse plano nos próximos 90 dias vai te trazer de volta o sábado com a Lulu no parque. Topa começarmos amanhã mesmo?"',
        },
      ],
    },
  },

  // ==========================================================================
  // r4 — DISC João Pereira
  // ==========================================================================
  r4: {
    type: 'patient_profile_mapping',
    data: {
      perfilDominante: 'Analítico',
      perfilSecundario: 'Dominante',
      confidenceScore: 91,
      estilo: 'Técnico',
      dimensions: { D: 24, I: 12, S: 18, C: 46 },
      resumo: 'João é claramente Analítico (C) com forte componente Dominante (D). Decisor lógico que pesquisa antes da consulta, pede dados, compara opções e demora a decidir. Não é convencido por emoção — é por evidência. Sensível a preço, mas mais ainda a "ser passado para trás".',
      forcas: [
        'Pesquisa antes da consulta — chega informado',
        'Adesão alta quando entende o "porquê" do tratamento',
        'Cumpre protocolo à risca quando aceita',
        'Pontual, organizado, leva exames em ordem cronológica',
      ],
      desafios: [
        'Demora para decidir — pode adiar tratamento por análise excessiva',
        'Questiona competência técnica se sentir vácuo de explicação',
        'Não tolera contradição entre opiniões médicas — perde confiança',
        'Pode pesquisar e contestar protocolo durante o tratamento',
      ],
      estiloComunicacao: 'Use dados, gráficos, evidências científicas. Cite estudos e fontes. Permita pausas para ele processar. Não personalize demais — pode soar invasivo. Tom técnico e respeitoso. Use exatamente os termos que ele usa.',
      motivadores: ['Sentir que tomou a decisão lógica certa', 'Resultados mensuráveis e previsíveis', 'Custo-benefício comprovado'],
      objecoes: [
        {
          titulo: 'Falta de evidência',
          descricao: 'Vai pedir referências. Tenha estudos prontos para citar.',
        },
        {
          titulo: 'Preço',
          descricao: 'Não aceitará "vale a pena". Mostre breakdown de custo por sessão e ROI esperado.',
        },
      ],
      estrategiasVenda: [
        {
          titulo: 'Apresente evidência primeiro, valor depois',
          passos: [
            'Mostre estudo clínico com taxa de sucesso',
            'Explique o mecanismo de ação',
            'Apresente o valor como consequência lógica do plano',
          ],
        },
        {
          titulo: 'Dê tempo para decidir',
          passos: [
            'Ofereça envio de material por e-mail para revisão',
            'Marque retorno em 7 dias para decisão',
            'Não pressione — pressão gera resistência',
          ],
        },
      ],
      alertas: [
        'Nunca improvise dados — ele detecta e perde confiança',
        'Não use storytelling — soa manipulador para o perfil C',
        'Evite trocar de protocolo no meio do tratamento sem explicação técnica',
      ],
    },
  },

  // ==========================================================================
  // r5 — Briefing SPIN João Pereira
  // ==========================================================================
  r5: {
    type: 'briefing_spin',
    data: {
      scoreGeral: 7.0,
      estagioAtual: 'Investigação',
      urgencia: 'Média',
      resumoExecutivo: 'Paciente novo, perfil técnico. Veio com diagnóstico pré-formado (acne grau II → isotretinoína). Pesquisou. Estágio de Investigação foi rápido demais — paciente ditou a pauta. Médico deve recuperar protagonismo apresentando opções menos conhecidas que ainda assim atendam a expectativa científica do paciente.',
      dorPrincipal: 'Acne persistente há 18 meses, com cicatrizes pequenas. Já tentou tratamentos tópicos sem sucesso.',
      desejoSonho: 'Pele limpa e ausência de cicatrizes para foto de casamento (janeiro/2027).',
      medos: [
        { medo: 'Efeitos colaterais da isotretinoína (já pesquisou)', intensidade: 'média' },
        { medo: 'Tratamento não funcionar antes do casamento', intensidade: 'alta' },
        { medo: 'Custo total acima de R$ 5.000', intensidade: 'média' },
      ],
      perfilComportamental: 'Analítico/Dominante — quer dados, controle, evidência.',
      fases: [
        {
          nome: 'Situação',
          score: 6.5,
          insights: ['Paciente ditou contexto — chegou com diagnóstico próprio', 'Médico precisa retomar condução'],
          falas: [
            { quem: 'paciente', texto: 'Vim pra começar isotretinoína. Já pesquisei, sei que é o tratamento gold standard pra meu caso.' },
            { quem: 'médico', texto: 'Entendo. Antes de prescrever, preciso entender o histórico completo. Você se incomoda?' },
          ],
          recomendacao: 'Reposicionar autoridade técnica sem confrontar diretamente. Use "preciso entender" em vez de "isso pode não ser indicado".',
        },
        {
          nome: 'Problema',
          score: 7.5,
          insights: ['Quantificação clara: 18 meses, grau II, cicatrizes pequenas', 'Exames complementares pendentes'],
          falas: [
            { quem: 'médico', texto: 'Quais tratamentos você já fez nesses 18 meses?' },
            { quem: 'paciente', texto: 'Adapaleno + clindamicina tópica por 6 meses, depois doxiciclina oral por 3 meses.' },
          ],
          recomendacao: 'Excelente histórico fornecido pelo paciente. Aproveite para confirmar critérios de indicação.',
        },
        {
          nome: 'Implicação',
          score: 7.0,
          insights: ['Casamento como ancoragem temporal poderosa', 'Pouco explorado: impacto social/profissional atual'],
          falas: [
            { quem: 'médico', texto: 'O casamento é em janeiro. O que isso significa pra você em termos de prazo?' },
            { quem: 'paciente', texto: 'Significa que preciso começar agora. Não posso correr risco.' },
          ],
          recomendacao: 'Ancoragem temporal aceita. Use isso para estabelecer cronograma e marcos.',
        },
        {
          nome: 'Necessidade',
          score: 7.0,
          insights: ['Paciente aceitou plano com hesitação no preço', 'Não pediu desconto — pediu parcelamento'],
          falas: [
            { quem: 'médico', texto: 'Recomendo isotretinoína 40mg/dia por 6 meses + acompanhamento mensal. Investimento total: R$ 4.200, parcelável em 6x.' },
            { quem: 'paciente', texto: 'Posso fazer em 6x? Topo se for assim.' },
          ],
          recomendacao: 'Fechamento aceitável. Próxima consulta: revisar exames laboratoriais antes de prescrever.',
        },
      ],
    },
  },

  // ==========================================================================
  // r6 — DISC Ana Carolina
  // ==========================================================================
  r6: {
    type: 'patient_profile_mapping',
    data: {
      perfilDominante: 'Dominante',
      perfilSecundario: 'Analítico',
      confidenceScore: 93,
      estilo: 'Executivo',
      dimensions: { D: 52, I: 14, S: 8, C: 26 },
      resumo: 'Ana é Dominante pura com componente Analítico. Executiva, vai ao ponto, decide rápido quando convencida, abandona rápido quando não. Não tolera consulta longa, conversa fiada ou hesitação do médico. Quer resultado e quer agora.',
      forcas: [
        'Decide em até 15 minutos quando convencida',
        'Paga sem barganhar se vê valor claro',
        'Cumpre protocolo se vê resultado nas primeiras 2 semanas',
        'Indica outros executivos do círculo dela',
      ],
      desafios: [
        'Pouca paciência com tratamentos longos sem marcos visíveis',
        'Abandona protocolo se não ver resultado rápido',
        'Pode ser percebida como ríspida pela equipe',
        'Negocia preço com agressividade quando duvida do valor',
      ],
      estiloComunicacao: 'Direto, objetivo, baseado em resultados. Sem rodeios. Use bullets, números, marcos. Respeite o tempo dela — nunca atrase consulta. Tom executivo, não emocional.',
      motivadores: ['Eficiência e resultado mensurável', 'Status — sentir-se atendida no padrão dela', 'Controle do processo'],
      objecoes: [
        { titulo: 'Tempo de tratamento', descricao: 'Vai questionar duração. Tenha cronograma claro.' },
        { titulo: 'Disponibilidade da agenda', descricao: 'Quer horários flexíveis. Ofereça encaixes premium se possível.' },
      ],
      estrategiasVenda: [
        {
          titulo: 'Inicie pelo resultado, não pelo processo',
          passos: [
            'Frase de abertura: "Em 3 sessões você terá X. Topa?"',
            'Mostre antes/depois numérico (volume facial, melhora %)',
            'Depois explique o procedimento se ela perguntar',
          ],
        },
        {
          titulo: 'Reserve horários premium para ela',
          passos: [
            'Ofereça atendimento fora do horário comercial',
            'Crie sensação de cliente VIP',
            'Mande lembrete 24h antes via WhatsApp pessoal',
          ],
        },
      ],
      alertas: [
        'Nunca atrase consulta — perde confiança imediatamente',
        'Evite oferecer "vamos pensar" — ela quer decidir agora',
        'Não negocie preço — ofereça pacote com benefício, não desconto',
      ],
    },
  },

  // r7 — Performance Ana Carolina
  r7: {
    type: 'performance_analysis',
    data: {
      resultado: 'Venda Realizada',
      scoreMedio: 9.1,
      ticketValor: 2800,
      perfilDISC: 'Dominante',
      resumoExecutivo: 'Consulta-relâmpago de excelência. 12 minutos do "boa tarde" ao "está fechado". Médico leu o perfil perfeitamente: foi direto ao resultado, mostrou antes/depois numérico, fechou sem hesitação. Único ponto: poderia ter oferecido pacote anual de manutenção (cliente D paga upgrade se for proposto na hora).',
      pontosFortes: [
        'Frase de abertura assertiva já com resultado',
        'Zero conversa fiada — respeitou o tempo da paciente',
        'Apresentou antes/depois antes do procedimento',
        'Fechamento sem desconto, sem hesitação',
      ],
      pontosMelhorar: [
        'Não ofereceu pacote anual (oportunidade clara em perfil D)',
        'Não pediu indicação direta (perfil D indica se for pedido com confiança)',
      ],
      fases: [
        { nome: 'Abertura', score: 9.5, duracaoSegundos: 60, pontosBons: ['Direto ao ponto', 'Resultado prometido logo na entrada'], pontosFracos: [] },
        { nome: 'Apresentação', score: 9.0, duracaoSegundos: 300, pontosBons: ['Antes/depois numérico', 'Explicação técnica enxuta'], pontosFracos: ['Faltou benchmark com outros executivos'] },
        { nome: 'Fechamento', score: 9.0, duracaoSegundos: 120, pontosBons: ['Sem hesitação', 'Próximo passo claro'], pontosFracos: ['Não ofereceu upgrade'] },
      ],
      scriptCorrection: [
        {
          trecho: '"Vamos fechar então?"',
          sugestao: '"Ana, posso já reservar suas próximas 3 sessões na sua agenda? Pacote anual sai 15% mais barato e garante seu horário VIP."',
        },
      ],
    },
  },

  // r8 — Protocolo Ana Carolina
  r8: {
    type: 'protocol',
    data: {
      procedimento: 'Skinbooster facial — Ácido hialurônico 2ml',
      dataInicio: '2026-05-08',
      duracaoEstimada: '15 dias até resultado pleno',
      status: 'ativo',
      medicacoes: [
        { nome: 'Paracetamol 500mg', posologia: '1cp se dor', duracao: '48h' },
        { nome: 'Arnica gel', posologia: 'Aplicar 3x/dia local', duracao: '7 dias' },
      ],
      cuidados: [
        'Filtro solar FPS 60+ diariamente nos primeiros 30 dias',
        'Compressa fria 15 min nas primeiras 24h se houver edema',
        'Dormir com cabeceira elevada nas primeiras 48h',
        'Hidratação tópica intensiva 2x/dia',
      ],
      restricoes: [
        'Sem exercício físico por 48h',
        'Sem exposição solar direta por 7 dias',
        'Sem sauna, hammam ou banho muito quente por 14 dias',
        'Sem massagem facial por 14 dias',
      ],
      retornos: [
        { quando: '2026-05-23', objetivo: 'Avaliação de resultado em 15 dias' },
        { quando: '2026-06-08', objetivo: 'Avaliação final 30 dias + planejamento próxima sessão' },
      ],
      sinaisAlerta: [
        'Dor intensa persistente após 72h',
        'Vermelhidão se intensificando após 5 dias',
        'Nódulos palpáveis após 14 dias',
        'Qualquer sinal de necrose (palidez intensa, dor desproporcional)',
      ],
      observacoesMedico: 'Paciente apresenta excelente resposta a skinbooster. Pele com boa hidratação basal. Planejar sessão de manutenção em 6 meses.',
    },
  },

  // r9 — DISC Carlos
  r9: {
    type: 'patient_profile_mapping',
    data: {
      perfilDominante: 'Estável',
      perfilSecundario: 'Analítico',
      confidenceScore: 85,
      estilo: 'Paciente',
      dimensions: { D: 14, I: 18, S: 44, C: 24 },
      resumo: 'Carlos é Estável puro, com toque Analítico. Paciente conservador, valoriza segurança, previsibilidade e relacionamento de longo prazo. Não gosta de mudanças bruscas no protocolo. Quer ouvir várias vezes antes de decidir — não por dúvida, mas por busca de conforto.',
      forcas: ['Adesão altíssima quando aceita o plano', 'Fidelização forte — fica anos com mesmo médico', 'Cumpre protocolo à risca'],
      desafios: ['Demora a decidir', 'Resistente a mudanças', 'Não verbaliza desconforto facilmente'],
      estiloComunicacao: 'Tom calmo, paciente, sem pressa. Explique mais de uma vez. Use frases tranquilizadoras. Evite urgência artificial.',
      motivadores: ['Segurança', 'Estabilidade do tratamento', 'Vínculo com o médico'],
      objecoes: [{ titulo: 'Mudança no protocolo', descricao: 'Explique o motivo várias vezes e em escrito.' }],
      estrategiasVenda: [{ titulo: 'Dê tempo e segurança', passos: ['Explique sem pressa', 'Ofereça plano em escrito', 'Acompanhe com proximidade'] }],
      alertas: ['Não force decisão imediata', 'Não mude protocolo sem explicação'],
    },
  },

  // r10 — Protocolo Carlos (Meniscectomia)
  r10: {
    type: 'protocol',
    data: {
      procedimento: 'Pós-operatório meniscectomia parcial joelho direito',
      dataInicio: '2026-02-14',
      duracaoEstimada: '8 semanas',
      status: 'concluído',
      medicacoes: [
        { nome: 'Dipirona 500mg', posologia: '1cp 6/6h se dor', duracao: '5 dias' },
        { nome: 'Ibuprofeno 600mg', posologia: '1cp 8/8h após alimentação', duracao: '7 dias' },
      ],
      cuidados: [
        'Crioterapia 20 min, 4x/dia, primeiros 5 dias',
        'Elevação do MID em repouso',
        'Curativo seco até retirada de pontos (14 dias)',
        'Fisioterapia 3x/semana a partir do 7º dia',
      ],
      restricoes: [
        'Sem carga total no MID por 14 dias',
        'Sem dirigir por 21 dias',
        'Sem esportes de impacto por 8 semanas',
        'Sem agachamento profundo por 6 semanas',
      ],
      retornos: [
        { quando: '2026-02-28', objetivo: 'Retirada de pontos + avaliação cicatricial' },
        { quando: '2026-03-20', objetivo: 'Avaliação 30 dias + progressão de carga' },
        { quando: '2026-05-14', objetivo: 'Alta clínica + liberação atividade' },
      ],
      sinaisAlerta: [
        'Febre >38°C',
        'Vermelhidão e calor local progressivos',
        'Saída de secreção pela cicatriz',
        'Edema súbito + dor em panturrilha (suspeita TVP)',
      ],
      observacoesMedico: 'Excelente evolução. Sem intercorrências. Liberado para atividade física progressiva. Retorno se houver dor recorrente.',
    },
  },

  // r11 — Secretária Fernanda
  r11: {
    type: 'secretary_report',
    data: {
      origemContato: 'Indicação de paciente Marina Castro',
      motivoConsulta: 'Acompanhamento ginecológico anual de rotina',
      expectativas: ['Citologia em dia', 'Renovação de receita de anticoncepcional', 'Conversar sobre TPM'],
      objecoesPrevistas: [],
      perfilFinanceiro: 'Liberal',
      npsAnterior: 10,
      indicacoes: 3,
      observacoes: 'Paciente fidelíssima desde 2022. Pontual, organizada, sempre vem com exames em dia. Indicou 3 amigas no último ano (Marina, Carolina, Beatriz). Aceita pacote anual sem hesitação. Aniversário 08/09 — sempre manda cartão.',
      pontosAtencao: [
        'Filha começando puberdade — possível paciente futura',
        'Mãe paciente com câncer de mama em 2024 — atenção em prevenção',
      ],
    },
  },

  // r12 — DISC Pedro
  r12: {
    type: 'patient_profile_mapping',
    data: {
      perfilDominante: 'Influente',
      perfilSecundario: 'Estável',
      confidenceScore: 79,
      estilo: 'Empático',
      dimensions: { D: 12, I: 36, S: 38, C: 14 },
      resumo: 'Pedro tem perfil I/S equilibrado. Busca acolhimento, tempo de fala e validação. Sensível a desaprovação. Adere bem quando sente que o médico se importa pessoalmente.',
      forcas: ['Verbaliza sentimentos com facilidade', 'Adesão alta com vínculo', 'Aberto a terapia + medicação'],
      desafios: ['Pode somatizar resistência', 'Não verbaliza objeções diretamente', 'Mudança de medicação gera ansiedade'],
      estiloComunicacao: 'Tom acolhedor, sem pressa, validador. Pergunte sobre sentimentos antes de sintomas.',
      motivadores: ['Sentir-se compreendido', 'Estabilidade no relacionamento médico', 'Validação emocional'],
      objecoes: [{ titulo: 'Trocar de remédio', descricao: 'Gera ansiedade. Explique racional e dê tempo.' }],
      estrategiasVenda: [{ titulo: 'Construa relacionamento de longo prazo', passos: ['Pergunte sobre vida pessoal', 'Lembre detalhes da consulta anterior', 'Mande mensagem pessoal em datas importantes'] }],
      alertas: ['Não pressione mudança de medicação', 'Não interrompa quando ele estiver falando'],
    },
  },

  // r13 — Protocolo Luiza
  r13: {
    type: 'protocol',
    data: {
      procedimento: 'Tratamento de Artrite Reumatoide',
      dataInicio: '2024-09-05',
      duracaoEstimada: 'Crônico — controle por toda vida',
      status: 'ativo',
      medicacoes: [
        { nome: 'Metotrexato 15mg', posologia: '1 dose semanal — segundas', duracao: 'Contínuo' },
        { nome: 'Ácido fólico 5mg', posologia: '1cp semanal — quartas', duracao: 'Contínuo' },
        { nome: 'Prednisona 5mg', posologia: '1cp/dia (desmame em curso)', duracao: 'Até desmame completo' },
      ],
      cuidados: ['Atividade física leve regular', 'Alimentação anti-inflamatória', 'Acompanhamento de saúde mental', 'Vacinação em dia (gripe anual, pneumococo)'],
      restricoes: ['Evitar gestação durante uso de MTX (até 6 meses após interrupção)', 'Sem vacinas com vírus vivo', 'Evitar exposição a infecções'],
      retornos: [
        { quando: '2026-07-22', objetivo: 'Hemograma e função hepática trimestral' },
        { quando: '2026-10-22', objetivo: 'Reavaliação clínica e funcional' },
      ],
      sinaisAlerta: [
        'Febre persistente >38°C',
        'Tosse seca persistente (atenção a pneumonite por MTX)',
        'Náusea/vômito intenso',
        'Aumento súbito de rigidez matinal >1h',
      ],
      observacoesMedico: 'Excelente controle. DAS28 em remissão sustentada há 12 meses. Considerar redução gradual de MTX se mantida estabilidade nos próximos 6 meses.',
    },
  },

  // r14 — SPIN Marcos
  r14: {
    type: 'briefing_spin',
    data: {
      scoreGeral: 4.5,
      estagioAtual: 'Situação',
      urgencia: 'Baixa',
      resumoExecutivo: 'Lead novo, primeira consulta ainda não realizada. Dados muito iniciais coletados pela secretária. Avaliação SPIN pendente.',
      dorPrincipal: 'A ser investigada',
      desejoSonho: 'A ser investigado',
      medos: [],
      perfilComportamental: 'A ser mapeado',
      fases: [{ nome: 'Situação', score: 4.5, insights: ['Apenas dados iniciais'], falas: [], recomendacao: 'Conduzir consulta inicial completa.' }],
    },
  },

  // r15 — DISC Beatriz (não vinculada)
  r15: {
    type: 'patient_profile_mapping',
    data: {
      perfilDominante: 'Analítico',
      perfilSecundario: 'Dominante',
      confidenceScore: 88,
      estilo: 'Executivo Técnico',
      dimensions: { D: 32, I: 10, S: 14, C: 44 },
      resumo: 'Decisora racional com viés executivo. Sensível a evidência científica e ROI.',
      forcas: ['Decisão rápida quando há dado', 'Cumprimento rigoroso'],
      desafios: ['Questiona competência', 'Não aceita "vamos ver"'],
      estiloComunicacao: 'Técnico, direto, com referências.',
      motivadores: ['Evidência', 'Eficiência'],
      objecoes: [{ titulo: 'Preço sem racional', descricao: 'Mostre ROI.' }],
      estrategiasVenda: [{ titulo: 'Evidência primeiro', passos: ['Estudos', 'ROI', 'Próximos passos'] }],
      alertas: ['Não improvise dados'],
    },
  },
}

// Helper para obter o analysisData dado um reportId
export function getReportFullData(reportId: string): { type: ReportType; data: any } | null {
  return REPORT_FULL_DATA[reportId] || null
}
