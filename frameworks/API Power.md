# API Power - Playbook de Otimização Gemini API

**Versão:** 1.0
**Data:** 22/01/2026
**Projeto:** Diamond Manager - Sniper Scale 2.0

---

## Sumário

1. [Visão Geral](#1-visão-geral)
2. [Seleção de Modelos](#2-seleção-de-modelos)
3. [Configuração de Tokens](#3-configuração-de-tokens)
4. [Estratégia de Fallback](#4-estratégia-de-fallback)
5. [Schemas JSON Estruturados](#5-schemas-json-estruturados)
6. [Tratamento de Erros](#6-tratamento-de-erros)
7. [Carregamento Dinâmico de Dados](#7-carregamento-dinâmico-de-dados)
8. [Prompt Engineering](#8-prompt-engineering)
9. [Monitoramento e Logs](#9-monitoramento-e-logs)
10. [Checklist de Implementação](#10-checklist-de-implementação)

---

## 1. Visão Geral

Este playbook documenta as técnicas utilizadas para maximizar o potencial da API Gemini no projeto Diamond Manager, permitindo análises completas de calls de vendas com até 1M de tokens de contexto.

### Problema Original
- IA dando nota 0 em etapas executadas
- Truncamento de respostas
- Loops infinitos de texto
- Modelo com limite de 8K tokens de saída

### Solução Implementada
- Migração para Gemini 2.5 Flash (65K output)
- Sistema de fallback com 4 modelos
- Schemas JSON estruturados
- Tratamento robusto de erros
- Prompts dinâmicos com dados carregados em runtime

---

## 2. Seleção de Modelos

### Hierarquia de Modelos (2026)

```typescript
const MODELS = [
  "gemini-2.5-flash",       // PRINCIPAL: Estável + 65K saída + Rápido
  "gemini-3-flash-preview", // Fallback 1: Gemini 3 Flash (preview)
  "gemini-2.5-pro",         // Fallback 2: Pro estável + 65K saída
  "gemini-3-pro-preview"    // Fallback 3: Gemini 3 Pro (preview)
];
```

### Critérios de Seleção

| Modelo | Output Máximo | Velocidade | Estabilidade | Uso |
|--------|---------------|------------|--------------|-----|
| gemini-2.5-flash | 65.536 tokens | Muito rápida | Estável | Principal |
| gemini-3-flash-preview | 65.536+ tokens | Rápida | Preview | Fallback 1 |
| gemini-2.5-pro | 65.536 tokens | Média | Estável | Fallback 2 |
| gemini-3-pro-preview | 65.536+ tokens | Média | Preview | Fallback 3 |

### Modelos Deprecados (NÃO USAR)

```typescript
// DEPRECADOS - Desativam em 31/03/2026
// NÃO USE: gemini-2.0-flash (limite de 8K output!)
// NÃO USE: gemini-2.0-flash-lite
// NÃO USE: gemini-2.0-pro
```

### Configuração de Ambiente

```env
# .env
VITE_GEMINI_API_KEY=sua_chave_aqui
VITE_GEMINI_MODEL=gemini-2.5-flash
```

---

## 3. Configuração de Tokens

### Limites Críticos

```typescript
const generationConfig = {
  temperature: 0.3,        // Baixa para consistência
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

IMPORTANTE:
- Input e Output COMPARTILHAM o contexto de 1M
- Se input = 950K, output máximo = 50K
- Gemini 2.0 tinha LIMITE FIXO de 8K output (bug!)
- Gemini 2.5+ tem limite de 65K output
```

### Cálculo de Tokens Estimado

```typescript
// Regra prática: ~4 caracteres = 1 token
function estimarTokens(texto: string): number {
  return Math.ceil(texto.length / 4);
}

// Verificação antes de enviar
const tokensPrompt = estimarTokens(prompt);
const tokensTranscricao = estimarTokens(transcricao);
const tokensTotal = tokensPrompt + tokensTranscricao;

if (tokensTotal > 900000) {
  console.warn('Transcrição muito grande, pode haver truncamento');
}
```

---

## 4. Estratégia de Fallback

### Implementação com Retry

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
      console.log(`[API] Tentando modelo: ${modelName}`);

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 65536,
          responseMimeType: "application/json"
        }
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;

      // Verificar truncamento
      if (response.candidates?.[0]?.finishReason === 'MAX_TOKENS') {
        console.warn(`[API] Resposta truncada com ${modelName}`);
        continue; // Tentar próximo modelo
      }

      // Validar JSON
      const text = response.text();
      const parsed = JSON.parse(text);

      console.log(`[API] Sucesso com ${modelName}`);
      return parsed;

    } catch (error) {
      console.error(`[API] Erro com ${modelName}:`, error);
      continue;
    }
  }

  throw new Error('Todos os modelos falharam');
}
```

### Detecção de Truncamento

```typescript
// Verificar se resposta foi truncada
const finishReason = response.candidates?.[0]?.finishReason;

switch (finishReason) {
  case 'STOP':
    // OK - resposta completa
    break;
  case 'MAX_TOKENS':
    // PROBLEMA - resposta truncada
    console.error('[API] ALERTA: Resposta truncada por limite de tokens');
    break;
  case 'SAFETY':
    // Bloqueado por segurança
    console.error('[API] Bloqueado por filtros de segurança');
    break;
  case 'RECITATION':
    // Bloqueado por citação
    console.error('[API] Bloqueado por política de citação');
    break;
}
```

---

## 5. Schemas JSON Estruturados

### Por que usar Schemas?

1. **Resposta garantida no formato correto**
2. **Evita alucinações estruturais**
3. **Parsing automático**
4. **Validação em tempo de geração**

### Exemplo de Schema Completo

```typescript
import { SchemaType, Schema } from '@google/generative-ai';

const analysisSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    // Campos obrigatórios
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
    },

    // Objetos aninhados
    perfilComportamental: {
      type: SchemaType.OBJECT,
      properties: {
        perfilPrimario: { type: SchemaType.STRING },
        medosIdentificados: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING }
        }
      }
    }
  },
  required: ["totalScore", "etapas", "perfilComportamental"]
};
```

### Uso do Schema na API

```typescript
const model = genAI.getGenerativeModel({
  model: "gemini-2.5-flash",
  generationConfig: {
    temperature: 0.3,
    maxOutputTokens: 65536,
    responseMimeType: "application/json",
    responseSchema: analysisSchema  // CRÍTICO!
  }
});
```

---

## 6. Tratamento de Erros

### Sistema de 7 Camadas de Parsing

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

  // Camada 6: Corrigir truncamento
  try {
    let fixed = text;
    const openBraces = (text.match(/{/g) || []).length;
    const closeBraces = (text.match(/}/g) || []).length;

    for (let i = 0; i < openBraces - closeBraces; i++) {
      fixed += '}';
    }
    return JSON.parse(fixed);
  } catch {}

  // Camada 7: Falha total
  throw new Error('Impossível parsear JSON após 7 tentativas');
}
```

### Tratamento de Funções Assíncronas

```typescript
export async function gerarPromptSeguro(): Promise<string> {
  try {
    const dados = await carregarDados();

    // Verificações defensivas
    if (!dados) {
      console.warn('[API] Dados não disponíveis');
      return '';
    }

    if (!dados.items || !Array.isArray(dados.items)) {
      console.warn('[API] Estrutura de dados inválida');
      return '';
    }

    let output = '';

    for (const item of dados.items) {
      // Verificar cada item antes de acessar
      if (!item) continue;

      output += `${item.nome || 'N/A'}\n`;

      // Verificar objetos aninhados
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
    console.error('[API] Erro ao gerar prompt:', error);
    return '';
  }
}
```

---

## 7. Carregamento Dinâmico de Dados

### Estrutura de Cache

```typescript
// Cache em memória para evitar recarregamentos
let dadosCache: DadosType | null = null;

export async function carregarDados(): Promise<DadosType | null> {
  // Retornar cache se existir
  if (dadosCache) {
    return dadosCache;
  }

  try {
    // Import dinâmico do JSON
    const data = await import('../../data/dados.json');
    dadosCache = data.default || data;

    console.log('[Cache] Dados carregados:', dadosCache?.items?.length || 0);
    return dadosCache;

  } catch (error) {
    console.error('[Cache] Erro ao carregar:', error);
    return null;
  }
}

// Limpar cache quando necessário
export function limparCache(): void {
  dadosCache = null;
}
```

### Carregamento Paralelo

```typescript
export async function carregarTodosDados(): Promise<void> {
  const [
    dados1,
    dados2,
    dados3
  ] = await Promise.all([
    import('../../data/dados1.json'),
    import('../../data/dados2.json'),
    import('../../data/dados3.json')
  ]);

  // Processar dados carregados
  cache.dados1 = dados1.default || dados1;
  cache.dados2 = dados2.default || dados2;
  cache.dados3 = dados3.default || dados3;
}
```

---

## 8. Prompt Engineering

### Estrutura de Prompt Eficaz

```typescript
const prompt = `
╔══════════════════════════════════════════════════════════════╗
║                    INSTRUÇÕES CRÍTICAS                        ║
╚══════════════════════════════════════════════════════════════╝

🔴 REGRA ABSOLUTA: Leia 100% do conteúdo antes de analisar.

═══════════════════════════════════════════════════════════════
📋 CONTEXTO
═══════════════════════════════════════════════════════════════

[Contexto específico aqui]

═══════════════════════════════════════════════════════════════
🎯 TAREFA
═══════════════════════════════════════════════════════════════

1. [Passo 1]
2. [Passo 2]
3. [Passo 3]

═══════════════════════════════════════════════════════════════
⚠️ REGRAS
═══════════════════════════════════════════════════════════════

✅ FAÇA:
- [Instrução positiva]

❌ NÃO FAÇA:
- [Instrução negativa]

═══════════════════════════════════════════════════════════════
📝 EXEMPLO DE RESPOSTA ESPERADA
═══════════════════════════════════════════════════════════════

[Exemplo concreto]

═══════════════════════════════════════════════════════════════
📄 CONTEÚDO PARA ANÁLISE
═══════════════════════════════════════════════════════════════

${conteudo}
`;
```

### Técnicas de Prompt

1. **Delimitadores visuais** - Use boxes ASCII para separar seções
2. **Emojis como marcadores** - Facilitam identificação visual
3. **Exemplos concretos** - Mostre exatamente o que espera
4. **Instruções negativas** - Liste explicitamente o que NÃO fazer
5. **Validação embutida** - Peça para a IA provar que leu tudo

### Prompt de Validação de Leitura

```typescript
const validacaoLeitura = `
⚠️ ANTES DE ANALISAR, PROVE QUE LEU TODO O CONTEÚDO:

Preencha obrigatoriamente:
- nomeDoLead: Nome COMPLETO encontrado na transcrição
- primeiraFrase: Primeira frase do closer na call
- ultimaFrase: Última frase do closer na call
- principalObjecao: Objeção principal do lead
- valorFinanceiro: Algum valor R$ mencionado

SE ALGUM CAMPO ESTIVER VAZIO, SUA ANÁLISE SERÁ REJEITADA.
`;
```

---

## 9. Monitoramento e Logs

### Logs de Uso de Tokens

```typescript
async function analyzeWithLogging(prompt: string): Promise<any> {
  const startTime = Date.now();

  const result = await model.generateContent(prompt);
  const response = await result.response;

  // Log de métricas
  const usageMetadata = response.usageMetadata;

  console.log('[API] Métricas de uso:', {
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

### Alertas de Problemas

```typescript
function verificarSaude(response: any): void {
  const { usageMetadata, candidates } = response;

  // Alerta de truncamento
  if (candidates?.[0]?.finishReason === 'MAX_TOKENS') {
    console.error('🚨 ALERTA: Resposta TRUNCADA por limite de tokens');
  }

  // Alerta de uso alto
  const totalTokens = usageMetadata?.totalTokenCount || 0;
  if (totalTokens > 900000) {
    console.warn('⚠️ AVISO: Uso de tokens acima de 90% do limite');
  }

  // Alerta de resposta pequena
  const outputTokens = usageMetadata?.candidatesTokenCount || 0;
  if (outputTokens < 1000) {
    console.warn('⚠️ AVISO: Resposta muito curta, possível erro');
  }
}
```

---

## 10. Checklist de Implementação

### Antes de Começar

- [ ] API Key configurada no `.env`
- [ ] Modelo correto selecionado (gemini-2.5-flash ou superior)
- [ ] maxOutputTokens = 65536
- [ ] Schema JSON definido
- [ ] Sistema de fallback implementado

### Durante Desenvolvimento

- [ ] try-catch em todas funções assíncronas
- [ ] Verificações null/undefined antes de acessar propriedades
- [ ] Array.isArray() antes de loops
- [ ] Logs informativos em pontos críticos
- [ ] Tratamento de Object.entries com verificação de objeto

### Antes de Deploy

- [ ] Testar com transcrições longas (>1 hora)
- [ ] Verificar logs de truncamento
- [ ] Testar fallback (simular falha do modelo principal)
- [ ] Validar parsing de JSON com dados reais
- [ ] Verificar que todos os campos obrigatórios são preenchidos

### Monitoramento em Produção

- [ ] Logs de tokens consumidos
- [ ] Alertas de truncamento
- [ ] Taxa de sucesso dos modelos
- [ ] Tempo médio de resposta
- [ ] Erros de parsing JSON

---

## Referências

- [Documentação Gemini API](https://ai.google.dev/docs)
- [Limites de Tokens por Modelo](https://ai.google.dev/models/gemini)
- [Best Practices JSON Mode](https://ai.google.dev/docs/json_mode)

---

**Mantido por:** Equipe Diamond Manager
**Última atualização:** 22/01/2026
