// Secretary Closing Service - Geracao de relatorio de Fechamento para Secretaria
// Foco nas Etapas 11-15: Negociacao e Fechamento
// Usa Gemini 2.5 Flash com anti-alucinacao

import { SecretaryClosingReport, SecretaryClosingInput } from './secretary-closing-types';
import { jsonrepair } from 'jsonrepair';
import { withCircuitBreaker, getGeminiCircuitStatus } from './circuit-breaker';
import { genAI, GEMINI_MODELS } from './gemini-config';

// ====================================================
// FUNCOES AUXILIARES
// ====================================================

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

function attemptJsonFix(jsonText: string): string {
  let fixed = jsonText;
  const firstBrace = fixed.indexOf('{');
  const lastBrace = fixed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1) {
    fixed = fixed.substring(firstBrace, lastBrace + 1);
  }
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');
  for (let pass = 0; pass < 5; pass++) {
    fixed = fixed.replace(/}(\s*)\n(\s*){/g, '},\n$2{');
    fixed = fixed.replace(/\](\s*)\n(\s*)\[/g, '],\n$2[');
    fixed = fixed.replace(/"(\s*)\n(\s*)"/g, '",\n$2"');
    fixed = fixed.replace(/}(\s*)\n(\s*)"/g, '},\n$2"');
    fixed = fixed.replace(/"(\s*)\n(\s*){/g, '",\n$2{');
    fixed = fixed.replace(/\](\s*)\n(\s*)"/g, '],\n$2"');
    fixed = fixed.replace(/"(\s*)\n(\s*)\[/g, '",\n$2[');
    fixed = fixed.replace(/}(\s*)\n(\s*)\[/g, '},\n$2[');
    fixed = fixed.replace(/\](\s*)\n(\s*){/g, '],\n$2{');
  }
  fixed = fixed.replace(/,+/g, ',');
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');
  return fixed;
}

// ====================================================
// FUNCAO PRINCIPAL
// ====================================================

export async function generateSecretaryClosing(input: SecretaryClosingInput): Promise<SecretaryClosingReport> {
  try {
    console.log('[SecretaryClosing] ========================================');
    console.log('[SecretaryClosing] Gerando relatorio de fechamento para:', input.patientName);
    console.log('[SecretaryClosing] Transcricao recebida:', input.transcript ? `${input.transcript.length} caracteres` : 'VAZIA!');

    // Verificar circuit breaker
    const circuitStatus = getGeminiCircuitStatus();
    if (!circuitStatus.available) {
      console.error('[SecretaryClosing] Circuit breaker ABERTO:', circuitStatus.message);
      throw new Error(circuitStatus.message);
    }

    if (!input.transcript || input.transcript.trim().length < 50) {
      console.error('[SecretaryClosing] ERRO: Transcricao muito curta ou vazia!');
      throw new Error('A transcricao esta vazia ou muito curta. Faca upload de um arquivo com a transcricao da consulta.');
    }

    if (!genAI) {
      throw new Error('API Key do Gemini nao configurada');
    }

    const model = genAI.getGenerativeModel({
      model: GEMINI_MODELS.PRIMARY,
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: 65536,
        responseMimeType: 'application/json',
        topP: 0.8,
        topK: 40,
      },
    });

    const prompt = buildClosingPrompt(input);

    console.log('[SecretaryClosing] Chamando Gemini API...');

    const result = await withCircuitBreaker(async () => {
      return model.generateContent(prompt);
    });

    const responseText = result.response.text();
    console.log('[SecretaryClosing] Resposta recebida, tamanho:', responseText.length);

    // Extrair JSON da resposta
    let jsonText = responseText;

    const codeBlockMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      jsonText = codeBlockMatch[1].trim();
    } else {
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonText = jsonMatch[0];
      }
    }

    // Aplicar correcoes de JSON
    jsonText = aggressiveCommaFix(jsonText);
    jsonText = attemptJsonFix(jsonText);
    jsonText = aggressiveCommaFix(jsonText);

    try {
      jsonText = jsonrepair(jsonText);
    } catch (repairError: any) {
      console.warn('[SecretaryClosing] jsonrepair falhou:', repairError.message);
    }

    // Parse do JSON
    let reportData: SecretaryClosingReport;
    try {
      reportData = JSON.parse(jsonText);
      console.log('[SecretaryClosing] Parse bem-sucedido!');
    } catch (parseError: any) {
      console.error('[SecretaryClosing] Erro ao fazer parse:', parseError.message);

      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          jsonText = aggressiveCommaFix(jsonText);
          jsonText = attemptJsonFix(jsonText);
          jsonText = jsonrepair(jsonText);
          reportData = JSON.parse(jsonText);
          console.log(`[SecretaryClosing] Parse bem-sucedido na tentativa ${attempt + 1}`);
          break;
        } catch (e) {
          if (attempt === 4) {
            throw new Error('JSON invalido retornado pela IA: ' + parseError.message);
          }
        }
      }
    }

    console.log('[SecretaryClosing] Relatorio de fechamento gerado com sucesso');
    return reportData!;
  } catch (error: any) {
    console.error('[SecretaryClosing] Erro ao gerar relatorio:', error);
    throw new Error(error.message || 'Erro ao gerar relatorio de fechamento');
  }
}

// ====================================================
// CONSTRUCAO DO PROMPT
// ====================================================

function buildClosingPrompt(input: SecretaryClosingInput): string {
  const { patientName, transcript } = input;

  return `Voce e um especialista em vendas consultivas medicas. Analise a transcricao da consulta abaixo e gere um RELATORIO DE FECHAMENTO PARA SECRETARIA focado nas ETAPAS 11-15 da metodologia de vendas consultivas.

DADOS DA CONSULTA:
- Paciente: ${patientName}

TRANSCRICAO DA CONSULTA:
"""
${transcript}
"""

CONTEXTO - METODOLOGIA DE VENDAS (ETAPAS 11-15):

ETAPA 11: CASOS E RESULTADOS
- Comprovar com transformacoes reais (antes/depois)
- Contar historias emocionais dos casos
- Conectar casos com o perfil da paciente
- Usar frequencia alta (empolgacao)

ETAPA 12: ANCORAGEM DE VALOR
- Quebrar objecoes ANTES do preco
- Apresentar valor antes de preco
- Argumento "Barato que sai caro" vs investimento correto
- Conectar protocolo com ROI emocional

ETAPA 13: CONDICAO ESPECIAL
- Valor cheio primeiro (ancoragem)
- Oferecer condicao especial unica
- Abater consulta do total
- Criar urgencia: "hoje vs depois"

ETAPA 14: PERGUNTA DE FECHAMENTO
- "Como ficaria bom para voce?"
- SILENCIAR - quem fala primeiro perde
- Observar linguagem corporal
- Manter controle emocional

ETAPA 15: FECHAMENTO ASSUMPTIVO
- NAO perguntar "quer comprar?"
- Organizar pagamento
- Agendar proxima etapa (30 dias)
- Reforcar: "voce tomou uma decisao inteligente"
- Criar expectativa positiva

INSTRUCOES:
1. Extraia TODAS as informacoes relevantes da transcricao
2. Identifique valores, protocolos e condicoes mencionadas
3. Crie scripts prontos para a secretaria usar
4. Foque em argumentos emocionais, nao tecnicos
5. Se informacao nao estiver clara, use "A definir com medico"

Retorne APENAS o JSON valido abaixo:

{
  "pacienteNome": "${patientName}",
  "protocolo": "extraia o protocolo/tratamento recomendado",
  "dataConsulta": "${new Date().toLocaleDateString('pt-BR')}",
  "resumoExecutivo": {
    "perfilPaciente": "descreva brevemente o perfil emocional",
    "principalDor": "a maior dor emocional identificada",
    "principalDesejo": "o principal desejo/sonho",
    "nivelUrgencia": "Alta",
    "probabilidadeFechamento": "Alta"
  },
  "etapa11_casosResultados": {
    "casosRelevantes": [
      "caso antes/depois relevante 1",
      "caso antes/depois relevante 2"
    ],
    "historiasEmocionais": [
      "historia emocional para contar 1",
      "historia emocional para contar 2"
    ],
    "conexaoComPaciente": "como conectar os casos com o perfil desta paciente"
  },
  "etapa12_ancoragemValor": {
    "valorPercebido": "valor emocional/transformacao que a paciente busca",
    "argumentosROI": [
      "argumento de retorno emocional 1",
      "argumento de retorno emocional 2"
    ],
    "quebraObjecoes": [
      {
        "objecao": "objecao identificada",
        "argumento": "argumento para quebrar"
      }
    ],
    "baratoSaiCaro": "argumento personalizado de barato que sai caro"
  },
  "etapa13_condicaoEspecial": {
    "valorCheio": "R$ valor original",
    "valorComDesconto": "R$ valor com desconto",
    "abatimentoConsulta": "R$ valor da consulta",
    "valorFinal": "R$ valor final",
    "urgencia": "motivo para fechar hoje",
    "condicoes": [
      "condicao especial 1",
      "condicao especial 2"
    ]
  },
  "etapa14_perguntaFechamento": {
    "perguntaPrincipal": "Como ficaria bom para voce?",
    "observacoesLinguagemCorporal": [
      "o que observar 1",
      "o que observar 2"
    ],
    "dicasSilencio": [
      "dica de silencio estrategico 1",
      "dica de silencio estrategico 2"
    ]
  },
  "etapa15_fechamentoAssumptivo": {
    "proximosPassos": [
      "passo 1 para organizar pagamento",
      "passo 2"
    ],
    "agendamentoProximaEtapa": "em 30 dias para proxima etapa do protocolo",
    "frasesReforco": [
      "Voce tomou uma decisao inteligente",
      "Vamos comecar sua transformacao hoje"
    ],
    "expectativaPositiva": "criar expectativa sobre o resultado"
  },
  "scriptFechamento": {
    "abertura": "Script de como iniciar a conversa de fechamento",
    "transicaoParaPreco": "Script de como transicionar para falar de preco",
    "apresentacaoValores": "Script completo para apresentar os valores: valor cheio, desconto, abatimento",
    "respostaObjecoes": [
      {
        "objecao": "Preciso pensar",
        "resposta": "Script de resposta"
      },
      {
        "objecao": "Esta caro",
        "resposta": "Script de resposta"
      }
    ],
    "fechamento": "Script final de fechamento assumptivo"
  },
  "alertas": [
    "ponto de atencao importante 1",
    "ponto de atencao importante 2"
  ],
  "dicasFinais": [
    "dica final para a secretaria 1",
    "dica final para a secretaria 2"
  ]
}`;
}
