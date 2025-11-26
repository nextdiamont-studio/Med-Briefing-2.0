// Dados estruturados dos scripts de atendimento

export interface ScriptTip {
  type: 'question' | 'response' | 'warning' | 'success' | 'info';
  text: string;
}

export interface ScriptSection {
  step: number;
  title: string;
  subtitle?: string;
  duration?: string;
  insight?: string;
  content: string[];
  tips?: ScriptTip[];
  subsections?: {
    title: string;
    content: string[];
  }[];
}

export interface Script {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  icon: 'clipboard' | 'book' | 'target';
  color: 'rose' | 'violet' | 'emerald';
  totalSteps: number;
  sections: ScriptSection[];
}

export const scriptsData: Script[] = [
  // ===== SCRIPT DO ATENDIMENTO NEXT LEVEL =====
  {
    id: 'script-atendimento',
    title: 'Script do Atendimento Next Level',
    shortTitle: 'Script Atendimento',
    description: 'Guia rapido com os 5 passos essenciais para um atendimento de alta conversao',
    icon: 'clipboard',
    color: 'rose',
    totalSteps: 5,
    sections: [
      {
        step: 1,
        title: 'Primeira Impressao e Boas Vindas',
        content: [
          'Sorriso no rosto, simpatia e foco em trazer o paciente para perto.'
        ]
      },
      {
        step: 2,
        title: 'Conexao Estrategica',
        content: [],
        subsections: [
          {
            title: 'Falas de Abertura',
            content: [
              '"Vi aqui que voce e mae de dois, ne? Deve ser uma aventura equilibrar tudo isso com a sua rotina."',
              '"Voce trabalha com o que?"'
            ]
          },
          {
            title: 'Frase de Transicao para ir ao Mapeamento',
            content: [
              '"Muito bom. Agora eu queria entender um pouco melhor, como e a sua rotina?"',
              '"E o que te fez buscar um tratamento agora? Alguma data especial, algum motivo em especifico?"'
            ]
          }
        ]
      },
      {
        step: 3,
        title: 'Mapeamento Profundo',
        content: [],
        tips: [
          { type: 'question', text: '"O que mais te incomoda no seu rosto/corpo hoje?"' },
          { type: 'info', text: 'Pergunta de aprofundamento: "O que isso faz voce sentir quando se olha no espelho?"' },
          { type: 'question', text: '"Se voce pudesse mudar algo agora, o que seria?"' },
          { type: 'info', text: 'Pergunta de aprofundamento: "E o que mudaria na sua vida se isso acontecesse?"' },
          { type: 'question', text: '"Voce ja fez algum procedimento antes?"' },
          { type: 'info', text: 'Pergunta de aprofundamento: "Como voce se sentiu no pos-procedimento? Ficou satisfeita ou ficou faltando algo?"' },
          { type: 'question', text: '"Voce pensou em algum procedimento especifico aqui comigo?"' },
          { type: 'info', text: 'Pergunta de aprofundamento: "Prefere algo baseado no que voce viu no Instagram, algo que ja tentou antes, ou faz sentido a gente montar algo pensado especialmente pra voce?"' },
          { type: 'question', text: '"Voce tem algum receio ou duvida?"' },
          { type: 'info', text: 'Pergunta de aprofundamento: "O que faria com que voce se sentisse totalmente confortavel pra comecar hoje a sua transformacao?"' }
        ]
      },
      {
        step: 4,
        title: 'Direcionamento Detalhado',
        content: [],
        subsections: [
          {
            title: 'Etapa 1: Individualizacao',
            content: ['Tratamento personalizado para ela.']
          },
          {
            title: 'Etapa 2: Posicionamento de Resultados',
            content: ['Eu escolhi um posicionamento diferente. A unica forma que eu tenho de ter uma carreira de sucesso, e entregando os resultados que voce sonha.']
          },
          {
            title: 'Etapa 3: Tratamento',
            content: ['So conseguimos resultado com TRATAMENTO.']
          },
          {
            title: 'Etapa 4: Antes e Depois Explicativo',
            content: ['Gerar desejo em cada explicacao e linkar a realidade dela com o caso.']
          },
          {
            title: 'Etapa 5: Aumentar a Percepcao de Valor',
            content: ['Procedimento isolado e dinheiro jogado fora. Barato que sai caro.']
          },
          {
            title: 'Etapa 6: Apresente o Protocolo + Linguagem de Confirmacao',
            content: ['Folha impressa com todas as etapas do protocolo prescrito. Apresentar o Protocolo, demonstrando exclusividade e diferenciacao.']
          }
        ]
      },
      {
        step: 5,
        title: 'Linha de Negociacao',
        content: [
          '3 passos: Valor Cheio, Condicao Especial e Abatimento de Consulta.'
        ]
      }
    ]
  },

  // ===== METODOLOGIA DE ATENDIMENTO NEXT LEVEL =====
  {
    id: 'metodologia-atendimento',
    title: 'Metodologia de Atendimento Next Level',
    shortTitle: 'Metodologia',
    description: 'Metodologia completa com insights, exemplos praticos e duracao de cada etapa',
    icon: 'book',
    color: 'violet',
    totalSteps: 5,
    sections: [
      {
        step: 1,
        title: 'Primeira Impressao e Boas Vindas',
        insight: 'Na primeira impressao, a linguagem verbal e corporal falam mais alto do que seu curriculo.',
        content: [
          'Sorriso no rosto, simpatia e foco em trazer o paciente para perto.'
        ]
      },
      {
        step: 2,
        title: 'Conexao Estrategica',
        duration: '5 a 10 minutos',
        insight: 'Voce nao esta puxando papo. Voce esta abrindo uma ponte emocional para criar um ambiente de escuta, confianca e entrega.',
        content: [
          'Desarmar a racionalidade. Criar espelhamento emocional. Gerar autoridade pelo vinculo, nao pela tecnica.'
        ],
        subsections: [
          {
            title: 'Falas de Abertura',
            content: [
              '"Vi aqui que voce e mae de dois, ne? Deve ser uma aventura equilibrar tudo isso com a sua rotina."',
              '"Voce trabalha com o que?"',
              '"Conseguiu descansar nesse ultimo feriado?"'
            ]
          },
          {
            title: 'Frase de Transicao para ir ao Mapeamento',
            content: [
              '"Muito bom. Agora eu queria entender um pouco melhor, como e a sua rotina?"',
              '"E o que te fez buscar um tratamento agora? Alguma data especial, algum motivo em especifico?"'
            ]
          }
        ]
      },
      {
        step: 3,
        title: 'Mapeamento Profundo',
        duration: '15 a 20 minutos',
        insight: 'Aqui voce nao fala demais, so vai fazendo perguntas para encontrar as dores EMOCIONAIS, os bloqueios, objecoes e o verdadeiro desejo.',
        content: [],
        tips: [
          { type: 'question', text: '1. "O que mais te incomoda no seu rosto/corpo hoje?"' },
          { type: 'warning', text: 'Resposta superficial: "O bigode chines."' },
          { type: 'success', text: 'Pergunta de aprofundamento: "O que isso faz voce sentir quando se olha no espelho?"' },
          { type: 'response', text: 'Resposta emocional: "Parece que estou envelhecendo antes do tempo."' },
          { type: 'question', text: '2. "Se voce pudesse mudar algo agora, o que seria?"' },
          { type: 'warning', text: 'Resposta superficial: "Quero emagrecer 10kg."' },
          { type: 'success', text: 'Pergunta de aprofundamento: "E o que mudaria na sua vida se isso acontecesse?"' },
          { type: 'response', text: 'Resposta emocional: "Eu conseguiria usar aquela calca que parei de usar e teria vontade de sair mais."' },
          { type: 'question', text: '3. "Voce ja fez algum procedimento antes?"' },
          { type: 'info', text: 'Identifica traumas, medos, experiencias ruins.' },
          { type: 'success', text: 'Pergunta de aprofundamento: "Como voce se sentiu no pos-procedimento? Ficou satisfeita ou ficou faltando algo?"' },
          { type: 'question', text: '4. "Voce pensou em algum procedimento especifico aqui comigo?"' },
          { type: 'info', text: 'Avalia o nivel de consciencia e traz clareza sobre onde ela se informa.' },
          { type: 'success', text: 'Pergunta de aprofundamento: "Prefere algo baseado no que voce viu no Instagram, algo que ja tentou antes, ou faz sentido a gente montar algo pensado especialmente pra voce?"' },
          { type: 'question', text: '5. "Voce tem algum receio ou duvida?"' },
          { type: 'info', text: 'Objecoes ocultas aparecem aqui.' },
          { type: 'success', text: 'Pergunta de aprofundamento: "O que faria com que voce se sentisse totalmente confortavel pra comecar hoje a sua transformacao?"' }
        ]
      },
      {
        step: 4,
        title: 'Direcionamento Detalhado',
        duration: '15 a 20 minutos',
        insight: 'Educar para converter o paciente. Interrompa o ciclo da autoindicacao. Voce conduz com autoridade e empatia.',
        content: [],
        subsections: [
          {
            title: 'Etapa 1: Individualizacao',
            content: [
              '"Com o acesso ao conhecimento tao facil como temos hoje, Google, Instagram e etc.',
              'Alguns pacientes chegam aqui comigo e dizem que viram no Instagram um profissional falando o quao bom e o Botox Terco Superior, quanto resultado ele traz... Outras me falam que queriam 2 ampolas de preenchedores de cada lado porque viram uma famosa falando sobre.',
              'Fulana, conforme voce citou comigo sobre as suas queixas, seus desejos, eu vou criar um tratamento PERSONALIZADO para VOCE. Nao e um copia e cola que alguem disse, e algo que vai ficar perfeito para VOCE. Me entende?"'
            ]
          },
          {
            title: 'Etapa 2: Posicionamento de Resultados',
            content: [
              '"Fulana, eu nao sou como alguns profissionais da estetica. Estao preocupados em bater meta, vender qualquer coisa e fazer procedimentos que nao entregam resultados.',
              'Eu escolhi um posicionamento diferente. A unica forma que eu tenho de ter uma carreira de sucesso, e entregando os resultados que voce sonha. Entao, a partir de hoje, eu quero ser a doutora da Fulana, das filhas, da familia."'
            ]
          },
          {
            title: 'Etapa 3: Tratamento',
            content: [
              '"Por isso, eu ja preciso deixar claro, nos so conseguimos isso com TRATAMENTO. Como assim?',
              'Se eu fizer so um botox terco superior e nada mais com voce, nao adiantara nada.',
              'Deixa eu te explicar na pratica: "Fulana, conta pra mim de 1 ate 10, por favor."',
              'Percebe que voce usa no dia a dia mais a parte inferior do que a superior?',
              'Ja viu um pintor so pintar a parte direita do carro e a esquerda nao? Nunca, ne? Ficaria desproporcional. A mesma ideia seguimos aqui. Eu trato de maneira GLOBAL, nao parcial.',
              'Quero te entregar resultado de verdade. Quero fazer parte da sua transformacao e para isso, nos precisamos ter a clareza de um tratamento.',
              'Vamos fazer tudo hoje? Nao. Mas vamos comecar e conquistar sessao apos sessao o resultado maravilhoso que voce realmente quer."'
            ]
          },
          {
            title: 'Etapa 4: Antes e Depois Explicativo',
            content: [
              '"Fulana, olha essa paciente que fiz semana passada, e a Bianca. Tinha a mesma queixa que voce, bigode chines e falta de contorno. Olha so como ela rejuvenesceu e ganhou um contorno no rosto...',
              'No seu caso, acredito que ficara ainda mais sutil que o dela por causa do seu formato de rosto.',
              'Inclusive, ela me mandou mensagem falando que todo mundo esta comentando o que ela fez, porque ficou muito mais bonita e ninguem sabe o que ela fez kkk',
              'Legal demais isso, ne? E o que sempre foco, em naturalidade e elegancia."'
            ]
          },
          {
            title: 'Etapa 5: Aumentar a Percepcao de Valor',
            content: [
              '"R$1.300 no Botox Terco Superior se torna mais caro que o Botox Full Face que as vezes sera o dobro do preco. Por que?',
              'Porque no terco superior daqui 30 dias, voce estara arrependida por nao ter os resultados que voce realmente queria e so vai ter jogado seu dinheiro fora. E um barato que sai caro.',
              'E eu nao quero isso. Hoje nos vamos comecar uma nova historia da Fulana."'
            ]
          },
          {
            title: 'Etapa 6: Apresente o Protocolo + Linguagem de Confirmacao',
            content: [
              'Folha impressa com todas as etapas do protocolo prescrito, explicando:',
              '- Objetivo de cada etapa: Etapa 1: Botox Full Face',
              '- Beneficios esperados: Responsavel por tratar as rugas, amenizar as linhas de expressao e o olhar cansado.',
              '- Valor individual e valor com condicao especial: De: R$2.700 | Por: R$2.500',
              '"Como te falei, eu tenho um Protocolo Exclusivo que faco para cada paciente. Ele se chama Protocolo GA Reverse. Sao 4 etapas que iremos fazer e hoje ja pensei em comecar com as 2 primeiras.',
              'A nossa primeira etapa e o Botox Full Face. Ele vai ja tratar essas linhas de expressao que voce citou que te incomoda demais e amenizar o olhar cansado que tambem te incomoda.',
              'Juntamente com ele, pensei em fazer a segunda etapa para cuidar da boca que voce disse que tem o desejo de deixa-la mais viva, marcadinha, ne?',
              'Daqui 30 dias, vamos fazer os bio estimuladores, que vao cuidar da flacidez que deixa a bochecha caida e da esse aspecto de rosto derretido, sabe?',
              'Vou deixar tudo na sua pasta bem explicadinho, ok? Ja estou imaginando o resultado que voce vai ter. Vai sair daqui amando ainda mais seu rosto."'
            ]
          }
        ]
      },
      {
        step: 5,
        title: 'Linha de Negociacao',
        duration: '5 a 10 minutos',
        insight: 'Metodologia para fechar no dia e Valor Cheio, Condicao Especial e Abatimento de Consulta.',
        content: [
          '"Fulana, o Botox Full Face + A Boca custa R$6.800. Pra gente comecar hoje a sua transformacao, eu vou te dar uma condicao especial e vou fazer a R$6.500.',
          'E ainda, os R$500 da consulta, tambem vou abater. Entao, o que ficaria R$6.800, vai ficar a R$6.000.',
          'COMO FICARIA BOM PARA VOCE?"',
          'Deixar ela falar. Cada resposta dela voce devolve com uma pergunta de fechamento.'
        ]
      }
    ]
  },

  // ===== GUIA RAPIDO - 15 ETAPAS DE VENDAS CONSULTIVAS =====
  {
    id: 'guia-15-etapas',
    title: 'Guia Rapido - 15 Etapas de Vendas Consultivas',
    shortTitle: '15 Etapas',
    description: '4 fases e 15 etapas para vendas consultivas de alta conversao',
    icon: 'target',
    color: 'emerald',
    totalSteps: 15,
    sections: [
      // FASE 1
      {
        step: 1,
        title: 'Conexao Genuina',
        subtitle: 'FASE 1 - PREPARACAO E CONEXAO',
        duration: '10 minutos',
        insight: 'Conhecer a pessoa antes de vender',
        content: [
          'Pesquise redes sociais/ficha antes',
          'Encontre pontos em comum (familia, trabalho, hobbies)',
          'Perguntas abertas sobre a vida dela',
          'Crie rapport verdadeiro: "quero te conhecer", nao "quero te vender"'
        ]
      },
      {
        step: 2,
        title: 'Transicao Estrategica',
        insight: 'Conectar conversa pessoal com questoes medicas',
        content: [
          'Use elementos da conversa anterior',
          'Exemplo: "Falando em familia, como isso te afeta em casa?"',
          'Mantenha tom amigavel mas direcione',
          'Prepare terreno para perguntas importantes'
        ]
      },
      // FASE 2
      {
        step: 3,
        title: 'Investigacao de Dores',
        subtitle: 'FASE 2 - MAPEAMENTO EMOCIONAL',
        insight: 'Descobrir impacto emocional real',
        content: [
          '"O que mais te incomoda no seu rosto/corpo?"',
          'Aprofunde cada dor: "O que voce sente com isso?"',
          'Frequencia baixa (tom serio, respeitoso)',
          'Anote todas as dores emocionais'
        ]
      },
      {
        step: 4,
        title: 'Exploracao de Desejos',
        insight: 'Fazer ela visualizar a transformacao',
        content: [
          '"Como voce se ve depois da transformacao?"',
          'Frequencia alta (tom animado, esperancoso)',
          'Conecte com situacoes praticas (eventos, fotos)',
          'Ajude ela a sonhar'
        ]
      },
      {
        step: 5,
        title: 'Nivel de Consciencia',
        insight: 'Entender quanto ela sabe',
        content: [
          '"Ja pensou em algum procedimento especifico?"',
          'Ela e analitica (pesquisou muito) ou leiga?',
          'Mapeie influencias (Instagram, amigas)',
          'Ajuste sua linguagem ao nivel dela'
        ]
      },
      {
        step: 6,
        title: 'Experiencias Anteriores',
        insight: 'Identificar traumas e objecoes escondidas',
        content: [
          'Investigar procedimentos anteriores',
          'Descobrir medos especificos (dor, artificial, preco)',
          'Perguntar receios abertamente',
          'Anotar objecoes para quebrar depois'
        ]
      },
      // FASE 3
      {
        step: 7,
        title: 'Individualizacao',
        subtitle: 'FASE 3 - DIRECIONAMENTO EDUCATIVO',
        insight: 'Seu caso e unico, nao "receita pronta"',
        content: [
          'Critique informacoes genericas do Instagram/Google',
          '"Nao vou fazer copia e cola de influencer"',
          'Estabeleca tratamento personalizado para ela',
          'Contraste: atendimento unico vs padronizado'
        ]
      },
      {
        step: 8,
        title: 'Autoridade e Resultado',
        insight: 'Diferenciar-se da concorrencia',
        content: [
          '"Nao sou franquia que so quer bater meta"',
          '"Minha carreira depende do seu resultado real"',
          'Posicione-se como "seu medico" de longo prazo',
          'Foco em transformacao, nao em venda'
        ]
      },
      {
        step: 9,
        title: 'Tratamento vs Procedimento',
        insight: 'Educar sobre protocolo completo',
        content: [
          'Demonstre: "conte 1 a 10 no espelho"',
          '"Duas ampolas nao resolvem tudo"',
          'Use analogias praticas (carro amassado, fisioterapia)',
          'Quebre crenca de procedimento isolado'
        ]
      },
      {
        step: 10,
        title: 'Protocolo Personalizado',
        insight: 'Conectar cada etapa com as dores dela',
        content: [
          'Explique o "porque" de cada procedimento',
          'Mostre sequencia logica',
          'Conecte com desejos mencionados',
          'Estabeleca cronologia (1a hoje, proxima em 30 dias)'
        ]
      },
      {
        step: 11,
        title: 'Casos e Resultados',
        insight: 'Comprovar com transformacoes reais',
        content: [
          'Mostre antes-depois relevantes para o perfil dela',
          'Conte historias emocionais dos casos',
          'Frequencia alta (empolgacao)',
          'Linguagem emocional, nao tecnica'
        ]
      },
      // FASE 4
      {
        step: 12,
        title: 'Ancoragem de Valor',
        subtitle: 'FASE 4 - NEGOCIACAO E FECHAMENTO',
        insight: 'Quebrar objecoes ANTES do preco',
        content: [
          'Apresente valor antes de preco',
          '"Barato que sai caro" vs investimento correto',
          'Conecte protocolo com ROI emocional',
          'Investimento em autoestima dela'
        ]
      },
      {
        step: 13,
        title: 'Condicao Especial',
        insight: 'Criar urgencia e transparencia',
        content: [
          'Valor cheio primeiro (ancoragem)',
          'Ofereca condicao especial unica',
          'Abata consulta do total',
          'Urgencia: "hoje vs depois"'
        ]
      },
      {
        step: 14,
        title: 'Pergunta de Fechamento',
        insight: 'Silencio estrategico',
        content: [
          '"Como ficaria bom para voce?"',
          'SILENCIE - quem fala primeiro perde',
          'Observe linguagem corporal',
          'Mantenha controle emocional'
        ]
      },
      {
        step: 15,
        title: 'Fechamento Assumptivo',
        insight: 'Nao pergunte "quer comprar?"',
        content: [
          'Organize pagamento',
          'Agende proxima etapa (30 dias)',
          'Reforce: "voce tomou uma decisao inteligente"',
          'Crie expectativa positiva'
        ],
        tips: [
          { type: 'warning', text: 'Pular para procedimento sem conexao' },
          { type: 'warning', text: 'Nao aprofundar dores emocionais' },
          { type: 'warning', text: 'Apresentar preco antes de quebrar objecoes' },
          { type: 'warning', text: 'Deixar paciente "pensar melhor"' },
          { type: 'warning', text: 'Negociar como "Casas Bahia"' },
          { type: 'success', text: 'Venda 100% emocional, nao racional' },
          { type: 'success', text: 'Frequencia sobe/desce (drama nas dores, alegria nos desejos)' },
          { type: 'success', text: 'Sempre protocolo, nunca procedimento isolado' },
          { type: 'success', text: 'Quebre objecoes ANTES do preco' },
          { type: 'success', text: 'Voce controla a negociacao' }
        ]
      }
    ]
  }
];

// Helper para obter a fase de uma etapa do guia 15 etapas
export const getPhaseForStep = (step: number): { phase: number; name: string; color: string } => {
  if (step <= 2) return { phase: 1, name: 'Preparacao e Conexao', color: 'blue' };
  if (step <= 6) return { phase: 2, name: 'Mapeamento Emocional', color: 'purple' };
  if (step <= 11) return { phase: 3, name: 'Direcionamento Educativo', color: 'amber' };
  return { phase: 4, name: 'Negociacao e Fechamento', color: 'emerald' };
};
