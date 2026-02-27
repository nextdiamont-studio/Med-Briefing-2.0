# Arquitetura de Guerrilha - Framework Anti-Alucinação para IA

**Versão:** 1.0
**Origem:** Diamond Manager - Sniper Scale 2.0
**Data:** 23/01/2026
**Propósito:** Replicar a arquitetura que fez a IA funcionar 100%

---

## Sumário

1. [Diagnóstico dos Problemas Originais](#1-diagnóstico-dos-problemas-originais)
2. [Seleção e Troca de Modelos](#2-seleção-e-troca-de-modelos)
3. [Configuração de Tokens](#3-configuração-de-tokens)
4. [Sistema de Fallback com 4 Modelos](#4-sistema-de-fallback-com-4-modelos)
5. [Schemas JSON Estruturados](#5-schemas-json-estruturados)
6. [Protocolo Anti-Alucinação](#6-protocolo-anti-alucinação)
7. [Sistema de Parsing Robusto (7 Camadas)](#7-sistema-de-parsing-robusto-7-camadas)
8. [Prompt Engineering de Guerra](#8-prompt-engineering-de-guerra)
9. [Validação de Leitura Completa](#9-validação-de-leitura-completa)
10. [Tratamento de Erros Defensivo](#10-tratamento-de-erros-defensivo)
11. [Monitoramento e Logs](#11-monitoramento-e-logs)
12. [Checklist de Implementação](#12-checklist-de-implementação)
13. [Código Completo de Referência](#13-código-completo-de-referência)

---

## 1. Diagnóstico dos Problemas Originais

### Sintomas que a IA apresentava antes:

```
❌ Dando nota 0 em etapas que foram executadas
❌ Truncamento de respostas (corte no meio)
❌ Loops infinitos de texto repetitivo
❌ Alucinações (inventando informações não presentes)
❌ Respostas genéricas sem personalização
❌ JSON malformado ou incompleto
❌ Modelo com limite de 8K tokens de saída (Gemini 2.0)
❌ Não lendo todo o conteúdo antes de analisar
```

### Causas Raiz Identificadas:

1. **Modelo errado** - Gemini 2.0 tem limite de 8K output
2. **Sem schema** - IA improvisava estrutura
3. **Sem validação** - Não verificava se leu todo conteúdo
4. **Prompts fracos** - Sem delimitadores visuais
5. **Sem fallback** - Uma falha = erro fatal
6. **Sem parsing robusto** - JSON quebrado = crash

---

## 2. Seleção e Troca de Modelos

### Hierarquia de Modelos 2026

```typescript
const MODELS = [
  "gemini-2.5-flash",       // PRINCIPAL: Estável + 65K saída + Rápido
  "gemini-3-flash-preview", // Fallback 1: Gemini 3 Flash (preview)
  "gemini-2.5-pro",         // Fallback 2: Pro estável + 65K saída
  "gemini-3-pro-preview"    // Fallback 3: Gemini 3 Pro (preview)
];
```

### Tabela de Capacidades

```
┌─────────────────────┬───────────┬───────────┬──────────┐
│ Modelo              │ Entrada   │ Saída     │ Status   │
├─────────────────────┼───────────┼───────────┼──────────┤
│ gemini-3-flash      │ 1M tokens │ 65K tokens│ Preview  │
│ gemini-3-pro        │ 1M tokens │ 65K tokens│ Preview  │
│ gemini-2.5-flash    │ 1M tokens │ 65K tokens│ STABLE ✅│
│ gemini-2.5-pro      │ 1M tokens │ 65K tokens│ STABLE ✅│
│ gemini-2.0-flash    │ 1M tokens │ 8K tokens │ DEPRECATED│
└─────────────────────┴───────────┴───────────┴──────────┘
```

### Modelos PROIBIDOS (NÃO USE)

```typescript
// ⛔ DEPRECADOS - Desativam em 31/03/2026
// NÃO USE: gemini-2.0-flash (limite de 8K output! CAUSA TRUNCAMENTO!)
// NÃO USE: gemini-2.0-flash-lite
// NÃO USE: gemini-2.0-pro
// NÃO USE: gemini-1.5-* (versão antiga)
```

### Configuração no .env

```env
# Modelo principal (SEMPRE usar 2.5 ou superior)
VITE_GEMINI_API_KEY=sua_chave_aqui
VITE_GEMINI_MODEL=gemini-2.5-flash
```

---

## 3. Configuração de Tokens

### Configuração Otimizada

```typescript
const generationConfig = {
  temperature: 0.3,        // BAIXA para consistência (0.1-0.4)
  topP: 0.8,               // Balanceado
  topK: 40,                // Padrão
  maxOutputTokens: 65536,  // MÁXIMO para Gemini 2.5+
  responseMimeType: "application/json"
};
```

### Entendendo Input vs Output

```
┌─────────────────────────────────────────────────────────────┐
│                    CONTEXTO TOTAL: 1M tokens                │
├─────────────────────────────────────────────────────────────┤
│  INPUT (Prompt + Transcrição)  │  OUTPUT (Resposta da IA)  │
│         ~900K tokens           │      ~65K tokens          │
└─────────────────────────────────────────────────────────────┘

⚠️ IMPORTANTE:
- Input e Output COMPARTILHAM o contexto de 1M
- Se input = 950K, output máximo = 50K
- Gemini 2.0 tinha LIMITE FIXO de 8K output (BUG!)
- Gemini 2.5+ tem limite de 65K output
```

### Regra Prática de Estimativa

```typescript
// ~4 caracteres = 1 token
function estimarTokens(texto: string): number {
  return Math.ceil(texto.length / 4);
}

// Verificação antes de enviar
const tokensPrompt = estimarTokens(prompt);
const tokensTranscricao = estimarTokens(transcricao);
const tokensTotal = tokensPrompt + tokensTranscricao;

if (tokensTotal > 900000) {
  console.warn('⚠️ Transcrição muito grande, pode haver truncamento');
}
```

---

## 4. Sistema de Fallback com 4 Modelos

### Implementação Completa

```typescript
async function analyzeWithFallback(prompt: string, schema: Schema): Promise<any> {
  const MODELS = [
    "gemini-2.5-flash",
    "gemini-3-flash-preview",
    "gemini-2.5-pro",
    "gemini-3-pro-preview"
  ];

  for (const modelName of MODELS) {
    try {
      console.log(`[API] 🔄 Tentando modelo: ${modelName}`);

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 65536,
          responseMimeType: "application/json",
          responseSchema: schema  // CRÍTICO!
        }
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;

      // ⚠️ Verificar truncamento
      if (response.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
        console.warn(`[API] ⚠️ Resposta truncada com ${modelName}, tentando próximo...`);
        continue; // Tentar próximo modelo
      }

      // ✅ Validar JSON
      const text = response.text();
      const parsed = JSON.parse(text);

      console.log(`[API] ✅ Sucesso com ${modelName}`);
      return parsed;

    } catch (error) {
      console.error(`[API] ❌ Erro com ${modelName}:`, error);
      continue;
    }
  }

  throw new Error('❌ Todos os modelos falharam');
}
```

### Detecção de Truncamento

```typescript
const finishReason = response.candidates?.[0]?.finishReason;

switch (finishReason) {
  case 'STOP':
    // ✅ OK - resposta completa
    break;
  case 'MAX_TOKENS':
    // ❌ PROBLEMA - resposta truncada
    console.error('🚨 ALERTA: Resposta truncada por limite de tokens');
    break;
  case 'SAFETY':
    // ⛔ Bloqueado por segurança
    console.error('⛔ Bloqueado por filtros de segurança');
    break;
  case 'RECITATION':
    // ⛔ Bloqueado por citação
    console.error('⛔ Bloqueado por política de citação');
    break;
}
```

---

## 5. Schemas JSON Estruturados

### Por que Schemas são OBRIGATÓRIOS?

```
✅ Resposta garantida no formato correto
✅ Evita alucinações estruturais
✅ Parsing automático
✅ Validação em tempo de geração
✅ Força a IA a preencher todos os campos
```

### Exemplo de Schema Completo

```typescript
import { SchemaType, Schema } from '@google/generative-ai';

const analysisSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    // Campo de Validação Anti-Alucinação
    validacaoLeituraCompleta: {
      type: SchemaType.OBJECT,
      description: "OBRIGATÓRIO: Prove que leu TODA a transcrição",
      properties: {
        nomeDoLead: { type: SchemaType.STRING },
        primeiraFraseDoCloser: { type: SchemaType.STRING },
        ultimaFraseDoCloser: { type: SchemaType.STRING },
        principalObjecao: { type: SchemaType.STRING },
        valorFinanceiroMencionado: { type: SchemaType.STRING }
      }
    },

    // Campos principais
    totalScore: {
      type: SchemaType.NUMBER,
      description: "Score total de 0-250"
    },

    // Arrays com estrutura definida
    etapas: {
      type: SchemaType.ARRAY,
      description: "EXATAMENTE 25 etapas obrigatórias",
      items: {
        type: SchemaType.OBJECT,
        properties: {
          numero: { type: SchemaType.NUMBER },
          nome: { type: SchemaType.STRING },
          score: { type: SchemaType.NUMBER },
          comoEstevaoFaria: {
            type: SchemaType.STRING,
            description: "MÍNIMO 200 palavras com script personalizado"
          }
        }
      }
    }
  },
  required: ["validacaoLeituraCompleta", "totalScore", "etapas"]
};
```

### Uso na API

```typescript
const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash",
  generationConfig: {
    temperature: 0.3,
    maxOutputTokens: 65536,
    responseMimeType: "application/json",
    responseSchema: analysisSchema  // ⭐ CRÍTICO!
  }
});
```

---

## 6. Protocolo Anti-Alucinação

### Campo de Validação de Leitura

```typescript
// No schema, SEMPRE incluir:
validacaoLeituraCompleta: {
  type: SchemaType.OBJECT,
  description: "OBRIGATÓRIO: Prove que você leu TODA a transcrição citando detalhes específicos",
  properties: {
    nomeDoLead: {
      type: SchemaType.STRING,
      description: "Nome do lead/prospecto mencionado na transcrição"
    },
    primeiraFraseDoCloser: {
      type: SchemaType.STRING,
      description: "A PRIMEIRA frase que o closer disse na call (abertura)"
    },
    ultimaFraseDoCloser: {
      type: SchemaType.STRING,
      description: "A ÚLTIMA frase que o closer disse na call (encerramento)"
    },
    principalObjecao: {
      type: SchemaType.STRING,
      description: "A principal objeção que o lead levantou (frase exata ou paráfrase próxima)"
    },
    valorFinanceiroMencionado: {
      type: SchemaType.STRING,
      description: "Um valor em R$ mencionado na call (faturamento, investimento, meta, etc)"
    },
    duracaoEstimadaDaCall: {
      type: SchemaType.STRING,
      description: "Duração estimada da call baseada na transcrição (ex: '45 minutos', '1 hora')"
    },
    momentoChaveDaCall: {
      type: SchemaType.STRING,
      description: "Descreva um momento específico do MEIO da call que foi importante"
    }
  }
}
```

### Instrução no Prompt

```typescript
const antiAlucinacaoPrompt = `
⚠️ PROTOCOLO ANTI-ALUCINAÇÃO - LEITURA OBRIGATÓRIA

ANTES de analisar, você DEVE:

1. LER 100% da transcrição (início, meio e fim)
2. PREENCHER o campo 'validacaoLeituraCompleta' com:
   - nomeDoLead: Nome EXATO encontrado na transcrição
   - primeiraFraseDoCloser: Primeira fala do closer (copiar literal)
   - ultimaFraseDoCloser: Última fala do closer (copiar literal)
   - principalObjecao: Objeção real do lead (não inventar)
   - valorFinanceiroMencionado: Algum R$ citado na call
   - momentoChaveDaCall: Momento do MEIO da call (prova que leu tudo)

🚨 SE QUALQUER CAMPO ESTIVER VAZIO OU INVENTADO = ANÁLISE REJEITADA

❌ NÃO FAÇA:
- Inventar nomes
- Chutar valores
- Preencher com "não mencionado" sem verificar
- Ignorar partes da transcrição
`;
```

---

## 7. Sistema de Parsing Robusto (7 Camadas)

### Implementação Completa

```typescript
function parseJSONRobust(text: string): any {
  // Camada 1: Parse direto
  try {
    return JSON.parse(text);
  } catch {}

  // Camada 2: Limpar markdown
  try {
    const cleaned = text
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .trim();
    return JSON.parse(cleaned);
  } catch {}

  // Camada 3: Extrair JSON de texto misto
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
  } catch {}

  // Camada 4: Remover caracteres invisíveis
  try {
    const sanitized = text
      .replace(/[\u0000-\u001F]+/g, ' ')
      .replace(/[\u200B-\u200D\uFEFF]/g, '');
    return JSON.parse(sanitized);
  } catch {}

  // Camada 5: Corrigir aspas
  try {
    const fixedQuotes = text
      .replace(/'/g, '"')
      .replace(/(\w+):/g, '"$1":');
    return JSON.parse(fixedQuotes);
  } catch {}

  // Camada 6: Corrigir truncamento (fechar chaves)
  try {
    let fixed = text;
    const openBraces = (text.match(/{/g) || []).length;
    const closeBraces = (text.match(/}/g) || []).length;

    for (let i = 0; i < openBraces - closeBraces; i++) {
      fixed += '}';
    }
    return JSON.parse(fixed);
  } catch {}

  // Camada 7: Usar biblioteca jsonrepair
  try {
    const { jsonrepair } = require('jsonrepair');
    return JSON.parse(jsonrepair(text));
  } catch {}

  throw new Error('❌ Impossível parsear JSON após 7 tentativas');
}
```

### Dependência Recomendada

```bash
npm install jsonrepair
```

```typescript
import { jsonrepair } from 'jsonrepair';
```

---

## 8. Prompt Engineering de Guerra

### Estrutura Visual com Delimitadores

```typescript
const promptTemplate = `
╔══════════════════════════════════════════════════════════════╗
║                    INSTRUÇÕES CRÍTICAS                        ║
╚══════════════════════════════════════════════════════════════╝

🔴 REGRA ABSOLUTA: Leia 100% do conteúdo antes de analisar.

═══════════════════════════════════════════════════════════════
📋 CONTEXTO
═══════════════════════════════════════════════════════════════

Você é um especialista em [DOMÍNIO]. Sua tarefa é [OBJETIVO].

═══════════════════════════════════════════════════════════════
🎯 TAREFA
═══════════════════════════════════════════════════════════════

1. [Passo 1 específico]
2. [Passo 2 específico]
3. [Passo 3 específico]

═══════════════════════════════════════════════════════════════
⚠️ REGRAS OBRIGATÓRIAS
═══════════════════════════════════════════════════════════════

✅ FAÇA:
- [Instrução positiva 1]
- [Instrução positiva 2]

❌ NÃO FAÇA:
- [Instrução negativa 1]
- [Instrução negativa 2]

═══════════════════════════════════════════════════════════════
📝 EXEMPLO DE RESPOSTA ESPERADA
═══════════════════════════════════════════════════════════════

{
  "campo1": "valor esperado",
  "campo2": 123
}

═══════════════════════════════════════════════════════════════
📄 CONTEÚDO PARA ANÁLISE
═══════════════════════════════════════════════════════════════

${conteudo}
`;
```

### Técnicas que FUNCIONAM

```
1. ✅ DELIMITADORES VISUAIS - Boxes ASCII separam seções
2. ✅ EMOJIS COMO MARCADORES - Facilitam identificação visual
3. ✅ EXEMPLOS CONCRETOS - Mostre exatamente o que espera
4. ✅ INSTRUÇÕES NEGATIVAS - Liste explicitamente o que NÃO fazer
5. ✅ VALIDAÇÃO EMBUTIDA - Peça para provar que leu tudo
6. ✅ NÚMEROS ESPECÍFICOS - "MÍNIMO 200 palavras", "EXATAMENTE 25 etapas"
7. ✅ CONSEQUÊNCIAS CLARAS - "Se não preencher = análise rejeitada"
```

---

## 9. Validação de Leitura Completa

### Prompt de Validação

```typescript
const validacaoLeituraPrompt = `
╔══════════════════════════════════════════════════════════════╗
║              PROTOCOLO DE VALIDAÇÃO DE LEITURA               ║
╚══════════════════════════════════════════════════════════════╝

⚠️ ANTES DE ANALISAR, PROVE QUE LEU TODO O CONTEÚDO:

Preencha OBRIGATORIAMENTE com dados REAIS da transcrição:

┌─────────────────────────────────────────────────────────────┐
│ CAMPO                    │ O QUE PREENCHER                 │
├─────────────────────────────────────────────────────────────┤
│ nomeDoLead               │ Nome COMPLETO do lead           │
│ primeiraFraseDoCloser    │ Primeira frase (copiar literal) │
│ ultimaFraseDoCloser      │ Última frase (copiar literal)   │
│ principalObjecao         │ Objeção principal do lead       │
│ valorFinanceiroMencionado│ Algum valor R$ citado           │
│ momentoChaveDaCall       │ Momento importante do MEIO      │
└─────────────────────────────────────────────────────────────┘

🚨 SE ALGUM CAMPO ESTIVER VAZIO OU GENÉRICO = ANÁLISE REJEITADA

Campos genéricos PROIBIDOS:
- "Não mencionado"
- "Nome do lead"
- "Valor não especificado"
- Qualquer placeholder
`;
```

### Verificação Pós-Análise

```typescript
function verificarValidacaoLeitura(analise: any): boolean {
  const validacao = analise.validacaoLeituraCompleta;

  if (!validacao) {
    console.error('❌ Campo validacaoLeituraCompleta ausente');
    return false;
  }

  const camposObrigatorios = [
    'nomeDoLead',
    'primeiraFraseDoCloser',
    'ultimaFraseDoCloser',
    'principalObjecao',
    'valorFinanceiroMencionado'
  ];

  const camposInvalidos = [
    'não mencionado',
    'não encontrado',
    'nome do lead',
    'n/a',
    'null',
    ''
  ];

  for (const campo of camposObrigatorios) {
    const valor = validacao[campo]?.toLowerCase()?.trim();

    if (!valor || camposInvalidos.includes(valor)) {
      console.error(`❌ Campo ${campo} inválido: "${validacao[campo]}"`);
      return false;
    }
  }

  console.log('✅ Validação de leitura aprovada');
  return true;
}
```

---

## 10. Tratamento de Erros Defensivo

### Verificações Defensivas

```typescript
export async function gerarPromptSeguro(): Promise<string> {
  try {
    const dados = await carregarDados();

    // Verificação 1: Dados existem
    if (!dados) {
      console.warn('[API] ⚠️ Dados não disponíveis');
      return '';
    }

    // Verificação 2: Estrutura correta
    if (!dados.items || !Array.isArray(dados.items)) {
      console.warn('[API] ⚠️ Estrutura de dados inválida');
      return '';
    }

    let output = '';

    for (const item of dados.items) {
      // Verificação 3: Item existe
      if (!item) continue;

      output += `${item.nome || 'N/A'}\n`;

      // Verificação 4: Objetos aninhados
      if (item.detalhes && typeof item.detalhes === 'object') {
        for (const [key, value] of Object.entries(item.detalhes)) {
          if (typeof value === 'string') {
            output += `  ${key}: ${value}\n`;
          }
        }
      }
    }

    return output;

  } catch (error) {
    console.error('[API] ❌ Erro ao gerar prompt:', error);
    return '';
  }
}
```

### Padrão de Try-Catch Completo

```typescript
try {
  // Operação principal
  const result = await operacao();

  // Validações pós-operação
  if (!result) throw new Error('Resultado vazio');
  if (!result.data) throw new Error('Dados ausentes');

  return result;

} catch (error) {
  // Log detalhado
  console.error('[MÓDULO] ❌ Erro:', {
    mensagem: error.message,
    stack: error.stack,
    timestamp: new Date().toISOString()
  });

  // Retorno seguro
  return {
    success: false,
    error: error.message,
    data: null
  };
}
```

---

## 11. Monitoramento e Logs

### Logs de Uso de Tokens

```typescript
async function analyzeWithLogging(prompt: string): Promise<any> {
  const startTime = Date.now();

  const result = await model.generateContent(prompt);
  const response = await result.response;

  // Log de métricas
  const usageMetadata = response.usageMetadata;

  console.log('[API] 📊 Métricas de uso:', {
    modelo: 'gemini-2.5-flash',
    tempoMs: Date.now() - startTime,
    tokensPrompt: usageMetadata?.promptTokenCount || 'N/A',
    tokensCandidatos: usageMetadata?.candidatesTokenCount || 'N/A',
    tokensTotal: usageMetadata?.totalTokenCount || 'N/A',
    finishReason: response.candidates?.[0]?.finishReason
  });

  return response;
}
```

### Alertas Automáticos

```typescript
function verificarSaude(response: any): void {
  const { usageMetadata, candidates } = response;

  // 🚨 Alerta de truncamento
  if (candidates?.[0]?.finishReason === 'MAX_TOKENS') {
    console.error('🚨 ALERTA: Resposta TRUNCADA por limite de tokens');
  }

  // ⚠️ Alerta de uso alto
  const totalTokens = usageMetadata?.totalTokenCount || 0;
  if (totalTokens > 900000) {
    console.warn('⚠️ AVISO: Uso de tokens acima de 90% do limite');
  }

  // ⚠️ Alerta de resposta pequena
  const outputTokens = usageMetadata?.candidatesTokenCount || 0;
  if (outputTokens < 1000) {
    console.warn('⚠️ AVISO: Resposta muito curta, possível erro');
  }
}
```

---

## 12. Checklist de Implementação

### Antes de Começar

```
□ API Key configurada no .env
□ Modelo correto selecionado (gemini-2.5-flash ou superior)
□ maxOutputTokens = 65536
□ temperature = 0.3 (baixa para consistência)
□ responseMimeType = "application/json"
□ Schema JSON definido com todos os campos
□ Campo validacaoLeituraCompleta no schema
□ Sistema de fallback com 4 modelos
□ Biblioteca jsonrepair instalada
```

### Durante Desenvolvimento

```
□ try-catch em TODAS funções assíncronas
□ Verificações null/undefined antes de acessar propriedades
□ Array.isArray() antes de loops em arrays
□ typeof === 'object' antes de Object.entries
□ Logs informativos em pontos críticos
□ Verificação de finishReason após cada resposta
```

### Antes de Deploy

```
□ Testar com transcrições longas (>1 hora)
□ Verificar logs de truncamento
□ Testar fallback (simular falha do modelo principal)
□ Validar parsing de JSON com dados reais
□ Verificar que validação de leitura está funcionando
□ Testar com diferentes tipos de conteúdo
```

### Monitoramento em Produção

```
□ Logs de tokens consumidos
□ Alertas de truncamento
□ Taxa de sucesso dos modelos
□ Tempo médio de resposta
□ Erros de parsing JSON
□ Taxa de validações de leitura reprovadas
```

---

## 13. Código Completo de Referência

### Arquivo: geminiService.ts

```typescript
import { GoogleGenerativeAI, SchemaType, Schema } from "@google/generative-ai";
import { jsonrepair } from 'jsonrepair';

// Inicialização
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const genAI = GEMINI_API_KEY ? new GoogleGenerativeAI(GEMINI_API_KEY) : null;

// ============================================
// MODELOS COM FALLBACK
// ============================================
const MODELS = [
  "gemini-2.5-flash",       // PRINCIPAL
  "gemini-3-flash-preview", // Fallback 1
  "gemini-2.5-pro",         // Fallback 2
  "gemini-3-pro-preview"    // Fallback 3
];

// ============================================
// SCHEMA COM VALIDAÇÃO ANTI-ALUCINAÇÃO
// ============================================
const analysisSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    validacaoLeituraCompleta: {
      type: SchemaType.OBJECT,
      description: "OBRIGATÓRIO: Prove que leu toda a transcrição",
      properties: {
        nomeDoLead: { type: SchemaType.STRING },
        primeiraFraseDoCloser: { type: SchemaType.STRING },
        ultimaFraseDoCloser: { type: SchemaType.STRING },
        principalObjecao: { type: SchemaType.STRING },
        valorFinanceiroMencionado: { type: SchemaType.STRING },
        momentoChaveDaCall: { type: SchemaType.STRING }
      }
    },
    // ... outros campos
  },
  required: ["validacaoLeituraCompleta"]
};

// ============================================
// FUNÇÃO PRINCIPAL COM FALLBACK
// ============================================
export async function analyzeContent(
  prompt: string,
  schema: Schema
): Promise<{ success: boolean; data?: any; error?: string; model?: string }> {

  if (!genAI) {
    return { success: false, error: 'API Key não configurada' };
  }

  for (const modelName of MODELS) {
    try {
      console.log(`[API] 🔄 Tentando: ${modelName}`);

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: 0.3,
          topP: 0.8,
          maxOutputTokens: 65536,
          responseMimeType: "application/json",
          responseSchema: schema
        }
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;

      // Verificar truncamento
      if (response.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
        console.warn(`[API] ⚠️ Truncado: ${modelName}`);
        continue;
      }

      // Parse robusto
      const text = response.text();
      const data = parseJSONRobust(text);

      // Validar leitura
      if (!verificarValidacaoLeitura(data)) {
        console.warn(`[API] ⚠️ Validação falhou: ${modelName}`);
        continue;
      }

      console.log(`[API] ✅ Sucesso: ${modelName}`);
      return { success: true, data, model: modelName };

    } catch (error) {
      console.error(`[API] ❌ Erro: ${modelName}`, error);
      continue;
    }
  }

  return { success: false, error: 'Todos os modelos falharam' };
}

// ============================================
// PARSING ROBUSTO (7 CAMADAS)
// ============================================
function parseJSONRobust(text: string): any {
  // Camada 1
  try { return JSON.parse(text); } catch {}

  // Camada 2
  try {
    return JSON.parse(text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim());
  } catch {}

  // Camada 3
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
  } catch {}

  // Camada 4
  try {
    return JSON.parse(text.replace(/[\u0000-\u001F]+/g, ' ').replace(/[\u200B-\u200D\uFEFF]/g, ''));
  } catch {}

  // Camada 5
  try {
    return JSON.parse(text.replace(/'/g, '"').replace(/(\w+):/g, '"$1":'));
  } catch {}

  // Camada 6
  try {
    let fixed = text;
    const open = (text.match(/{/g) || []).length;
    const close = (text.match(/}/g) || []).length;
    for (let i = 0; i < open - close; i++) fixed += '}';
    return JSON.parse(fixed);
  } catch {}

  // Camada 7
  try {
    return JSON.parse(jsonrepair(text));
  } catch {}

  throw new Error('Parsing falhou em 7 camadas');
}

// ============================================
// VALIDAÇÃO ANTI-ALUCINAÇÃO
// ============================================
function verificarValidacaoLeitura(data: any): boolean {
  const v = data?.validacaoLeituraCompleta;
  if (!v) return false;

  const invalidos = ['não mencionado', 'n/a', 'null', ''];
  const campos = ['nomeDoLead', 'primeiraFraseDoCloser', 'principalObjecao'];

  for (const campo of campos) {
    const valor = v[campo]?.toLowerCase()?.trim();
    if (!valor || invalidos.includes(valor)) return false;
  }

  return true;
}
```

---

## Referências

- Arquivo original: `API Power.md`
- Serviço principal: `src/services/geminiAnalysis.ts`
- Prompts: `src/services/analysisPrompts.ts`
- [Documentação Gemini API](https://ai.google.dev/docs)
- [Limites de Tokens por Modelo](https://ai.google.dev/models/gemini)

---

**Criado por:** Claude Code
**Projeto origem:** Diamond Manager - Sniper Scale 2.0
**Última atualização:** 23/01/2026
