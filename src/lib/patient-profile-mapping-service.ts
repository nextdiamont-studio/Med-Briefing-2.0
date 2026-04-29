// Serviço de Mapeamento de Perfil do Paciente usando Gemini AI
// Analisa arquivo do paciente e gera mapeamento completo
// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash + anti-alucinação

import { jsonrepair } from 'jsonrepair';
import type {
  PatientProfileMapping,
  AnalyzePatientFileRequest,
  DISCProfile,
} from './patient-profile-mapping-types';
import {
  genAI,
  GEMINI_MODELS,
  GENERATION_CONFIGS,
  ANTI_HALLUCINATION_HEADER,
  parseJSONRobust,
  aggressiveCommaFix,
} from './gemini-config';
import { normalizeDISCProfile } from './disc-normalizer';

export { normalizeDISCProfile } from './disc-normalizer';

// ==================================
// FUNÇÕES AUXILIARES DE JSON
// ==================================

/**
 * Tenta corrigir erros comuns de JSON
 */
function attemptJsonFix(jsonText: string): string {
  let fixed = jsonText;

  // Remover texto antes do primeiro { e depois do último }
  const firstBrace = fixed.indexOf('{');
  const lastBrace = fixed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    fixed = fixed.substring(firstBrace, lastBrace + 1);
  }

  // Remover vírgulas antes de ] ou }
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  // Adicionar vírgulas faltantes entre elementos
  for (let pass = 0; pass < 5; pass++) {
    fixed = fixed.replace(/}(\s*)\n(\s*){/g, '},\n$2{');
    fixed = fixed.replace(/\](\s*)\n(\s*)\[/g, '],\n$2[');
    fixed = fixed.replace(/"(\s*)\n(\s*)"/g, '",\n$2"');
    fixed = fixed.replace(/}(\s*)\n(\s*)"/g, '},\n$2"');
    fixed = fixed.replace(/"(\s*)\n(\s*){/g, '",\n$2{');
  }

  // Remover vírgulas duplicadas
  fixed = fixed.replace(/,+/g, ',');
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  return fixed;
}

/**
 * Correção agressiva de vírgulas
 */
function aggressiveCommaFix(jsonText: string): string {
  let fixed = jsonText;

  fixed = fixed.replace(/"(\s+)"/g, '", "');
  fixed = fixed.replace(/}(\s+){/g, '}, {');
  fixed = fixed.replace(/\](\s+)\[/g, '], [');
  fixed = fixed.replace(/"(\s+){/g, '", {');
  fixed = fixed.replace(/"(\s+)\[/g, '", [');
  fixed = fixed.replace(/}(\s+)"/g, '}, "');
  fixed = fixed.replace(/\](\s+)"/g, '], "');
  fixed = fixed.replace(/}(\s+)\[/g, '}, [');
  fixed = fixed.replace(/\](\s+){/g, '], {');
  fixed = fixed.replace(/,+/g, ',');
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  return fixed;
}

// ==================================
// CONSTRUÇÃO DO PROMPT
// ==================================

function buildPrompt(input: AnalyzePatientFileRequest): string {
  const { patientName, patientAge, fileContent, fileName, fileType, additionalContext } = input;

  // GUERRILHA MED BRIEFING: Header anti-alucinação
  return `${ANTI_HALLUCINATION_HEADER}

Você é um ESPECIALISTA em análise comportamental e preparação de consultas médicas estéticas usando metodologia DISC e SPIN Selling.

Sua missão é analisar o arquivo do paciente e gerar um MAPEAMENTO baseado APENAS nos dados EXPLÍCITOS fornecidos.

REGRA ANTI-ALUCINAÇÃO (CRÍTICA):
- Use APENAS informações que estão EXPLICITAMENTE no arquivo do paciente
- Se um dado NÃO está no arquivo, marque como "DADO_NAO_FORNECIDO"
- NUNCA invente, infira ou deduza informações não presentes
- É MELHOR ter campos vazios do que campos com dados inventados

═══════════════════════════════════════════════════════════════════════════════
📋 DADOS DO PACIENTE
═══════════════════════════════════════════════════════════════════════════════

- Nome: ${patientName}
- Idade: ${patientAge} anos
- Arquivo: ${fileName} (${fileType})
${additionalContext ? `- Contexto Adicional: ${additionalContext}` : ''}

═══════════════════════════════════════════════════════════════════════════════
📄 CONTEÚDO DO ARQUIVO
═══════════════════════════════════════════════════════════════════════════════

${fileContent}

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 1: PERFIL COMPORTAMENTAL (DISC) - OBRIGATÓRIO COMPLETO
═══════════════════════════════════════════════════════════════════════════════

Analise PROFUNDAMENTE o comportamento do paciente baseado no texto:

🔴 DOMINANTE (D): Foco em resultados, direto, impaciente, decisivo
🟡 INFLUENTE (I): Entusiasta, sociável, otimista, expressivo
🟢 ESTÁVEL (S): Paciente, leal, bom ouvinte, evita conflitos
🔵 ANALÍTICO (C): Detalhista, preciso, sistemático, cauteloso

PREENCHA:
- perfilIdentificado: UM perfil predominante (DOMINANTE/INFLUENTE/ESTAVEL/ANALITICO)
- perfilSecundario: Segundo perfil mais forte (opcional)
- scores: Distribua 100 pontos entre as 4 dimensões

⚠️ FORMATO OBRIGATÓRIO E INEGOCIÁVEL DE perfilIdentificado E perfilSecundario:
- DEVE ser EXATAMENTE uma destas 4 strings, nada mais: "DOMINANTE", "INFLUENTE", "ESTAVEL", "ANALITICO"
- SEM acentos (escreva "ANALITICO", NUNCA "ANALÍTICO")
- SEM barras (NUNCA "INFLUENTE/ESTAVEL")
- SEM combinações com underscore ou hífen (NUNCA "INFLUENTE_DOMINANTE", NUNCA "INFLUENTE-ESTAVEL")
- SEM parênteses ou letras avulsas (NUNCA "Influente (I)", NUNCA "INFLUENTE (I)")
- SEM frases descritivas (NUNCA "INFLUENTE com traços de DOMINANTE")
- Se houver perfil misto, escolha UM como perfilIdentificado e o outro como perfilSecundario, SEPARADOS
- Se não houver secundário claro, OMITA o campo perfilSecundario ou retorne null
- Os 4 valores válidos têm no MÁXIMO 9 caracteres — qualquer string maior é INVÁLIDA
- descricao: MÍNIMO 150 palavras descrevendo comportamentos ESPECÍFICOS
- comoSeComunicar: MÍNIMO 120 palavras com estratégias PRÁTICAS
- caracteristicasObservadas: Lista de características do texto
- evidenciasTexto: Trechos que justificam a classificação

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 2: SPIN DO PACIENTE - TODOS OS 4 CAMPOS OBRIGATÓRIOS
═══════════════════════════════════════════════════════════════════════════════

S - SITUAÇÃO (mínimo 100 palavras): Contexto atual do paciente
P - PROBLEMAS (mínimo 4 problemas): Queixas com severidade e impacto
I - IMPLICAÇÕES (mínimo 3 itens): Impactos emocionais
N - NECESSIDADE (mínimo 80 palavras): O que busca e deseja

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 3: PERGUNTAS ESTRATÉGICAS - MÍNIMO 5 PERGUNTAS
═══════════════════════════════════════════════════════════════════════════════

Crie 5-7 PERGUNTAS PODEROSAS personalizadas para ${patientName}.
Inclua: pergunta, objetivo, tipoSPIN (situacao/problema/implicacao/necessidade/compromisso), momento

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 4: CASOS RELACIONADOS - MÍNIMO 3 CASOS
═══════════════════════════════════════════════════════════════════════════════

Crie 3-4 CASOS DE SUCESSO estratégicos relevantes para ${patientName}.
Inclua: titulo, situacaoInicial (60+ palavras), protocoloRealizado, resultadoAlcancado, porqueRelevante (40+ palavras)

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 5: MEDOS E OBJEÇÕES - OBRIGATÓRIO
═══════════════════════════════════════════════════════════════════════════════

MEDOS: 3-5 medos com: medo, baseadoEm, comoTratar
OBJEÇÕES: 3-5 objeções com: objecao, tipo (preco/tempo/medo/confianca/prioridade/outro), probabilidade, respostaSugerida, prevencao

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 6: OPORTUNIDADES DE TRATAMENTO - MÍNIMO 3
═══════════════════════════════════════════════════════════════════════════════

Sugira protocolos com: protocolo, motivacao, prioridade (principal/complementar/futuro), valorEstimado, problemasRelacionados, momentoAbordagem

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 7: RESUMO EXECUTIVO - TODOS OS CAMPOS OBRIGATÓRIOS
═══════════════════════════════════════════════════════════════════════════════

- visaoGeral: Resumo em 2-3 frases
- pontosAtencao: Top 3 pontos críticos
- oportunidades: Top 3 oportunidades
- estrategiaRecomendada: Estratégia em uma frase
- riscoPerca: { nivel: alto/medio/baixo, fatoresPrincipais: [] }
- potencialTicket: { nivel: alto/medio/baixo, estimativa: "R$ X.XXX", fatores: [] }
- palavrasGatilho: 5-8 palavras para usar
- objetivosConsulta: 3-5 objetivos numerados
- errosFatais: 5-8 erros a evitar

═══════════════════════════════════════════════════════════════════════════════
📌 SEÇÃO 8: HISTÓRICO E CONTEXTO
═══════════════════════════════════════════════════════════════════════════════

Extraia do arquivo:
- informacoesPessoais: { profissao, estadoCivil, filhos, estiloVida, hobbies }
- historicoSaude: { procedimentosAnteriores: [], contraindicacoes: [], alergias: [], medicamentosUso: [] }
- experienciasAnteriores: { tentativasResolucao: [], locaisVisitados: [], frustracoes: [] }
- influenciadores: { quemInfluencia: [], contextoSocial: "" }

═══════════════════════════════════════════════════════════════════════════════
REGRAS DE PREENCHIMENTO (ANTI-ALUCINAÇÃO)
═══════════════════════════════════════════════════════════════════════════════

1. Use APENAS dados EXPLÍCITOS do arquivo - NUNCA invente
2. Campos sem dados devem usar "DADO_NAO_FORNECIDO" ou arrays vazios []
3. USE o NOME "${patientName}" nos textos
4. Se uma informação NÃO está explícita, NÃO a invente
5. scoreConfianca deve refletir % de dados que vieram do arquivo (não inferidos)

═══════════════════════════════════════════════════════════════════════════════
📋 FORMATO JSON ESPERADO
═══════════════════════════════════════════════════════════════════════════════

Retorne APENAS JSON válido com esta estrutura:

{
  "patientName": "${patientName}",
  "patientAge": ${patientAge},
  "dataAnalise": "${new Date().toLocaleDateString('pt-BR')}",
  "sourceFile": {
    "name": "${fileName}",
    "type": "${fileType}"
  },
  "perfilComportamental": {
    "perfilIdentificado": "INFLUENTE",
    "perfilSecundario": "ESTAVEL",
    "descricao": "Texto com mínimo 150 palavras...",
    "comoSeComunicar": "Texto com mínimo 120 palavras...",
    "scores": { "dominancia": 15, "influencia": 45, "estabilidade": 30, "conformidade": 10 },
    "caracteristicasObservadas": ["caracteristica1", "caracteristica2", "..."],
    "evidenciasTexto": ["evidencia1", "evidencia2", "..."]
  },
  "spinDoPaciente": {
    "situacao": {
      "descricao": "Texto com mínimo 100 palavras...",
      "profissao": "...",
      "estiloVida": "...",
      "contextoSocial": "...",
      "rotina": "...",
      "fatoresAmbientais": "..."
    },
    "problemasApresentados": [
      { "problema": "...", "severidade": "alta", "duracao": "...", "areaAfetada": "...", "impactoNaVida": "..." }
    ],
    "implicacoesEmocionais": [
      { "implicacao": "...", "intensidade": "alta", "evidencia": "..." }
    ],
    "necessidadeDeSolucao": {
      "descricao": "Texto com mínimo 80 palavras...",
      "resultadoDesejado": "...",
      "prazoEsperado": "...",
      "motivacaoPrincipal": "..."
    }
  },
  "perguntasEstrategicas": [
    { "pergunta": "...", "objetivo": "...", "tipoSPIN": "situacao", "momento": "..." }
  ],
  "casosRelacionados": [
    { "titulo": "...", "situacaoInicial": "...", "protocoloRealizado": "...", "resultadoAlcancado": "...", "porqueRelevante": "...", "investimento": "R$ X.XXX" }
  ],
  "medosEObjecoes": {
    "medosIdentificados": [
      { "medo": "...", "baseadoEm": "...", "comoTratar": "..." }
    ],
    "objecoesProvaveis": [
      { "objecao": "...", "tipo": "preco", "probabilidade": "alta", "respostaSugerida": "...", "prevencao": "..." }
    ]
  },
  "oportunidadesTratamento": [
    { "protocolo": "...", "motivacao": "...", "prioridade": "principal", "valorEstimado": "R$ X.XXX", "problemasRelacionados": ["..."], "momentoAbordagem": "..." }
  ],
  "resumoExecutivo": {
    "visaoGeral": "...",
    "pontosAtencao": ["...", "...", "..."],
    "oportunidades": ["...", "...", "..."],
    "estrategiaRecomendada": "...",
    "riscoPerca": { "nivel": "medio", "fatoresPrincipais": ["...", "..."] },
    "potencialTicket": { "nivel": "alto", "estimativa": "R$ X.XXX", "fatores": ["...", "..."] },
    "palavrasGatilho": ["...", "...", "...", "...", "..."],
    "objetivosConsulta": ["① ...", "② ...", "③ ..."],
    "errosFatais": ["❌ ...", "❌ ...", "❌ ..."]
  },
  "historicoContexto": {
    "informacoesPessoais": { "profissao": "...", "estadoCivil": "...", "filhos": "...", "estiloVida": "...", "hobbies": "..." },
    "historicoSaude": { "procedimentosAnteriores": [], "contraindicacoes": [], "alergias": [], "medicamentosUso": [] },
    "experienciasAnteriores": { "tentativasResolucao": [], "locaisVisitados": [], "frustracoes": [] },
    "influenciadores": { "quemInfluencia": [], "contextoSocial": "..." }
  },
  "metadata": {
    "geradoEm": "${new Date().toISOString()}",
    "arquivoOrigem": "${fileName}",
    "tamanhoTextoExtraido": ${fileContent.length},
    "scoreConfianca": 75,
    "avisos": []
  }
}

⚠️ IMPORTANTE: Retorne APENAS o JSON válido, sem texto adicional antes ou depois.
Certifique-se de que TODOS os arrays têm vírgulas entre elementos.

AGORA ANALISE O ARQUIVO E GERE O MAPEAMENTO COMPLETO:`;
}

// ==================================
// FUNÇÃO PRINCIPAL
// ==================================

/**
 * Gera um mapeamento de perfil completo usando Gemini AI
 */
export async function generatePatientProfileMapping(
  input: AnalyzePatientFileRequest
): Promise<PatientProfileMapping> {
  console.log('[PatientProfileMapping] Gerando mapeamento para:', input.patientName);

  // GUERRILHA MED BRIEFING: Verificar API Key
  if (!genAI) {
    throw new Error('API Key do Gemini não configurada');
  }

  try {
    // GUERRILHA MED BRIEFING: Modelo atualizado + configuração anti-alucinação
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODELS.PRIMARY, // gemini-2.5-flash (65K output)
      generationConfig: {
        temperature: 0.3,          // Baixa para consistência
        maxOutputTokens: 65536,    // Máximo real do modelo 2.5
        responseMimeType: 'application/json',
        topP: 0.8,
        topK: 40,
      },
    });

    const prompt = buildPrompt(input);

    console.log('[PatientProfileMapping] Enviando para Gemini...');
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    console.log('[PatientProfileMapping] Resposta recebida, tamanho:', responseText.length);

    // Extrair JSON da resposta
    let jsonText = responseText;

    // Tentar extrair JSON de code blocks
    const codeBlockMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      jsonText = codeBlockMatch[1].trim();
    } else {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonText = jsonMatch[0];
      }
    }

    // Aplicar correções
    console.log('[PatientProfileMapping] Aplicando correções de JSON...');
    jsonText = aggressiveCommaFix(jsonText);
    jsonText = attemptJsonFix(jsonText);
    jsonText = aggressiveCommaFix(jsonText);

    // Tentar jsonrepair
    try {
      jsonText = jsonrepair(jsonText);
      console.log('[PatientProfileMapping] jsonrepair aplicado com sucesso');
    } catch (repairError: any) {
      console.warn('[PatientProfileMapping] jsonrepair falhou:', repairError.message);
    }

    // Parse do JSON
    let mappingData: PatientProfileMapping;

    try {
      mappingData = JSON.parse(jsonText);
      console.log('[PatientProfileMapping] Parse bem-sucedido!');
    } catch (parseError: any) {
      console.error('[PatientProfileMapping] Erro no parse:', parseError.message);

      // Tentar mais correções
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          jsonText = aggressiveCommaFix(jsonText);
          jsonText = attemptJsonFix(jsonText);
          jsonText = jsonrepair(jsonText);
          mappingData = JSON.parse(jsonText);
          console.log(`[PatientProfileMapping] Parse bem-sucedido na tentativa ${attempt + 1}`);
          break;
        } catch (e) {
          if (attempt === 4) {
            throw new Error(`JSON inválido após múltiplas tentativas: ${parseError.message}`);
          }
        }
      }
    }

    // Validar e completar campos obrigatórios
    mappingData = validateAndCompleteMapping(mappingData!, input);

    // Log detalhado para debug
    console.log('[PatientProfileMapping] Mapeamento gerado com sucesso');
    console.log('[PatientProfileMapping] Estrutura do resultado:');
    console.log('  - perfilComportamental:', !!mappingData.perfilComportamental);
    console.log('  - spinDoPaciente:', !!mappingData.spinDoPaciente);
    console.log('  - perguntasEstrategicas:', Array.isArray(mappingData.perguntasEstrategicas), mappingData.perguntasEstrategicas?.length || 0);
    console.log('  - casosRelacionados:', Array.isArray(mappingData.casosRelacionados), mappingData.casosRelacionados?.length || 0);
    console.log('  - medosEObjecoes:', !!mappingData.medosEObjecoes);
    console.log('  - oportunidadesTratamento:', Array.isArray(mappingData.oportunidadesTratamento), mappingData.oportunidadesTratamento?.length || 0);
    console.log('  - resumoExecutivo:', !!mappingData.resumoExecutivo);

    return mappingData;

  } catch (error: any) {
    console.error('[PatientProfileMapping] Erro ao gerar mapeamento:', error);
    throw new Error(error.message || 'Erro ao gerar mapeamento de perfil');
  }
}

// ==================================
// VALIDAÇÃO E COMPLETAMENTO
// ==================================

/**
 * Garante que um valor é um array
 */
function ensureArray<T>(value: unknown, defaultValue: T[] = []): T[] {
  if (Array.isArray(value)) return value;
  return defaultValue;
}

/**
 * Valida e completa campos obrigatórios do mapeamento
 */
export function validateAndCompleteMapping(
  data: PatientProfileMapping,
  input: AnalyzePatientFileRequest
): PatientProfileMapping {
  const patientName = input.patientName;
  const patientAge = input.patientAge;

  // Garantir dados básicos
  data.patientName = data.patientName || patientName;
  data.patientAge = data.patientAge || patientAge;
  data.dataAnalise = data.dataAnalise || new Date().toLocaleDateString('pt-BR');
  data.sourceFile = data.sourceFile || { name: input.fileName, type: input.fileType };

  // ========== PERFIL COMPORTAMENTAL ==========
  if (!data.perfilComportamental || typeof data.perfilComportamental !== 'object') {
    data.perfilComportamental = {
      perfilIdentificado: 'INFLUENTE',
      descricao: `${patientName} apresenta características comportamentais que serão melhor identificadas durante a consulta presencial. Com base nas informações disponíveis, recomenda-se uma abordagem acolhedora e empática.`,
      comoSeComunicar: `Para se comunicar efetivamente com ${patientName}, é importante demonstrar interesse genuíno, ouvir atentamente e criar um ambiente de confiança.`,
      scores: { dominancia: 25, influencia: 25, estabilidade: 25, conformidade: 25 },
      caracteristicasObservadas: ['A ser identificado na consulta'],
      evidenciasTexto: ['Dados insuficientes para análise detalhada'],
    };
  } else {
    // Garantir sub-campos do perfil
    data.perfilComportamental.perfilIdentificado = normalizeDISCProfile(
      data.perfilComportamental.perfilIdentificado,
      'INFLUENTE'
    );
    const secundarioNormalizado = normalizeDISCProfile(
      data.perfilComportamental.perfilSecundario,
      null
    );
    if (secundarioNormalizado === data.perfilComportamental.perfilIdentificado) {
      data.perfilComportamental.perfilSecundario = undefined;
    } else {
      data.perfilComportamental.perfilSecundario = secundarioNormalizado ?? undefined;
    }
    data.perfilComportamental.descricao = data.perfilComportamental.descricao || `Perfil de ${patientName} a ser detalhado.`;
    data.perfilComportamental.comoSeComunicar = data.perfilComportamental.comoSeComunicar || 'Abordagem empática recomendada.';
    data.perfilComportamental.scores = data.perfilComportamental.scores || { dominancia: 25, influencia: 25, estabilidade: 25, conformidade: 25 };
    data.perfilComportamental.caracteristicasObservadas = ensureArray(data.perfilComportamental.caracteristicasObservadas, ['A identificar']);
    data.perfilComportamental.evidenciasTexto = ensureArray(data.perfilComportamental.evidenciasTexto, ['A identificar']);
  }

  // ========== SPIN DO PACIENTE ==========
  if (!data.spinDoPaciente || typeof data.spinDoPaciente !== 'object') {
    data.spinDoPaciente = {
      situacao: {
        descricao: `${patientName}, ${patientAge} anos, busca atendimento médico estético. Detalhes adicionais serão mapeados na consulta.`,
      },
      problemasApresentados: [
        { problema: 'Queixa estética a ser detalhada', severidade: 'media', areaAfetada: 'Face/Corpo', impactoNaVida: 'Afeta autoestima e confiança' },
        { problema: 'Preocupação com aparência', severidade: 'media', areaAfetada: 'Geral', impactoNaVida: 'Impacto no dia a dia' },
      ],
      implicacoesEmocionais: [
        { implicacao: 'Insegurança com a aparência', intensidade: 'media', evidencia: 'Busca por tratamento estético' },
        { implicacao: 'Desejo de melhoria da autoestima', intensidade: 'alta', evidencia: 'Motivação para consulta' },
      ],
      necessidadeDeSolucao: {
        descricao: `${patientName} busca melhorar sua aparência e autoestima através de tratamentos estéticos seguros e eficazes.`,
        resultadoDesejado: 'Aparência mais jovem e natural',
        prazoEsperado: 'Resultados progressivos',
        motivacaoPrincipal: 'Melhoria da qualidade de vida e autoconfiança',
      },
    };
  } else {
    // Garantir sub-campos do SPIN
    if (!data.spinDoPaciente.situacao || typeof data.spinDoPaciente.situacao !== 'object') {
      data.spinDoPaciente.situacao = {
        descricao: `${patientName}, ${patientAge} anos, busca atendimento estético.`,
      };
    } else {
      data.spinDoPaciente.situacao.descricao = data.spinDoPaciente.situacao.descricao || `Situação de ${patientName} a ser detalhada.`;
    }

    // Garantir problemasApresentados é array com itens válidos
    data.spinDoPaciente.problemasApresentados = ensureArray(data.spinDoPaciente.problemasApresentados, [
      { problema: 'Queixa estética a ser detalhada', severidade: 'media', areaAfetada: 'A definir', impactoNaVida: 'A avaliar' },
    ]);
    // Validar cada problema
    data.spinDoPaciente.problemasApresentados = data.spinDoPaciente.problemasApresentados.map((p: any) => ({
      problema: p?.problema || 'Problema a identificar',
      severidade: p?.severidade || 'media',
      duracao: p?.duracao,
      areaAfetada: p?.areaAfetada || 'A definir',
      impactoNaVida: p?.impactoNaVida || 'A avaliar',
    }));

    // Garantir implicacoesEmocionais
    data.spinDoPaciente.implicacoesEmocionais = ensureArray(data.spinDoPaciente.implicacoesEmocionais, [
      { implicacao: 'Impacto emocional a ser avaliado', intensidade: 'media' },
    ]);
    data.spinDoPaciente.implicacoesEmocionais = data.spinDoPaciente.implicacoesEmocionais.map((i: any) => ({
      implicacao: i?.implicacao || 'Implicação a identificar',
      intensidade: i?.intensidade || 'media',
      evidencia: i?.evidencia,
    }));

    // Garantir necessidadeDeSolucao
    if (!data.spinDoPaciente.necessidadeDeSolucao || typeof data.spinDoPaciente.necessidadeDeSolucao !== 'object') {
      data.spinDoPaciente.necessidadeDeSolucao = {
        descricao: 'Necessidades a serem mapeadas.',
        resultadoDesejado: 'Melhoria estética',
        motivacaoPrincipal: 'Autoestima',
      };
    } else {
      data.spinDoPaciente.necessidadeDeSolucao.descricao = data.spinDoPaciente.necessidadeDeSolucao.descricao || 'A definir';
      data.spinDoPaciente.necessidadeDeSolucao.resultadoDesejado = data.spinDoPaciente.necessidadeDeSolucao.resultadoDesejado || 'A definir';
      data.spinDoPaciente.necessidadeDeSolucao.motivacaoPrincipal = data.spinDoPaciente.necessidadeDeSolucao.motivacaoPrincipal || 'Qualidade de vida';
    }
  }

  // ========== PERGUNTAS ESTRATÉGICAS ==========
  data.perguntasEstrategicas = ensureArray(data.perguntasEstrategicas);
  if (data.perguntasEstrategicas.length < 3) {
    data.perguntasEstrategicas = [
      { pergunta: `${patientName}, o que te motivou a buscar este atendimento hoje?`, objetivo: 'Entender motivação principal', tipoSPIN: 'situacao', momento: 'Início da consulta' },
      { pergunta: 'Há quanto tempo você percebe essa questão estética?', objetivo: 'Mapear histórico do problema', tipoSPIN: 'problema', momento: 'Investigação' },
      { pergunta: 'Como isso tem afetado sua autoestima e confiança no dia a dia?', objetivo: 'Entender impacto emocional', tipoSPIN: 'implicacao', momento: 'Aprofundamento' },
      { pergunta: 'Como você imagina se sentir após resolver essa questão?', objetivo: 'Visualizar resultado desejado', tipoSPIN: 'necessidade', momento: 'Construção de valor' },
      { pergunta: 'O que seria importante para você decidir iniciar o tratamento?', objetivo: 'Identificar critérios de decisão', tipoSPIN: 'compromisso', momento: 'Fechamento' },
      { pergunta: 'Você já tentou outros tratamentos antes? Como foi a experiência?', objetivo: 'Mapear experiências anteriores', tipoSPIN: 'situacao', momento: 'Investigação' },
    ];
  } else {
    // Validar cada pergunta
    data.perguntasEstrategicas = data.perguntasEstrategicas.map((p: any) => ({
      pergunta: p?.pergunta || 'Pergunta a definir',
      objetivo: p?.objetivo || 'Objetivo a definir',
      tipoSPIN: p?.tipoSPIN || 'situacao',
      momento: p?.momento || 'Durante consulta',
    }));
  }

  // ========== CASOS RELACIONADOS ==========
  data.casosRelacionados = ensureArray(data.casosRelacionados);
  if (data.casosRelacionados.length < 2) {
    data.casosRelacionados = [
      {
        titulo: 'Paciente com Perfil Similar - Rejuvenescimento Facial',
        situacaoInicial: `Paciente de ${patientAge - 5} anos buscou tratamento para rejuvenescimento facial. Apresentava queixas similares relacionadas a sinais de envelhecimento e desejo de aparência mais jovem e natural.`,
        protocoloRealizado: 'Protocolo combinado de bioestimuladores e toxina botulínica',
        resultadoAlcancado: 'Melhoria significativa na qualidade da pele e redução de rugas, com resultado natural',
        porqueRelevante: `Caso relevante para ${patientName} por apresentar perfil etário e queixas similares, demonstrando possibilidades de resultado.`,
        investimento: 'R$ 3.500 - R$ 5.000',
      },
      {
        titulo: 'Transformação Completa - Harmonização',
        situacaoInicial: 'Paciente insatisfeita com proporções faciais, buscava equilíbrio e harmonia sem procedimentos invasivos.',
        protocoloRealizado: 'Harmonização facial com ácido hialurônico em pontos estratégicos',
        resultadoAlcancado: 'Face mais harmônica e equilibrada, mantendo naturalidade',
        porqueRelevante: `Demonstra como tratamentos personalizados podem atender diferentes necessidades, aplicável ao caso de ${patientName}.`,
        investimento: 'R$ 4.000 - R$ 8.000',
      },
      {
        titulo: 'Recuperação da Autoestima',
        situacaoInicial: 'Paciente com autoestima abalada por mudanças na aparência relacionadas à idade.',
        protocoloRealizado: 'Tratamento gradual com foco em naturalidade',
        resultadoAlcancado: 'Recuperação da autoconfiança e satisfação com a aparência',
        porqueRelevante: 'Evidencia o impacto positivo dos tratamentos estéticos na qualidade de vida.',
        investimento: 'R$ 2.500 - R$ 4.000',
      },
    ];
  } else {
    // Validar cada caso
    data.casosRelacionados = data.casosRelacionados.map((c: any) => ({
      titulo: c?.titulo || 'Caso de Sucesso',
      situacaoInicial: c?.situacaoInicial || 'Paciente com queixas similares.',
      protocoloRealizado: c?.protocoloRealizado || 'Protocolo personalizado',
      resultadoAlcancado: c?.resultadoAlcancado || 'Resultados satisfatórios',
      porqueRelevante: c?.porqueRelevante || 'Relevante por perfil similar.',
      investimento: c?.investimento,
    }));
  }

  // ========== MEDOS E OBJEÇÕES ==========
  if (!data.medosEObjecoes || typeof data.medosEObjecoes !== 'object') {
    data.medosEObjecoes = {
      medosIdentificados: [],
      objecoesProvaveis: [],
    };
  }

  data.medosEObjecoes.medosIdentificados = ensureArray(data.medosEObjecoes.medosIdentificados);
  if (data.medosEObjecoes.medosIdentificados.length < 2) {
    data.medosEObjecoes.medosIdentificados = [
      { medo: 'Resultado artificial ou exagerado', baseadoEm: 'Preocupação comum em pacientes de primeira vez', comoTratar: 'Mostrar fotos de resultados naturais e explicar a filosofia de tratamento focada em naturalidade' },
      { medo: 'Dor durante o procedimento', baseadoEm: 'Sensibilidade e receio de desconforto', comoTratar: 'Explicar técnicas de anestesia e conforto, mostrar que procedimentos são bem tolerados' },
      { medo: 'Resultados não atenderem expectativas', baseadoEm: 'Investimento emocional e financeiro', comoTratar: 'Alinhar expectativas realistas e mostrar planejamento detalhado do tratamento' },
    ];
  } else {
    data.medosEObjecoes.medosIdentificados = data.medosEObjecoes.medosIdentificados.map((m: any) => ({
      medo: m?.medo || 'Medo a identificar',
      baseadoEm: m?.baseadoEm || 'A identificar',
      comoTratar: m?.comoTratar || 'Abordar com empatia',
    }));
  }

  data.medosEObjecoes.objecoesProvaveis = ensureArray(data.medosEObjecoes.objecoesProvaveis);
  if (data.medosEObjecoes.objecoesProvaveis.length < 2) {
    data.medosEObjecoes.objecoesProvaveis = [
      { objecao: 'Preciso pensar melhor sobre o investimento', tipo: 'preco', probabilidade: 'alta', respostaSugerida: 'Entendo perfeitamente. Posso explicar as opções de parcelamento e como podemos adequar ao seu planejamento?', prevencao: 'Apresentar valor antes do preço, focando nos benefícios' },
      { objecao: 'Vou consultar com minha família primeiro', tipo: 'confianca', probabilidade: 'media', respostaSugerida: 'Claro, é importante ter apoio. Gostaria de agendar um retorno para tirar dúvidas juntos?', prevencao: 'Envolver família no processo desde o início quando possível' },
      { objecao: 'Não tenho tempo para recuperação agora', tipo: 'tempo', probabilidade: 'media', respostaSugerida: 'A maioria dos procedimentos tem recuperação rápida. Podemos planejar para um momento mais conveniente?', prevencao: 'Explicar o tempo real de recuperação de cada procedimento' },
      { objecao: 'Tenho medo de não gostar do resultado', tipo: 'medo', probabilidade: 'media', respostaSugerida: 'Por isso fazemos um planejamento detalhado e trabalhamos de forma gradual. Você acompanha cada etapa.', prevencao: 'Mostrar casos similares e processo de planejamento' },
    ];
  } else {
    data.medosEObjecoes.objecoesProvaveis = data.medosEObjecoes.objecoesProvaveis.map((o: any) => ({
      objecao: o?.objecao || 'Objeção a identificar',
      tipo: o?.tipo || 'outro',
      probabilidade: o?.probabilidade || 'media',
      respostaSugerida: o?.respostaSugerida || 'Resposta a definir',
      prevencao: o?.prevencao,
    }));
  }

  // ========== OPORTUNIDADES DE TRATAMENTO ==========
  data.oportunidadesTratamento = ensureArray(data.oportunidadesTratamento);
  if (data.oportunidadesTratamento.length < 2) {
    data.oportunidadesTratamento = [
      {
        protocolo: 'Avaliação Facial Completa',
        motivacao: `Mapear todas as necessidades estéticas de ${patientName} e criar um plano de tratamento personalizado`,
        prioridade: 'principal',
        valorEstimado: 'Consulta + Planejamento',
        problemasRelacionados: ['Análise facial', 'Definição de prioridades'],
        momentoAbordagem: 'Início da jornada do paciente',
      },
      {
        protocolo: 'Toxina Botulínica',
        motivacao: 'Tratamento de linhas de expressão e prevenção de rugas',
        prioridade: 'principal',
        valorEstimado: 'R$ 1.200 - R$ 2.500',
        problemasRelacionados: ['Rugas dinâmicas', 'Linhas de expressão'],
        momentoAbordagem: 'Após mapeamento das queixas principais',
      },
      {
        protocolo: 'Bioestimuladores de Colágeno',
        motivacao: 'Melhoria da qualidade da pele e sustentação facial',
        prioridade: 'complementar',
        valorEstimado: 'R$ 2.500 - R$ 4.500',
        problemasRelacionados: ['Flacidez', 'Perda de sustentação'],
        momentoAbordagem: 'Como complemento ao tratamento principal',
      },
      {
        protocolo: 'Skincare Profissional',
        motivacao: 'Manutenção dos resultados e saúde da pele',
        prioridade: 'futuro',
        valorEstimado: 'R$ 500 - R$ 1.500',
        problemasRelacionados: ['Manutenção', 'Prevenção'],
        momentoAbordagem: 'Após estabilização dos tratamentos principais',
      },
    ];
  } else {
    data.oportunidadesTratamento = data.oportunidadesTratamento.map((o: any) => ({
      protocolo: o?.protocolo || 'Tratamento a definir',
      motivacao: o?.motivacao || 'Motivação a definir',
      prioridade: o?.prioridade || 'complementar',
      valorEstimado: o?.valorEstimado,
      problemasRelacionados: ensureArray(o?.problemasRelacionados, ['A definir']),
      momentoAbordagem: o?.momentoAbordagem || 'A definir',
    }));
  }

  // ========== RESUMO EXECUTIVO ==========
  if (!data.resumoExecutivo || typeof data.resumoExecutivo !== 'object') {
    data.resumoExecutivo = {
      visaoGeral: `${patientName}, ${patientAge} anos, busca atendimento médico estético. Perfil e necessidades específicas serão detalhados na consulta.`,
      pontosAtencao: ['Mapear expectativas realistas', 'Identificar histórico de tratamentos', 'Avaliar condições de saúde'],
      oportunidades: ['Avaliação completa', 'Protocolo personalizado', 'Programa de manutenção'],
      estrategiaRecomendada: 'Abordagem consultiva com foco nas necessidades do paciente',
      riscoPerca: { nivel: 'medio', fatoresPrincipais: ['A avaliar durante consulta'] },
      potencialTicket: { nivel: 'medio', fatores: ['A avaliar'] },
      palavrasGatilho: ['resultado', 'natural', 'confiança', 'bem-estar', 'qualidade'],
      objetivosConsulta: ['① Criar conexão e confiança', '② Mapear necessidades e expectativas', '③ Apresentar soluções personalizadas'],
      errosFatais: ['❌ Não ouvir atentamente o paciente', '❌ Apresentar preço antes do valor'],
    };
  } else {
    data.resumoExecutivo.visaoGeral = data.resumoExecutivo.visaoGeral || `Análise de ${patientName}.`;
    data.resumoExecutivo.pontosAtencao = ensureArray(data.resumoExecutivo.pontosAtencao, ['A identificar']);
    data.resumoExecutivo.oportunidades = ensureArray(data.resumoExecutivo.oportunidades, ['A identificar']);
    data.resumoExecutivo.estrategiaRecomendada = data.resumoExecutivo.estrategiaRecomendada || 'Abordagem consultiva';
    data.resumoExecutivo.riscoPerca = data.resumoExecutivo.riscoPerca || { nivel: 'medio', fatoresPrincipais: [] };
    data.resumoExecutivo.riscoPerca.fatoresPrincipais = ensureArray(data.resumoExecutivo.riscoPerca.fatoresPrincipais);
    data.resumoExecutivo.potencialTicket = data.resumoExecutivo.potencialTicket || { nivel: 'medio', fatores: [] };
    data.resumoExecutivo.potencialTicket.fatores = ensureArray(data.resumoExecutivo.potencialTicket.fatores);
    data.resumoExecutivo.palavrasGatilho = ensureArray(data.resumoExecutivo.palavrasGatilho, ['resultado', 'natural']);
    data.resumoExecutivo.objetivosConsulta = ensureArray(data.resumoExecutivo.objetivosConsulta, ['Criar conexão']);
    data.resumoExecutivo.errosFatais = ensureArray(data.resumoExecutivo.errosFatais, ['Não ouvir o paciente']);
  }

  // ========== HISTÓRICO E CONTEXTO ==========
  if (!data.historicoContexto || typeof data.historicoContexto !== 'object') {
    data.historicoContexto = {
      informacoesPessoais: {},
      historicoSaude: { procedimentosAnteriores: [], contraindicacoes: [], alergias: [], medicamentosUso: [] },
      experienciasAnteriores: { tentativasResolucao: [], locaisVisitados: [], frustracoes: [] },
      influenciadores: { quemInfluencia: [], contextoSocial: 'A identificar' },
    };
  } else {
    data.historicoContexto.informacoesPessoais = data.historicoContexto.informacoesPessoais || {};
    data.historicoContexto.historicoSaude = data.historicoContexto.historicoSaude || { procedimentosAnteriores: [], contraindicacoes: [], alergias: [], medicamentosUso: [] };
    data.historicoContexto.historicoSaude.procedimentosAnteriores = ensureArray(data.historicoContexto.historicoSaude.procedimentosAnteriores);
    data.historicoContexto.historicoSaude.contraindicacoes = ensureArray(data.historicoContexto.historicoSaude.contraindicacoes);
    data.historicoContexto.historicoSaude.alergias = ensureArray(data.historicoContexto.historicoSaude.alergias);
    data.historicoContexto.historicoSaude.medicamentosUso = ensureArray(data.historicoContexto.historicoSaude.medicamentosUso);
    data.historicoContexto.experienciasAnteriores = data.historicoContexto.experienciasAnteriores || { tentativasResolucao: [], locaisVisitados: [], frustracoes: [] };
    data.historicoContexto.experienciasAnteriores.tentativasResolucao = ensureArray(data.historicoContexto.experienciasAnteriores.tentativasResolucao);
    data.historicoContexto.experienciasAnteriores.locaisVisitados = ensureArray(data.historicoContexto.experienciasAnteriores.locaisVisitados);
    data.historicoContexto.experienciasAnteriores.frustracoes = ensureArray(data.historicoContexto.experienciasAnteriores.frustracoes);
    data.historicoContexto.influenciadores = data.historicoContexto.influenciadores || { quemInfluencia: [], contextoSocial: '' };
    data.historicoContexto.influenciadores.quemInfluencia = ensureArray(data.historicoContexto.influenciadores.quemInfluencia);
  }

  // ========== METADATA ==========
  if (!data.metadata || typeof data.metadata !== 'object') {
    data.metadata = {
      geradoEm: new Date().toISOString(),
      arquivoOrigem: input.fileName,
      tamanhoTextoExtraido: input.fileContent.length,
      scoreConfianca: 50,
      avisos: ['Alguns campos foram preenchidos com valores padrão'],
    };
  } else {
    data.metadata.avisos = ensureArray(data.metadata.avisos);
  }

  console.log('[PatientProfileMapping] Validação completa - todos os campos garantidos');
  return data;
}

// ==================================
// FUNÇÕES AUXILIARES
// ==================================

/**
 * Calcula score de confiança baseado na completude do mapeamento
 */
export function calculateConfidenceScore(mapping: PatientProfileMapping): number {
  let score = 100;
  const deductions: string[] = [];

  // Verificar descrição do perfil
  if (mapping.perfilComportamental.descricao.split(' ').length < 100) {
    score -= 10;
    deductions.push('Descrição do perfil curta');
  }

  // Verificar problemas
  if (mapping.spinDoPaciente.problemasApresentados.length < 3) {
    score -= 15;
    deductions.push('Poucos problemas identificados');
  }

  // Verificar perguntas
  if (mapping.perguntasEstrategicas.length < 5) {
    score -= 10;
    deductions.push('Poucas perguntas estratégicas');
  }

  // Verificar casos
  if (mapping.casosRelacionados.length < 2) {
    score -= 10;
    deductions.push('Poucos casos relacionados');
  }

  // Verificar oportunidades
  if (mapping.oportunidadesTratamento.length < 2) {
    score -= 10;
    deductions.push('Poucas oportunidades identificadas');
  }

  console.log('[PatientProfileMapping] Score calculado:', score, 'Deduções:', deductions);

  return Math.max(0, score);
}
