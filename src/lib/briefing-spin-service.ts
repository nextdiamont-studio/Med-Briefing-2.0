// Briefing SPIN Service - Geração de briefing pré-consulta usando Gemini API
// Baseado EXATAMENTE no modelo das imagens de referência

import { GoogleGenerativeAI } from '@google/generative-ai';
import { BriefingSpin } from './types';

// ====================================================
// CONFIGURAÇÃO
// ====================================================

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  console.error('[BriefingSpin] VITE_GEMINI_API_KEY não configurada');
}

const genAI = new GoogleGenerativeAI(GEMINI_API_KEY || '');

// ====================================================
// TIPOS
// ====================================================

export interface BriefingSpinInput {
  patientName: string;
  patientAge?: number;
  patientConcern: string;
  additionalInfo?: string;
}

// ====================================================
// FUNÇÕES AUXILIARES
// ====================================================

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

  // FASE 1: Limpeza inicial
  // Remover vírgulas antes de ] ou }
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  // FASE 2: Correção linha por linha (mais confiável que regex global)
  const lines = fixed.split('\n');
  const correctedLines: string[] = [];

  for (let i = 0; i < lines.length - 1; i++) {
    let line = lines[i];
    const nextLine = lines[i + 1];

    const currentTrimmed = line.trimEnd();
    const nextTrimmed = nextLine.trim();

    // Verificar se precisa de vírgula entre linhas
    const needsComma =
      // Termina com " e próxima começa com ", {, ou [
      (currentTrimmed.endsWith('"') && !currentTrimmed.endsWith(',"') && !currentTrimmed.endsWith('",') &&
        (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('['))) ||

      // Termina com } e próxima começa com ", {, ou [
      (currentTrimmed.endsWith('}') && !currentTrimmed.endsWith(',}') && !currentTrimmed.endsWith('},') &&
        (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('['))) ||

      // Termina com ] e próxima começa com ", {, ou [
      (currentTrimmed.endsWith(']') && !currentTrimmed.endsWith(',]') && !currentTrimmed.endsWith('],') &&
        (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('['))) ||

      // Termina com número/boolean/null e próxima começa com qualquer valor
      ((currentTrimmed.match(/\d$/) || currentTrimmed.endsWith('true') || currentTrimmed.endsWith('false') || currentTrimmed.endsWith('null')) &&
        !currentTrimmed.endsWith(',') &&
        (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('[')));

    if (needsComma) {
      // Adicionar vírgula mantendo a indentação original
      const trailingSpaces = line.length - currentTrimmed.length;
      line = currentTrimmed + ',' + line.slice(currentTrimmed.length);
    }

    correctedLines.push(line);
  }

  // Adicionar a última linha
  if (lines.length > 0) {
    correctedLines.push(lines[lines.length - 1]);
  }

  fixed = correctedLines.join('\n');

  // FASE 3: Aplicar regex para casos adicionais (backup)
  for (let pass = 0; pass < 3; pass++) {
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

  // FASE 4: Limpeza final
  // Remover vírgulas duplicadas
  fixed = fixed.replace(/,+/g, ',');
  // Remover vírgulas antes de ] ou } novamente
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  return fixed;
}

// ====================================================
// FUNÇÃO PRINCIPAL
// ====================================================

/**
 * Gera um briefing SPIN completo usando Gemini 2.0 Flash Exp
 */
export async function generateBriefingSpin(input: BriefingSpinInput): Promise<BriefingSpin> {
  try {
    console.log('[BriefingSpin] Gerando briefing para:', input.patientName);

    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash-exp',
      generationConfig: {
        temperature: 0.8,
        maxOutputTokens: 100000, // Limite aumentado para 100 mil tokens para análises completas
        responseMimeType: 'application/json', // Força resposta em JSON válido
      },
    });

    const prompt = buildPrompt(input);

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    console.log('[BriefingSpin] Resposta recebida, tamanho:', responseText.length);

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

    console.log('[BriefingSpin] JSON extraído, tamanho:', jsonText.length);

    // Tentar corrigir erros comuns
    console.log('[BriefingSpin] Aplicando correções automáticas...');
    jsonText = attemptJsonFix(jsonText);
    console.log('[BriefingSpin] JSON após correções, tamanho:', jsonText.length);

    // Tentar fazer parse do JSON
    let briefingData: BriefingSpin;
    try {
      console.log('[BriefingSpin] Tentando parse do JSON...');
      briefingData = JSON.parse(jsonText);
      console.log('[BriefingSpin] Parse bem-sucedido na primeira tentativa!');
    } catch (parseError: any) {
      console.error('[BriefingSpin] Erro ao fazer parse do JSON (primeira tentativa):', parseError.message);

      // Tentar identificar o problema específico
      const match = parseError.message.match(/position (\d+)/);
      if (match) {
        const position = parseInt(match[1]);
        const start = Math.max(0, position - 150);
        const end = Math.min(jsonText.length, position + 150);
        console.error('[BriefingSpin] Contexto do erro (posição ' + position + '):');
        console.error(jsonText.substring(start, end));

        // Tentar correção agressiva na região do erro
        try {
          console.log('[BriefingSpin] Tentando correção agressiva...');

          // Pegar contexto ao redor do erro
          const contextStart = Math.max(0, position - 200);
          const contextEnd = Math.min(jsonText.length, position + 200);
          const context = jsonText.substring(contextStart, contextEnd);

          console.log('[BriefingSpin] Contexto completo do erro:');
          console.log(context);

          // Estratégia 1: Adicionar vírgula na posição do erro se for vírgula faltante
          if (parseError.message.includes("Expected ','") || parseError.message.includes('after array element')) {
            const beforeError = jsonText.substring(0, position);
            const afterError = jsonText.substring(position);

            // Tentar várias estratégias de correção
            let fixedRegion = afterError;

            // Procurar pelo próximo elemento após espaços/quebras de linha
            fixedRegion = fixedRegion.replace(/^(\s*)(\n)(\s*)([\[{"])/, ',$1$2$3$4');

            // Se a região ainda começar com espaço/quebra, adicionar vírgula antes
            if (!fixedRegion.startsWith(',') && /^\s/.test(fixedRegion)) {
              fixedRegion = ',' + fixedRegion;
            }

            jsonText = beforeError + fixedRegion;
          }

          // Estratégia 2: Aplicar attemptJsonFix novamente (pode pegar novos padrões)
          jsonText = attemptJsonFix(jsonText);

          console.log('[BriefingSpin] Tentando parse novamente após correção agressiva...');
          briefingData = JSON.parse(jsonText);
          console.log('[BriefingSpin] Parse bem-sucedido após correção agressiva!');
        } catch (secondError: any) {
          console.error('[BriefingSpin] Erro ao fazer parse do JSON (segunda tentativa):', secondError.message);
          console.error('[BriefingSpin] Primeiros 1000 caracteres do JSON:', jsonText.substring(0, 1000));
          console.error('[BriefingSpin] Últimos 1000 caracteres do JSON:', jsonText.substring(Math.max(0, jsonText.length - 1000)));

          // Salvar JSON problemático no sessionStorage para debug
          try {
            sessionStorage.setItem('briefing-spin-error-json', jsonText);
            console.error('[BriefingSpin] JSON completo salvo em sessionStorage com chave "briefing-spin-error-json"');
            console.error('[BriefingSpin] Use: console.log(sessionStorage.getItem("briefing-spin-error-json")) para ver o JSON completo');
          } catch (e) {
            console.error('[BriefingSpin] Não foi possível salvar JSON no sessionStorage');
          }

          throw new Error('JSON inválido retornado pela IA: ' + parseError.message + '. Verifique o console para mais detalhes.');
        }
      } else {
        console.error('[BriefingSpin] Primeiros 500 caracteres do JSON:', jsonText.substring(0, 500));
        console.error('[BriefingSpin] Últimos 500 caracteres do JSON:', jsonText.substring(Math.max(0, jsonText.length - 500)));
        throw new Error('JSON inválido retornado pela IA: ' + parseError.message);
      }
    }

    console.log('[BriefingSpin] Briefing gerado com sucesso');

    return briefingData;
  } catch (error: any) {
    console.error('[BriefingSpin] Erro ao gerar briefing:', error);
    throw new Error(error.message || 'Erro ao gerar briefing SPIN');
  }
}

// ====================================================
// CONSTRUÇÃO DO PROMPT
// ====================================================

function buildPrompt(input: BriefingSpinInput): string {
  const { patientName, patientAge, patientConcern, additionalInfo } = input;

  return `Você é um especialista em briefing pré-consulta para médicos estéticos usando a metodologia SPIN Selling.

**DADOS DO PACIENTE:**
- Nome: ${patientName}
${patientAge ? `- Idade: ${patientAge} anos` : ''}
- Queixa Principal: ${patientConcern}
${additionalInfo ? `- Informações Adicionais: ${additionalInfo}` : ''}

**SUA MISSÃO:**
Gere um briefing pré-consulta COMPLETO com 4 FASES e 15 ETAPAS, seguindo EXATAMENTE a estrutura abaixo.

**ANÁLISE DO PERFIL:**
Primeiro, identifique o perfil comportamental de ${patientName} baseado na queixa:
- **Dominante**: Foco em resultados, quer solução rápida, direto ao ponto
- **Influente**: Emocional, quer se sentir especial, gosta de atenção
- **Estável**: Busca segurança, quer garantias, precisa de tempo
- **Analítico**: Detalhista, quer dados e fatos, precisa de lógica

**ESTRUTURA COMPLETA (15 ETAPAS EM 4 FASES):**

**FASE 1 - CONEXÃO INICIAL (0-10 minutos)**
- Etapa 1: Boas-vindas e Rapport

**FASE 2 - MAPEAMENTO EMOCIONAL (12-30 minutos)**
- Etapa 2: Transição Estratégica para Consulta
- Etapa 3: Investigação de Dores Emocionais
- Etapa 4: Exploração de Desejos e Sonhos
- Etapa 5: Avaliação do Nível de Consciência
- Etapa 6: Mapeamento de Experiências Anteriores e Objeções

**FASE 3 - DIRECIONAMENTO EDUCATIVO (30-50 minutos)**
- Etapa 7: Individualização vs Padronização
- Etapa 8: Posicionamento de Autoridade e Resultado
- Etapa 9: Educação Tratamento vs Procedimento
- Etapa 10: Apresentação do Protocolo Personalizado
- Etapa 11: Comprovação com Casos e Resultados

**FASE 4 - NEGOCIAÇÃO E FECHAMENTO (50-75 minutos)**
- Etapa 12: Ancoragem de Valor
- Etapa 13: Apresentação do Preço e Condição
- Etapa 14: Gestão de Objeções
- Etapa 15: Fechamento Final e Agendamento

**REGRAS CRÍTICAS:**
1. PERSONALIZE tudo com o nome "${patientName}" nos scripts
2. Scripts devem ser PALAVRA-POR-PALAVRA, como se fosse um teleprompter
3. Adapte TUDO ao perfil identificado (tom, abordagem, palavras-chave)
4. Erros fatais devem ser específicos do perfil
5. Checklist de validação deve ter 4-7 itens por etapa
6. Use [pausa de X segundos] e [instruções de postura] nos scripts

**FORMATO JSON ESPERADO:**

{
  "pacienteNome": "${patientName}",
  "perfilComportamental": "Dominante" | "Influente" | "Estável" | "Analítico",
  "fases": [
    {
      "numero": 1,
      "titulo": "CONEXÃO INICIAL",
      "duracaoTotal": "0-10 minutos",
      "etapas": [
        {
          "numero": 1,
          "titulo": "BOAS-VINDAS E RAPPORT",
          "duracao": "5 minutos",
          "tomDeVoz": "Descrição do tom (ex: Acolhedor, caloroso, empático)",
          "objetivo": "Objetivo claro da etapa (50-80 palavras)",
          "dicaImportante": "Dica específica para o perfil comportamental identificado (100-150 palavras)",
          "scriptExato": "Script completo palavra-por-palavra com [pausas] e [instruções]. Deve ter pelo menos 200 palavras e usar o nome ${patientName} múltiplas vezes. Exemplo:\n\nBom dia, ${patientName}! [sorri genuinamente] É um prazer enorme receber você aqui hoje. [pausa de 2 segundos] Me conta, como você está se sentindo? [deixa ela responder, mantém contato visual]. Antes de começarmos...",
          "errosFatais": [
            "Erro fatal específico do perfil 1",
            "Erro fatal específico do perfil 2",
            "Erro fatal específico do perfil 3"
          ],
          "checklistValidacao": [
            "□ Item de validação 1",
            "□ Item de validação 2",
            "□ Item de validação 3",
            "□ Item de validação 4"
          ]
        }
      ]
    },
    {
      "numero": 2,
      "titulo": "MAPEAMENTO EMOCIONAL",
      "duracaoTotal": "12-30 minutos",
      "etapas": [
        {
          "numero": 2,
          "titulo": "TRANSIÇÃO ESTRATÉGICA PARA CONSULTA",
          "duracao": "2 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 3,
          "titulo": "INVESTIGAÇÃO DE DORES EMOCIONAIS",
          "duracao": "10 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 4,
          "titulo": "EXPLORAÇÃO DE DESEJOS E SONHOS",
          "duracao": "8 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 5,
          "titulo": "AVALIAÇÃO DO NÍVEL DE CONSCIÊNCIA",
          "duracao": "3 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 6,
          "titulo": "MAPEAMENTO DE EXPERIÊNCIAS ANTERIORES E OBJEÇÕES",
          "duracao": "3 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        }
      ]
    },
    {
      "numero": 3,
      "titulo": "DIRECIONAMENTO EDUCATIVO",
      "duracaoTotal": "30-50 minutos",
      "etapas": [
        {
          "numero": 7,
          "titulo": "INDIVIDUALIZAÇÃO VS PADRONIZAÇÃO",
          "duracao": "3 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 8,
          "titulo": "POSICIONAMENTO DE AUTORIDADE E RESULTADO",
          "duracao": "3 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 9,
          "titulo": "EDUCAÇÃO TRATAMENTO VS PROCEDIMENTO",
          "duracao": "5 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 10,
          "titulo": "APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO",
          "duracao": "8 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 11,
          "titulo": "COMPROVAÇÃO COM CASOS E RESULTADOS",
          "duracao": "7 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        }
      ]
    },
    {
      "numero": 4,
      "titulo": "NEGOCIAÇÃO E FECHAMENTO",
      "duracaoTotal": "50-75 minutos",
      "etapas": [
        {
          "numero": 12,
          "titulo": "ANCORAGEM DE VALOR",
          "duracao": "8 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo com recapitulação de dores e desejos usando as PALAVRAS EXATAS que ${patientName} usou...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 13,
          "titulo": "APRESENTAÇÃO DO PREÇO E CONDIÇÃO",
          "duracao": "5 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script com ancoragem de preço (ex: valor cheio R$ 20.000, condição especial hoje R$ 18.500, menos R$ 500 da consulta = R$ 18.000 final)...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 14,
          "titulo": "GESTÃO DE OBJEÇÕES",
          "duracao": "5-15 minutos (depende das objeções)",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script com exemplos de como responder objeções comuns do perfil ${patientName}...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 15,
          "titulo": "FECHAMENTO FINAL E AGENDAMENTO",
          "duracao": "5 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script de fechamento com confirmação, celebração e agendamento da primeira etapa...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        }
      ]
    }
  ]
}

**IMPORTANTE - FORMATAÇÃO JSON (CRÍTICO!):**
- Retorne APENAS o JSON, sem texto adicional antes ou depois
- TODOS os textos devem ter aspas duplas (") escapadas como \\"
- TODOS os caracteres especiais como \\n (nova linha) devem ser escapados corretamente
- **CRÍTICO**: Arrays devem ter vírgulas entre TODOS os elementos sem exceção
  - CORRETO: ["item1", "item2", "item3"]
  - ERRADO: ["item1" "item2"] ou ["item1"\n"item2"]
- **CRÍTICO**: Objetos devem ter vírgulas entre todas as propriedades
  - CORRETO: {"a": 1, "b": 2}
  - ERRADO: {"a": 1 "b": 2}
- **CRÍTICO**: Entre elementos de array, SEMPRE use vírgula antes da quebra de linha
  - CORRETO: },\n{
  - ERRADO: }\n{
- Strings longas em "scriptExato" devem ser texto contínuo, sem quebras inválidas
- Use \\n para quebras de linha dentro de strings, não quebras reais
- NÃO use aspas simples (') - apenas aspas duplas escapadas (\\"
- Certifique-se de que TODOS os arrays e objetos estão fechados corretamente
- VALIDE o JSON antes de retornar - garanta que está sintaticamente correto

**CONTEÚDO:**
- Scripts devem ser naturais, conversacionais e específicos para ${patientName}
- Use a queixa "${patientConcern}" como base para personalizar tudo
- Adapte linguagem e abordagem ao perfil comportamental identificado
- Scripts em "scriptExato" devem ser detalhados (200+ palavras cada)

Gere o briefing completo agora em JSON VÁLIDO:`;
}
