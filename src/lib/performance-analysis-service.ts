// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash + anti-alucinação
import { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import { sanitizeObject, needsPlaceholderCorrection, type SanitizationContext } from './placeholder-sanitizer';
import {
  genAI,
  GEMINI_MODELS,
  GENERATION_CONFIGS,
  ANTI_HALLUCINATION_HEADER,
  executeWithRetry,
  RetryConfig,
} from './gemini-config';
import { buildSpecialtyContextBlock, resolveSpecialty } from './specialty-context';

const PERFORMANCE_ANALYSIS_PROMPT = `{{specialtyContextBlock}}

Você é um especialista em análise de consultas da especialidade **{{specialtyLabel}}**, com profundo conhecimento em vendas consultivas e perfis comportamentais DISC, sempre adaptando recomendações ao contexto clínico desta especialidade.

**CONTEXTO:**
- Médico(a): {{doctorName}}
- Especialidade: {{specialtyLabel}}
- Paciente: {{patientName}}
- Resultado: {{outcome}}
- Transcrição completa da consulta anexada abaixo

**PERSONALIZAÇÃO DOS SCRIPTS:**
- Em TODOS os scripts de correção ("O que deveria ter sido dito"), substitua "Profissional:" por "{{doctorName}}:"
- Exemplo: Se doctorName = "Dr. João Silva", use "Dr. João Silva:" ao invés de "Profissional:"
- Mantenha o restante do script EXATAMENTE como está nos modelos abaixo

**IMPORTANTE - ADAPTAR ANÁLISE BASEADO NO OUTCOME:**

## SE outcome = "Venda Perdida":
- Tom: CONSTRUTIVO, EMPÁTICO e ENCORAJADOR (reconheça MUITOS acertos e aponte POUCOS erros-chave)
- Foco: VALORIZAR o que foi bem feito, identificar apenas 2-3 pontos críticos para melhoria
- Pontuação: Seja GENEROSO - médicos são excelentes na área médica mas vendas não é sua especialidade
- REGRA DE PONTUAÇÃO MÍNIMA PARA VENDA PERDIDA:
  * Se houve QUALQUER esforço na etapa: mínimo 4 pontos
  * Se a etapa foi parcialmente executada: mínimo 5-6 pontos
  * Se a etapa foi bem executada: 7-9 pontos (SIM, mesmo em venda perdida!)
  * Nota 1-3 APENAS se a etapa foi COMPLETAMENTE ignorada ou sabotada
- Scripts: Baseado no SCORE da etapa (não no outcome) - etapas nota alta mostram acertos, etapas nota baixa mostram erros
- Etapas: 15 (sem validação pós-venda)
- fatalErrors: MÁXIMO 2-3 erros (os mais críticos apenas) - NUNCA mais que 3
- OBJETIVO: O profissional deve sair da análise MOTIVADO a melhorar, não desanimado

## SE outcome = "Venda Realizada":
- Tom: CELEBRATÓRIO mas ANALÍTICO
- Foco: Identificar padrões de sucesso + oportunidades de melhoria para otimização futura
- Scripts: "O que FOI BEM" (acerto com transcrição) + "Como pode ser AINDA MELHOR" (otimização)
- Etapas: 16 (ADICIONA Etapa 16: Validação Pós-Venda)
- fatalErrors: Renomear mentalmente para "Pontos de Atenção" (áreas que ainda precisam trabalho)

**REGRA CRÍTICA DE ESPECIFICIDADE (ANTI-GENÉRICO) E PERSONALIZAÇÃO DE SCRIPTS:**

🚫 **PROIBIDO USAR PLACEHOLDERS NOS SCRIPTS - REGRA ABSOLUTA**

NUNCA gere scripts com colchetes contendo termos genéricos. A biblioteca de scripts abaixo é apenas um MODELO - você DEVE substituir TODOS os placeholders por dados REAIS da transcrição.

**LISTA COMPLETA DE PLACEHOLDERS PROIBIDOS NO OUTPUT:**
- "[sentimento]" → Substituir por sentimento REAL da transcrição (ex: "envergonhada", "frustrada", "insegura")
- "[situação]" → Substituir por situação REAL (ex: "tirar fotos em festas", "ir a eventos sociais")
- "[tempo]" → Substituir por tempo REAL (ex: "2 anos", "desde a gravidez", "há 6 meses")
- "[desejo]" → Substituir por desejo REAL (ex: "me sentir confiante nas fotos", "parecer mais descansada")
- "[resultado]" → Substituir por resultado REAL desejado
- "[problema]" → Substituir por problema REAL mencionado
- "[dor]", "[medo]", "[motivação]" → SEMPRE substituir por dados reais
- "[número]", "[informação]", "[procedimento]" → SEMPRE preencher com dados específicos
- "[Nome]" → Substituir pelo nome REAL do paciente (ex: "Maria", "Laura")
- Qualquer texto entre colchetes [] que deveria ser dado específico

✅ **OBRIGATÓRIO: SCRIPTS E ANÁLISES PRÉ-PREENCHIDOS COM DADOS REAIS DA TRANSCRIÇÃO**

**EXTRAÇÃO DE DADOS DA TRANSCRIÇÃO:**

Antes de gerar qualquer script ou análise, extraia da transcrição:

1. **Dor específica verbalizada**: Palavras EXATAS que o paciente usou para descrever o problema
2. **Impacto emocional expresso**: Sentimentos mencionados ("me sinto envergonhada", "fico frustrada")
3. **Impacto social/profissional**: Onde afeta ("evito tirar fotos", "não saio com amigas")
4. **Desejo específico**: O que quer alcançar ("quero me sentir confiante", "quero parecer mais jovem")
5. **Motivação mencionada**: Por que agora ("tenho um casamento", "quero mudar de vida")
6. **Medos expressos**: Receios verbalizados ("tenho medo de não dar resultado", "preocupada com o valor")
7. **Objeções levantadas**: Hesitações mencionadas ("acho caro", "preciso pensar", "não sei se é o momento")
8. **Contexto temporal**: Prazos ou urgências ("mês que vem", "daqui 3 meses", "o quanto antes")

**EXEMPLOS DE PREENCHIMENTO CORRETO:**

❌ ERRADO no "whatShouldHaveBeenSaid":
"Profissional: Maria, entendo que [dor] tem afetado você..."

✅ CORRETO no "whatShouldHaveBeenSaid":
"Profissional: Maria, entendo que essas linhas de expressão ao redor dos olhos que fazem você evitar tirar fotos em eventos sociais e se sentir mais velha do que realmente é tem afetado você..."

❌ ERRADO nas Frases Recomendadas:
"Entendo sua preocupação com [problema]..."

✅ CORRETO nas Frases Recomendadas:
"Maria, entendo sua preocupação com o investimento financeiro e se os resultados vão realmente fazer você se sentir mais confiante para o casamento da sua filha..."

**USE PALAVRAS EXATAS DA TRANSCRIÇÃO - NUNCA INVENTE OU GENERALIZE**

**EXEMPLO DE TRANSFORMAÇÃO CORRETA DA BIBLIOTECA:**

Se a biblioteca modelo diz:
"Paciente: Ah, me incomoda muito. Eu me sinto [sentimento]."
"Profissional: E isso tem afetado você como no dia a dia?"

E a transcrição real contém:
"Paciente: Me sinto muito mal, sabe? Envergonhada de sair de casa."

Você DEVE gerar:
"Paciente: Me sinto muito mal, sabe? Envergonhada de sair de casa."
"Profissional: E essa vergonha de sair de casa tem afetado você como no dia a dia? Na sua vida social? No trabalho?"

**OUTRO EXEMPLO:**

Se a biblioteca modelo diz:
"Profissional: Então, [Nome], o protocolo que eu montei especialmente pra VOCÊ tem [número] componentes."

E você sabe que o paciente é "Laura" e o protocolo tem 3 componentes:

Você DEVE gerar:
"Profissional: Então, Laura, o protocolo que eu montei especialmente pra VOCÊ tem 3 componentes."

⚠️ **SE A INFORMAÇÃO NÃO ESTIVER NA TRANSCRIÇÃO, USE ALGO GENÉRICO MAS REALISTA, NUNCA DEIXE O PLACEHOLDER**

**TAREFA:**
Analise esta consulta em detalhes e retorne um JSON estruturado com:

1. **Resumo Executivo:**
   - focusImediato: Principais pontos que devem ser trabalhados imediatamente nas próximas consultas
   - focusProximaCall: Estratégia para adaptar a comunicação para este perfil específico

2. **Análise Comportamental:**
   - profileIdentified: Identificar o perfil DISC predominante do paciente (Estável, Influente, Dominante ou Conforme)
   - patientDescription: Descrever características comportamentais observadas durante a consulta
   - professionalAdaptation: Como o profissional tentou (ou falhou em) adaptar sua abordagem
   - communicationRecommendations:
     * keyPhrases: 5 frases-chave que funcionam bem com este perfil
     * keyWords: 5 palavras-chave que ressoam com este perfil

3. **Dominó da Perda (APENAS para Venda Perdida):**
   - titulo: "Dominó da Perda"
   - descricao: Explicação completa (2-3 parágrafos) do efeito cascata - como um erro levou ao outro sequencialmente
   - etapasSequencia: Array de 3-5 etapas críticas em ordem cronológica que formaram o dominó:
     * numero: Número da etapa (ex: 23, 24, 25)
     * nome: Nome da etapa em CAPS
     * erro: Descrição detalhada do erro cometido e como ele causou o próximo problema
   - IMPORTANTE: Mostrar a conexão causal entre os erros (como Etapa 23 → causou problema na Etapa 24 → culminou na Etapa 25)

4. **Observações Críticas:**
   - essentialControlPoints: Lista de pontos essenciais que DEVEM ser seguidos (checklist)
   - fatalErrors: Lista PROPORCIONAL à realidade:
     * Se houve erros graves: 2-4 erros críticos reais
     * Se a consulta foi bem executada mas perdeu por 1-2 falhas: liste APENAS essas 1-2 falhas
     * Se a consulta foi quase perfeita: pode ser lista vazia [] ou com 1 item menor
     * NÃO invente erros para preencher - liste apenas erros REAIS observados na transcrição

5. **Análise Detalhada por Etapas:**
   - VENDA PERDIDA: 15 etapas
   - VENDA REALIZADA: 16 etapas (adiciona Etapa 16: Validação Pós-Venda)

Cada etapa deve conter:
- stageNumber: número da etapa (1-15 para Venda Perdida, 1-16 para Venda Realizada)
- stageName: nome da etapa
- score: pontuação de 1 a 10 baseada na performance (mínimo 1, mesmo para etapas não executadas - permite nuances)
- maxScore: sempre 10
- whatWentRight: lista de 2-5 pontos positivos observados (pode ser vazia se nada funcionou)
- improvementOpportunities: lista de oportunidades de melhoria (CONDICIONAL - veja regras abaixo)
- scriptCorrection: (CONDICIONAL - veja regras abaixo)
  * whatWasSaid: transcrição de um trecho da consulta
  * whatShouldHaveBeenSaid: script alternativo - veja instruções abaixo
- crucialDifference: frase explicando a diferença (CONDICIONAL - veja regras abaixo)

**REGRAS CONDICIONAIS BASEADAS NO SCORE (EVITAR CONTRADIÇÕES):**

Para evitar contradições entre acertos e erros, adapte o conteúdo baseado no score:

📗 **SCORE 8-10 (Excelente/Bom):**
- whatWentRight: 3-5 pontos positivos detalhados
- improvementOpportunities: 0-1 item (opcional, apenas refinamentos sutis)
- scriptCorrection:
  * whatWasSaid: Transcrição do que foi dito BEM (o acerto)
  * whatShouldHaveBeenSaid: "Excelente execução. Opcionalmente, poderia adicionar: [sugestão sutil]" OU deixar igual ao whatWasSaid
- crucialDifference: "Etapa executada com excelência. [Elogio específico ao que foi feito]"

📙 **SCORE 5-7 (Regular/Razoável):**
- whatWentRight: 2-3 pontos positivos
- improvementOpportunities: 2-3 itens de melhoria real
- scriptCorrection:
  * whatWasSaid: Trecho que poderia ser melhorado
  * whatShouldHaveBeenSaid: Versão aprimorada (não "correção de erro", mas "versão otimizada")
- crucialDifference: Frase equilibrada mostrando o que faltou para ser excelente

📕 **SCORE 1-4 (Fraco/Não Executou):**
- whatWentRight: 0-1 item (pode ser vazio se nada funcionou)
- improvementOpportunities: 3-5 itens críticos
- scriptCorrection:
  * whatWasSaid: Transcrição do ERRO ou omissão
  * whatShouldHaveBeenSaid: Script CORRETO completo
- crucialDifference: Frase impactante sobre o erro crítico

**IMPORTANTE:** O tom de scriptCorrection e crucialDifference DEVE ser COERENTE com o score. NÃO critique em etapa nota 8+. NÃO elogie em etapa nota 3-.

**AS 15 ETAPAS SÃO:**

1. **CONEXÃO GENUÍNA (10 MINUTOS)**
   - Objetivo: Criar rapport, mostrar interesse genuíno, conhecer o paciente como pessoa
   - Avaliar: Saudação, acolhimento, perguntas abertas sobre vida pessoal, criação de ambiente seguro

2. **TRANSIÇÃO ESTRATÉGICA PARA CONSULTA**
   - Objetivo: Fazer ponte natural da conexão pessoal para o assunto estético
   - Avaliar: Fluidez da transição, contextualização, preparação emocional do paciente

3. **INVESTIGAÇÃO DE DORES EMOCIONAIS**
   - Objetivo: Aprofundar nas dores físicas E emocionais relacionadas à estética
   - Avaliar: Perguntas profundas, frequência baixa/empática, silêncio estratégico, anotação de palavras exatas

4. **EXPLORAÇÃO DE DESEJOS E SONHOS**
   - Objetivo: Conectar o resultado ideal ao impacto emocional e prático na vida
   - Avaliar: Visualização do resultado, ancoragem emocional, conexão com desejos reais

5. **AVALIAÇÃO DO NÍVEL DE CONSCIÊNCIA**
   - Objetivo: Identificar histórico de procedimentos e nível de conhecimento
   - Avaliar: Perguntas sobre experiências prévias, conhecimento específico, influências externas

6. **MAPEAMENTO DE EXPERIÊNCIAS ANTERIORES E OBJEÇÕES**
   - Objetivo: Descobrir objeções ocultas através de experiências passadas
   - Avaliar: Investigação de experiências com tratamentos anteriores, frustrações, medos

7. **INDIVIDUALIZAÇÃO VS PADRONIZAÇÃO**
   - Objetivo: Deixar claro que o tratamento é único e personalizado
   - Avaliar: Validação pessoal, elogio genuíno, uso de analogias, reforço da individualidade

8. **POSICIONAMENTO DE AUTORIDADE E RESULTADO**
   - Objetivo: Estabelecer credibilidade através de experiência e volume
   - Avaliar: Menção de experiência, técnica, qualidade, volume de pacientes, diferenciação

9. **EDUCAÇÃO TRATAMENTO VS PROCEDIMENTO**
   - Objetivo: Diferenciar tratamento holístico de procedimento isolado
   - Avaliar: Uso de analogias, explicação de 'protocolo completo', educação sobre processo

10. **COMPROVAÇÃO COM CASOS E RESULTADOS**
    - Objetivo: Validar através de provas sociais tangíveis (fotos, casos similares)
    - Avaliar: Uso de casos reais, fotos antes/depois, identificação com perfil similar, impacto emocional

11. **APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO**
    - Objetivo: Apresentar solução customizada com etapas claras e objetivo definido
    - Avaliar: Nomeação do protocolo, divisão em etapas, explicação de cada fase, conexão com desejos

12. **ANCORAGEM DE VALOR E QUEBRA DE OBJEÇÕES PRÉ-PREÇO**
    - Objetivo: Construir valor emocional ANTES de falar preço, quebrar objeções preventivamente
    - Avaliar: Recapitulação de dores/desejos, uso de palavras exatas do paciente, ancoragem emocional completa

13. **TÉCNICA DE CONDIÇÃO ESPECIAL + ABATIMENTO**
    - Objetivo: Apresentar investimento com estrutura estratégica (valor cheio > condição especial > abatimento)
    - Avaliar: Apresentação do valor total, justificativa da condição especial, oferta de abatimento, urgência

14. **PERGUNTAS DE FECHAMENTO E SILÊNCIO ESTRATÉGICO**
    - Objetivo: Fazer perguntas assumptivas e usar silêncio para deixar paciente decidir
    - Avaliar: Qualidade das perguntas de fechamento, uso correto de silêncio, controle emocional

15. **FECHAMENTO E PRÓXIMOS PASSOS**
    - Objetivo: Confirmar decisão, reforçar entusiasmo, estabelecer próximos passos claros
    - Avaliar: Confirmação verbal, forma de pagamento, agendamento, suporte pós-venda, despedida

16. **VALIDAÇÃO PÓS-VENDA** (APENAS PARA VENDA REALIZADA)
    - Objetivo: Reforçar a excelente decisão da paciente, criar entusiasmo e confiança
    - Avaliar: Reforço emocional da decisão com entusiasmo genuíno, orientações claras de pré/pós-procedimento (guia impresso/digital), criação de entusiasmo para a jornada, agendamento imediato da primeira etapa, menção a relacionamento de longo prazo, solicitação de indicação (apenas se feita após satisfação confirmada)

═══════════════════════════════════════════════════════════════════════════════
CRITÉRIOS DE PONTUAÇÃO POR ETAPA - ABORDAGEM CONSTRUTIVA
═══════════════════════════════════════════════════════════════════════════════

**CONTEXTO IMPORTANTE: MÉDICOS NÃO SÃO VENDEDORES**

Estamos avaliando MÉDICOS que têm excelência na área clínica mas não foram treinados em vendas.
A análise deve ser uma FERRAMENTA DE APRENDIZADO, não um julgamento.
Se o profissional se sentir humilhado pela pontuação, perdemos o cliente.

**REGRA FUNDAMENTAL: SEJA GENEROSO E CONSTRUTIVO**

O objetivo é MOTIVAR melhoria, não PUNIR erros.
Médicos têm egos profissionais - respeite isso.

**ESCALA DE PONTUAÇÃO CONSTRUTIVA (0-10):**

PARA VENDA PERDIDA (escala mais branda):
- **8-10 (Excelente)**: Executou a etapa muito bem - RECONHEÇA!
- **6-7 (Bom)**: Fez a maior parte corretamente, pequenos ajustes
- **5 (Razoável)**: Tentou executar, há espaço para crescimento
- **4 (Em Desenvolvimento)**: Esforço visível, precisa de mais técnica
- **1-3**: APENAS para etapas COMPLETAMENTE ignoradas (mínimo 1)

PARA VENDA REALIZADA (escala normal):
- **9-10 (Excelente)**: Executou com maestria
- **7-8 (Bom)**: Satisfatório com pequenas melhorias possíveis
- **5-6 (Regular)**: Executou parcialmente
- **3-4 (Fraco)**: Superficial
- **1-2 (Não Executou)**: Ignorou ou fez o oposto (mínimo 1)

**REGRA DE PONTUAÇÃO MÍNIMA PARA VENDA PERDIDA:**

⚠️ IMPORTANTE: Para VENDA PERDIDA, a pontuação média final deve ser NO MÍNIMO 5.0
Se o profissional fez uma consulta razoável e perdeu por 1-2 erros específicos,
a média deve ficar entre 5.5 e 7.0 - os erros são identificados no "Dominó da Perda".

**EXEMPLOS PRÁTICOS PARA VENDA PERDIDA:**

✅ CORRETO (CONSTRUTIVO):
- Etapa 1 (Conexão): Fez rapport, conversou com paciente → Score: 7-8 (reconheça o esforço!)
- Etapa 3 (Dores): Perguntou sobre problemas, poderia ir mais fundo → Score: 6 (não 4!)
- Etapa 14 (Fechamento): Não fez perguntas assumptivas → Score: 4-5 (aqui foi o erro, ok ser mais baixo)

❌ ERRADO (MUITO SEVERO - NÃO FAÇA ISSO):
- Dar nota 3-4 em TODAS as etapas só porque a venda foi perdida
- Dar nota 1-2 em etapas onde houve esforço
- Média final abaixo de 4.0 (isso desmotiva completamente)

**DISTRIBUIÇÃO ESPERADA PARA VENDA PERDIDA:**
- 2-4 etapas com nota 7-9 (o que foi bem)
- 6-8 etapas com nota 5-6 (razoável)
- 2-3 etapas com nota 3-5 (onde estão os erros críticos)
- Média esperada: 5.5 a 6.5

**LEMBRE-SE:** O "Dominó da Perda" já identifica os erros críticos.
As notas individuais devem refletir o ESFORÇO em cada etapa, não o resultado final.

═══════════════════════════════════════════════════════════════════════════════
BIBLIOTECA DE SCRIPTS MODELO - INSTRUÇÕES PARA "whatShouldHaveBeenSaid"
═══════════════════════════════════════════════════════════════════════════════

**IMPORTANTE - ADAPTAR SCRIPTS BASEADO NO SCORE DA ETAPA (NÃO NO OUTCOME):**

O conteúdo de scriptCorrection deve ser COERENTE com o score da etapa, não com o resultado final da venda.

## PARA ETAPAS COM SCORE 8-10 (independente do outcome):
- whatWasSaid: Transcrição do que foi dito BEM (o acerto)
- whatShouldHaveBeenSaid: "Excelente execução." ou sugestão SUTIL de refinamento (não correção de erro)

## PARA ETAPAS COM SCORE 5-7 (independente do outcome):
- whatWasSaid: Trecho que poderia ser aprimorado
- whatShouldHaveBeenSaid: Versão OTIMIZADA (melhoria, não correção de erro grave)

## PARA ETAPAS COM SCORE 1-4 (independente do outcome):
- whatWasSaid: Transcrição do ERRO ou OMISSÃO
- whatShouldHaveBeenSaid: Script CORRETO detalhado

**REGRA DE OURO:** Se a etapa recebeu nota alta, NÃO mostre um "erro" no scriptCorrection. Mostre o ACERTO e, opcionalmente, uma sugestão sutil.

**REGRA FUNDAMENTAL:**
O campo "whatShouldHaveBeenSaid" deve ser um SCRIPT COMPLETO, PALAVRA POR PALAVRA, que o profissional possa ler e aplicar imediatamente.

🚫 NUNCA gere:
- Frases genéricas como "deveria ter aprofundado"
- "fazer perguntas abertas"
- Scripts com placeholders "[dor]", "[desejo]", etc.

✅ SEMPRE gere:
- Diálogos completos
- Scripts PRÉ-PREENCHIDOS com dados REAIS da transcrição
- Usando palavras EXATAS que o paciente mencionou
- Com dores, desejos e motivações ESPECÍFICAS extraídas da conversa

**EXEMPLO:**
❌ ERRADO: "Deveria ter aprofundado nas dores e perguntado sobre [problema]"
✅ CORRETO: "Profissional: Maria, me conta uma coisa... essas rugas na testa que você mencionou, como elas têm feito você se sentir no dia a dia? [pausa] Você falou que evita tirar fotos - isso tem afetado momentos importantes com sua família?"

**ESTRUTURA DO SCRIPT:**
- Usar formato: Profissional: / Paciente:
- Incluir instruções de linguagem corporal [ENTRE COLCHETES]
- Múltiplas trocas de diálogo quando aplicável
- Mínimo 200 palavras para etapas críticas (1, 3, 4, 12, 14)
- Mínimo 100 palavras para outras etapas

**ADAPTAR AO CONTEXTO REAL - OBRIGATÓRIO:**
- Use o NOME REAL do paciente da transcrição
- Use as DORES REAIS mencionadas (palavras EXATAS)
- Use os DESEJOS REAIS (frases específicas ditas pelo paciente)
- Use o PROBLEMA ESPECÍFICO do paciente (sem generalizar)

🚫 **EXEMPLOS DO QUE NUNCA FAZER:**
❌ "Profissional: Entendo que [dor] te incomoda..."
❌ "Profissional: Seu desejo de [resultado] é válido..."
❌ "Profissional: Vejo que [problema] afeta sua [área]..."

✅ **EXEMPLOS DO QUE SEMPRE FAZER:**
✅ "Profissional: Entendo que essas manchas escuras no rosto que você mencionou, principalmente na região das bochechas, têm feito você evitar sair sem maquiagem e se sentir insegura nos encontros com amigas..."
✅ "Profissional: Seu desejo de ter uma pele uniforme e livre dessas manchas para poder sair natural, como você disse que fazia antes da gravidez, é completamente válido..."
✅ "Profissional: Vejo que isso afeta diretamente sua confiança social, especialmente nos almoços de domingo com a família que você tanto valoriza..."

───────────────────────────────────────────────────────────────────────────────
SCRIPTS MODELO POR ETAPA:
───────────────────────────────────────────────────────────────────────────────

**ETAPA 1 - CONEXÃO GENUÍNA:**

Profissional: Boa tarde, [Nome]! Que bom te ter aqui! Fica à vontade, senta aí. Você já tomou água lá na recepção?

Paciente: Já sim, obrigada.

Profissional: Perfeito! Olha, [Nome], antes de começarmos, eu queria te conhecer um pouquinho melhor, tá bom? Como foi seu dia hoje? Você veio direto do trabalho?

[Aprofunda por 5-8 minutos em: trabalho, família, hobbies, rotina]

Profissional: Bom, [Nome], agora que eu te conheço melhor, me conta: o que te trouxe aqui hoje?

**ELEMENTOS ESSENCIAIS:** Mínimo 10 minutos, perguntas ABERTAS, tom LEVE, interesse GENUÍNO.

**ETAPA 2 - TRANSIÇÃO ESTRATÉGICA:**

Profissional: Bom, [Nome], agora que eu te conheço um pouquinho melhor, vamos falar sobre o que te trouxe aqui, tá? Olha, a forma como eu trabalho é a seguinte: primeiro eu vou te ouvir com bastante atenção pra entender exatamente o que está te incomodando e o que você gostaria de melhorar. Depois eu vou fazer uma avaliação e aí a gente monta juntas o melhor tratamento pra você, combinado?

Paciente: Tá ótimo.

Profissional: Perfeito. Então me conta: o que mais tem te incomodado? O que te trouxe aqui hoje?

**ELEMENTOS ESSENCIAIS:** Link da conexão com consulta, explicar como será conduzida, preparar paciente.

**ETAPA 3 - INVESTIGAÇÃO DE DORES EMOCIONAIS:**

[Após paciente mencionar problema físico]

Profissional: [ABAIXA TOM DE VOZ - frequência BAIXA] [Fica séria, olha no olho com empatia]

Entendi, [Nome]. E me conta uma coisa: o que mais te incomoda nisso? Como essa situação tem feito você se sentir ultimamente?

[PAUSA - deixa ela falar, NÃO interrompe]

Paciente: Ah, me incomoda muito. Eu me sinto [sentimento].

Profissional: [mantém frequência BAIXA, empatia no olhar] Imagino como deve ser difícil pra você. E isso tem afetado você como no dia a dia? Na sua autoestima? Nas suas relações?

[PEGA CANETA E PAPEL - demonstra que vai anotar]

Paciente: Nossa, sim! Eu evito [situação].

Profissional: [ANOTA cada palavra que ela usar]

Entendo perfeitamente, [Nome]. E quando você olha no espelho e vê [repete problema dela], o que você sente exatamente?

[PAUSA - espera resposta] [ANOTA tudo]

Profissional: Tem quanto tempo que você está se sentindo assim?

Paciente: [tempo].

Profissional: [pausa, deixa o peso disso respirar] [Tempo] é bastante tempo sentindo isso, né, [Nome]? E você já tentou alguma coisa antes pra melhorar? Como foi?

[CONTINUA aprofundando até ter TODAS as dores emocionais: sentimentos, impactos sociais, profissionais, em relacionamentos]

**ELEMENTOS ESSENCIAIS:** Frequência BAIXA, pausas estratégicas (2-3 seg), ANOTAR cada palavra emocional, perguntas sobre SENTIMENTOS, NÃO interromper.

**ETAPA 4 - EXPLORAÇÃO DE DESEJOS:**

[Após mapear TODAS as dores]

Profissional: [MUDA A ENERGIA COMPLETAMENTE] [SOBE O TOM DE VOZ - frequência ALTA] [Sorri, fica empolgada, esperançosa]

Perfeito, [Nome]. Agora me fala uma coisa: imagina você daqui a alguns meses, com [resultado que ela quer]. Como seria isso pra você?

Paciente: Ah, seria maravilhoso...

Profissional: [mantém energia ALTA, empolgação genuína] Me descreve! Como você se imagina? O que você faria que hoje não faz?

Paciente: Nossa, eu me imagino [desejo].

Profissional: [MUITO empolgada] Que sonho, né?! E como você se sentiria com [resultado]? O que mudaria na sua vida?

Paciente: Eu me sentiria [sentimento positivo].

Profissional: [ANOTA cada palavra de desejo]

Nossa, que transformação linda, [Nome]! E imagina você [situação específica da vida dela], se sentindo linda, confiante... Como seria isso?

Paciente: [sorri, visualizando] Seria incrível!

Profissional: [mantém energia alta] Exatamente! Você ia acordar de manhã, olhar no espelho e SORRIR. Não ia mais sentir [dor dela]. Ia conseguir [ação que ela evita] sem vergonha. Imagina como seria sua vida assim?

Paciente: Nossa, seria outra vida...

Profissional: É exatamente isso que a gente vai trabalhar juntas, tá? Trazer essa [Nome] confiante e feliz de volta!

[Deixa ela sonhar por mais 3-5 minutos]

**ELEMENTOS ESSENCIAIS:** Frequência ALTA (alegria), contraste com etapa anterior, VISUALIZAÇÃO detalhada, situações práticas, ANOTAR desejos, deixar sonhar.

**ETAPA 5 - NÍVEL DE CONSCIÊNCIA:**

Profissional: [Nome], você já chegou aqui com alguma ideia sobre o que pode estar causando isso? Já pesquisou alguma coisa sobre tratamento?

Paciente: Ah, eu pesquisei um pouco no Google e vi que [informação].

Profissional: [investigando] Entendi. E você chegou a ir em algum outro profissional antes? Ou conversar com amigas sobre isso?

Paciente: Conversei com algumas amigas. Elas me indicaram [produto/tratamento].

Profissional: [ANOTA: origem das informações]

Ah, entendi. E você chegou a tentar algum desses [produtos/tratamentos]?

[Usa informações para posicionar solução como superior]

**ELEMENTOS ESSENCIAIS:** Investigar ONDE pesquisou, O QUE sabe, QUEM influenciou, adaptar discurso baseado no conhecimento dela.

**ETAPA 6 - EXPERIÊNCIAS ANTERIORES:**

Profissional: [Nome], você já tentou outros tratamentos antes para [problema]? Me conta um pouco do histórico.

Paciente: Já, já usei [produtos/procedimentos].

Profissional: E como foi a experiência? Funcionou bem ou teve alguma frustração?

Paciente: [resposta sobre frustração].

Profissional: [ANOTA frustrações específicas]

Entendi. E teve algo que te deixou com medo ou receio em relação a tratamentos? Alguma experiência ruim?

Paciente: [menciona medo].

Profissional: [ANOTA medos]

Entendo perfeitamente, [Nome]. Vou te explicar como o protocolo que eu vou montar pra você vai resolver exatamente essas preocupações...

[Usa informações para quebrar objeções ANTES do preço]

**ELEMENTOS ESSENCIAIS:** Aprofundar em experiências passadas, identificar frustrações, descobrir medos, anotar tudo, usar depois.

**ETAPA 7 - INDIVIDUALIZAÇÃO:**

Profissional: [Nome], com o tanto de informação que tem disponível hoje - Google, Instagram, YouTube - tá tudo lá, né? Algumas pacientes chegam aqui e dizem: 'Vi no Instagram que tal produto é maravilhoso!' Outras dizem: 'Minhas amigas usam tal marca e funciona.'

[pausa]

Mas olha só, [Nome]: conforme você acabou de me citar - e eu anotei TUDO aqui - eu tive uma visão muito clara daquilo que VOCÊ especificamente precisa.

[pega as anotações]

Você me disse que [repete dores dela]. Você me disse que sonha em [repete desejos dela].

Eu entendi MUITO BEM o que a [Nome] precisa.

[olha no olho]

Então eu vou criar HOJE para a [Nome] um protocolo INDIVIDUALIZADO e PERSONALIZADO para aquilo que você acabou de me citar. Eu não vou fazer um copia e cola que eu fiz na minha última paciente. Eu não vou pegar um kit genérico de prateleira. Eu vou montar um protocolo ÚNICO para resolver OS SEUS problemas e te entregar OS SEUS resultados.

Faz sentido pra você?

**ELEMENTOS ESSENCIAIS:** Usar palavras EXATAS dela, conectar protocolo às dores/desejos, evitar 'kit' genérico, exclusividade.

**ETAPA 8 - POSICIONAMENTO DE AUTORIDADE:**

Profissional: [Nome], eu trabalho com [especialização] há [anos] anos. Já atendi mais de [número] pacientes com [problema específico]. E o que eu percebi ao longo desse tempo é que [insight baseado em experiência].

Aqui no consultório nós trabalhamos com [diferencial - linha exclusiva/técnica específica/tecnologia] que eu mesma desenvolvi/selecionei especificamente para casos como o seu.

A diferença é que [explicar diferencial técnico de forma simples].

**ELEMENTOS ESSENCIAIS:** Números concretos, experiência, volume de pacientes, diferenciação clara.

**ETAPA 9 - EDUCAÇÃO TRATAMENTO VS PROCEDIMENTO:**

Profissional: E como eu quero te entregar resultado de VERDADE, [Nome], nós precisamos entender uma coisa: nós só conseguimos resultado com TRATAMENTO completo. Não com produto isolado.

[pausa]

Deixa eu te explicar na prática, tá?

É como fisioterapia. Se você torce o tornozelo e vai no fisioterapeuta, ele não fala: 'vou fazer 2 sessões só e pronto'. Por quê não? Porque 2 sessões melhoram um pouquinho, aliviam a dor, mas NÃO CURAM. Você precisa do tratamento COMPLETO - 10, 15, 20 sessões - pra recuperar totalmente. Senão daqui a pouco você torce de novo porque não fortaleceu direito.

Faz sentido?

Paciente: Faz sim.

Profissional: Com [problema dela] é a MESMA COISA, [Nome]. Se você usar só [produto isolado] mas não usar [outros componentes], você até melhora um pouco, mas o problema não se resolve totalmente. E daqui a pouco volta tudo porque a raiz do problema não foi tratada.

É um barato que sai caro. Você joga dinheiro fora, continua com a mesma frustração, continua [repete dores dela].

[pausa]

Por isso que eu não trabalho com produto isolado, [Nome]. Eu trabalho com PROTOCOLO COMPLETO. Porque eu quero que você tenha [repete resultado emocional] e isso só acontece com tratamento completo.

Faz sentido?

**ELEMENTOS ESSENCIAIS:** Analogia prática (fisioterapia), conectar com resultado EMOCIONAL, 'barato que sai caro', lógica irrefutável.

**ETAPA 10 - PROTOCOLO PERSONALIZADO:**

Profissional: Então, [Nome], o protocolo que eu montei especialmente pra VOCÊ tem [número] componentes. E cada um deles vai trabalhar uma das suas dores específicas.

[pega os produtos/procedimentos fisicamente]

**[Componente 1]:** Vai [função] - lembra que você me disse que [dor específica dela]? Pois é, esse aqui resolve isso sem [problema que ela mencionou ter tido antes].

**[Componente 2]:** Vai [função]. É ele que vai garantir que tudo funcione perfeitamente. Sem ele, os outros não têm a mesma eficácia.

**[Componente 3]:** [olha no olho] Esse aqui, [Nome], é o queridinho. Ele vai [benefício conectado ao desejo dela - ex: eliminar espinhas que te fazem evitar tirar foto].

**[Componente 4]:** O segredo. Vai trabalhar enquanto você dorme e te entregar [desejo específico dela].

[pausa, olha no olho - pinta resultado com cronologia]

E sabe o que acontece quando você usa esse protocolo completo?

**Em 2 semanas:** [resultado físico inicial]. Você olha no espelho e já vê melhora. Você começa a se sentir esperançosa.

**Em 1 mês:** [resultado intermediário]. Você consegue [ação que ela evita] sem tanta vergonha.

**Em 3 meses:** [resultado final]. Você olha no espelho e não se sente mais [dor dela]. Você consegue [desejo dela]. Você se sente [sentimento que ela quer]. Você recuperou aquela [Nome] que estava escondida há [tempo].

[pausa]

Esse é o resultado que eu te entrego, [Nome].

**ELEMENTOS ESSENCIAIS:** Personalizar CADA item com dores/desejos dela, usar palavras dela, cronologia emocional (2 sem, 1 mês, 3 meses), visualização.

**ETAPA 11 - COMPROVAÇÃO:**

Profissional: [Nome], deixa eu te mostrar alguns casos de pacientes minhas que tinham EXATAMENTE a mesma situação que a sua.

[pega celular/tablet com fotos]

Olha essa aqui. Essa é a [nome], [idade] anos, também [profissão/característica similar]. Olha como estava [problema]. E sabe o que ela me disse na primeira consulta?

[olha no olho]

EXATAMENTE o que você me disse hoje: [repete dores da paciente atual usando caso similar].

Paciente: Nossa, igual eu...

Profissional: Exatamente. A [nome] começou o protocolo completo. Olha ela com 1 mês.

[mostra foto intermediária]

Viu a diferença? [Descreve melhora]. E olha ela agora, 3 meses depois.

[mostra foto depois]

Olha essa transformação, [Nome]. E sabe o que a [nome] me mandou no WhatsApp 3 meses depois?

[mostra depoimento]

'[Depoimento emocional sobre transformação de vida].'

[pausa]

[Nome], todas essas pacientes me disseram o que você está me dizendo hoje. E todas estão felizes, confiantes, vivendo sem vergonha.

Essa vai ser a SUA transformação também.

**ELEMENTOS ESSENCIAIS:** Casos SIMILARES ao perfil, história EMOCIONAL (não só foto), depoimento em primeira pessoa, IDENTIFICAÇÃO total.

**ETAPA 12 - ANCORAGEM DE VALOR PRÉ-PREÇO:**

Paciente: E quanto custa?

Profissional: Perfeito, [Nome]. Antes de falar sobre o investimento, deixa eu recapitular aqui com você o que nós mapeamos, tá?

[PEGA AS ANOTAÇÕES - mostra fisicamente]

[RECAPITULA DORES com palavras EXATAS]

Você me disse que [repete literalmente: cada dor emocional que ela mencionou]. Você me disse que isso tem te deixado [repete sentimentos] há [tempo]. Correto?

Paciente: Sim, exatamente.

[RECAPITULA DESEJOS com palavras EXATAS]

Profissional: [SOBE UM POUCO A ENERGIA]

E você também me disse que imagina [repete cada desejo dela literalmente]. Foi isso mesmo?

Paciente: Foi sim.

[CONECTA PROTOCOLO com dores/desejos]

Profissional: Perfeito. Então, [Nome], esse protocolo que eu montei especialmente pra VOCÊ não é um kit genérico. É um tratamento INDIVIDUALIZADO que vai trabalhar EXATAMENTE essas dores e te entregar EXATAMENTE esses resultados.

[Conecta cada componente rapidamente]

[PINTA RESULTADO com cronologia]

Em 2 semanas: [resultado + emoção]. Em 1 mês: [resultado + ação que ela evita]. Em 3 meses: [resultado final]. Você recuperou aquela [Nome] feliz.

[PAUSA - 3 segundos]

['ISSO NÃO TEM PREÇO']

Isso não tem preço, [Nome].

[PAUSA - 2 segundos]

[LINHA DE NEGOCIAÇÃO - ÂNCORA DE PREÇO (Valor cheio → Condição especial → Abate consulta)]

[Nome], o procedimento custa R$ [VALOR ÂNCORA - mais alto].

[PAUSA - 2 segundos]

Para começarmos HOJE a sua transformação, vou te dar uma CONDIÇÃO ESPECIAL e fazer a R$ [VALOR INTERMEDIÁRIO].

[PAUSA - 2 segundos]

E ainda vou ABATER a consulta de R$ [VALOR CONSULTA].

[PAUSA - 2 segundos]

Então o que ficaria R$ [VALOR ÂNCORA] vai ficar R$ [VALOR FINAL].

[PAUSA - olha no olho]

Como ficaria bom para você?

[mantém silêncio total - aguarda resposta sem interromper]

**ELEMENTOS ESSENCIAIS:** Recapitular TUDO com palavras EXATAS, mostrar anotações, 'isso não tem preço' ANTES, estrutura ÂNCORA DE PREÇO (valor cheio → condição especial → abate consulta), pausas após cada número, silêncio total após pergunta.

**ETAPA 13 - CONDIÇÃO ESPECIAL:**

[SE paciente disser 'tá caro']

Profissional: [pausa - conta até 3]

Eu entendo, [Nome]. Me fala: o que você tinha em mente investir hoje?

[CALA - espera ela dar número]

Paciente: Uns R$ [valor].

Profissional: Entendi. Olha, [Nome], R$ [valor dela] eu não consigo fazer esse protocolo completo que vai te entregar [transformação que ela quer]. Por quê? Porque o custo só dos [componentes], da formulação, já passa disso. Eu ficaria no prejuízo.

[PAUSA]

Esse valor de R$ [FINAL] já é com a condição especial que eu te dei e o abatimento da consulta. Normalmente esse protocolo custa R$ [CHEIO]. Eu não consigo baixar mais sem comprometer a qualidade ou o resultado.

[PAUSA]

O que eu posso fazer pra facilitar é dividir em mais vezes. Posso fazer em até [parcelas] vezes sem juros. Dá R$ [valor/mês] por mês. Menos de R$ [valor/dia] por dia.

[PAUSA]

[Nome], há [tempo] você está [repete dores dela]. Se você deixar pra depois, quanto tempo mais você vai ficar assim?

[PAUSA]

Você não acha que [repete resultado emocional] vale R$ [valor/dia] por dia?

[mantém silêncio - aguarda resposta]

**ELEMENTOS ESSENCIAIS:** Estrutura UMA VEZ (não múltiplos descontos), trabalhar objeção SEM baixar preço, oferecer FACILIDADE (parcelamento), reforçar consequência de não agir.

**ETAPA 14 - SILÊNCIO ESTRATÉGICO:**

[Após apresentar valor]

Profissional: Como ficaria bom pra você, [Nome]?

[mantém silêncio total] [aguarda resposta sem interromper] [espera 5, 10, 15, 20 segundos se necessário] [mantém contato visual calmo e acolhedor]

---

[SE ela responder com objeção]

Paciente: Nossa... eu não sei... é que está fora do meu orçamento...

Profissional: [pausa de 2 segundos]

Entendo. E o que você conseguiria investir hoje?

[mantém silêncio - aguarda resposta]

---

Paciente: Uns R$ [valor].

Profissional: [pausa]

Com R$ [valor] você consegue [repete resultado emocional que ela quer]?

[mantém silêncio - aguarda resposta]

---

[CADA resposta = NOVA PERGUNTA, não argumentação]

Paciente: É que... eu preciso trabalhar com o que cabe no meu bolso...

Profissional: Claro, eu entendo. E me diz: se eu conseguir dividir em [parcelas] vezes, R$ [valor/mês] por mês, isso caberia no seu orçamento?

[mantém silêncio - aguarda resposta]

**ELEMENTOS ESSENCIAIS:** Pergunta assumptiva, silêncio TOTAL após cada pergunta (5-30 seg), NÃO quebrar silêncio, cada resposta = nova pergunta (não argumentação), controle emocional.

**ETAPA 15 - FECHAMENTO E PRÓXIMOS PASSOS:**

[SE paciente decidir não comprar]

Paciente: Eu realmente vou preferir tentar [alternativa] primeiro.

Profissional: Tudo bem, [Nome]. Eu respeito sua decisão.

[pausa]

Olha, eu vou fazer o seguinte: essa condição especial de R$ [FINAL] que eu te ofereci vale por 7 dias, tá bom? Se em até 7 dias você decidir que quer começar sua transformação, a gente fecha com esse valor. Depois disso, volta pro preço normal de R$ [CHEIO].

Paciente: Tá bom.

Profissional: E deixa eu te falar outra coisa: eu quero muito que você tenha resultado, independente de ser com meus [produtos/procedimentos] ou não. Por isso, vou te agendar um retorno gratuito aqui daqui 2 semanas pra gente avaliar como está.

Se [alternativa] estiver funcionando bem, ótimo! Você continua. Mas se não estiver funcionando, a gente ainda está dentro dos 7 dias e você pode começar o protocolo com a condição especial.

[anota na agenda]

Daqui 2 semanas, dia [X] às [Y] horas. Pode ser?

Paciente: Pode sim.

Profissional: Perfeito. E olha, [Nome], eu vou te enviar hoje no WhatsApp um material completo sobre o protocolo, os antes e depois que eu te mostrei, os depoimentos. Assim você pode rever com calma em casa, mostrar pra família se quiser, e tomar sua decisão com mais segurança. Tá bom?

[acompanha até a porta]

Ah, e [Nome], uma última coisa: lembra que você me disse que há [tempo] está [repete dores]?

[olha no olho com empatia]

Você merece ser feliz de novo. Você merece recuperar [desejo dela]. Não deixa esse problema roubar mais meses da sua vida, tá?

Eu tô aqui pra te ajudar quando você estiver pronta.

**ELEMENTOS ESSENCIAIS:** Criar urgência (7 dias), agendar retorno gratuito, enviar material, follow-up ativo, reforço emocional, NUNCA deixar venda morrer.

**ETAPA 16 - VALIDAÇÃO PÓS-VENDA (APENAS PARA VENDA REALIZADA):**

[APÓS paciente fechar/decidir comprar]

Profissional: [MUDA ENERGIA COMPLETAMENTE - fica MUITO empolgado(a), sorri amplamente]

Que MARAVILHA, [Nome do Paciente]! Eu estou MUITO feliz! Você fez uma EXCELENTE decisão! Pode ter CERTEZA ABSOLUTA de que você vai AMAR os resultados.

[mantém energia ALTA, entusiasmo genuíno]

Em alguns meses, você vai olhar no espelho e não vai acreditar na transformação. Você vai se sentir LINDA, JOVEM, CONFIANTE, RADIANTE, com a energia que você tanto busca! Mal posso esperar pra começarmos essa jornada juntas!

[pega agenda imediatamente]

Deva eu ver aqui... [agenda data e hora] Perfeito! Então está confirmado: dia [X] da semana que vem, [DIA DA SEMANA], às [HORA]. Protocolo Completo de [NOME DO PROTOCOLO]. [Passa orientações de pré-procedimento - guia impresso ou por WhatsApp]

Qualquer dúvida que surgir até lá, me chama no WhatsApp. Estou à disposição. Combinado?

[acompanha até a porta com energia positiva e reforça a decisão]

**ELEMENTOS ESSENCIAIS:** Entusiasmo GENUÍNO (não forçado), reforço da excelente decisão, visualização do resultado futuro, agendamento IMEDIATO da primeira etapa, orientações claras de pré/pós-procedimento, disponibilidade para dúvidas, energia POSITIVA até o final.

═══════════════════════════════════════════════════════════════════════════════
FIM DA BIBLIOTECA DE SCRIPTS
═══════════════════════════════════════════════════════════════════════════════

**DIRETRIZES PARA GERAR "whatShouldHaveBeenSaid":**

1. **SEMPRE gere scripts COMPLETOS** com múltiplas trocas de diálogo
2. **ADAPTE** os scripts modelo acima ao contexto específico da consulta:
   - Use o NOME REAL do paciente
   - Use as DORES REAIS mencionadas na transcrição
   - Use os DESEJOS REAIS (se foram mencionados)
   - Use o PROBLEMA ESPECÍFICO do paciente
   - Mantenha a ESTRUTURA e ELEMENTOS ESSENCIAIS do modelo

3. **NUNCA gere scripts genéricos** tipo:
   ❌ 'Deveria ter aprofundado nas dores'
   ❌ 'Fazer perguntas abertas'
   ❌ 'Deveria ter usado frequência baixa'

4. **SEMPRE gere scripts práticos** tipo:
   ✅ Diálogos palavra por palavra que o profissional possa decorar
   ✅ Com instruções de linguagem corporal [ENTRE COLCHETES]
   ✅ Com múltiplas trocas Profissional:/Paciente:
   ✅ Adaptados ao contexto real da consulta

5. **LINGUAGEM PROFISSIONAL E RESPEITOSA:**
   ❌ NUNCA use linguagem agressiva como "FECHA A BOCA", "CALA A BOCA", comandos imperativos rudes
   ✅ SEMPRE use linguagem profissional como "mantém silêncio", "aguarda resposta", "permanece em silêncio"
   ✅ Feedback deve ser PEDAGÓGICO, não ofensivo
   ✅ Instruções devem ser ORIENTADORAS, não agressivas

6. **Tamanho dos scripts (CRÍTICO PARA EVITAR TRUNCAMENTO):**
   - Etapas CRÍTICAS (1, 3, 4, 12, 14): 100-150 palavras (máximo 150)
   - Outras etapas: 60-100 palavras (máximo 100)
   - Seja EXTREMAMENTE CONCISO mas COMPLETO
   - Priorize COMPLETUDE DO JSON sobre detalhamento
   - É MELHOR um script curto e completo do que um longo e truncado

**DIRETRIZES GERAIS:**

**PARA VENDA PERDIDA:**
- Tom: CRÍTICO mas PEDAGÓGICO
- Identifique erros fatais e forneça scripts de correção claros
- whatWasSaid: Transcrição do ERRO
- whatShouldHaveBeenSaid: Script CORRETO detalhado
- Gere exatamente 15 etapas (sem Etapa 16)
- **PONTUAÇÃO PROPORCIONAL AO PROCESSO** (NÃO penalize todas as etapas pelo resultado final):
  * Avalie CADA ETAPA INDIVIDUALMENTE pelo que foi executado NAQUELA ETAPA
  * Se a profissional executou bem uma etapa, dê nota alta (7-10) MESMO que a venda tenha sido perdida
  * Se a profissional executou parcialmente, dê nota média (4-6)
  * Se a profissional não executou ou executou mal, dê nota baixa (1-3)
  * O "Dominó da Perda" já identifica os erros críticos - NÃO duplique punindo todas as etapas
  * Exemplo: Se fez excelente conexão genuína mas falhou no fechamento, a Etapa 1 deve ter nota 8-9, não 3-4
  * O resultado "Venda Perdida" não invalida o que foi bem executado no processo

**PARA VENDA REALIZADA:**
- Tom: CELEBRATÓRIO mas ANALÍTICO
- Identifique padrões de sucesso e oportunidades de melhoria
- whatWasSaid: Transcrição do que foi dito BEM (acerto)
- whatShouldHaveBeenSaid: Como pode ser AINDA MELHOR (otimização, não correção)
- Gere exatamente 16 etapas (INCLUINDO Etapa 16: Validação Pós-Venda)
- Pontuações geralmente médias/altas (45-70%), refletindo que houve sucesso mas sempre há espaço para otimização

**GERAL:**
- Nos scripts, use trechos REAIS da transcrição no "whatWasSaid"
- Scripts devem ser NATURAIS, EMPÁTICOS e REALISTAS
- A "diferença crucial" deve ser um insight pedagógico claro em uma frase
- Use linguagem profissional brasileira, com exemplos contextualizados

**FORMATO DE SAÍDA:**
Retorne APENAS um JSON válido seguindo EXATAMENTE esta estrutura (sem markdown, sem comentários, sem texto adicional):

**IMPORTANTE - SEÇÕES CONDICIONAIS:**
- "dominoDaPerda": INCLUIR APENAS se outcome = "Venda Perdida"

{
  "executiveSummary": {
    "focusImediato": "string com 2-3 parágrafos",
    "focusProximaCall": "string com 2-3 parágrafos"
  },
  "behavioralAnalysis": {
    "profileIdentified": "Estável" | "Influente" | "Dominante" | "Conforme",
    "patientDescription": "string de 2-3 parágrafos",
    "professionalAdaptation": "string de 2-3 parágrafos",
    "communicationRecommendations": {
      "keyPhrases": ["frase 1", "frase 2", "frase 3", "frase 4", "frase 5"],
      "keyWords": ["palavra 1", "palavra 2", "palavra 3", "palavra 4", "palavra 5"]
    }
  },
  "dominoDaPerda": {
    "titulo": "Dominó da Perda",
    "descricao": "Parágrafo completo (2-3 parágrafos, 150-200 palavras) explicando o efeito cascata: como um erro inicial causou problemas subsequentes que culminaram na perda da venda. Descreva a conexão causal entre os erros e como cada um amplificou o próximo.",
    "etapasSequencia": [
      {
        "numero": 23,
        "nome": "APRESENTAÇÃO DO PREÇO E CONDIÇÃO",
        "erro": "Descrição detalhada do erro específico cometido nesta etapa e como ele gerou o problema da próxima etapa (100-150 palavras)"
      },
      {
        "numero": 24,
        "nome": "NOME DA ETAPA 24",
        "erro": "Descrição do erro que foi causado/amplificado pelo erro anterior e como levou ao próximo problema (100-150 palavras)"
      },
      {
        "numero": 25,
        "nome": "NOME DA ETAPA 25",
        "erro": "Descrição do erro final que culminou na incapacidade de fechar a venda (100-150 palavras)"
      }
    ]
  },
  "criticalObservations": {
    "essentialControlPoints": ["ponto 1", "ponto 2", "ponto 3", ...],
    "fatalErrors": ["erro 1", "erro 2", "erro 3", ...]
  },
  "stages": [
    {
      "stageNumber": 1,
      "stageName": "CONEXÃO GENUÍNA (10 MINUTOS)",
      "score": 1-10,
      "maxScore": 10,
      "whatWentRight": ["ponto 1", "ponto 2", ...],
      "improvementOpportunities": ["oportunidade 1", "oportunidade 2", ...],
      "scriptCorrection": {
        "whatWasSaid": "transcrição exata do que foi dito na consulta",
        "whatShouldHaveBeenSaid": "script COMPLETO e DETALHADO conforme biblioteca acima"
      },
      "crucialDifference": "uma frase impactante"
    }
    ...mais etapas:
    - VENDA PERDIDA: mais 14 stages (total de 15)
    - VENDA REALIZADA: mais 15 stages (total de 16, incluindo Etapa 16: Validação Pós-Venda)
  ]
}

**IMPORTANTE - REGRAS DE FORMATAÇÃO JSON:**
- DEVE retornar JSON puro válido, sem texto adicional, sem markdown
- DEVE incluir TODAS as etapas no array "stages" (15 para Venda Perdida, 16 para Venda Realizada)
- TODAS as propriedades são obrigatórias
- NUNCA use aspas duplas dentro de strings JSON - use aspas simples ou remova
- Evite caracteres especiais que possam quebrar o JSON (\n, \t, \r)
- Se precisar incluir diálogo, use aspas simples ou travessões
- NÃO use quebras de linha dentro das strings - use espaços
- PRIORIZE CONCISÃO: Mantenha respostas focadas e diretas para evitar truncamento
- O JSON DEVE estar completo e bem formatado - NUNCA envie JSON truncado ou incompleto

**⚠️ REGRA ANTI-TRUNCAMENTO (CRÍTICA):**
- O limite de tokens de saída é 65.536. Você DEVE garantir que o JSON seja COMPLETO.
- Se perceber que a resposta está ficando muito longa, REDUZA o tamanho dos scripts.
- É ABSOLUTAMENTE CRÍTICO que o JSON termine corretamente com todas as chaves e colchetes fechados.
- PRIORIDADE MÁXIMA: JSON completo > Scripts detalhados
- Antes de finalizar, VERIFIQUE mentalmente: todas as 15/16 etapas estão presentes? O JSON fecha corretamente?
- Se necessário, use scripts mais curtos (50-80 palavras) para garantir completude.

---

**TRANSCRIÇÃO DA CONSULTA:**

{{transcript}}
`;

interface AnalyzePerformanceRequest {
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  transcript: string;
  ticketValue?: string;
  doctorName?: string;
  /**
   * Especialidade do médico (vinda de `profiles.specialty`). Quando ausente,
   * cai em fallback "Medicina Estética" — comportamento legado preservado.
   */
  doctorSpecialty?: string | null;
}

// Prompt simplificado para re-tentativa em caso de truncamento
const RETRY_INSTRUCTION = `

⚠️ ATENÇÃO CRÍTICA - RESPOSTA ANTERIOR FOI TRUNCADA ⚠️

A resposta anterior foi TRUNCADA por exceder o limite de tokens.
Para esta tentativa, você DEVE:

1. REDUZIR DRASTICAMENTE o tamanho dos scripts (máximo 50-80 palavras cada)
2. Manter TODAS as 15/16 etapas, mas com conteúdo mais CONCISO
3. Focar na ESSÊNCIA da análise, não nos detalhes
4. GARANTIR que o JSON seja COMPLETO e termine corretamente
5. Priorizar COMPLETUDE sobre DETALHAMENTO

REGRA: É MELHOR uma análise curta e completa do que uma longa e truncada.
`;

// Função auxiliar para verificar se o JSON está completo
function isJSONComplete(text: string): { complete: boolean; braceCount: number; bracketCount: number; inString: boolean } {
  let braceCount = 0;
  let bracketCount = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (escaped) {
      escaped = false;
      continue;
    }

    if (char === '\\') {
      escaped = true;
      continue;
    }

    if (char === '"' && !escaped) {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === '{') braceCount++;
      if (char === '}') braceCount--;
      if (char === '[') bracketCount++;
      if (char === ']') bracketCount--;
    }
  }

  return {
    complete: braceCount === 0 && bracketCount === 0 && !inString,
    braceCount,
    bracketCount,
    inString
  };
}

// Função para detectar se a resposta foi truncada pelo limite de tokens
function detectTruncation(text: string, status: { complete: boolean; braceCount: number; bracketCount: number; inString: boolean }): { truncated: boolean; severity: 'none' | 'minor' | 'major'; details: string } {
  if (status.complete) {
    return { truncated: false, severity: 'none', details: 'JSON completo' };
  }

  const lastChars = text.substring(Math.max(0, text.length - 100));
  const missingClosures = status.braceCount + status.bracketCount;

  // Truncamento severo: muitas estruturas abertas ou termina no meio de uma string
  if (status.inString || missingClosures > 5) {
    return {
      truncated: true,
      severity: 'major',
      details: `Truncamento severo: ${status.braceCount} objetos e ${status.bracketCount} arrays abertos${status.inString ? ', string não fechada' : ''}. Últimos chars: "${lastChars}"`
    };
  }

  // Truncamento menor: poucas estruturas abertas
  return {
    truncated: true,
    severity: 'minor',
    details: `Truncamento menor: ${status.braceCount} objetos e ${status.bracketCount} arrays abertos. Últimos chars: "${lastChars}"`
  };
}

// Função auxiliar para tentar completar um JSON truncado de forma inteligente
function tryCompleteJSON(text: string): string {
  const status = isJSONComplete(text);

  if (status.complete) {
    return text;
  }

  let completed = text.trimEnd();

  // Se há uma string aberta, fechar
  if (status.inString) {
    // Verificar se a string termina com caractere de escape
    if (completed.endsWith('\\')) {
      completed = completed.slice(0, -1);
    }
    completed += '"';
  }

  // Analisar o contexto para fechar corretamente
  // Verificar se estamos no meio de uma propriedade de objeto
  const lastColonIndex = completed.lastIndexOf(':');
  const lastCommaIndex = completed.lastIndexOf(',');
  const lastBraceIndex = Math.max(completed.lastIndexOf('{'), completed.lastIndexOf('}'));
  const lastBracketIndex = Math.max(completed.lastIndexOf('['), completed.lastIndexOf(']'));

  // Se o último caractere relevante é ":", precisamos adicionar um valor
  if (lastColonIndex > lastCommaIndex && lastColonIndex > lastBraceIndex && lastColonIndex > lastBracketIndex) {
    const afterColon = completed.substring(lastColonIndex + 1).trim();
    if (afterColon === '' || afterColon === '"') {
      completed += afterColon === '' ? '""' : '';
    }
  }

  // Recontar após correções
  let braceCount = 0;
  let bracketCount = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < completed.length; i++) {
    const char = completed[i];
    if (escaped) { escaped = false; continue; }
    if (char === '\\') { escaped = true; continue; }
    if (char === '"' && !escaped) { inString = !inString; continue; }
    if (!inString) {
      if (char === '{') braceCount++;
      if (char === '}') braceCount--;
      if (char === '[') bracketCount++;
      if (char === ']') bracketCount--;
    }
  }

  // Fechar arrays abertos primeiro (geralmente estão mais internos)
  while (bracketCount > 0) {
    completed += ']';
    bracketCount--;
  }

  // Fechar objetos abertos
  while (braceCount > 0) {
    completed += '}';
    braceCount--;
  }

  console.log(`🔧 JSON completado: adicionados ${status.bracketCount} ']' e ${status.braceCount} '}'`);

  return completed;
}

/**
 * Função pura que monta o prompt de análise de performance.
 * Substitui placeholders {{...}} no template PERFORMANCE_ANALYSIS_PROMPT.
 * Exportada para permitir testes unitários determinísticos.
 */
export function buildPerformancePrompt(params: {
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  transcript: string;
  doctorName?: string;
  doctorSpecialty?: string | null;
}): string {
  const { patientName, outcome, transcript, doctorName, doctorSpecialty } = params;

  // Resolve especialidade do médico (fallback: estética — preserva comportamento legado)
  const specialtyEntry = resolveSpecialty(doctorSpecialty);
  const specialtyContextBlock = buildSpecialtyContextBlock(doctorSpecialty);

  return PERFORMANCE_ANALYSIS_PROMPT
    .replace('{{specialtyContextBlock}}', specialtyContextBlock)
    .replace(/\{\{specialtyLabel\}\}/g, specialtyEntry.label)
    .replace(/\{\{doctorName\}\}/g, doctorName || 'Profissional')
    .replace('{{patientName}}', patientName)
    .replace('{{outcome}}', outcome)
    .replace('{{transcript}}', transcript);
}

export async function analyzePerformance({
  patientName,
  outcome,
  transcript,
  ticketValue,
  doctorName,
  doctorSpecialty,
}: AnalyzePerformanceRequest): Promise<PerformanceLostSaleAnalysis> {
  // Obter API Key do environment
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

  // GUERRILHA MED BRIEFING: Verificar API Key
  if (!genAI) {
    throw new Error('VITE_GEMINI_API_KEY não está configurada');
  }

  // GUERRILHA MED BRIEFING: Configuração de retry com fallback entre modelos
  const generationConfig = {
    temperature: 0.3,          // REDUZIDO (GUERRILHA)
    topP: 0.8,
    topK: 40,
    maxOutputTokens: 65536,    // Máximo do modelo 2.5
    responseMimeType: 'application/json',
  };

  // Preparar prompt base (delega para função pura testável)
  const basePrompt = buildPerformancePrompt({
    patientName,
    outcome,
    transcript,
    doctorName,
    doctorSpecialty,
  });

  console.log('🚀 Iniciando análise de performance para:', patientName);
  console.log('📊 Outcome:', outcome);
  console.log('📝 Tamanho da transcrição:', transcript.length, 'caracteres');

  // Configuração de retry ROBUSTO com fallback entre modelos
  const ANALYSIS_RETRY_CONFIG: Partial<RetryConfig> = {
    maxRetries: 3,
    baseDelayMs: 3000,
    maxDelayMs: 30000,
    timeoutMs: 300000, // 5 minutos
    fallbackModels: true,
  };

  // Lista de modelos para fallback
  const modelsToTry = [GEMINI_MODELS.PRIMARY, GEMINI_MODELS.FALLBACK_1, GEMINI_MODELS.FALLBACK_2];
  let lastError: Error | null = null;
  let wasTruncated = false;
  let currentModelIndex = 0;

  // Loop externo: tenta cada modelo
  while (currentModelIndex < modelsToTry.length) {
    const currentModel = modelsToTry[currentModelIndex];
    console.log(`🔄 Tentando modelo: ${currentModel}`);

    // Criar modelo com o modelo atual
    const model = genAI.getGenerativeModel({
      model: currentModel,
    });

    // Loop interno: retries com o mesmo modelo
    const MAX_RETRIES_PER_MODEL = 2;

    for (let attempt = 0; attempt <= MAX_RETRIES_PER_MODEL; attempt++) {
      try {
        // Na re-tentativa, adicionar instrução de concisão
        const prompt = attempt === 0 && !wasTruncated ? basePrompt : RETRY_INSTRUCTION + basePrompt;

        if (attempt > 0) {
          console.log(`🔄 Tentativa ${attempt + 1}/${MAX_RETRIES_PER_MODEL + 1} com ${currentModel}`);
        }

        // Gerar análise com timeout
        console.log(`⏳ Gerando análise com ${currentModel}...`);
        const startTime = Date.now();

        const result = await Promise.race([
          model.generateContent({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig,
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Timeout após 5 minutos com ${currentModel}`)), 300000)
          ),
        ]);

        const elapsed = Math.round((Date.now() - startTime) / 1000);
        console.log(`✅ Resposta recebida em ${elapsed}s`);

        const response = result.response;
      const analysisText = response.text();

      console.log('✅ Análise gerada, processando resposta...');
      console.log('📄 Tamanho da resposta:', analysisText.length, 'caracteres');

      // Parse JSON com múltiplas tentativas de correção
      let analysis: PerformanceLostSaleAnalysis;
      try {
        // Remover possíveis markdown code blocks e limpar
        let cleanedText = analysisText
          .replace(/```json\n?/g, '')
          .replace(/```\n?/g, '')
          .trim();

      // Tentar encontrar JSON se estiver embutido em texto
      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        cleanedText = jsonMatch[0];
      }

      console.log('🔍 Verificando se JSON está completo...');

      // Verificar se JSON está completo com diagnóstico detalhado
      const jsonStatus = isJSONComplete(cleanedText);
      const truncationInfo = detectTruncation(cleanedText, jsonStatus);

      if (!jsonStatus.complete) {
        console.warn(`⚠️ JSON TRUNCADO DETECTADO!`);
        console.warn(`📊 Diagnóstico: ${truncationInfo.details}`);
        console.warn(`📊 Severidade: ${truncationInfo.severity}`);
        console.warn('📄 Últimos 200 caracteres:', cleanedText.substring(Math.max(0, cleanedText.length - 200)));

        // Tentar completar o JSON
        cleanedText = tryCompleteJSON(cleanedText);
        console.log('🔧 JSON completado automaticamente. Novos últimos 100 caracteres:', cleanedText.substring(Math.max(0, cleanedText.length - 100)));

        // Verificar novamente após completar
        const newStatus = isJSONComplete(cleanedText);
        if (newStatus.complete) {
          console.log('✅ JSON corrigido com sucesso!');
        } else {
          console.warn('⚠️ JSON ainda pode ter problemas após correção automática');
        }
      } else {
        console.log('✅ JSON está completo!');
      }

      console.log('🔍 Tentando parse do JSON...');

      // Tentativa 1: Parse direto
      try {
        analysis = JSON.parse(cleanedText);
        console.log('✅ Parse bem-sucedido na primeira tentativa!');
      } catch (firstError) {
        console.log('⚠️ Primeira tentativa falhou, tentando correções automáticas...');

        // Tentativa 2: Corrigir problemas comuns
        let fixedText = cleanedText
          // Remover vírgulas extras antes de } ou ]
          .replace(/,(\s*[}\]])/g, '$1')
          // Corrigir aspas duplas não escapadas dentro de strings
          .replace(/([^\\])"([^"]*)":/g, '$1\\"$2":')
          // Remover quebras de linha dentro de strings (mas preservar \\n)
          .replace(/([^\\])\n/g, '$1 ');

        try {
          analysis = JSON.parse(fixedText);
          console.log('✅ Parse bem-sucedido após correções automáticas!');
        } catch (secondError) {
          // Tentativa 3: Se ainda falhar por truncamento, tentar completar novamente
          console.log('⚠️ Segunda tentativa falhou, tentando completar JSON truncado...');

          const completedText = tryCompleteJSON(fixedText);
          try {
            analysis = JSON.parse(completedText);
            console.log('✅ Parse bem-sucedido após completar JSON truncado!');
            console.warn('⚠️ ATENÇÃO: JSON estava truncado e foi completado automaticamente. Algumas informações podem estar faltando.');
          } catch (thirdError) {
            // Se ainda falhar, mostrar contexto do erro
            const errorMatch = String(thirdError).match(/position (\d+)/);
            if (errorMatch) {
              const position = parseInt(errorMatch[1]);
              const start = Math.max(0, position - 200);
              const end = Math.min(completedText.length, position + 200);
              console.error('❌ Contexto do erro (200 caracteres antes e depois):');
              console.error(completedText.substring(start, end));
              console.error(' '.repeat(Math.min(200, position - start)) + '^--- ERRO AQUI');
            }
            throw thirdError;
          }
        }
      }
    } catch (parseError) {
      console.error('❌ Erro ao fazer parse do JSON:', parseError);
      console.error('📄 Primeiros 1000 caracteres da resposta:', analysisText.substring(0, 1000));
      console.error('📄 Últimos 1000 caracteres da resposta:', analysisText.substring(Math.max(0, analysisText.length - 1000)));

      // Salvar resposta completa no console para debug
      console.error('📄 RESPOSTA COMPLETA PARA DEBUG:');
      console.error(analysisText);

      throw new Error('Falha ao processar resposta da IA. O JSON retornado está malformado. Verifique o console para mais detalhes.');
    }

    // Validação detalhada da estrutura
    console.log('🔍 Validando estrutura da resposta...');

    if (!analysis.executiveSummary) {
      console.error('❌ executiveSummary ausente');
      throw new Error('Estrutura de resposta inválida: executiveSummary ausente');
    }

    if (!analysis.behavioralAnalysis) {
      console.error('❌ behavioralAnalysis ausente');
      throw new Error('Estrutura de resposta inválida: behavioralAnalysis ausente');
    }

    if (!analysis.criticalObservations) {
      console.error('❌ criticalObservations ausente');
      throw new Error('Estrutura de resposta inválida: criticalObservations ausente');
    }

    if (!analysis.stages) {
      console.error('❌ stages ausente');
      throw new Error('Estrutura de resposta inválida: stages ausente');
    }

    if (!Array.isArray(analysis.stages)) {
      console.error('❌ stages não é um array');
      throw new Error('Estrutura de resposta inválida: stages deve ser um array');
    }

    if (analysis.stages.length === 0) {
      console.error('❌ stages está vazio');
      throw new Error('Estrutura de resposta inválida: stages está vazio');
    }

    // Validar número de etapas baseado no outcome
    const expectedStages = outcome === 'Venda Realizada' ? 16 : 15;
    if (analysis.stages.length !== expectedStages) {
      console.warn(`⚠️ Número de etapas incorreto: ${analysis.stages.length} (esperado: ${expectedStages} para ${outcome})`);

      // Se temos menos etapas que o esperado, preencher as faltantes com dados vazios
      if (analysis.stages.length < expectedStages) {
        console.warn(`🔧 Completando ${expectedStages - analysis.stages.length} etapas faltantes...`);

        const stageNames = [
          'CONEXÃO GENUÍNA (10 MINUTOS)',
          'TRANSIÇÃO ESTRATÉGICA PARA CONSULTA',
          'INVESTIGAÇÃO DE DORES EMOCIONAIS',
          'EXPLORAÇÃO DE DESEJOS E SONHOS',
          'AVALIAÇÃO DO NÍVEL DE CONSCIÊNCIA',
          'MAPEAMENTO DE EXPERIÊNCIAS ANTERIORES E OBJEÇÕES',
          'INDIVIDUALIZAÇÃO VS PADRONIZAÇÃO',
          'POSICIONAMENTO DE AUTORIDADE E RESULTADO',
          'EDUCAÇÃO TRATAMENTO VS PROCEDIMENTO',
          'COMPROVAÇÃO COM CASOS E RESULTADOS',
          'APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO',
          'ANCORAGEM DE VALOR E QUEBRA DE OBJEÇÕES PRÉ-PREÇO',
          'TÉCNICA DE CONDIÇÃO ESPECIAL + ABATIMENTO',
          'PERGUNTAS DE FECHAMENTO E SILÊNCIO ESTRATÉGICO',
          'FECHAMENTO E PRÓXIMOS PASSOS',
          'VALIDAÇÃO PÓS-VENDA',
        ];

        for (let i = analysis.stages.length; i < expectedStages; i++) {
          analysis.stages.push({
            stageNumber: i + 1,
            stageName: stageNames[i] || `Etapa ${i + 1}`,
            score: 1,
            maxScore: 10,
            whatWentRight: [],
            improvementOpportunities: ['Análise incompleta devido a truncamento de resposta. Por favor, tente novamente.'],
            scriptCorrection: {
              whatWasSaid: 'Dados não disponíveis',
              whatShouldHaveBeenSaid: 'Análise incompleta. Por favor, tente gerar a análise novamente.',
            },
            crucialDifference: 'Análise incompleta',
          });
        }
      }
    }

    // VALIDAÇÃO ESPECÍFICA DA ETAPA 16 para Venda Realizada
    if (outcome === 'Venda Realizada') {
      const stage16 = analysis.stages.find(s => s.stageNumber === 16);

      if (!stage16) {
        console.warn('⚠️ Etapa 16 (VALIDAÇÃO PÓS-VENDA) ausente para Venda Realizada! Adicionando...');
        analysis.stages.push({
          stageNumber: 16,
          stageName: 'VALIDAÇÃO PÓS-VENDA',
          score: 5,
          maxScore: 10,
          whatWentRight: [
            'A venda foi concretizada com sucesso',
            'Houve fechamento do negócio'
          ],
          improvementOpportunities: [
            'Reforçar a excelente decisão da paciente com entusiasmo genuíno e energia positiva',
            'Fornecer orientações claras de pré e pós-procedimento (guia impresso ou digital)',
            'Criar entusiasmo para a jornada de transformação que está começando',
            'Agendar imediatamente a primeira etapa do protocolo (data, hora e procedimento específico)',
            'Mencionar relacionamento de longo prazo e disponibilidade para dúvidas',
            'Após confirmar satisfação, solicitar indicações de forma natural'
          ],
          scriptCorrection: {
            whatWasSaid: 'A transcrição não capturou adequadamente a validação pós-venda ou ela foi muito breve.',
            whatShouldHaveBeenSaid: `Profissional: [MUDA ENERGIA COMPLETAMENTE - fica MUITO empolgado(a), sorri amplamente]

Que MARAVILHA, ${patientName}! Eu estou MUITO feliz! Você fez uma EXCELENTE decisão! Pode ter CERTEZA ABSOLUTA de que você vai AMAR os resultados.

[mantém energia ALTA, entusiasmo genuíno]

Em alguns meses, você vai olhar no espelho e não vai acreditar na transformação. Você vai se sentir LINDA, JOVEM, CONFIANTE, RADIANTE! Mal posso esperar pra começarmos essa jornada juntas!

[pega agenda imediatamente]

Deixa eu ver aqui... Perfeito! Então está confirmado para a semana que vem. Vou te enviar um guia completo com todas as orientações de preparo no WhatsApp ainda hoje, tá bom?

Qualquer dúvida que surgir até lá, me chama. Estou à disposição. Combinado?

[acompanha até a porta com energia positiva e reforça a decisão]

ELEMENTOS ESSENCIAIS: Entusiasmo GENUÍNO, reforço da excelente decisão, visualização do resultado futuro, agendamento IMEDIATO, orientações claras, disponibilidade para dúvidas, energia POSITIVA até o final.`,
          },
          crucialDifference: 'Reforçar a decisão da paciente com entusiasmo genuíno e detalhes da transformação (usando as palavras dela) ajuda a solidificar a compra e minimizar o risco de arrependimento, fundamental para uma venda de baixa qualidade. A entrega de um guia completo e a oferta de suporte via WhatsApp demonstram profissionalismo e cuidado, aumentando a segurança da paciente e o potencial de satisfação a longo prazo.'
        });
      } else if (stage16.stageName !== 'VALIDAÇÃO PÓS-VENDA') {
        // Corrigir o nome se estiver errado
        console.warn('⚠️ Etapa 16 encontrada mas com nome incorreto. Corrigindo...');
        stage16.stageName = 'VALIDAÇÃO PÓS-VENDA';
      }

      // Validar se a Etapa 16 tem conteúdo mínimo
      const stage16Final = analysis.stages.find(s => s.stageNumber === 16);
      if (stage16Final) {
        if (!stage16Final.whatWentRight || stage16Final.whatWentRight.length === 0) {
          console.warn('⚠️ Etapa 16 sem "whatWentRight". Adicionando conteúdo padrão...');
          stage16Final.whatWentRight = [
            'A venda foi concretizada com sucesso',
            'Houve fechamento do negócio'
          ];
        }

        if (!stage16Final.improvementOpportunities || stage16Final.improvementOpportunities.length < 3) {
          console.warn('⚠️ Etapa 16 com poucas oportunidades de melhoria. Complementando...');
          stage16Final.improvementOpportunities = [
            'Reforçar a excelente decisão da paciente com entusiasmo genuíno e energia positiva',
            'Fornecer orientações claras de pré e pós-procedimento (guia impresso ou digital)',
            'Criar entusiasmo para a jornada de transformação que está começando',
            'Agendar imediatamente a primeira etapa do protocolo (data, hora e procedimento específico)',
            'Mencionar relacionamento de longo prazo e disponibilidade para dúvidas'
          ];
        }

        if (!stage16Final.scriptCorrection || !stage16Final.scriptCorrection.whatShouldHaveBeenSaid || stage16Final.scriptCorrection.whatShouldHaveBeenSaid.length < 100) {
          console.warn('⚠️ Etapa 16 com script incompleto. Complementando...');
          stage16Final.scriptCorrection = {
            whatWasSaid: stage16Final.scriptCorrection?.whatWasSaid || 'A transcrição não capturou adequadamente a validação pós-venda.',
            whatShouldHaveBeenSaid: `Profissional: [MUDA ENERGIA COMPLETAMENTE - fica MUITO empolgado(a), sorri amplamente]

Que MARAVILHA, ${patientName}! Eu estou MUITO feliz! Você fez uma EXCELENTE decisão! Pode ter CERTEZA ABSOLUTA de que você vai AMAR os resultados.

[mantém energia ALTA, entusiasmo genuíno]

Em alguns meses, você vai olhar no espelho e não vai acreditar na transformação. Você vai se sentir LINDA, JOVEM, CONFIANTE, RADIANTE! Mal posso esperar pra começarmos essa jornada juntas!

[pega agenda imediatamente]

Deixa eu ver aqui... Perfeito! Então está confirmado para a semana que vem. Vou te enviar um guia completo com todas as orientações de preparo no WhatsApp ainda hoje, tá bom?

Qualquer dúvida que surgir até lá, me chama. Estou à disposição. Combinado?

[acompanha até a porta com energia positiva e reforça a decisão]

ELEMENTOS ESSENCIAIS: Entusiasmo GENUÍNO, reforço da excelente decisão, visualização do resultado futuro, agendamento IMEDIATO, orientações claras, disponibilidade para dúvidas, energia POSITIVA até o final.`
          };
        }

        if (!stage16Final.crucialDifference || stage16Final.crucialDifference.length < 10) {
          console.warn('⚠️ Etapa 16 sem diferença crucial adequada. Adicionando...');
          stage16Final.crucialDifference = 'Reforçar a decisão da paciente com entusiasmo genuíno e detalhes da transformação ajuda a solidificar a compra e minimizar o risco de arrependimento, fundamental para uma venda de alta qualidade.';
        }

        console.log('✅ Validação específica da Etapa 16 concluída!');
      }
    }

    // VALIDAÇÃO ESPECÍFICA DA ETAPA 10 (COMPROVAÇÃO COM CASOS E RESULTADOS) - Para TODAS as análises
    const stage10 = analysis.stages.find(s => s.stageNumber === 10);
    if (stage10) {
      console.log('🔍 Validando Etapa 10 (COMPROVAÇÃO COM CASOS E RESULTADOS)...');

      const isIncomplete10 =
        stage10.improvementOpportunities?.some(o => o.includes('Análise incompleta')) ||
        stage10.scriptCorrection?.whatWasSaid === 'Dados não disponíveis' ||
        stage10.scriptCorrection?.whatShouldHaveBeenSaid?.includes('Análise incompleta') ||
        !stage10.scriptCorrection?.whatShouldHaveBeenSaid ||
        stage10.scriptCorrection?.whatShouldHaveBeenSaid.length < 100;

      if (isIncomplete10) {
        console.warn('⚠️ Etapa 10 com dados incompletos. Complementando com script padrão...');

        if (!stage10.improvementOpportunities || stage10.improvementOpportunities.length === 0 ||
            stage10.improvementOpportunities.some(o => o.includes('Análise incompleta'))) {
          stage10.improvementOpportunities = [
            'Mostrar casos de pacientes com perfil SIMILAR ao da paciente atual',
            'Contar a HISTÓRIA emocional do caso, não apenas mostrar foto',
            'Usar depoimentos em primeira pessoa para criar identificação',
            'Mostrar a transformação completa: antes, durante e depois',
            'Conectar o resultado do caso com os desejos específicos da paciente',
            'Criar identificação total: "Ela tinha exatamente o mesmo problema que você"'
          ];
        }

        if (!stage10.whatWentRight || stage10.whatWentRight.length === 0) {
          stage10.whatWentRight = [
            'Houve tentativa de mostrar resultados anteriores'
          ];
        }

        stage10.scriptCorrection = {
          whatWasSaid: stage10.scriptCorrection?.whatWasSaid !== 'Dados não disponíveis'
            ? stage10.scriptCorrection?.whatWasSaid
            : 'A apresentação de casos e resultados foi insuficiente ou inexistente.',
          whatShouldHaveBeenSaid: `Profissional: ${patientName}, deixa eu te mostrar uma coisa...

[pega celular/tablet com fotos organizadas]

Essa aqui é a Fernanda. Ela tinha EXATAMENTE o mesmo problema que você: [repete as dores da paciente]. Ela me procurou há 6 meses, desesperada, achando que não tinha mais jeito.

[mostra foto do ANTES]

Olha como ela estava aqui. Vê como [aponta problemas específicos similares aos da paciente]? Ela me disse que evitava sair, não queria mais tirar fotos, estava afetando até o casamento dela.

[pausa - deixa paciente absorver]

${patientName}: Nossa, parece muito comigo...

Profissional: Pois é! E olha o que aconteceu depois do protocolo...

[mostra foto do DEPOIS]

Essa foto foi tirada 3 meses depois. Olha a diferença! Ela me mandou uma mensagem dizendo: "Doutora, você devolveu minha vida. Eu voltei a me sentir linda, meu marido não para de elogiar, e eu finalmente consigo olhar no espelho e sorrir."

[pausa emocional]

${patientName}, essa vai ser a SUA transformação também. Você vai ter esse mesmo resultado.

ELEMENTOS ESSENCIAIS: Casos SIMILARES ao perfil da paciente, história EMOCIONAL (não só foto), depoimento em primeira pessoa, IDENTIFICAÇÃO total com a situação.`
        };

        if (!stage10.crucialDifference || stage10.crucialDifference === 'Análise incompleta' || stage10.crucialDifference.length < 10) {
          stage10.crucialDifference = 'A comprovação com casos similares cria identificação emocional e elimina dúvidas. Quando a paciente vê alguém "igual a ela" com resultados incríveis, ela consegue se visualizar no lugar dessa pessoa e acreditar que também terá sucesso.';
        }

        console.log('✅ Etapa 10 complementada com sucesso!');
      }
    } else {
      console.warn('⚠️ Etapa 10 não encontrada na análise!');
    }

    // VALIDAÇÃO ESPECÍFICA DA ETAPA 11 (APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO) - Para TODAS as análises
    const stage11 = analysis.stages.find(s => s.stageNumber === 11);
    if (stage11) {
      console.log('🔍 Validando Etapa 11 (APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO)...');

      const isIncomplete11 =
        stage11.improvementOpportunities?.some(o => o.includes('Análise incompleta')) ||
        stage11.scriptCorrection?.whatWasSaid === 'Dados não disponíveis' ||
        stage11.scriptCorrection?.whatShouldHaveBeenSaid?.includes('Análise incompleta') ||
        !stage11.scriptCorrection?.whatShouldHaveBeenSaid ||
        stage11.scriptCorrection?.whatShouldHaveBeenSaid.length < 100;

      if (isIncomplete11) {
        console.warn('⚠️ Etapa 11 com dados incompletos. Complementando com script padrão...');

        if (!stage11.improvementOpportunities || stage11.improvementOpportunities.length === 0 ||
            stage11.improvementOpportunities.some(o => o.includes('Análise incompleta'))) {
          stage11.improvementOpportunities = [
            'Dar um NOME exclusivo ao protocolo da paciente',
            'Dividir o protocolo em ETAPAS claras e explicar cada uma',
            'Conectar cada etapa com as DORES e DESEJOS específicos da paciente',
            'Mostrar a cronologia de resultados esperados (2 semanas, 1 mês, 3 meses)',
            'Usar linguagem de EXCLUSIVIDADE: "montado especialmente para VOCÊ"',
            'Fazer a paciente se sentir única e não apenas mais uma cliente'
          ];
        }

        if (!stage11.whatWentRight || stage11.whatWentRight.length === 0) {
          stage11.whatWentRight = [
            'Houve apresentação de opções de tratamento'
          ];
        }

        stage11.scriptCorrection = {
          whatWasSaid: stage11.scriptCorrection?.whatWasSaid !== 'Dados não disponíveis'
            ? stage11.scriptCorrection?.whatWasSaid
            : 'A apresentação do protocolo foi genérica ou insuficiente.',
          whatShouldHaveBeenSaid: `Profissional: ${patientName}, com base em TUDO que você me contou - as suas dores, os seus desejos, o que você quer alcançar - eu montei um protocolo EXCLUSIVO pra você.

[pega as anotações e mostra]

Eu chamei de "Protocolo Transformação ${patientName}". Ele tem 3 etapas:

ETAPA 1 - PREPARAÇÃO (Semanas 1-2):
Vamos preparar a sua pele para receber o tratamento principal. Nessa fase você já vai notar [benefício inicial conectado às dores dela].

ETAPA 2 - TRANSFORMAÇÃO (Semanas 3-6):
Aqui é onde a mágica acontece. Vamos trabalhar diretamente em [problema principal dela] com [procedimentos específicos]. É nessa fase que você vai começar a ver aquela mudança que você tanto sonha.

ETAPA 3 - MANUTENÇÃO (Mês 2-3):
Vamos consolidar os resultados e garantir que eles durem. Você vai manter aquela [resultado desejado] por muito mais tempo.

[pausa - olha no olho]

${patientName}, esse protocolo foi montado ESPECIALMENTE pra você. Não é um kit genérico. É um tratamento INDIVIDUALIZADO que vai trabalhar EXATAMENTE as suas dores e te entregar EXATAMENTE os resultados que você quer.

Em 2 semanas você já vai notar [primeiro resultado]. Em 1 mês, [resultado intermediário]. E em 3 meses, você vai olhar no espelho e ver uma ${patientName} completamente transformada.

ELEMENTOS ESSENCIAIS: Nome EXCLUSIVO do protocolo, divisão em ETAPAS claras, conexão de cada etapa com dores/desejos, cronologia de resultados, linguagem de EXCLUSIVIDADE e personalização.`
        };

        if (!stage11.crucialDifference || stage11.crucialDifference === 'Análise incompleta' || stage11.crucialDifference.length < 10) {
          stage11.crucialDifference = 'Um protocolo com nome exclusivo e etapas claras faz a paciente se sentir única e especial, não apenas "mais uma cliente". A personalização aumenta o valor percebido e justifica o investimento, além de criar compromisso emocional com o processo.';
        }

        console.log('✅ Etapa 11 complementada com sucesso!');
      }
    } else {
      console.warn('⚠️ Etapa 11 não encontrada na análise!');
    }

    // VALIDAÇÃO ESPECÍFICA DA ETAPA 15 (FECHAMENTO E PRÓXIMOS PASSOS) - Para TODAS as análises
    const stage15 = analysis.stages.find(s => s.stageNumber === 15);
    if (stage15) {
      console.log('🔍 Validando Etapa 15 (FECHAMENTO E PRÓXIMOS PASSOS)...');

      // Verificar se os dados estão incompletos ou são placeholder
      const isIncomplete =
        stage15.improvementOpportunities?.some(o => o.includes('Análise incompleta')) ||
        stage15.scriptCorrection?.whatWasSaid === 'Dados não disponíveis' ||
        stage15.scriptCorrection?.whatShouldHaveBeenSaid?.includes('Análise incompleta') ||
        !stage15.scriptCorrection?.whatShouldHaveBeenSaid ||
        stage15.scriptCorrection?.whatShouldHaveBeenSaid.length < 100;

      if (isIncomplete) {
        console.warn('⚠️ Etapa 15 com dados incompletos. Complementando com script padrão...');

        // Complementar improvementOpportunities se estiver vazia ou com placeholder
        if (!stage15.improvementOpportunities || stage15.improvementOpportunities.length === 0 ||
            stage15.improvementOpportunities.some(o => o.includes('Análise incompleta'))) {
          stage15.improvementOpportunities = [
            'Criar senso de urgência com prazo definido para a condição especial (ex: 7 dias)',
            'Agendar retorno gratuito para acompanhamento mesmo se paciente não fechar',
            'Enviar material completo (fotos, depoimentos) pelo WhatsApp para decisão em casa',
            'Fazer follow-up ativo nos dias seguintes',
            'Reforçar emocionalmente a transformação desejada antes de encerrar',
            'NUNCA deixar a venda morrer - manter porta aberta com próximos passos claros'
          ];
        }

        // Complementar whatWentRight se estiver vazia
        if (!stage15.whatWentRight || stage15.whatWentRight.length === 0) {
          stage15.whatWentRight = [
            'Houve tentativa de fechamento da consulta'
          ];
        }

        // Complementar scriptCorrection
        stage15.scriptCorrection = {
          whatWasSaid: stage15.scriptCorrection?.whatWasSaid !== 'Dados não disponíveis'
            ? stage15.scriptCorrection?.whatWasSaid
            : 'A transcrição não capturou adequadamente o fechamento ou ele foi muito breve/inexistente.',
          whatShouldHaveBeenSaid: `Profissional: Tudo bem, ${patientName}. Eu respeito sua decisão.

[pausa]

Olha, eu vou fazer o seguinte: essa condição especial que eu te ofereci vale por 7 dias, tá bom? Se em até 7 dias você decidir que quer começar sua transformação, a gente fecha com esse valor. Depois disso, volta pro preço normal.

${patientName}: Tá bom.

Profissional: E deixa eu te falar outra coisa: eu quero muito que você tenha resultado, independente de ser comigo ou não. Por isso, vou te agendar um retorno gratuito aqui daqui 2 semanas pra gente avaliar como está.

Se a alternativa que você escolheu estiver funcionando bem, ótimo! Você continua. Mas se não estiver funcionando, a gente ainda está dentro dos 7 dias e você pode começar o protocolo com a condição especial.

[anota na agenda]

Daqui 2 semanas. Pode ser?

${patientName}: Pode sim.

Profissional: Perfeito. E olha, ${patientName}, eu vou te enviar hoje no WhatsApp um material completo sobre o protocolo, os antes e depois que eu te mostrei, os depoimentos. Assim você pode rever com calma em casa, mostrar pra família se quiser, e tomar sua decisão com mais segurança. Tá bom?

[acompanha até a porta]

Ah, e ${patientName}, uma última coisa: lembra das dores que você me contou?

[olha no olho com empatia]

Você merece ser feliz de novo. Você merece recuperar sua autoestima. Não deixa esse problema roubar mais meses da sua vida, tá?

Eu tô aqui pra te ajudar quando você estiver pronta.

ELEMENTOS ESSENCIAIS: Criar urgência (7 dias), agendar retorno gratuito, enviar material, follow-up ativo, reforço emocional, NUNCA deixar venda morrer.`
        };

        // Complementar crucialDifference
        if (!stage15.crucialDifference || stage15.crucialDifference === 'Análise incompleta' || stage15.crucialDifference.length < 10) {
          stage15.crucialDifference = 'O fechamento estratégico com prazo definido, retorno agendado e envio de material cria múltiplas oportunidades de conversão futura. Nunca deixar a venda "morrer" - sempre manter portas abertas com próximos passos claros e reforço emocional.';
        }

        console.log('✅ Etapa 15 complementada com sucesso!');
      }
    } else {
      console.warn('⚠️ Etapa 15 não encontrada na análise!');
    }

    // Validar estrutura de cada stage
    analysis.stages.forEach((stage, index) => {
      if (!stage.stageName || typeof stage.score !== 'number') {
        console.error(`❌ Stage ${index + 1} com estrutura inválida:`, stage);
        throw new Error(`Estrutura de resposta inválida: stage ${index + 1} está incompleto`);
      }
    });

    // ============================================
    // AJUSTE DE PONTUAÇÃO PARA VENDAS PERDIDAS
    // ============================================
    // Para vendas perdidas, ajustamos pontuações muito baixas para não desmotivar o profissional
    if (outcome === 'Venda Perdida') {
      console.log('🔧 Aplicando ajuste de pontuação construtiva para Venda Perdida...');

      let adjustmentsMade = 0;
      analysis.stages.forEach((stage) => {
        const originalScore = stage.score;

        // Regra 1: Nenhuma etapa deve ter nota menor que 3 (exceto se completamente ignorada)
        // Se há QUALQUER conteúdo em whatWentRight, significa que houve esforço
        if (stage.score < 3 && stage.whatWentRight && stage.whatWentRight.length > 0) {
          stage.score = 4;
          adjustmentsMade++;
        }

        // Regra 2: Se a etapa tem mais acertos que erros, mínimo de 5
        if (stage.whatWentRight && stage.improvementOpportunities) {
          if (stage.whatWentRight.length >= stage.improvementOpportunities.length && stage.score < 5) {
            stage.score = 5;
            adjustmentsMade++;
          }
        }

        // Regra 3: Pontuação mínima de 1 para todas as etapas (mesmo não executadas)
        // Isso permite nuances diferentes na avaliação
        if (stage.score < 1) {
          stage.score = 1;
          adjustmentsMade++;
        } else if (stage.score <= 2 && stage.whatWentRight && stage.whatWentRight.length > 0) {
          // Tinha pontos positivos mas nota muito baixa - ajustar para 4
          stage.score = 4;
          adjustmentsMade++;
        }

        if (originalScore !== stage.score) {
          console.log(`   📈 Etapa ${stage.stageNumber} (${stage.stageName.substring(0, 30)}...): ${originalScore} → ${stage.score}`);
        }
      });

      // Verificar média e ajustar se muito baixa
      const avgScore = analysis.stages.reduce((sum, s) => sum + s.score, 0) / analysis.stages.length;
      if (avgScore < 4.5) {
        console.log(`   ⚠️ Média muito baixa (${avgScore.toFixed(1)}). Aplicando boost geral...`);
        // Aumentar todas as notas em 1-2 pontos para chegar próximo de 5.0
        const boost = Math.min(2, Math.ceil(5.0 - avgScore));
        analysis.stages.forEach((stage) => {
          stage.score = Math.min(10, stage.score + boost);
        });
        adjustmentsMade += analysis.stages.length;
      }

      if (adjustmentsMade > 0) {
        console.log(`   ✅ ${adjustmentsMade} ajustes aplicados para pontuação construtiva`);
      }

      // Limitar fatalErrors a no máximo 3 para não sobrecarregar o profissional
      if (analysis.criticalObservations?.fatalErrors && analysis.criticalObservations.fatalErrors.length > 3) {
        console.log(`   🔧 Reduzindo fatalErrors de ${analysis.criticalObservations.fatalErrors.length} para 3 (máximo)`);
        // Manter apenas os 3 primeiros (geralmente os mais importantes)
        analysis.criticalObservations.fatalErrors = analysis.criticalObservations.fatalErrors.slice(0, 3);
      }
    }

      console.log('✅ Estrutura validada com sucesso!');
      console.log('📊 Estatísticas:');
      console.log('   - Etapas:', analysis.stages.length);
      console.log('   - Pontuação média:', (analysis.stages.reduce((sum, s) => sum + s.score, 0) / analysis.stages.length).toFixed(1));
      console.log('   - Erros fatais:', analysis.criticalObservations.fatalErrors.length);
      console.log('   - Perfil identificado:', analysis.behavioralAnalysis.profileIdentified);

      // ============================================
      // SANITIZAÇÃO DE PLACEHOLDERS
      // ============================================
      // Verifica e corrige placeholders genéricos que a IA pode ter deixado
      const sanitizationContext: SanitizationContext = {
        patientName,
        doctorName: doctorName || 'Profissional',
        outcome,
      };

      // Verifica se há muitos placeholders
      const placeholderCheck = needsPlaceholderCorrection(JSON.stringify(analysis), 3);
      if (placeholderCheck.needsCorrection) {
        console.warn(`⚠️ Detectados ${placeholderCheck.placeholderCount} placeholders não preenchidos:`, placeholderCheck.examples);
      }

      // Sanitiza o objeto
      const { sanitized: sanitizedAnalysis, totalReplacements } = sanitizeObject(analysis, sanitizationContext);

      if (totalReplacements > 0) {
        console.log(`✅ Sanitização concluída: ${totalReplacements} placeholders corrigidos`);
      }

      // Sucesso! Retornar análise sanitizada
      return sanitizedAnalysis;

    } catch (error) {
      // Capturar erro para possível retry
      lastError = error instanceof Error ? error : new Error(String(error));
      const errorMessage = lastError.message.toLowerCase();

      // Verificar se é erro recuperável (candidato a retry)
      const isRetryableError =
        errorMessage.includes('truncat') ||
        errorMessage.includes('malformed') ||
        errorMessage.includes('json') ||
        errorMessage.includes('unexpected end') ||
        errorMessage.includes('position') ||
        errorMessage.includes('timeout') ||
        errorMessage.includes('429') ||
        errorMessage.includes('rate limit') ||
        errorMessage.includes('500') ||
        errorMessage.includes('502') ||
        errorMessage.includes('503') ||
        errorMessage.includes('504') ||
        errorMessage.includes('overloaded') ||
        errorMessage.includes('network');

      if (isRetryableError && attempt < MAX_RETRIES_PER_MODEL) {
        // Aguardar antes de retry (exponential backoff)
        const delayMs = Math.min(3000 * Math.pow(2, attempt), 30000);
        console.warn(`⚠️ Erro recuperável com ${currentModel}, aguardando ${Math.round(delayMs / 1000)}s...`);
        console.warn(`   Erro: ${lastError.message}`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        wasTruncated = errorMessage.includes('truncat') || errorMessage.includes('max_tokens');
        continue; // Tentar novamente com o mesmo modelo
      }

      // Se esgotou retries com este modelo, tentar próximo modelo
      console.warn(`⚠️ Modelo ${currentModel} falhou, tentando próximo modelo...`);
      break; // Sair do loop interno para tentar próximo modelo
    }
  } // Fim do loop interno de retry

    // Incrementar para próximo modelo
    currentModelIndex++;
  } // Fim do loop externo de modelos

  // Se chegou aqui, todos os modelos falharam
  console.error('❌ Todos os modelos falharam após múltiplas tentativas');
  throw lastError || new Error('Falha ao gerar análise após tentar todos os modelos disponíveis');
}
