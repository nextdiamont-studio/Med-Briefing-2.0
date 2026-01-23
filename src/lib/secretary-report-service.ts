// Secretary Report Service - Geração de relatório para secretária usando Gemini API
// Relatório focado em fechamento rápido de vendas
// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash + anti-alucinação

import { SecretaryReport, SecretaryReportInput } from './secretary-report-types';
import { jsonrepair } from 'jsonrepair';
import { withCircuitBreaker, getGeminiCircuitStatus } from './circuit-breaker';
import {
  genAI,
  GEMINI_MODELS,
  ANTI_HALLUCINATION_HEADER,
  aggressiveCommaFix,
} from './gemini-config';

// ====================================================
// FUNÇÕES AUXILIARES
// ====================================================

/**
 * Correção agressiva de vírgulas faltantes no JSON
 */
function aggressiveCommaFix(jsonText: string): string {
  let fixed = jsonText;

  // Adicionar vírgulas entre strings adjacentes
  fixed = fixed.replace(/"(\s+)"/g, '", "');

  // Adicionar vírgulas entre objetos adjacentes
  fixed = fixed.replace(/}(\s+){/g, '}, {');

  // Adicionar vírgulas entre arrays adjacentes
  fixed = fixed.replace(/\](\s+)\[/g, '], [');

  // Mistos - string seguida de objeto/array
  fixed = fixed.replace(/"(\s+){/g, '", {');
  fixed = fixed.replace(/"(\s+)\[/g, '", [');

  // Mistos - objeto/array seguidos de string
  fixed = fixed.replace(/}(\s+)"/g, '}, "');
  fixed = fixed.replace(/\](\s+)"/g, '], "');

  // Objeto seguido de array e vice-versa
  fixed = fixed.replace(/}(\s+)\[/g, '}, [');
  fixed = fixed.replace(/\](\s+){/g, '], {');

  // Limpeza: remover vírgulas duplicadas
  fixed = fixed.replace(/,+/g, ',');

  // Limpeza: remover trailing commas
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  return fixed;
}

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

  // Aplicar correções de vírgulas múltiplas vezes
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

  // Limpeza final
  fixed = fixed.replace(/,+/g, ',');
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  return fixed;
}

// ====================================================
// FUNÇÃO PRINCIPAL
// ====================================================

/**
 * Gera um relatório para secretária usando Gemini 2.0 Flash Exp
 */
export async function generateSecretaryReport(input: SecretaryReportInput): Promise<SecretaryReport> {
  try {
    console.log('[SecretaryReport] ========================================');
    console.log('[SecretaryReport] Gerando relatório para:', input.patientName);
    console.log('[SecretaryReport] Protocolo:', input.protocol);
    console.log('[SecretaryReport] Valor:', input.value);
    console.log('[SecretaryReport] Transcrição recebida:', input.transcript ? `${input.transcript.length} caracteres` : 'VAZIA!');

    // Verificar circuit breaker
    const circuitStatus = getGeminiCircuitStatus();
    if (!circuitStatus.available) {
      console.error('[SecretaryReport] Circuit breaker ABERTO:', circuitStatus.message);
      throw new Error(circuitStatus.message);
    }
    console.log('[SecretaryReport] Circuit breaker OK:', circuitStatus.state);

    if (!input.transcript || input.transcript.trim().length < 50) {
      console.error('[SecretaryReport] ERRO: Transcrição muito curta ou vazia!');
      throw new Error('A transcrição está vazia ou muito curta. Faça upload de um arquivo com a transcrição da consulta.');
    }

    console.log('[SecretaryReport] Primeiros 500 chars da transcrição:', input.transcript.substring(0, 500));
    console.log('[SecretaryReport] ========================================');

    // GUERRILHA MED BRIEFING: Verificar API Key
    if (!genAI) {
      throw new Error('API Key do Gemini não configurada');
    }

    // GUERRILHA MED BRIEFING: Modelo atualizado + configuração anti-alucinação
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODELS.PRIMARY, // gemini-2.5-flash (65K output)
      generationConfig: {
        temperature: 0.3,          // REDUZIDO para consistência
        maxOutputTokens: 65536,    // AUMENTADO 4x
        responseMimeType: 'application/json',
        topP: 0.8,
        topK: 40,
      },
    });

    const prompt = buildPrompt(input);

    console.log('[SecretaryReport] Chamando Gemini API...');

    // Usar circuit breaker para proteção
    const result = await withCircuitBreaker(async () => {
      return model.generateContent(prompt);
    });

    const responseText = result.response.text();
    console.log('[SecretaryReport] Resposta recebida do Gemini!');

    console.log('[SecretaryReport] Resposta recebida, tamanho:', responseText.length);

    // Extrair JSON da resposta
    let jsonText = responseText;

    // Tentar extrair JSON de code blocks
    const codeBlockMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) {
      jsonText = codeBlockMatch[1].trim();
    } else {
      // Tentar extrair JSON puro
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        jsonText = jsonMatch[0];
      }
    }

    // Aplicar correções de JSON
    console.log('[SecretaryReport] Aplicando correções de JSON...');
    jsonText = aggressiveCommaFix(jsonText);
    jsonText = attemptJsonFix(jsonText);
    jsonText = aggressiveCommaFix(jsonText);

    // Usar jsonrepair como fallback
    try {
      jsonText = jsonrepair(jsonText);
      console.log('[SecretaryReport] jsonrepair aplicado com sucesso');
    } catch (repairError: any) {
      console.warn('[SecretaryReport] jsonrepair falhou:', repairError.message);
    }

    // Fazer parse do JSON
    let reportData: SecretaryReport;
    try {
      reportData = JSON.parse(jsonText);
      console.log('[SecretaryReport] Parse bem-sucedido!');
    } catch (parseError: any) {
      console.error('[SecretaryReport] Erro ao fazer parse:', parseError.message);

      // Tentar mais correções
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          jsonText = aggressiveCommaFix(jsonText);
          jsonText = attemptJsonFix(jsonText);
          jsonText = jsonrepair(jsonText);
          reportData = JSON.parse(jsonText);
          console.log(`[SecretaryReport] Parse bem-sucedido na tentativa ${attempt + 1}`);
          break;
        } catch (e) {
          if (attempt === 4) {
            throw new Error('JSON inválido retornado pela IA: ' + parseError.message);
          }
        }
      }
    }

    console.log('[SecretaryReport] Relatório gerado com sucesso');
    return reportData!;
  } catch (error: any) {
    console.error('[SecretaryReport] Erro ao gerar relatório:', error);
    throw new Error(error.message || 'Erro ao gerar relatório para secretária');
  }
}

// ====================================================
// CONSTRUÇÃO DO PROMPT
// ====================================================

function buildPrompt(input: SecretaryReportInput): string {
  const { patientName, transcript } = input;

  return `Você é um especialista em vendas consultivas médicas. Analise a transcrição da consulta abaixo e gere um RELATÓRIO PARA SECRETÁRIA focado em fechamento rápido de vendas.

DADOS DA CONSULTA:
- Paciente: ${patientName}

TRANSCRIÇÃO DA CONSULTA:
"""
${transcript}
"""

INSTRUÇÕES:
Analise a transcrição acima e extraia TODAS as informações relevantes para preencher o JSON abaixo.
IMPORTANTE: Extraia o PROTOCOLO/PROCEDIMENTO recomendado e o VALOR mencionados na consulta.

VALORES PERMITIDOS PARA CAMPOS ESPECÍFICOS:
- perfilPaciente.tipo: deve ser um destes valores: "Analítica", "Emocional", "Dominante", "Estável"
- perfilPaciente.tomadorDecisao: deve ser um destes valores: "Ela mesma", "Ele mesmo", "Cônjuge", "Família", "Outro"
- perfilPaciente.urgencia: deve ser um destes valores: "Alta", "Média", "Baixa"
- objecoes.principalPreocupacao.tipo: deve ser um destes valores: "Preço", "Tempo", "Medo", "Precisa consultar", ou outro tipo identificado na consulta

REGRAS:
1. Extraia APENAS informações que estejam na transcrição
2. Para "protocolo": identifique o tratamento/procedimento recomendado pelo médico
3. Para "valor": identifique o valor/preço mencionado (se não houver, use "A definir")
4. Se uma informação não estiver clara, use "Não identificado na consulta"
5. Os argumentos devem ser persuasivos mas éticos
6. Use linguagem simples e direta

Retorne APENAS o JSON válido abaixo, preenchido com os dados extraídos:

{
  "pacienteNome": "${patientName}",
  "protocolo": "extraia o nome do tratamento/protocolo/procedimento recomendado",
  "valor": "extraia o valor mencionado ou use 'A definir'",
  "dorPrincipal": {
    "oQueMaisIncomoda": "extraia a maior dor emocional do paciente",
    "impactoEmocional": "como isso afeta a vida dele"
  },
  "desejoSonho": {
    "oQueElaQuer": "o resultado ideal que o paciente quer",
    "motivacao": "evento ou objetivo que motiva"
  },
  "objecoes": {
    "principalPreocupacao": {
      "tipo": "tipo da objeção",
      "descricao": "descrição breve",
      "comoContornar": "argumento para a secretária usar"
    },
    "objecoesSecundarias": [
      {
        "objecao": "objeção secundária",
        "argumento": "argumento para contornar"
      }
    ]
  },
  "perfilPaciente": {
    "tipo": "Emocional",
    "tomadorDecisao": "Ela mesma",
    "urgencia": "Média",
    "motivoUrgencia": "motivo se urgência alta"
  },
  "estrategiaFechamento": {
    "oQueFoiAceito": [
      "ponto concordado 1",
      "ponto concordado 2"
    ],
    "condicaoEspecial": {
      "valorCheio": "valor original se mencionado",
      "valorDesconto": "valor com desconto se mencionado",
      "detalhes": "condições especiais mencionadas"
    },
    "urgenciaFechamento": "motivo para fechar hoje"
  }
}`;
}
