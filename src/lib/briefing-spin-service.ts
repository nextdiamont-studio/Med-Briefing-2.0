// Briefing SPIN Service - Geração de briefing pré-consulta usando Gemini API
// Baseado EXATAMENTE no modelo das imagens de referência
// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash + anti-alucinação

import { BriefingSpin } from './types';
import { jsonrepair } from 'jsonrepair';
import { sanitizeObject, needsPlaceholderCorrection, type SanitizationContext } from './placeholder-sanitizer';
import {
  genAI,
  GEMINI_MODELS,
  GENERATION_CONFIGS,
  ANTI_HALLUCINATION_HEADER,
  parseJSONRobust,
  aggressiveCommaFix,
} from './gemini-config';
import { buildSpecialtyContextBlock, resolveSpecialty } from './specialty-context';

// ====================================================
// TIPOS
// ====================================================

export interface BriefingSpinInput {
  patientName: string;
  patientAge?: number;
  patientConcern: string;
  additionalInfo?: string;
  /**
   * Especialidade do médico (vinda de `profiles.specialty`). Quando ausente,
   * cai em fallback "Medicina Estética" — comportamento legado preservado.
   */
  doctorSpecialty?: string | null;
}

// ====================================================
// FUNÇÕES AUXILIARES
// ====================================================

/**
 * Valida e detecta problemas comuns de JSON antes do parse
 * Retorna array de avisos encontrados
 */
function preValidateJson(jsonText: string): string[] {
  const warnings: string[] = [];
  const lines = jsonText.split('\n');

  for (let i = 0; i < lines.length - 1; i++) {
    const currentLine = lines[i].trimEnd();
    const nextLine = lines[i + 1].trim();

    // Detectar elementos sem vírgula entre eles
    if (currentLine.endsWith('"') && !currentLine.endsWith(',"') && !currentLine.endsWith('",') && !currentLine.endsWith(':"')) {
      if (nextLine.startsWith('"') || nextLine.startsWith('{') || nextLine.startsWith('[')) {
        warnings.push(`Linha ${i + 1}: Possível vírgula faltante após string`);
      }
    }

    if (currentLine.endsWith('}') && !currentLine.endsWith(',}') && !currentLine.endsWith('},')) {
      if (nextLine.startsWith('"') || nextLine.startsWith('{') || nextLine.startsWith('[')) {
        if (!nextLine.startsWith('}') && !nextLine.startsWith(']')) {
          warnings.push(`Linha ${i + 1}: Possível vírgula faltante após objeto`);
        }
      }
    }

    if (currentLine.endsWith(']') && !currentLine.endsWith(',]') && !currentLine.endsWith('],')) {
      if (nextLine.startsWith('"') || nextLine.startsWith('{') || nextLine.startsWith('[')) {
        if (!nextLine.startsWith('}') && !nextLine.startsWith(']')) {
          warnings.push(`Linha ${i + 1}: Possível vírgula faltante após array`);
        }
      }
    }
  }

  return warnings;
}

/**
 * Correção super agressiva de vírgulas - última tentativa antes de falhar
 */
function aggressiveCommaFix(jsonText: string): string {
  let fixed = jsonText;

  // Estratégia 1: Adicionar vírgulas entre strings adjacentes
  // "texto" seguido de espaços/quebras e "texto"
  fixed = fixed.replace(/"(\s+)"/g, '", "');

  // Estratégia 2: Adicionar vírgulas entre objetos adjacentes
  // } seguido de espaços/quebras e {
  fixed = fixed.replace(/}(\s+){/g, '}, {');

  // Estratégia 3: Adicionar vírgulas entre arrays adjacentes
  // ] seguido de espaços/quebras e [
  fixed = fixed.replace(/\](\s+)\[/g, '], [');

  // Estratégia 4: Mistos - string seguida de objeto/array
  fixed = fixed.replace(/"(\s+){/g, '", {');
  fixed = fixed.replace(/"(\s+)\[/g, '", [');

  // Estratégia 5: Mistos - objeto/array seguidos de string
  fixed = fixed.replace(/}(\s+)"/g, '}, "');
  fixed = fixed.replace(/\](\s+)"/g, '], "');

  // Estratégia 6: Objeto seguido de array e vice-versa
  fixed = fixed.replace(/}(\s+)\[/g, '}, [');
  fixed = fixed.replace(/\](\s+){/g, '], {');

  // Limpeza: remover vírgulas duplicadas
  fixed = fixed.replace(/,+/g, ',');

  // Limpeza: remover trailing commas
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

  return fixed;
}

/**
 * Tenta corrigir erros comuns de JSON de forma mais agressiva e robusta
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

  // FASE 2: Correção linha por linha (MELHORADA)
  const lines = fixed.split('\n');
  const correctedLines: string[] = [];

  for (let i = 0; i < lines.length - 1; i++) {
    let line = lines[i];
    const nextLine = lines[i + 1];

    const currentTrimmed = line.trimEnd();
    const nextTrimmed = nextLine.trim();

    // Verificar se a linha atual está dentro de um array/objeto e se precisa de vírgula
    const needsComma =
      // String seguida de string, objeto ou array
      (currentTrimmed.endsWith('"') &&
       !currentTrimmed.endsWith(',"') &&
       !currentTrimmed.endsWith('",') &&
       !currentTrimmed.endsWith(':"') && // Não adicionar vírgula após chave
       (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('['))) ||

      // Objeto fechado seguido de string, objeto ou array
      (currentTrimmed.endsWith('}') &&
       !currentTrimmed.endsWith(',}') &&
       !currentTrimmed.endsWith('},') &&
       !nextTrimmed.startsWith('}') && // Não adicionar vírgula antes de fechar objeto pai
       !nextTrimmed.startsWith(']') && // Não adicionar vírgula antes de fechar array pai
       (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('['))) ||

      // Array fechado seguido de string, objeto ou array
      (currentTrimmed.endsWith(']') &&
       !currentTrimmed.endsWith(',]') &&
       !currentTrimmed.endsWith('],') &&
       !nextTrimmed.startsWith('}') && // Não adicionar vírgula antes de fechar objeto pai
       !nextTrimmed.startsWith(']') && // Não adicionar vírgula antes de fechar array pai
       (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('['))) ||

      // Número/boolean/null seguido de qualquer valor
      ((currentTrimmed.match(/\d$/) ||
        currentTrimmed.endsWith('true') ||
        currentTrimmed.endsWith('false') ||
        currentTrimmed.endsWith('null')) &&
        !currentTrimmed.endsWith(',') &&
        !nextTrimmed.startsWith('}') &&
        !nextTrimmed.startsWith(']') &&
        (nextTrimmed.startsWith('"') || nextTrimmed.startsWith('{') || nextTrimmed.startsWith('[')));

    if (needsComma) {
      line = currentTrimmed + ',';
    }

    correctedLines.push(line);
  }

  // Adicionar a última linha
  if (lines.length > 0) {
    correctedLines.push(lines[lines.length - 1]);
  }

  fixed = correctedLines.join('\n');

  // FASE 3: Aplicar regex para casos adicionais - AUMENTADO para 10 passadas com mais padrões
  for (let pass = 0; pass < 10; pass++) {
    // Correções entre elementos com quebra de linha
    fixed = fixed.replace(/}(\s*)\n(\s*){/g, '},\n$2{');
    fixed = fixed.replace(/\](\s*)\n(\s*)\[/g, '],\n$2[');
    fixed = fixed.replace(/"(\s*)\n(\s*)"/g, '",\n$2"');
    fixed = fixed.replace(/}(\s*)\n(\s*)"/g, '},\n$2"');
    fixed = fixed.replace(/"(\s*)\n(\s*){/g, '",\n$2{');
    fixed = fixed.replace(/\](\s*)\n(\s*)"/g, '],\n$2"');
    fixed = fixed.replace(/"(\s*)\n(\s*)\[/g, '",\n$2[');
    fixed = fixed.replace(/}(\s*)\n(\s*)\[/g, '},\n$2[');
    fixed = fixed.replace(/\](\s*)\n(\s*){/g, '],\n$2{');

    // Correções sem quebra de linha (espaços/tabs entre elementos)
    fixed = fixed.replace(/}(\s+)"/g, '},"');
    fixed = fixed.replace(/}(\s+){/g, '},{');
    fixed = fixed.replace(/}(\s+)\[/g, '},[');
    fixed = fixed.replace(/\](\s+)"/g, '],"');
    fixed = fixed.replace(/\](\s+){/g, '],[');
    fixed = fixed.replace(/\](\s+)\[/g, '],[');
    fixed = fixed.replace(/"(\s{2,})"/g, '","'); // 2 ou mais espaços entre strings
    fixed = fixed.replace(/"(\s+){/g, '",{');
    fixed = fixed.replace(/"(\s+)\[/g, '",[');

    // NOVO: Correções específicas para arrays de strings e objetos
    // Caso: "texto" \n "texto" (sem vírgula)
    fixed = fixed.replace(/"(\s*\n\s*)"/g, '",\n"');
    // Caso: {...} \n {...} (sem vírgula)
    fixed = fixed.replace(/}(\s*\n\s*){/g, '},\n{');
    // Caso: [...] \n [...] (sem vírgula)
    fixed = fixed.replace(/\](\s*\n\s*)\[/g, '],\n[');
  }

  // FASE 4: Limpeza final agressiva
  // Remover vírgulas duplicadas
  fixed = fixed.replace(/,+/g, ',');
  // Remover vírgulas antes de ] ou } (trailing commas)
  fixed = fixed.replace(/,(\s*[}\]])/g, '$1');
  // Remover espaços extras entre vírgulas e próximo elemento
  fixed = fixed.replace(/,\s+,/g, ',');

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

    // GUERRILHA MED BRIEFING: Modelo atualizado + configuração anti-alucinação
    if (!genAI) {
      throw new Error('API Key do Gemini não configurada');
    }

    const model = genAI.getGenerativeModel({
      model: GEMINI_MODELS.PRIMARY, // gemini-2.5-flash (65K output)
      generationConfig: {
        temperature: 0.3,          // REDUZIDO para consistência (anti-alucinação)
        maxOutputTokens: 65536,    // Máximo real do modelo 2.5
        responseMimeType: 'application/json',
        topP: 0.8,
        topK: 40,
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

    // Pré-validar JSON para detectar problemas comuns
    console.log('[BriefingSpin] Pré-validando JSON...');
    const validationWarnings = preValidateJson(jsonText);
    if (validationWarnings.length > 0) {
      console.warn('[BriefingSpin] Avisos de validação encontrados:');
      validationWarnings.slice(0, 10).forEach(warning => console.warn('  -', warning));
      if (validationWarnings.length > 10) {
        console.warn(`  ... e mais ${validationWarnings.length - 10} avisos`);
      }
    }

    // Tentar corrigir erros comuns
    console.log('[BriefingSpin] Aplicando correções automáticas...');

    // Primeira passada: correção agressiva de vírgulas
    jsonText = aggressiveCommaFix(jsonText);

    // Segunda passada: correção completa
    jsonText = attemptJsonFix(jsonText);

    // Terceira passada: correção agressiva novamente
    jsonText = aggressiveCommaFix(jsonText);

    // Quarta passada: usar jsonrepair como fallback robusto
    try {
      console.log('[BriefingSpin] Aplicando jsonrepair...');
      jsonText = jsonrepair(jsonText);
      console.log('[BriefingSpin] jsonrepair aplicado com sucesso');
    } catch (repairError: any) {
      console.warn('[BriefingSpin] jsonrepair falhou:', repairError.message);
      // Continuar com o JSON que temos
    }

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

        // Tentar correção agressiva MÚLTIPLAS VEZES
        let fixAttempts = 0;
        const maxFixAttempts = 10; // Aumentado para 10 tentativas
        let lastError = parseError;
        let currentPosition = position;

        while (fixAttempts < maxFixAttempts) {
          try {
            fixAttempts++;
            console.log(`[BriefingSpin] Tentativa de correção ${fixAttempts}/${maxFixAttempts}...`);

            // Em tentativas ímpares, aplicar jsonrepair ANTES das outras correções
            // Em tentativas pares, aplicar DEPOIS (estratégia alternada)
            const useJsonrepairFirst = fixAttempts % 2 === 1;

            if (useJsonrepairFirst) {
              console.log('[BriefingSpin] Estratégia: jsonrepair PRIMEIRO');
              try {
                jsonText = jsonrepair(jsonText);
                console.log('[BriefingSpin] jsonrepair aplicado com sucesso (primeira passada)');
              } catch (repairError: any) {
                console.warn('[BriefingSpin] jsonrepair falhou (primeira passada):', repairError.message);
              }
            }

            // Pegar contexto ampliado ao redor do erro
            const contextStart = Math.max(0, currentPosition - 300);
            const contextEnd = Math.min(jsonText.length, currentPosition + 300);
            const context = jsonText.substring(contextStart, contextEnd);

            console.log('[BriefingSpin] Contexto do erro (posição ' + currentPosition + '):');
            console.log(context);

            // ESTRATÉGIA 1: Adicionar vírgula na posição exata do erro
            if (lastError.message.includes("Expected ','") ||
                lastError.message.includes('after array element') ||
                lastError.message.includes('after object')) {

              const beforeError = jsonText.substring(0, currentPosition);
              const afterError = jsonText.substring(currentPosition);

              // Analisar o que vem antes e depois do erro
              const beforeTrimmed = beforeError.trimEnd();
              const afterTrimmed = afterError.trimStart();

              // Identificar se realmente falta uma vírgula
              const lastCharBefore = beforeTrimmed[beforeTrimmed.length - 1];
              const firstCharAfter = afterTrimmed[0];

              console.log(`[BriefingSpin] Antes do erro termina com: '${lastCharBefore}'`);
              console.log(`[BriefingSpin] Depois do erro começa com: '${firstCharAfter}'`);

              // Se termina com }, ], ou " e começa com {, [, ou ", adicionar vírgula
              if ((lastCharBefore === '}' || lastCharBefore === ']' || lastCharBefore === '"') &&
                  (firstCharAfter === '{' || firstCharAfter === '[' || firstCharAfter === '"')) {

                // Encontrar a posição exata onde inserir a vírgula (após o último caractere não-espaço)
                const insertPosition = beforeTrimmed.length;
                jsonText = jsonText.substring(0, insertPosition) + ',' + jsonText.substring(insertPosition);

                console.log('[BriefingSpin] Vírgula adicionada na posição ' + insertPosition);
              }
            }

            // ESTRATÉGIA 2: Aplicar correções agressivas de vírgulas
            jsonText = aggressiveCommaFix(jsonText);

            // ESTRATÉGIA 3: Aplicar attemptJsonFix (múltiplas passadas)
            for (let i = 0; i < 3; i++) {
              jsonText = attemptJsonFix(jsonText);
            }

            // ESTRATÉGIA 4: Aplicar correções agressivas novamente
            jsonText = aggressiveCommaFix(jsonText);

            // ESTRATÉGIA 5: Se não aplicamos jsonrepair antes, aplicar agora
            if (!useJsonrepairFirst) {
              console.log('[BriefingSpin] Estratégia: jsonrepair DEPOIS');
              try {
                jsonText = jsonrepair(jsonText);
                console.log('[BriefingSpin] jsonrepair aplicado com sucesso (última passada)');
              } catch (repairError: any) {
                console.warn('[BriefingSpin] jsonrepair falhou (última passada):', repairError.message);
              }
            }

            console.log('[BriefingSpin] Tentando parse após correções...');
            briefingData = JSON.parse(jsonText);
            console.log(`[BriefingSpin] Parse bem-sucedido após tentativa ${fixAttempts}!`);
            break; // Sucesso! Sair do loop
          } catch (retryError: any) {
            lastError = retryError;
            console.error(`[BriefingSpin] Erro na tentativa ${fixAttempts}:`, retryError.message);

            // Tentar identificar nova posição do erro
            const retryMatch = retryError.message.match(/position (\d+)/);
            if (retryMatch) {
              const newPosition = parseInt(retryMatch[1]);
              console.log(`[BriefingSpin] Nova posição do erro: ${newPosition}`);

              // Se a posição mudou, continuamos tentando
              if (newPosition !== currentPosition || fixAttempts < maxFixAttempts) {
                currentPosition = newPosition;
                continue;
              }
            }

            // Se não conseguimos identificar nova posição ou esgotamos tentativas
            if (fixAttempts >= maxFixAttempts) {
              break;
            }
          }
        }

        // Se todas as tentativas falharam
        if (!briefingData) {
          console.error('[BriefingSpin] Todas as tentativas de correção falha ram.');
          console.error('[BriefingSpin] Último erro:', lastError.message);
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

          throw new Error('JSON inválido retornado pela IA após múltiplas tentativas de correção: ' + parseError.message + '. Verifique o console para mais detalhes.');
        }
      } else {
        console.error('[BriefingSpin] Primeiros 500 caracteres do JSON:', jsonText.substring(0, 500));
        console.error('[BriefingSpin] Últimos 500 caracteres do JSON:', jsonText.substring(Math.max(0, jsonText.length - 500)));
        throw new Error('JSON inválido retornado pela IA: ' + parseError.message);
      }
    }

    console.log('[BriefingSpin] Briefing gerado com sucesso');

    // ============================================
    // SANITIZAÇÃO DE PLACEHOLDERS
    // ============================================
    // Verifica e corrige placeholders genéricos que a IA pode ter deixado
    const sanitizationContext: SanitizationContext = {
      patientName: input.patientName,
      patientAge: input.patientAge,
      mainConcern: input.patientConcern,
      additionalInfo: input.additionalInfo,
    };

    // Verifica se há muitos placeholders
    const placeholderCheck = needsPlaceholderCorrection(JSON.stringify(briefingData), 3);
    if (placeholderCheck.needsCorrection) {
      console.warn(`[BriefingSpin] Detectados ${placeholderCheck.placeholderCount} placeholders não preenchidos:`, placeholderCheck.examples);
    }

    // Sanitiza o objeto
    const { sanitized: sanitizedBriefing, totalReplacements } = sanitizeObject(briefingData, sanitizationContext);

    if (totalReplacements > 0) {
      console.log(`[BriefingSpin] Sanitização concluída: ${totalReplacements} placeholders corrigidos`);
    }

    return sanitizedBriefing;
  } catch (error: any) {
    console.error('[BriefingSpin] Erro ao gerar briefing:', error);
    throw new Error(error.message || 'Erro ao gerar briefing SPIN');
  }
}

// ====================================================
// CONSTRUÇÃO DO PROMPT
// ====================================================

export function buildPrompt(input: BriefingSpinInput): string {
  const { patientName, patientAge, patientConcern, additionalInfo, doctorSpecialty } = input;

  const specialtyEntry = resolveSpecialty(doctorSpecialty);
  const specialtyContextBlock = buildSpecialtyContextBlock(doctorSpecialty);

  // GUERRILHA MED BRIEFING: Header anti-alucinação + prompt otimizado
  return `${ANTI_HALLUCINATION_HEADER}

${specialtyContextBlock}

Você é um especialista em briefing pré-consulta para médicos da especialidade **${specialtyEntry.label}**, usando a metodologia SPIN Selling adaptada ao contexto desta especialidade.

**DADOS DO PACIENTE:**
- Nome: ${patientName}
${patientAge ? `- Idade: ${patientAge} anos` : ''}
- Queixa Principal: ${patientConcern}
${additionalInfo ? `- Informações Adicionais: ${additionalInfo}` : ''}

**SUA MISSÃO:**
Gere um briefing pré-consulta COMPLETO com:
1. **RESUMO EXECUTIVO** (no topo, para análise rápida do médico)
2. **MEDOS IDENTIFICADOS** (relatório comportamental com medos e estratégia)
3. **4 FASES e 15 ETAPAS** (estrutura completa de consulta)

Seguindo EXATAMENTE a estrutura abaixo.

**ANÁLISE DO PERFIL:**
Primeiro, identifique o perfil comportamental de ${patientName} baseado na queixa:
- **Dominante**: Foco em resultados, quer solução rápida, direto ao ponto
- **Influente**: Emocional, quer se sentir especial, gosta de atenção
- **Estável**: Busca segurança, quer garantias, precisa de tempo
- **Analítico**: Detalhista, quer dados e fatos, precisa de lógica

**RESUMO EXECUTIVO (BLOCO NO TOPO):**
Antes das fases, crie um RESUMO EXECUTIVO para análise rápida do médico contendo:

1. **nomeIdade**: Nome completo do paciente + idade em caps (ex: "Mariana Ferreira dos Santos - 35 ANOS")

2. **linhaExpressao**: Lista resumida das queixas estéticas mencionadas, separadas por vírgula (ex: "Linhas de expressão no rosto ao redor dos olhos, perda de volume nas maçãs, flacidez no rosto, aparência cansada, olheiras")

3. **resumoExecutivo**: Parágrafo descrevendo a situação emocional da paciente - como ela se SENTE com o problema, o MEDO principal, e o IMPACTO na vida dela (2-3 frases)

4. **influente**: Descrição do perfil comportamental identificado e suas características principais (1 parágrafo focado)

5. **buscarDesejos**: Lista de desejos e resultados esperados pela paciente, SEMPRE incluindo o impacto emocional e uma estimativa de faturamento baseada na complexidade (ex: "R$ 11.000,00" para protocolo completo facial)

6. **motivacao**: Motivação profunda da paciente - por que AGORA, evento importante, pressão social, conexão emocional (2-3 frases bem detalhadas)

7. **palavrasGatilho**: Array de 5-8 palavras-chave específicas para usar durante a consulta (palavras que ressoam com o perfil - ex: ["jovem", "radiante", "confiante", "transformação", "energia"])

8. **objetivoConsulta**: Array de 3-5 objetivos numerados (ex: "① Criar conexão emocional profunda", "② Mapear dores e desejos específicos")

9. **errosObjecoes**: Array de 5-8 erros fatais a EVITAR + objeções prováveis baseadas no perfil (ex: "❌ Falar preço antes de criar valor emocional", "❌ Oferecer procedimento isolado ao invés de protocolo completo")

**RELATÓRIO DE MEDOS IDENTIFICADOS (LOGO APÓS RESUMO EXECUTIVO):**

Crie uma seção de análise comportamental profunda contendo:

1. **perfilIdentificado**: Perfil(is) comportamental(is) identificado(s) em CAPS (ex: "DOMINANTE / ANALÍTICO / ESTÁVEL" ou apenas "INFLUENTE")

2. **medosIdentificados**: Array de 4-6 medos específicos do paciente baseados na queixa e no perfil. Exemplos:
   - "Perder dinheiro e reconhecimento novamente"
   - "Não consigo sair da estagnação e continuar trabalhando para 'pagar conta'"
   - "Ter que lidar com equipe descomprometida e processos desorganizados"
   - "Cenários imprevisíveis e falta de controle financeiro"
   - "Ser pressionado a tomar decisões financeiras sem condições"

3. **estrategiaAbordagem**: Parágrafo completo (100-150 palavras) com a estratégia recomendada para abordar o paciente baseada nos medos identificados. Deve incluir:
   - Como usar dados, métricas e comprovações lógicas
   - Focar na organização, planejamento e minimização de falhas
   - Demonstrar ROI e eficácia da metodologia
   - Mencionar previsibilidade e controle

**ANÁLISE DE PERFIL COMPORTAMENTAL DETALHADA (APÓS MEDOS):**

Crie uma análise aprofundada do perfil para guiar o médico:

1. **perfilIdentificado**: Perfil DISC completo ou híbrido (ex: "Estável-Influente", "Dominante", "Analítico-Conforme")

2. **analiseAdaptacao**: Parágrafo de 150-200 palavras explicando como se adaptar a este perfil específico durante a consulta:
   - Características principais do perfil identificado
   - Como o perfil se manifesta na queixa apresentada
   - Sinais comportamentais que o médico deve observar
   - Adaptações necessárias no tom de voz e abordagem

3. **recomendacoes**: Parágrafo de 150-200 palavras com recomendações práticas para a consulta:
   - Abordagem ideal (consultiva/assertiva/empática)
   - Frequência de comunicação (baixa/alta)
   - Quando acelerar e quando desacelerar
   - Momento ideal para apresentar protocolo e preço
   - Como criar urgência sem pressionar
   - Palavras-chave e gatilhos emocionais específicos

4. **frasesRecomendadas**: Array de 3-5 frases COMPLETAS prontas para usar, adaptadas ao perfil e contexto:
   - Usar o nome "${patientName}"
   - Incorporar a queixa específica "${patientConcern}"
   - Frases naturais e conversacionais
   - Exemplos: "Maria, entendo que para você é fundamental ter segurança nos resultados antes de tomar uma decisão..."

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

**REGRA CRÍTICA DE ESPECIFICIDADE (ANTI-GENÉRICO) E PERSONALIZAÇÃO DE SCRIPTS:**

🚫 **PROIBIDO USAR PLACEHOLDERS NOS SCRIPTS**

NUNCA use placeholders genéricos como:
- "[dor]"
- "[desejo]"
- "[motivação]"
- "[medo]"
- "[problema]"
- "[sentimento]"
- "(dor)", "(desejo)", etc.

✅ **OBRIGATÓRIO: SCRIPTS PRÉ-PREENCHIDOS**

Todos os scripts devem vir COMPLETAMENTE PREENCHIDOS com dados REAIS:

**Exemplo ERRADO:**
❌ "Maria, entendo que [dor] tem afetado você. Seu desejo de [desejo] está relacionado a [motivação]..."

**Exemplo CORRETO:**
✅ "Maria, entendo que as linhas de expressão profundas na testa que fazem você parecer sempre cansada e afetam sua autoestima no trabalho tem afetado você. Seu desejo de ter uma aparência descansada e rejuvenescida para se sentir mais confiante nas reuniões está relacionado ao casamento da melhor amiga que acontece em 3 meses..."

**EXTRAÇÃO DE DADOS OBRIGATÓRIA:**

Antes de gerar qualquer script, extraia da queixa "${patientConcern}":

1. **Dor específica**: Problema estético exato mencionado
2. **Impacto emocional**: Como a dor faz a pessoa se sentir
3. **Impacto social/profissional**: Onde afeta (trabalho, eventos, relacionamentos)
4. **Desejo específico**: O que quer alcançar (resultado estético)
5. **Motivação profunda**: Por que agora, evento importante, pressão
6. **Medos implícitos**: Baseado no perfil e na queixa
7. **Tempo/urgência**: Se há prazo ou evento específico

**USE ESSES DADOS REAIS EM TODOS OS SCRIPTS - NUNCA DEIXE VAZIO OU GENÉRICO**

**EXEMPLOS DE PREENCHIMENTO CORRETO:**

Se a queixa for: "Bigode chinês marcado e flacidez no rosto"

❌ ERRADO: "Maria, vejo que [dor] te incomoda..."
✅ CORRETO: "Maria, vejo que o bigode chinês marcado e a flacidez no rosto te incomodam..."

❌ ERRADO: "Seu desejo de [desejo] é válido..."
✅ CORRETO: "Seu desejo de suavizar essas linhas de expressão e recuperar a firmeza facial é válido..."

❌ ERRADO: "Entendo que isso afeta [área impactada]..."
✅ CORRETO: "Entendo que isso afeta sua confiança ao tirar fotos e ao se olhar no espelho..."

**APLIQUE ISSO EM:**
- ✅ Todos os "scriptExato" das 15 etapas
- ✅ Todas as "frasesRecomendadas"
- ✅ Scripts de ancoragem e fechamento
- ✅ Descrições de dores e desejos no resumo executivo

**FORMATO JSON ESPERADO:**

{
  "pacienteNome": "${patientName}",
  "perfilComportamental": "Dominante" | "Influente" | "Estável" | "Analítico",
  "resumoExecutivo": {
    "nomeIdade": "${patientName} - ${patientAge ? patientAge + ' ANOS' : 'IDADE NÃO INFORMADA'}",
    "linhaExpressao": "Linha de expressão resumida da queixa principal (ex: 'Linhas de expressão no rosto ao redor dos olhos, perda de volume nas maçãs, flacidez no rosto, aparência cansada, olheiras')",
    "resumoExecutivo": "Sentir-se cansada com uma aparência mais envelhecida que faz com que ela energia interna, rosto no reflexo de desanimado e frustrada. Medo de não se sentir horível nas fotos de casamento do aumento de energia",
    "influente": "Descrição do perfil comportamental identificado em 1 parágrafo (ex: 'Buscar linhas...')",
    "buscarDesejos": "Descrição dos desejos com impacto emocional e resultado esperado, incluindo faturamento estimado (ex: 'Buscar linhas de expressão, devolver o volume ao rosto, parecer descansada e radiante, sentir-se incrível para o casamento da melhor amiga, e principalmente, bem consigo mesma quando se olhar no espelho' - faturamento R$ 11.000,00)",
    "motivacao": "Motivação social e estratégica detalhada com conexão emocional profunda (2-3 frases)",
    "palavrasGatilho": [
      "palavra-gatilho 1",
      "palavra-gatilho 2",
      "palavra-gatilho 3",
      "palavra-gatilho 4",
      "palavra-gatilho 5"
    ],
    "objetivoConsulta": [
      "① Objetivo 1 específico",
      "② Objetivo 2 específico",
      "③ Objetivo 3 específico",
      "④ Objetivo 4 específico (se aplicável)"
    ],
    "errosObjecoes": [
      "❌ Erro/objeção fatal 1",
      "❌ Erro/objeção fatal 2",
      "❌ Erro/objeção fatal 3",
      "❌ Erro/objeção fatal 4",
      "❌ Erro/objeção fatal 5"
    ]
  },
  "medos": {
    "perfilIdentificado": "DOMINANTE / ANALÍTICO / ESTÁVEL" (ou perfil único),
    "medosIdentificados": [
      "Medo específico 1 baseado na queixa e perfil",
      "Medo específico 2 baseado na queixa e perfil",
      "Medo específico 3 baseado na queixa e perfil",
      "Medo específico 4 baseado na queixa e perfil",
      "Medo específico 5 (opcional)",
      "Medo específico 6 (opcional)"
    ],
    "estrategiaAbordagem": "Parágrafo completo (100-150 palavras) descrevendo a estratégia de abordagem recomendada para lidar com os medos identificados. Deve incluir como usar dados e métricas, focar na organização e planejamento, demonstrar ROI, e mencionar controle e previsibilidade. Use linguagem profissional e orientada a resultados."
  },
  "analisePerfilDetalhada": {
    "perfilIdentificado": "Estável-Influente" (ou perfil DISC completo/híbrido),
    "analiseAdaptacao": "Parágrafo completo (150-200 palavras) explicando como se adaptar a este perfil específico durante a consulta. Incluir: características principais do perfil, como se manifesta na queixa de ${patientName}, sinais comportamentais a observar, adaptações no tom de voz e abordagem.",
    "recomendacoes": "Parágrafo completo (150-200 palavras) com recomendações práticas para a consulta. Incluir: abordagem ideal (consultiva/assertiva/empática), frequência de comunicação, quando acelerar/desacelerar, momento ideal para protocolo e preço, como criar urgência sem pressionar, palavras-chave e gatilhos emocionais específicos.",
    "frasesRecomendadas": [
      "Frase completa 1 usando '${patientName}' e incorporando a queixa '${patientConcern}' de forma natural (ex: '${patientName}, entendo que para você é fundamental ter segurança nos resultados...')",
      "Frase completa 2 específica para o perfil com contexto real",
      "Frase completa 3 específica para o perfil com contexto real",
      "Frase completa 4 (opcional)",
      "Frase completa 5 (opcional)"
    ]
  },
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
          "titulo": "COMPROVAÇÃO COM CASOS E RESULTADOS",
          "duracao": "7 minutos",
          "tomDeVoz": "Tom adequado",
          "objetivo": "Objetivo da etapa",
          "dicaImportante": "Dica para o perfil",
          "scriptExato": "Script completo...",
          "errosFatais": ["Erro 1", "Erro 2", "Erro 3"],
          "checklistValidacao": ["Item 1", "Item 2", "Item 3", "Item 4"]
        },
        {
          "numero": 11,
          "titulo": "APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO",
          "duracao": "8 minutos",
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
⚠️ **ATENÇÃO MÁXIMA**: Este JSON será parseado automaticamente. QUALQUER erro de sintaxe causará falha total!

**REGRAS ABSOLUTAS DE VÍRGULAS - LEIA COM ATENÇÃO:**

1. **ARRAYS DE STRINGS - VÍRGULAS OBRIGATÓRIAS:**
   ✅ CORRETO:
   ["item 1", "item 2", "item 3"]

   ❌ ERRADO (NUNCA FAÇA ISSO):
   ["item 1" "item 2" "item 3"]

2. **ARRAYS DE OBJETOS - VÍRGULAS OBRIGATÓRIAS:**
   ✅ CORRETO:
   [{ "key": "value1" }, { "key": "value2" }, { "key": "value3" }]

   ❌ ERRADO (NUNCA FAÇA ISSO):
   [{ "key": "value1" } { "key": "value2" } { "key": "value3" }]

3. **PROPRIEDADES DE OBJETOS - VÍRGULAS OBRIGATÓRIAS:**
   ✅ CORRETO:
   { "prop1": "valor1", "prop2": "valor2", "prop3": "valor3" }

   ❌ ERRADO (NUNCA FAÇA ISSO):
   { "prop1": "valor1" "prop2": "valor2" "prop3": "valor3" }

4. **REGRA DE OURO:**
   - Se um elemento termina com: } ou ] ou "
   - E o próximo elemento começa com: { ou [ ou "
   - Então SEMPRE coloque vírgula entre eles!

5. **CHECKLIST MENTAL ANTES DE RETORNAR:**
   - [ ] Contei as vírgulas em CADA array?
   - [ ] Cada elemento (exceto o último) tem vírgula?
   - [ ] Não deixei dois elementos "juntos" sem vírgula?
   - [ ] Verifiquei arrays dentro de arrays?
   - [ ] Verifiquei objetos dentro de arrays?

**OUTRAS REGRAS:**
- Retorne APENAS o JSON válido, sem texto adicional antes ou depois
- TODOS os textos devem ter aspas duplas (") escapadas como \\"
- Use \\n para quebras de linha dentro de strings, não quebras reais
- NÃO use aspas simples (') - apenas aspas duplas escapadas (\\")
- Certifique-se de que TODOS os arrays e objetos estão fechados corretamente

**REGRA ANTI-TRUNCAMENTO (CRÍTICA):**
- O limite de tokens de saída é 65.536. Você DEVE garantir que o JSON seja COMPLETO.
- Se perceber que a resposta está ficando muito longa, REDUZA o tamanho dos scripts.
- É ABSOLUTAMENTE CRÍTICO que o JSON termine corretamente com todas as chaves e colchetes fechados.
- PRIORIDADE MÁXIMA: JSON completo > Scripts detalhados
- Scripts em "scriptExato" devem ter 80-120 palavras para evitar truncamento
- Antes de finalizar, VERIFIQUE mentalmente: todas as 15 etapas estão presentes? O JSON fecha corretamente?

**REGRA ANTI-ALUCINAÇÃO (CRÍTICA):**
- USE APENAS os dados fornecidos sobre o paciente
- NUNCA invente informações como datas de eventos, valores específicos ou detalhes não mencionados
- Se um dado não foi fornecido, NÃO o invente - use a informação disponível de forma genérica
- PROIBIDO inventar: nomes de familiares, eventos específicos (casamentos, formaturas), valores em R$

**CONTEÚDO:**
- Scripts devem ser naturais, conversacionais e específicos para ${patientName}
- Use a queixa "${patientConcern}" como base para personalizar tudo
- Adapte linguagem e abordagem ao perfil comportamental identificado
- Scripts em "scriptExato" devem ser CONCISOS mas completos (100-150 palavras cada)

Gere o briefing completo agora em JSON VÁLIDO:`;
}
