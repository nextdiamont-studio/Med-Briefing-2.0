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
        maxOutputTokens: 16384,
      },
    });

    const prompt = buildPrompt(input);

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    console.log('[BriefingSpin] Resposta recebida, tamanho:', responseText.length);

    // Extrair JSON da resposta
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('Resposta da IA não contém JSON válido');
    }

    const briefingData: BriefingSpin = JSON.parse(jsonMatch[0]);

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

**IMPORTANTE:**
- Retorne APENAS o JSON, sem texto adicional
- Scripts devem ser naturais, conversacionais e específicos para ${patientName}
- Use a queixa "${patientConcern}" como base para personalizar tudo
- Adapte linguagem e abordagem ao perfil comportamental identificado

Gere o briefing completo agora:`;
}
