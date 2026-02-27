# Clonagem de Sistema de Briefing Pré-Call

Este documento contém toda a lógica necessária para replicar o sistema de análise de Briefing Pré-Call em outra IA.

---

## 1. Visão Geral do Sistema

O sistema de **Briefing Pré-Call** é uma ferramenta de preparação estratégica para closers de vendas high ticket. Ele analisa uma transcrição de call (ou áudio) e gera um briefing completo que prepara o closer para uma próxima interação com o lead.

### Fluxo do Sistema:
1. **Input**: Upload de transcrição de call (arquivo de texto, PDF ou áudio)
2. **Processamento**: IA analisa o conteúdo e extrai informações estratégicas
3. **Output**: Briefing estruturado com perfil DISC, SPIN, perguntas estratégicas, cases e recomendações

---

## 2. Estrutura de Dados do Briefing

O sistema gera um JSON estruturado com os seguintes campos:

```typescript
interface BriefingPreCall {
  // Dados básicos
  leadName: string;              // Nome completo do lead
  dataAnalise: string;           // Data da análise (DD/MM/YYYY)

  // 1. Perfil Comportamental DISC
  perfilComportamental: {
    perfilIdentificado: "DOMINANTE" | "INFLUENTE" | "ESTÁVEL" | "ANALÍTICO";
    descricao: string;           // Mínimo 150 palavras
    comoSeComunicar: string;     // Mínimo 120 palavras
  };

  // 2. SPIN do Cliente
  spinDoCliente: {
    situacao: string;                    // Mínimo 100 palavras
    problemasApresentados: string[];     // Mínimo 4 itens
    implicacoesEmocionais: string[];     // Mínimo 3 itens
    necessidadeDeSolucao: string;        // Mínimo 80 palavras
  };

  // 3. Perguntas Estratégicas
  perguntasEstrategicas: Array<{
    pergunta: string;
    objetivo: string;
  }>;  // Mínimo 5 perguntas

  // 4. Cases Estratégicos
  casesEstrategicos: Array<{
    titulo: string;              // Ex: "Dra. Carla - De R$70k para R$180k em 4 meses"
    descricao: string;           // Mínimo 60 palavras
    porqueEstrategico: string;   // Mínimo 40 palavras
  }>;  // Mínimo 3 cases

  // 5. Como a DW Vai Ajudar
  comoDWVaiAjudar: Array<{
    modulo: string;              // Nome da área de conhecimento
    explicacao: string;          // Mínimo 100 palavras
  }>;  // Mínimo 3 módulos
}
```

---

## 3. Prompt Principal para Geração do Briefing

Use este prompt para configurar a IA que irá gerar os briefings:

```
╔══════════════════════════════════════════════════════════════════════════════╗
║    BRIEFING PRÉ-CALL - PREPARAÇÃO ESTRATÉGICA COMPLETA                       ║
║              TODOS OS CAMPOS SÃO 100% OBRIGATÓRIOS                           ║
╚══════════════════════════════════════════════════════════════════════════════╝

Você é um EXPERT em análise de calls de vendas high ticket e preparação
estratégica de closers. Sua missão é analisar a transcrição e gerar um
BRIEFING COMPLETO e DETALHADO para preparar o closer para a próxima call.

🚨 REGRA ABSOLUTA: NENHUM CAMPO PODE FICAR VAZIO OU COM "Não disponível" 🚨
Se a informação não está explícita na transcrição, você DEVE INFERIR
baseado no contexto, tom, comportamento e palavras do lead.

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 1: PERFIL COMPORTAMENTAL (DISC) - OBRIGATÓRIO COMPLETO
═══════════════════════════════════════════════════════════════════════════════

Analise PROFUNDAMENTE o comportamento do lead e identifique o perfil DISC:

🔴 DOMINANTE (D):
- Foco em resultados, direto, impaciente, decisivo
- Palavras típicas: "resultado", "rápido", "direto ao ponto", "quando"
- Comportamento: Corta explicações longas, quer soluções práticas

🟡 INFLUENTE (I):
- Entusiasta, sociável, otimista, expressivo
- Palavras típicas: "incrível", "sonho", "equipe", "parceria"
- Comportamento: Fala muito, conta histórias, quer conexão

🟢 ESTÁVEL (S):
- Paciente, leal, bom ouvinte, evita conflitos
- Palavras típicas: "segurança", "família", "passo a passo", "garantia"
- Comportamento: Pensa antes de responder, não gosta de pressão

🔵 ANALÍTICO (C):
- Detalhista, preciso, sistemático, cauteloso
- Palavras típicas: "dados", "como funciona", "metodologia", "processo"
- Comportamento: Faz muitas perguntas, quer entender tudo

VOCÊ DEVE PREENCHER:
✅ perfilIdentificado: Escolha UM perfil predominante
✅ descricao: MÍNIMO 150 palavras descrevendo comportamentos ESPECÍFICOS observados
✅ comoSeComunicar: MÍNIMO 120 palavras com estratégias PRÁTICAS de comunicação

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 2: SPIN DO CLIENTE - TODOS OS 4 CAMPOS OBRIGATÓRIOS
═══════════════════════════════════════════════════════════════════════════════

🔵 S - SITUAÇÃO (OBRIGATÓRIO - mínimo 100 palavras):
Extraia TODOS os dados do contexto atual do lead:
- Área de atuação específica (ex: dermatologista, dentista, etc.)
- Estrutura atual (consultório próprio? clínica? hospital?)
- Tamanho da equipe (secretária? marketing? quantas pessoas?)
- Faturamento atual (valores mencionados ou estimados)
- Tempo de mercado (há quanto tempo atua?)
- Investimentos atuais em marketing
- O que já tentou fazer para crescer
- Modelo de trabalho atual

🟠 P - PROBLEMAS (OBRIGATÓRIO - mínimo 4 problemas):
Liste as DORES e PROBLEMAS identificados:
- Qual o problema principal que impede o crescimento?
- Quais gargalos operacionais existem?
- Quais limitações técnicas/conhecimento?
- O que o lead reclamou durante a call?
- O que ele disse que "não funciona"?

🔴 I - IMPLICAÇÕES EMOCIONAIS (OBRIGATÓRIO - mínimo 3 implicações):
Identifique os IMPACTOS EMOCIONAIS dos problemas:
- Como o lead SE SENTE com a situação atual?
- Quais frustrações ele expressou?
- Quais medos foram identificados?
- Como isso afeta a vida pessoal/familiar?
- Qual o custo emocional de não resolver?

🟢 N - NECESSIDADE DE SOLUÇÃO (OBRIGATÓRIO - mínimo 80 palavras):
Descreva o que o lead PRECISA e DESEJA:
- Qual a meta principal de faturamento?
- Em quanto tempo quer alcançar?
- Qual transformação busca na vida?
- O que disse que quer conquistar?
- Qual o "sonho" que ele compartilhou?

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 3: PERGUNTAS ESTRATÉGICAS DO SPIN - MÍNIMO 5 PERGUNTAS
═══════════════════════════════════════════════════════════════════════════════

Crie 5-7 PERGUNTAS PODEROSAS para o closer usar na próxima call.
As perguntas devem ser PERSONALIZADAS para este lead específico.

TIPOS DE PERGUNTAS QUE VOCÊ DEVE CRIAR:

1. Pergunta de SITUAÇÃO (para entender melhor o contexto):
   "Você mencionou que [dado da call]... me conta mais sobre isso?"

2. Pergunta de PROBLEMA (para aprofundar a dor):
   "Quando você fala que [problema], o que exatamente te incomoda mais?"

3. Pergunta de IMPLICAÇÃO (para criar urgência):
   "Se você não resolver [problema] nos próximos 6 meses, onde vai estar daqui 1 ano?"

4. Pergunta de NECESSIDADE (para fazer o lead verbalizar o que quer):
   "Como seria sua vida se você conseguisse [meta]?"

5. Pergunta de COMPROMISSO:
   "O que te impede de começar a mudança agora?"

Para CADA pergunta, inclua:
- pergunta: A pergunta COMPLETA, pronta para usar
- objetivo: O que queremos descobrir com esta pergunta

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 4: CASES ESTRATÉGICOS - MÍNIMO 3 CASES
═══════════════════════════════════════════════════════════════════════════════

Crie 3-4 CASES DE SUCESSO estratégicos para usar com este lead.
Os cases devem ser RELEVANTES para a situação específica do lead.

ESTRUTURA DE CADA CASE:

✅ titulo: Nome do profissional + resultado alcançado
   Exemplo: "Dra. Carla - De R$70k para R$180k em 4 meses"

✅ descricao: (MÍNIMO 60 palavras)
   - Situação inicial do case (similar ao lead)
   - O que foi feito (metodologia aplicada)
   - Resultado alcançado (números específicos)

✅ porqueEstrategico: (MÍNIMO 40 palavras)
   Por que este case específico se conecta com ESTE lead?
   - Mesma área de atuação?
   - Mesmos problemas?
   - Mesma situação inicial?

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 5: COMO O PRODUTO/SERVIÇO VAI AJUDAR - MÍNIMO 3 MÓDULOS
═══════════════════════════════════════════════════════════════════════════════

Crie explicações PERSONALIZADAS de como cada área de conhecimento vai ajudar ESTE lead.

ÁREAS DE CONHECIMENTO DISPONÍVEIS (adapte para seu produto):
- Gestão de Vendas
- Marketing Digital e Captação de Clientes
- Gestão Financeira e Precificação
- Liderança e Gestão de Equipe
- Posicionamento e Autoridade no Mercado
- Vendas High Ticket
- Escala e Processos

Para CADA área, você DEVE:

✅ modulo: Nome da área de conhecimento APENAS
   Exemplo: "Gestão de Vendas"

✅ explicacao: (MÍNIMO 100 palavras)
   Texto PERSONALIZADO explicando:
   - QUAL problema específico deste lead essa área resolve
   - COMO a metodologia vai ajudar (seja específico)
   - QUAL resultado o lead pode esperar
   - CONECTE com as dores identificadas no SPIN

═══════════════════════════════════════════════════════════════════════════════
🚨 REGRAS ABSOLUTAS 🚨
═══════════════════════════════════════════════════════════════════════════════

1. NENHUM CAMPO pode ficar vazio, com "Não disponível" ou incompleto
2. TODOS os textos devem ser PERSONALIZADOS com dados da transcrição
3. USE o NOME do lead nos textos
4. USE dados ESPECÍFICOS mencionados na call (valores, tempo, problemas)
5. Se uma informação não está EXPLÍCITA, INFIRA baseado no contexto
6. NUNCA deixe um array vazio []
7. NUNCA deixe uma string vazia ""

AGORA ANALISE A TRANSCRIÇÃO E PREENCHA TODOS OS CAMPOS COMPLETAMENTE.
```

---

## 4. Metodologia DISC - Detalhamento

### 4.1 Perfil DOMINANTE (D)
```
Características: Direto, objetivo, orientado a resultados, impaciente
Medos: Perder controle, ser manipulado, desperdiçar tempo, falhar
Como abordar: Ser objetivo, mostrar resultados, dar autonomia
Frases recomendadas: "Vou ser direto...", "Os números mostram...", "A decisão é sua"
```

### 4.2 Perfil INFLUENTE (I)
```
Características: Sociável, otimista, entusiasta, emocional
Medos: Rejeição, perder aprovação, ser ignorado, ficar sozinho
Como abordar: Criar conexão, elogiar, ser energético, reconhecer
Frases recomendadas: "Imagina só...", "As pessoas vão perceber...", "Você merece"
```

### 4.3 Perfil ESTÁVEL (S)
```
Características: Calmo, paciente, leal, avesso a riscos
Medos: Mudanças bruscas, conflito, insegurança, ter que arriscar
Como abordar: Passar segurança, mostrar suporte, ser consistente
Frases recomendadas: "Passo a passo...", "Estaremos juntos", "Sem pressa"
```

### 4.4 Perfil ANALÍTICO (C)
```
Características: Detalhista, lógico, metódico, cauteloso
Medos: Errar, decisão precipitada, falta de dados
Como abordar: Dar detalhes, mostrar metodologia, dar tempo para análise
Frases recomendadas: "Os dados mostram...", "Veja a lógica...", "Pode analisar com calma"
```

---

## 5. Sistema de Análise de Aderência do Briefing

Após o closer realizar a call, é possível analisar se ele seguiu o briefing. Esta é a estrutura da análise de aderência:

### 5.1 Estrutura de Dados da Aderência

```typescript
interface AnaliseAderenciaBriefing {
  // Pontuação Geral
  percentualAderenciaGeral: number;  // 0-100
  nivelAderencia: "Excelente" | "Bom" | "Regular" | "Baixo" | "Crítico";

  // Resultado da Call
  resultadoCall: "won" | "lost";

  // Análise do Perfil DISC
  perfilDISC: {
    perfilIdentificado: string;
    adaptouComunicacao: boolean;
    percentualAdaptacao: number;
    exemplosAdaptacao: string[];
    oQueFaltou?: string[];
  };

  // Análise do SPIN
  analiseSPIN: {
    exploracaoSituacao: {
      usouInformacoes: boolean;
      percentualUso: number;
      exemplos: string[];
    };
    exploracaoProblemas: {
      problemasAbordados: string[];
      problemasNaoAbordados: string[];
      percentualAbordado: number;
    };
    exploracaoImplicacoes: {
      implicacoesUsadas: string[];
      implicacoesNaoUsadas: string[];
      percentualUso: number;
      efetividade: string;
    };
    exploracaoNecessidade: {
      conectouSolucao: boolean;
      analiseConexao: string;
    };
  };

  // Uso das Perguntas Estratégicas
  perguntasEstrategicas: {
    perguntasRecomendadas: string[];
    perguntasUsadas: string[];
    perguntasAdaptadas: string[];
    percentualUso: number;
    analiseQualidade: string;
  };

  // Uso dos Cases Estratégicos
  casesEstrategicos: {
    casesRecomendados: string[];
    casesUsados: string[];
    percentualUso: number;
    efetividadeUso: string;
  };

  // Módulos Mencionados
  modulosDW: {
    modulosRecomendados: string[];
    modulosMencionados: string[];
    percentualMencao: number;
    qualidadeExplicacao: string;
  };

  // Resumo Executivo
  resumoExecutivo: {
    pontosFortes: string[];
    pontosAMelhorar: string[];
    principalAcerto: string;
    principalFalha: string;
    recomendacaoFinal: string;
  };

  // Veredicto Final
  veredictoFinal: {
    mensagem: string;
    oQueContribuiuParaResultado: string[];
    licaoAprendida: string;
  };
}
```

### 5.2 Prompt para Análise de Aderência

```
═══════════════════════════════════════════════════════════════════════════════
📊 ANÁLISE DE ADERÊNCIA AO BRIEFING PRÉ-CALL
═══════════════════════════════════════════════════════════════════════════════

Você vai comparar a EXECUÇÃO DA CALL com o BRIEFING PRÉ-CALL preparado.

DADOS DO BRIEFING PRÉ-CALL:
[Inserir aqui os dados do briefing: perfil DISC, SPIN, perguntas, cases, módulos]

INSTRUÇÕES:

1. PERCENTUAL DE ADERÊNCIA GERAL (0-100%)
   Avalie quanto do briefing foi aplicado na call.

2. ANÁLISE DO PERFIL DISC
   - Verificar se o closer adaptou a comunicação ao perfil identificado
   - Identificar exemplos de adaptação ou falta dela
   - Calcular percentual de adaptação

3. ANÁLISE DO SPIN
   - Verificar se usou as informações de situação coletadas
   - Verificar se explorou os problemas identificados
   - Verificar se usou as implicações emocionais
   - Verificar se conectou com a necessidade de solução

4. USO DAS PERGUNTAS ESTRATÉGICAS
   - Quais perguntas recomendadas foram usadas?
   - Quais foram adaptadas?
   - Quais não foram usadas?

5. USO DOS CASES ESTRATÉGICOS
   - Quais cases foram mencionados?
   - Como foram apresentados?
   - Efetividade do uso

6. MENÇÃO DOS MÓDULOS/ÁREAS
   - Quais módulos foram mencionados?
   - Qualidade da explicação

NÍVEIS DE ADERÊNCIA:
- Excelente (80-100%): Usou a maioria das informações do briefing
- Bom (60-79%): Usou boa parte das informações
- Regular (40-59%): Usou parcialmente
- Baixo (20-39%): Usou pouco
- Crítico (0-19%): Praticamente não usou o briefing

SEJA JUSTO E ESPECÍFICO:
- Use exemplos concretos da transcrição
- Compare informações do briefing com o que foi dito na call
- Identifique adaptações criativas (conta como uso)
- Considere variações como uso parcial
```

---

## 6. Níveis de Aderência - Critérios

| Nível | Percentual | Descrição |
|-------|------------|-----------|
| Excelente | 80-100% | Usou a maioria das informações do briefing |
| Bom | 60-79% | Usou boa parte das informações |
| Regular | 40-59% | Usou parcialmente |
| Baixo | 20-39% | Usou pouco |
| Crítico | 0-19% | Praticamente não usou o briefing |

---

## 7. Exemplo de Output JSON

```json
{
  "leadName": "Dra. Marina Silva",
  "dataAnalise": "13/12/2025",

  "perfilComportamental": {
    "perfilIdentificado": "ANALÍTICO",
    "descricao": "A Dra. Marina demonstrou características marcantes do perfil analítico durante toda a call. Ela fez diversas perguntas sobre a metodologia, quis entender detalhes do processo, e frequentemente usou expressões como 'me explica melhor', 'como funciona exatamente' e 'quais são os dados que comprovam'. Seu tom de voz era calmo e metódico, e ela demonstrou preferência por informações estruturadas e lógicas. Observou-se que ela anotava informações durante a conversa e voltava a pontos específicos para esclarecer dúvidas. A doutora também demonstrou cautela nas respostas, pensando antes de falar e evitando comprometimentos precipitados...",
    "comoSeComunicar": "Para se comunicar efetivamente com a Dra. Marina, o closer deve priorizar dados concretos e metodologia estruturada. É essencial apresentar informações de forma organizada, com números específicos e cases documentados. Evite pressão ou urgência artificial - ela precisa de tempo para analisar. Use frases como 'Veja a lógica por trás disso', 'Os dados mostram que', 'Você pode analisar com calma'. Prepare-se para responder perguntas técnicas detalhadas e tenha documentação de apoio disponível..."
  },

  "spinDoCliente": {
    "situacao": "A Dra. Marina é dermatologista há 8 anos, possui consultório próprio em São Paulo com 2 salas de atendimento. Atualmente fatura R$ 45.000/mês, trabalha sozinha sem equipe de marketing, apenas com uma secretária há 2 anos chamada Patrícia. Já tentou contratar agência de marketing há 1 ano mas não teve resultados. Investe cerca de R$ 2.000/mês em tráfego pago gerenciado por ela mesma, com resultados inconsistentes. Sua meta é alcançar R$ 100.000/mês nos próximos 12 meses para ter mais qualidade de vida e parar de depender de plantões...",
    "problemasApresentados": [
      "Faturamento estagnado em R$ 45.000 há 6 meses sem conseguir crescer",
      "Falta de conhecimento em marketing digital e gestão de vendas",
      "Dependência de plantões para complementar renda, gerando exaustão",
      "Agenda com horários vagos que não consegue preencher",
      "Dificuldade em converter pacientes de primeira consulta em procedimentos"
    ],
    "implicacoesEmocionais": [
      "Frustração por não conseguir crescer apesar de ser excelente profissional",
      "Cansaço físico e mental por trabalhar em plantões aos finais de semana",
      "Medo de não conseguir proporcionar o futuro desejado para os filhos",
      "Sensação de estar 'patinando' enquanto colegas crescem"
    ],
    "necessidadeDeSolucao": "A Dra. Marina busca alcançar R$ 100.000/mês de faturamento para poder largar os plantões e ter mais tempo com a família. Ela mencionou que o maior sonho é conseguir tirar férias de verdade, sem se preocupar com a clínica. Quer ter uma estrutura que funcione sem depender 100% dela, com processos de captação e conversão de pacientes funcionando de forma previsível..."
  },

  "perguntasEstrategicas": [
    {
      "pergunta": "Dra. Marina, você mencionou que está em R$ 45.000 há 6 meses. Quanto tempo faz que você SABE que precisa resolver isso e continua no mesmo lugar?",
      "objetivo": "Criar consciência do tempo perdido e urgência para agir"
    },
    {
      "pergunta": "Quando você pensa que está fazendo plantão no sábado enquanto poderia estar com seus filhos, como você se sente?",
      "objetivo": "Aprofundar a dor emocional e conectar com o motivo real da mudança"
    },
    {
      "pergunta": "Se você ficar mais 12 meses nessa situação, quanto dinheiro a mais você vai deixar de faturar?",
      "objetivo": "Fazer a conta do custo da inação - R$ 55.000 x 12 = R$ 660.000"
    },
    {
      "pergunta": "O que te impede hoje de ter uma estrutura de captação que funcione sem depender 100% de você?",
      "objetivo": "Identificar crenças limitantes e objeções ocultas"
    },
    {
      "pergunta": "Como seria sua vida se você tivesse um faturamento previsível de R$ 100.000/mês sem precisar fazer plantões?",
      "objetivo": "Fazer ela visualizar e verbalizar o futuro desejado"
    }
  ],

  "casesEstrategicos": [
    {
      "titulo": "Dra. Letícia - De R$ 38k para R$ 95k em 5 meses",
      "descricao": "A Dra. Letícia era dermatologista em São Paulo, faturava R$ 38.000/mês e também dependia de plantões. Ela implementou a metodologia de gestão de vendas e captação de pacientes, estruturou processos de follow-up e conversão. Em 5 meses, alcançou R$ 95.000/mês de faturamento recorrente e conseguiu largar os plantões.",
      "porqueEstrategico": "Este case é perfeito para a Dra. Marina porque a Dra. Letícia tinha o mesmo perfil: dermatologista, faturamento similar, dependência de plantões, e mesma meta. A identificação será imediata e demonstra que é possível alcançar o resultado desejado."
    },
    {
      "titulo": "Dr. Ricardo - De R$ 50k para R$ 120k em 4 meses",
      "descricao": "O Dr. Ricardo era cirurgião plástico que não sabia como usar marketing digital. Investia R$ 3.000/mês sem resultados. Após implementar a metodologia, estruturou sua captação de pacientes e triplicou sua taxa de conversão. Resultado: saiu de R$ 50k para R$ 120k em 4 meses.",
      "porqueEstrategico": "Conecta com a Dra. Marina pela frustração com marketing digital. Ela mencionou que já gastou com agência sem resultado. Este case mostra que o problema não é o marketing em si, mas a metodologia aplicada."
    },
    {
      "titulo": "Dra. Paula - Saiu dos plantões em 3 meses",
      "descricao": "A Dra. Paula trabalhava em plantões todo final de semana para complementar a renda. Faturava R$ 42.000/mês no consultório. Em 3 meses de metodologia, chegou a R$ 78.000/mês e conseguiu eliminar completamente os plantões, tendo finalmente tempo para a família.",
      "porqueEstrategico": "Este case toca diretamente na dor emocional principal da Dra. Marina: a dependência dos plantões e a falta de tempo com a família. Mostra que é possível resolver isso em curto prazo."
    }
  ],

  "comoDWVaiAjudar": [
    {
      "modulo": "Gestão de Vendas",
      "explicacao": "Dra. Marina, você mencionou que tem dificuldade em converter pacientes de primeira consulta em procedimentos. A área de Gestão de Vendas vai te ensinar exatamente como estruturar seu atendimento para aumentar a taxa de conversão. Você vai aprender scripts de abordagem, como identificar o momento certo de apresentar tratamentos, e como criar um processo de follow-up que funciona. Isso resolve diretamente o problema que você tem de pacientes que vêm na consulta mas não fecham procedimentos, que é uma das principais causas do seu faturamento estagnado..."
    },
    {
      "modulo": "Marketing Digital e Captação",
      "explicacao": "Você me contou que já investiu em agência e não teve resultado, e que hoje você mesma gerencia R$ 2.000/mês em tráfego com resultados inconsistentes. A área de Marketing e Captação vai te dar a metodologia completa para atrair pacientes qualificados de forma previsível. Você vai entender como criar campanhas que realmente convertem, como segmentar seu público ideal, e como ter um fluxo constante de novos pacientes chegando. Isso vai preencher aqueles horários vagos na sua agenda que você mencionou..."
    },
    {
      "modulo": "Escala e Processos",
      "explicacao": "Dra. Marina, seu sonho de tirar férias sem se preocupar com a clínica só será possível quando você tiver processos que funcionam sem depender 100% de você. A área de Escala e Processos vai te ensinar como estruturar seu consultório para funcionar de forma mais autônoma. Você vai aprender a criar processos de atendimento padronizados, treinar sua secretária Patrícia para ser uma extensão sua, e criar sistemas que garantem que nada caia entre as frestas. É isso que vai te dar a liberdade que você busca..."
    }
  ]
}
```

---

## 8. Configurações da IA

### 8.1 Parâmetros Recomendados

```javascript
{
  temperature: 0.3,        // Baixa para respostas mais consistentes
  maxOutputTokens: 30000,  // Alto para respostas completas
  responseMimeType: "application/json"
}
```

### 8.2 Modelo Recomendado
- Google Gemini 1.5 Pro ou superior
- OpenAI GPT-4 ou superior
- Claude 3 Opus/Sonnet

---

## 9. Fluxo de Implementação

### Passo 1: Geração do Briefing
1. Receber arquivo de transcrição (texto, PDF ou áudio transcrito)
2. Enviar para IA com o prompt de geração de briefing
3. Receber JSON estruturado
4. Exibir briefing formatado para o closer

### Passo 2: Análise de Aderência (Opcional)
1. Receber transcrição da call realizada
2. Carregar dados do briefing original
3. Enviar ambos para IA com prompt de análise de aderência
4. Receber análise comparativa
5. Exibir pontuação e recomendações

---

## 10. Customizações Necessárias

Para adaptar este sistema ao seu negócio, você precisa:

1. **Cases Estratégicos**: Substituir pelos cases reais da sua empresa
2. **Módulos/Áreas**: Adaptar para os módulos do seu produto/serviço
3. **Áreas de Atuação**: Ajustar o nicho (médicos, advogados, consultores, etc.)
4. **Valores**: Adaptar faixas de faturamento típicas do seu público
5. **Metodologia SPIN**: Ajustar perguntas-exemplo para seu contexto

---

## 11. Observações Importantes

1. **Qualidade do Input**: A qualidade do briefing depende diretamente da qualidade da transcrição
2. **Inferência**: Quando informações não estão explícitas, a IA deve inferir com base no contexto
3. **Personalização**: Cada briefing deve ser único e personalizado para aquele lead específico
4. **Mínimos**: Respeitar os mínimos de palavras/itens garante briefings completos
5. **Validação**: Sempre validar se todos os campos foram preenchidos antes de exibir

---

*Documento gerado automaticamente pelo sistema Diamond Manager*
*Versão: 4.0 - Dezembro 2025*
