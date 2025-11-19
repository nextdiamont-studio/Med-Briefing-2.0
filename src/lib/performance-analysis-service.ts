import { GoogleGenerativeAI } from '@google/generative-ai';
import { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';

const PERFORMANCE_ANALYSIS_PROMPT = `Você é um especialista em análise de consultas estéticas para medicina, com profundo conhecimento em vendas consultivas e perfis comportamentais DISC.

**CONTEXTO:**
- Paciente: {{patientName}}
- Resultado: {{outcome}}
- Transcrição completa da consulta anexada abaixo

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

3. **Observações Críticas:**
   - essentialControlPoints: Lista de pontos essenciais que DEVEM ser seguidos (checklist)
   - fatalErrors: Lista de erros críticos que comprometeram a venda

4. **15 Etapas de Análise Detalhada:**

Cada etapa deve conter:
- stageNumber: número da etapa (1-15)
- stageName: nome da etapa
- score: pontuação de 0 a 10 baseada na performance
- maxScore: sempre 10
- whatWentRight: lista de 2-5 pontos positivos observados (pode ser vazia se nada funcionou)
- improvementOpportunities: lista de 2-5 oportunidades de melhoria específicas
- scriptCorrection:
  * whatWasSaid: transcrição EXATA de um trecho problemático da consulta (se aplicável)
  * whatShouldHaveBeenSaid: script corrigido e otimizado, natural e empático
- crucialDifference: UMA frase impactante explicando a diferença crucial entre o que foi feito e o ideal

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
   - Avaliar: Investigação de experiências com botox, preenchimentos, frustrações, medos

7. **INDIVIDUALIZAÇÃO VS PADRONIZAÇÃO**
   - Objetivo: Deixar claro que o tratamento é único e personalizado
   - Avaliar: Validação pessoal, elogio genuíno, uso de analogias, reforço da individualidade

8. **POSICIONAMENTO DE AUTORIDADE E RESULTADO**
   - Objetivo: Estabelecer credibilidade através de experiência e volume
   - Avaliar: Menção de experiência, técnica, qualidade, volume de pacientes, diferenciação

9. **EDUCAÇÃO TRATAMENTO VS PROCEDIMENTO**
   - Objetivo: Diferenciar tratamento holístico de procedimento isolado
   - Avaliar: Uso de analogias, explicação de "protocolo completo", educação sobre processo

10. **APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO**
    - Objetivo: Apresentar solução customizada com etapas claras e objetivo definido
    - Avaliar: Nomeação do protocolo, divisão em etapas, explicação de cada fase, conexão com desejos

11. **COMPROVAÇÃO COM CASOS E RESULTADOS**
    - Objetivo: Validar através de provas sociais tangíveis (fotos, casos similares)
    - Avaliar: Uso de casos reais, fotos antes/depois, identificação com perfil similar, impacto emocional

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

**DIRETRIZES IMPORTANTES:**

- Para "Venda Perdida": Seja CRÍTICO mas PEDAGÓGICO. Identifique erros fatais e forneça scripts de correção claros.
- Para "Venda Realizada": Seja CELEBRATÓRIO mas ANALÍTICO. Identifique padrões de sucesso e reforce técnicas eficazes.
- Nos scripts de correção, use trechos REAIS da transcrição sempre que possível
- Scripts corrigidos devem ser NATURAIS, EMPÁTICOS e REALISTAS (não robotizados)
- A "diferença crucial" deve ser um insight pedagógico claro em uma frase
- Pontuações devem refletir a realidade: Venda Perdida geralmente terá pontuações baixas em várias etapas
- Use linguagem profissional brasileira, com exemplos contextualizados

**FORMATO DE SAÍDA:**
Retorne APENAS um JSON válido seguindo EXATAMENTE esta estrutura (sem markdown, sem comentários, sem texto adicional):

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
  "criticalObservations": {
    "essentialControlPoints": ["ponto 1", "ponto 2", "ponto 3", ...],
    "fatalErrors": ["erro 1", "erro 2", "erro 3", ...]
  },
  "stages": [
    {
      "stageNumber": 1,
      "stageName": "CONEXÃO GENUÍNA (10 MINUTOS)",
      "score": 0-10,
      "maxScore": 10,
      "whatWentRight": ["ponto 1", "ponto 2", ...],
      "improvementOpportunities": ["oportunidade 1", "oportunidade 2", ...],
      "scriptCorrection": {
        "whatWasSaid": "transcrição exata do que foi dito na consulta",
        "whatShouldHaveBeenSaid": "script corrigido e otimizado"
      },
      "crucialDifference": "uma frase impactante"
    }
    ...mais 14 stages (total de 15)
  ]
}

**IMPORTANTE:**
- DEVE retornar JSON puro, sem texto adicional
- DEVE incluir TODAS as 15 etapas no array "stages"
- TODAS as propriedades são obrigatórias
- Strings vazias são permitidas se não houver conteúdo relevante
- NUNCA use aspas duplas dentro de strings JSON - use aspas simples ou remova
- Evite caracteres especiais que possam quebrar o JSON
- Se precisar incluir diálogo, use aspas simples ou travessões
- NÃO use quebras de linha dentro das strings - use espaços

---

**TRANSCRIÇÃO DA CONSULTA:**

{{transcript}}
`;

interface AnalyzePerformanceRequest {
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  transcript: string;
  ticketValue?: string;
}

export async function analyzePerformance({
  patientName,
  outcome,
  transcript,
  ticketValue,
}: AnalyzePerformanceRequest): Promise<PerformanceLostSaleAnalysis> {
  // Obter API Key do environment
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_GEMINI_API_KEY não está configurada');
  }

  // Inicializar Gemini
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash-exp',
  });

  const generationConfig = {
    temperature: 0.7,
    topP: 0.95,
    topK: 40,
    maxOutputTokens: 32768, // Aumentado para comportar análises maiores
    responseMimeType: 'application/json',
  };

  // Preparar prompt
  const prompt = PERFORMANCE_ANALYSIS_PROMPT
    .replace('{{patientName}}', patientName)
    .replace('{{outcome}}', outcome)
    .replace('{{transcript}}', transcript);

  console.log('🚀 Iniciando análise de performance para:', patientName);
  console.log('📊 Outcome:', outcome);
  console.log('📝 Tamanho da transcrição:', transcript.length, 'caracteres');

  try {
    // Gerar análise
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig,
    });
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
          // Se ainda falhar, mostrar contexto do erro
          const errorMatch = String(secondError).match(/position (\d+)/);
          if (errorMatch) {
            const position = parseInt(errorMatch[1]);
            const start = Math.max(0, position - 200);
            const end = Math.min(cleanedText.length, position + 200);
            console.error('❌ Contexto do erro (200 caracteres antes e depois):');
            console.error(cleanedText.substring(start, end));
            console.error(' '.repeat(Math.min(200, position - start)) + '^--- ERRO AQUI');
          }
          throw secondError;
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

    if (analysis.stages.length !== 15) {
      console.warn(`⚠️ Número de etapas incorreto: ${analysis.stages.length} (esperado: 15)`);
    }

    // Validar estrutura de cada stage
    analysis.stages.forEach((stage, index) => {
      if (!stage.stageName || typeof stage.score !== 'number') {
        console.error(`❌ Stage ${index + 1} com estrutura inválida:`, stage);
        throw new Error(`Estrutura de resposta inválida: stage ${index + 1} está incompleto`);
      }
    });

    console.log('✅ Estrutura validada com sucesso!');
    console.log('📊 Estatísticas:');
    console.log('   - Etapas:', analysis.stages.length);
    console.log('   - Pontuação média:', (analysis.stages.reduce((sum, s) => sum + s.score, 0) / analysis.stages.length).toFixed(1));
    console.log('   - Erros fatais:', analysis.criticalObservations.fatalErrors.length);
    console.log('   - Perfil identificado:', analysis.behavioralAnalysis.profileIdentified);

    return analysis;
  } catch (error) {
    console.error('❌ Erro na análise de performance:', error);
    throw error;
  }
}
