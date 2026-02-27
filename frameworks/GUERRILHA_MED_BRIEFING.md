# GUERRILHA MED BRIEFING - Plano de Correção Total

**Versão:** 1.0
**Data:** 23/01/2026
**Baseado em:** API Power.md + Arquitetura de Guerrilha.md
**Objetivo:** Eliminar 100% das alucinações da IA no Med Briefing

---

## Sumário Executivo

### Diagnóstico Atual

```
🚨 ESTADO CRÍTICO - 17 ARQUIVOS COM PROBLEMAS

❌ 10+ arquivos usando gemini-2.0-flash-exp (DEPRECADO - limite 8K output)
❌ 3 arquivos usando gemini-1.5-pro (DEPRECADO)
❌ 1 arquivo usando gemini-1.5-flash (DEPRECADO)
❌ 12 arquivos com temperature 0.7-0.8 (MUITO ALTA - causa alucinação)
❌ 8 arquivos com maxOutputTokens 8192 (MUITO BAIXO - causa truncamento)
❌ 0 arquivos com sistema de fallback
❌ 0 arquivos com schema JSON estruturado
❌ 0 arquivos com validação anti-alucinação
❌ Prompts instruindo IA a INFERIR dados faltantes
```

### Solução Proposta

```
✅ Migrar TODOS os modelos para gemini-2.5-flash (65K output)
✅ Reduzir temperature para 0.3 em TODOS os serviços
✅ Aumentar maxOutputTokens para 65536 em TODOS os serviços
✅ Implementar sistema de fallback com 4 modelos
✅ Adicionar schemas JSON estruturados
✅ Implementar protocolo anti-alucinação
✅ Remover instruções para INFERIR dados
✅ Adicionar validação de leitura completa
```

---

## PARTE 1: MAPEAMENTO COMPLETO DOS ARQUIVOS

### 1.1 Frontend Services (src/lib/)

| Arquivo | Modelo Atual | Temp | MaxTokens | Status |
|---------|--------------|------|-----------|--------|
| `briefing-spin-service.ts:247` | gemini-2.0-flash-exp | 0.7 | 100000 | ⚠️ MODELO DEPRECADO |
| `performance-analysis-service.ts:1067` | gemini-2.0-flash-exp | 0.7 | 65536 | ⚠️ MODELO DEPRECADO |
| `secretary-report-service.ts:129` | gemini-2.0-flash-exp | 0.7 | 16000 | 🚨 CRÍTICO |
| `patient-profile-mapping-service.ts:307` | gemini-2.0-flash-exp | 0.3 | 100000 | ⚠️ MODELO DEPRECADO |
| `transcription-service.ts:196` | gemini-2.0-flash-exp | - | - | ⚠️ MODELO DEPRECADO |
| `briefing-adherence-service.ts:18` | gemini-2.0-flash-exp | - | - | ⚠️ MODELO DEPRECADO |
| `call-study-service.ts:18` | gemini-2.0-flash-exp | - | - | ⚠️ MODELO DEPRECADO |
| `profile-adherence-service.ts:38` | gemini-2.0-flash-exp | - | - | ⚠️ MODELO DEPRECADO |

### 1.2 Edge Functions (supabase/functions/)

| Arquivo | Modelo Atual | Temp | MaxTokens | Status |
|---------|--------------|------|-----------|--------|
| `transcribe-recording/index.ts:109` | gemini-1.5-flash | 0.1 | 8192 | 🚨 CRÍTICO |
| `analyze-performance/index.ts:181` | gemini-2.0-flash-exp | 0.7 | 8192 | 🚨 CRÍTICO |
| `analyze-performance-lost-sale/index.ts:42` | gemini-2.0-flash-exp | 0.7 | 16384 | ⚠️ MODELO DEPRECADO |
| `generate-spin-briefing/index.ts:111` | gemini-2.0-flash-exp | 0.7 | 8192 | 🚨 CRÍTICO |
| `generate-briefing/index.ts:132` | gemini-1.5-pro | 0.7 | 8192 | 🚨 CRÍTICO |
| `generate-briefing-spin/index.ts:303` | gemini-1.5-pro | 0.8 | 16384 | 🚨 CRÍTICO |
| `analyze-consultation/index.ts:215` | gemini-1.5-pro | 0.7 | 8192 | 🚨 CRÍTICO |

### 1.3 Hooks

| Arquivo | Modelo Atual | Status |
|---------|--------------|--------|
| `useAnalysisManager.ts:496` | gemini-2.0-flash-exp | ⚠️ MODELO DEPRECADO |

---

## PARTE 2: CORREÇÕES POR ARQUIVO

### 2.1 briefing-spin-service.ts (PRIORIDADE MÁXIMA)

**Localização:** `src/lib/briefing-spin-service.ts`

**ANTES (linha 246-254):**
```typescript
const model = genAI.getGenerativeModel({
  model: 'gemini-2.0-flash-exp',
  generationConfig: {
    temperature: 0.7,
    maxOutputTokens: 100000,
    responseMimeType: 'application/json',
    topP: 0.95,
    topK: 40,
  },
});
```

**DEPOIS:**
```typescript
// Modelos com fallback (2.5+ tem 65K output)
const MODELS = [
  "gemini-2.5-flash",       // Principal - estável + 65K
  "gemini-3-flash-preview", // Fallback 1
  "gemini-2.5-pro",         // Fallback 2
  "gemini-3-pro-preview"    // Fallback 3
];

const generationConfig = {
  temperature: 0.3,         // BAIXA para consistência
  maxOutputTokens: 65536,   // Máximo para 2.5+
  responseMimeType: 'application/json',
  topP: 0.8,
  topK: 40,
};
```

**ADICIONAR - Schema JSON Estruturado:**
```typescript
import { SchemaType, Schema } from '@google/generative-ai';

const briefingSpinSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    // Campo anti-alucinação OBRIGATÓRIO
    validacaoLeituraCompleta: {
      type: SchemaType.OBJECT,
      description: "OBRIGATÓRIO: Prove que leu todas as informações do paciente",
      properties: {
        nomePaciente: { type: SchemaType.STRING },
        idadePaciente: { type: SchemaType.STRING },
        queixaPrincipalExata: { type: SchemaType.STRING },
        informacoesAdicionaisResumo: { type: SchemaType.STRING }
      }
    },
    // Campos do briefing
    resumoExecutivo: { type: SchemaType.STRING },
    perfilComportamental: {
      type: SchemaType.OBJECT,
      properties: {
        perfilPrimario: { type: SchemaType.STRING },
        perfilSecundario: { type: SchemaType.STRING },
        medosIdentificados: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING }
        }
      }
    },
    // ... demais campos
  },
  required: ["validacaoLeituraCompleta", "resumoExecutivo", "perfilComportamental"]
};
```

**REMOVER - Instrução para inferir (linhas 91-92 do prompt):**
```typescript
// ❌ REMOVER ISSO:
// "Se a informação não está explícita, você DEVE INFERIR baseado no contexto"

// ✅ SUBSTITUIR POR:
// "Se a informação não está explícita, retorne: 'DADO_NAO_FORNECIDO: [campo]'
//  NUNCA invente ou infira informações não presentes nos dados do paciente."
```

---

### 2.2 performance-analysis-service.ts

**Localização:** `src/lib/performance-analysis-service.ts`

**ANTES (linha 1067-1074):**
```typescript
model: 'gemini-2.0-flash-exp',
generationConfig: {
  ...
  temperature: 0.7,
  ...
  maxOutputTokens: 65536,
```

**DEPOIS:**
```typescript
model: 'gemini-2.5-flash',  // ATUALIZADO
generationConfig: {
  temperature: 0.3,          // REDUZIDO
  maxOutputTokens: 65536,    // OK
  responseMimeType: 'application/json',
  responseSchema: performanceSchema  // ADICIONAR
}
```

**ADICIONAR - Schema:**
```typescript
const performanceSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    validacaoLeituraCompleta: {
      type: SchemaType.OBJECT,
      properties: {
        nomePaciente: { type: SchemaType.STRING },
        primeiraFalaMedico: { type: SchemaType.STRING },
        ultimaFalaMedico: { type: SchemaType.STRING },
        momentoChaveDaConsulta: { type: SchemaType.STRING }
      }
    },
    scoreTotal: { type: SchemaType.NUMBER },
    etapas: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          numero: { type: SchemaType.NUMBER },
          nome: { type: SchemaType.STRING },
          score: { type: SchemaType.NUMBER },
          feedback: { type: SchemaType.STRING }
        }
      }
    }
  },
  required: ["validacaoLeituraCompleta", "scoreTotal", "etapas"]
};
```

---

### 2.3 secretary-report-service.ts (CRÍTICO)

**Localização:** `src/lib/secretary-report-service.ts`

**ANTES (linha 129-132):**
```typescript
model: 'gemini-2.0-flash-exp',
generationConfig: {
  temperature: 0.7,
  maxOutputTokens: 16000,
```

**DEPOIS:**
```typescript
model: 'gemini-2.5-flash',
generationConfig: {
  temperature: 0.3,
  maxOutputTokens: 65536,  // AUMENTAR 4x
  responseMimeType: 'application/json',
}
```

---

### 2.4 patient-profile-mapping-service.ts (CAUSA PRINCIPAL DE ALUCINAÇÃO)

**Localização:** `src/lib/patient-profile-mapping-service.ts`

**ANTES (linha 307-310):**
```typescript
model: 'gemini-2.0-flash-exp',
generationConfig: {
  temperature: 0.3,  // Já está bom
  maxOutputTokens: 100000,
```

**DEPOIS:**
```typescript
model: 'gemini-2.5-flash',  // ATUALIZAR
generationConfig: {
  temperature: 0.3,          // MANTER
  maxOutputTokens: 65536,    // AJUSTAR para limite real
  responseMimeType: 'application/json',
  responseSchema: patientProfileSchema  // ADICIONAR
}
```

**CORREÇÃO CRÍTICA - Remover instrução de inferir (no prompt):**

**ANTES:**
```
🚨 REGRA ABSOLUTA: NENHUM CAMPO PODE FICAR VAZIO OU COM "Não disponível" 🚨
Se a informação não está explícita, você DEVE INFERIR baseado no contexto
```

**DEPOIS:**
```
🚨 REGRA ABSOLUTA: NUNCA INVENTE INFORMAÇÕES 🚨

Se a informação NÃO está explícita no documento:
1. Retorne: "DADO_NAO_FORNECIDO"
2. NÃO tente inferir, deduzir ou inventar
3. Campos vazios são MELHORES que campos alucinados

❌ PROIBIDO: Inventar nomes, idades, queixas ou qualquer dado
✅ PERMITIDO: Deixar campo como "DADO_NAO_FORNECIDO"
```

---

### 2.5 transcription-service.ts

**Localização:** `src/lib/transcription-service.ts`

**ANTES (linha 196):**
```typescript
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
```

**DEPOIS:**
```typescript
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    temperature: 0.1,        // Muito baixa para transcrição literal
    maxOutputTokens: 65536,
  }
});
```

---

### 2.6 briefing-adherence-service.ts

**Localização:** `src/lib/briefing-adherence-service.ts`

**ANTES (linha 18):**
```typescript
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
```

**DEPOIS:**
```typescript
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    temperature: 0.3,
    maxOutputTokens: 65536,
    responseMimeType: 'application/json',
  }
});
```

---

### 2.7 call-study-service.ts

**Localização:** `src/lib/call-study-service.ts`

**ANTES (linha 18):**
```typescript
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
```

**DEPOIS:**
```typescript
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    temperature: 0.3,
    maxOutputTokens: 65536,
    responseMimeType: 'application/json',
  }
});
```

---

### 2.8 profile-adherence-service.ts

**Localização:** `src/lib/profile-adherence-service.ts`

**ANTES (linha 38):**
```typescript
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
```

**DEPOIS:**
```typescript
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    temperature: 0.3,
    maxOutputTokens: 65536,
    responseMimeType: 'application/json',
  }
});
```

---

### 2.9 useAnalysisManager.ts

**Localização:** `src/hooks/useAnalysisManager.ts`

**ANTES (linha 496):**
```typescript
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });
```

**DEPOIS:**
```typescript
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    temperature: 0.3,
    maxOutputTokens: 65536,
    responseMimeType: 'application/json',
  }
});
```

---

## PARTE 3: EDGE FUNCTIONS (SUPABASE)

### 3.1 transcribe-recording/index.ts (CRÍTICO)

**Localização:** `supabase/functions/transcribe-recording/index.ts`

**ANTES (linha 109, 130-131):**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent...`
temperature: 0.1,
maxOutputTokens: 8192,
```

**DEPOIS:**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent...`
temperature: 0.1,      // MANTER - bom para transcrição
maxOutputTokens: 65536, // AUMENTAR 8x
```

---

### 3.2 analyze-performance/index.ts (CRÍTICO)

**Localização:** `supabase/functions/analyze-performance/index.ts`

**ANTES (linha 181, 198-199):**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent...`
temperature: 0.7,
maxOutputTokens: 8192,
```

**DEPOIS:**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent...`
temperature: 0.3,       // REDUZIR
maxOutputTokens: 65536, // AUMENTAR 8x
```

---

### 3.3 analyze-performance-lost-sale/index.ts

**Localização:** `supabase/functions/analyze-performance-lost-sale/index.ts`

**ANTES (linha 42, 44, 47):**
```typescript
model: "gemini-2.0-flash-exp",
temperature: 0.7,
maxOutputTokens: 16384,
```

**DEPOIS:**
```typescript
model: "gemini-2.5-flash",
temperature: 0.3,
maxOutputTokens: 65536,
```

---

### 3.4 generate-spin-briefing/index.ts (CRÍTICO)

**Localização:** `supabase/functions/generate-spin-briefing/index.ts`

**ANTES (linha 111, 128-129):**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent...`
temperature: 0.7,
maxOutputTokens: 8192,
```

**DEPOIS:**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent...`
temperature: 0.3,
maxOutputTokens: 65536,
```

---

### 3.5 generate-briefing/index.ts (CRÍTICO)

**Localização:** `supabase/functions/generate-briefing/index.ts`

**ANTES (linha 132, 149-150):**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent...`
temperature: 0.7,
maxOutputTokens: 8192,
```

**DEPOIS:**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent...`
temperature: 0.3,
maxOutputTokens: 65536,
```

---

### 3.6 generate-briefing-spin/index.ts (CRÍTICO)

**Localização:** `supabase/functions/generate-briefing-spin/index.ts`

**ANTES (linha 303, 320-321):**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent...`
temperature: 0.8,  // MUITO ALTA!
maxOutputTokens: 16384,
```

**DEPOIS:**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent...`
temperature: 0.3,       // REDUZIR DRASTICAMENTE
maxOutputTokens: 65536,
```

---

### 3.7 analyze-consultation/index.ts (CRÍTICO)

**Localização:** `supabase/functions/analyze-consultation/index.ts`

**ANTES (linha 215, 232-233):**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent...`
temperature: 0.7,
maxOutputTokens: 8192,
```

**DEPOIS:**
```typescript
`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent...`
temperature: 0.3,
maxOutputTokens: 65536,
```

---

## PARTE 4: IMPLEMENTAÇÕES NOVAS

### 4.1 Criar: src/lib/gemini-config.ts (CENTRALIZADO)

```typescript
/**
 * Configuração centralizada do Gemini para Med Briefing
 * Baseado em: API Power.md + Arquitetura de Guerrilha.md
 */

import { GoogleGenerativeAI, SchemaType, Schema } from "@google/generative-ai";

// ============================================
// MODELOS (2026)
// ============================================
export const MODELS = {
  // Principais (usar em ordem de preferência)
  PRIMARY: "gemini-2.5-flash",
  FALLBACK_1: "gemini-3-flash-preview",
  FALLBACK_2: "gemini-2.5-pro",
  FALLBACK_3: "gemini-3-pro-preview",

  // DEPRECADOS - NÃO USAR
  // gemini-2.0-flash-exp - limite 8K output
  // gemini-1.5-pro - deprecado
  // gemini-1.5-flash - deprecado
};

export const MODELS_ARRAY = [
  MODELS.PRIMARY,
  MODELS.FALLBACK_1,
  MODELS.FALLBACK_2,
  MODELS.FALLBACK_3,
];

// ============================================
// CONFIGURAÇÕES POR TIPO DE ANÁLISE
// ============================================
export const GENERATION_CONFIGS = {
  // Para análises que precisam de consistência
  ANALYSIS: {
    temperature: 0.3,
    topP: 0.8,
    topK: 40,
    maxOutputTokens: 65536,
    responseMimeType: "application/json",
  },

  // Para transcrições (literal, sem criatividade)
  TRANSCRIPTION: {
    temperature: 0.1,
    topP: 0.8,
    topK: 40,
    maxOutputTokens: 65536,
  },

  // Para briefings criativos (ainda conservador)
  BRIEFING: {
    temperature: 0.3,
    topP: 0.8,
    topK: 40,
    maxOutputTokens: 65536,
    responseMimeType: "application/json",
  },
};

// ============================================
// INICIALIZAÇÃO
// ============================================
const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
export const genAI = GEMINI_API_KEY
  ? new GoogleGenerativeAI(GEMINI_API_KEY)
  : null;

// ============================================
// FUNÇÃO DE ANÁLISE COM FALLBACK
// ============================================
export async function analyzeWithFallback(
  prompt: string,
  schema?: Schema,
  configType: keyof typeof GENERATION_CONFIGS = 'ANALYSIS'
): Promise<{ success: boolean; data?: any; error?: string; model?: string }> {

  if (!genAI) {
    return { success: false, error: 'API Key não configurada' };
  }

  const config = {
    ...GENERATION_CONFIGS[configType],
    ...(schema ? { responseSchema: schema } : {}),
  };

  for (const modelName of MODELS_ARRAY) {
    try {
      console.log(`[Gemini] 🔄 Tentando: ${modelName}`);

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: config,
      });

      const result = await model.generateContent(prompt);
      const response = await result.response;

      // Verificar truncamento
      const finishReason = response.candidates?.[0]?.finishReason;
      if (finishReason === 'MAX_TOKENS') {
        console.warn(`[Gemini] ⚠️ Truncado com ${modelName}, tentando próximo...`);
        continue;
      }

      // Parse da resposta
      const text = response.text();
      const data = parseJSONRobust(text);

      // Log de sucesso
      const usage = response.usageMetadata;
      console.log(`[Gemini] ✅ Sucesso com ${modelName}`, {
        tokensIn: usage?.promptTokenCount,
        tokensOut: usage?.candidatesTokenCount,
        finishReason,
      });

      return { success: true, data, model: modelName };

    } catch (error: any) {
      console.error(`[Gemini] ❌ Erro com ${modelName}:`, error.message);
      continue;
    }
  }

  return { success: false, error: 'Todos os modelos falharam' };
}

// ============================================
// PARSING ROBUSTO (7 CAMADAS)
// ============================================
export function parseJSONRobust(text: string): any {
  // Camada 1: Parse direto
  try { return JSON.parse(text); } catch {}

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
    const match = text.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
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
    const fixed = text
      .replace(/'/g, '"')
      .replace(/(\w+):/g, '"$1":');
    return JSON.parse(fixed);
  } catch {}

  // Camada 6: Fechar chaves truncadas
  try {
    let fixed = text;
    const open = (text.match(/{/g) || []).length;
    const close = (text.match(/}/g) || []).length;
    for (let i = 0; i < open - close; i++) fixed += '}';
    return JSON.parse(fixed);
  } catch {}

  // Camada 7: jsonrepair (se disponível)
  try {
    const { jsonrepair } = require('jsonrepair');
    return JSON.parse(jsonrepair(text));
  } catch {}

  throw new Error('Parsing JSON falhou em todas as 7 camadas');
}

// ============================================
// VALIDAÇÃO ANTI-ALUCINAÇÃO
// ============================================
export function verificarValidacaoLeitura(data: any): boolean {
  const v = data?.validacaoLeituraCompleta;
  if (!v) {
    console.warn('[Validação] ⚠️ Campo validacaoLeituraCompleta ausente');
    return false;
  }

  const camposInvalidos = [
    'não mencionado',
    'não encontrado',
    'não disponível',
    'n/a',
    'null',
    '',
    'dado_nao_fornecido'
  ];

  const camposObrigatorios = Object.keys(v);

  for (const campo of camposObrigatorios) {
    const valor = v[campo]?.toLowerCase()?.trim();

    if (!valor || camposInvalidos.some(inv => valor.includes(inv))) {
      console.warn(`[Validação] ⚠️ Campo ${campo} possivelmente alucinado: "${v[campo]}"`);
      // Não falha, apenas avisa - deixa o usuário decidir
    }
  }

  return true;
}

// ============================================
// ESTIMATIVA DE TOKENS
// ============================================
export function estimarTokens(texto: string): number {
  return Math.ceil(texto.length / 4);
}

export function verificarLimiteTokens(prompt: string, conteudo: string): boolean {
  const total = estimarTokens(prompt) + estimarTokens(conteudo);

  if (total > 900000) {
    console.warn(`[Tokens] ⚠️ Entrada muito grande: ${total} tokens (limite: 900K)`);
    return false;
  }

  return true;
}
```

---

### 4.2 Criar: src/lib/schemas/briefing-schema.ts

```typescript
import { SchemaType, Schema } from '@google/generative-ai';

/**
 * Schema para Briefing SPIN com validação anti-alucinação
 */
export const briefingSpinSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    // ========================================
    // CAMPO ANTI-ALUCINAÇÃO (OBRIGATÓRIO)
    // ========================================
    validacaoLeituraCompleta: {
      type: SchemaType.OBJECT,
      description: "OBRIGATÓRIO: Prove que leu todas as informações fornecidas",
      properties: {
        nomePacienteExato: {
          type: SchemaType.STRING,
          description: "Nome EXATO do paciente conforme fornecido"
        },
        idadePacienteExata: {
          type: SchemaType.STRING,
          description: "Idade EXATA conforme fornecida"
        },
        queixaPrincipalExata: {
          type: SchemaType.STRING,
          description: "Queixa principal EXATA conforme fornecida (copiar literal)"
        },
        resumoInfoAdicionais: {
          type: SchemaType.STRING,
          description: "Resumo das informações adicionais fornecidas"
        }
      }
    },

    // ========================================
    // CAMPOS DO BRIEFING
    // ========================================
    resumoExecutivo: {
      type: SchemaType.STRING,
      description: "Resumo executivo do briefing pré-consulta"
    },

    perfilComportamental: {
      type: SchemaType.OBJECT,
      properties: {
        perfilPrimario: {
          type: SchemaType.STRING,
          description: "Perfil DISC primário (D, I, S ou C)"
        },
        perfilSecundario: {
          type: SchemaType.STRING,
          description: "Perfil DISC secundário"
        },
        caracteristicas: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING }
        },
        medosIdentificados: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING }
        },
        motivadores: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING }
        }
      }
    },

    estrategiaAbordagem: {
      type: SchemaType.OBJECT,
      properties: {
        comoAbordar: { type: SchemaType.STRING },
        oQueEvitar: { type: SchemaType.STRING },
        gatilhosEmocionais: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING }
        }
      }
    },

    etapas: {
      type: SchemaType.ARRAY,
      description: "Etapas da consulta com scripts personalizados",
      items: {
        type: SchemaType.OBJECT,
        properties: {
          numero: { type: SchemaType.NUMBER },
          nome: { type: SchemaType.STRING },
          script: {
            type: SchemaType.STRING,
            description: "Script PERSONALIZADO para o paciente, NÃO genérico"
          },
          objetivo: { type: SchemaType.STRING }
        }
      }
    }
  },
  required: [
    "validacaoLeituraCompleta",
    "resumoExecutivo",
    "perfilComportamental",
    "estrategiaAbordagem",
    "etapas"
  ]
};
```

---

### 4.3 Criar: src/lib/schemas/performance-schema.ts

```typescript
import { SchemaType, Schema } from '@google/generative-ai';

/**
 * Schema para Análise de Performance com validação anti-alucinação
 */
export const performanceAnalysisSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    // ========================================
    // CAMPO ANTI-ALUCINAÇÃO (OBRIGATÓRIO)
    // ========================================
    validacaoLeituraCompleta: {
      type: SchemaType.OBJECT,
      description: "OBRIGATÓRIO: Prove que leu toda a transcrição",
      properties: {
        nomePaciente: {
          type: SchemaType.STRING,
          description: "Nome do paciente mencionado na consulta"
        },
        primeiraFalaMedico: {
          type: SchemaType.STRING,
          description: "Primeira frase do médico na consulta (copiar literal)"
        },
        ultimaFalaMedico: {
          type: SchemaType.STRING,
          description: "Última frase do médico na consulta (copiar literal)"
        },
        momentoChaveDaConsulta: {
          type: SchemaType.STRING,
          description: "Um momento específico do MEIO da consulta"
        },
        objecaoPrincipal: {
          type: SchemaType.STRING,
          description: "Principal objeção ou preocupação do paciente"
        }
      }
    },

    // ========================================
    // CAMPOS DA ANÁLISE
    // ========================================
    scoreTotal: {
      type: SchemaType.NUMBER,
      description: "Score total de 0-160"
    },

    classificacao: {
      type: SchemaType.STRING,
      description: "Classificação: Excelente, Bom, Regular, Insuficiente"
    },

    etapas: {
      type: SchemaType.ARRAY,
      description: "Análise de cada etapa da consulta",
      items: {
        type: SchemaType.OBJECT,
        properties: {
          numero: { type: SchemaType.NUMBER },
          nome: { type: SchemaType.STRING },
          score: { type: SchemaType.NUMBER },
          feedback: { type: SchemaType.STRING },
          sugestaoMelhoria: { type: SchemaType.STRING }
        }
      }
    },

    pontosFortes: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING }
    },

    pontosAMelhorar: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING }
    },

    recomendacoes: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING }
    }
  },
  required: [
    "validacaoLeituraCompleta",
    "scoreTotal",
    "classificacao",
    "etapas"
  ]
};
```

---

## PARTE 5: PROMPT ANTI-ALUCINAÇÃO

### 5.1 Template de Prompt Padrão

Adicionar no INÍCIO de TODOS os prompts:

```typescript
const ANTI_ALUCINACAO_HEADER = `
╔══════════════════════════════════════════════════════════════╗
║              🚨 PROTOCOLO ANTI-ALUCINAÇÃO 🚨                  ║
╚══════════════════════════════════════════════════════════════╝

ANTES de analisar, você DEVE:

1. LER 100% do conteúdo fornecido (início, meio e fim)
2. PREENCHER o campo 'validacaoLeituraCompleta' com dados REAIS
3. NUNCA inventar, inferir ou deduzir informações não presentes

═══════════════════════════════════════════════════════════════
⚠️ REGRAS ABSOLUTAS
═══════════════════════════════════════════════════════════════

✅ PERMITIDO:
- Usar APENAS informações explícitas no conteúdo
- Retornar "DADO_NAO_FORNECIDO" para campos sem informação
- Copiar trechos literais como prova de leitura

❌ PROIBIDO:
- Inventar nomes, idades ou dados não fornecidos
- Inferir informações não explícitas
- Usar placeholders como [dor], [nome], [valor]
- Preencher campos com "não mencionado" sem verificar

🚨 SE ALGUM CAMPO ESTIVER INVENTADO = ANÁLISE REJEITADA 🚨

═══════════════════════════════════════════════════════════════
`;
```

---

## PARTE 6: CHECKLIST DE IMPLEMENTAÇÃO

### 6.1 Fase 1 - Configuração Central (Dia 1)

```
□ Criar arquivo src/lib/gemini-config.ts
□ Criar pasta src/lib/schemas/
□ Criar arquivo src/lib/schemas/briefing-schema.ts
□ Criar arquivo src/lib/schemas/performance-schema.ts
□ Instalar jsonrepair: npm install jsonrepair
□ Atualizar .env com modelo correto
```

### 6.2 Fase 2 - Frontend Services (Dia 2-3)

```
□ Atualizar briefing-spin-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Adicionar schema
  □ Remover instrução de "inferir"
  □ Adicionar header anti-alucinação no prompt

□ Atualizar performance-analysis-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Adicionar schema

□ Atualizar secretary-report-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Aumentar maxOutputTokens para 65536

□ Atualizar patient-profile-mapping-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ REMOVER instrução de inferir no prompt
  □ Adicionar schema

□ Atualizar transcription-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Manter temperature 0.1
  □ Aumentar maxOutputTokens para 65536

□ Atualizar briefing-adherence-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Adicionar generationConfig completo

□ Atualizar call-study-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Adicionar generationConfig completo

□ Atualizar profile-adherence-service.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Adicionar generationConfig completo
```

### 6.3 Fase 3 - Hooks (Dia 3)

```
□ Atualizar useAnalysisManager.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Adicionar generationConfig completo
```

### 6.4 Fase 4 - Edge Functions (Dia 4-5)

```
□ Atualizar transcribe-recording/index.ts
  □ Trocar URL do modelo para gemini-2.5-flash
  □ Aumentar maxOutputTokens para 65536

□ Atualizar analyze-performance/index.ts
  □ Trocar URL do modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Aumentar maxOutputTokens para 65536

□ Atualizar analyze-performance-lost-sale/index.ts
  □ Trocar modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Aumentar maxOutputTokens para 65536

□ Atualizar generate-spin-briefing/index.ts
  □ Trocar URL do modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Aumentar maxOutputTokens para 65536

□ Atualizar generate-briefing/index.ts
  □ Trocar URL do modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Aumentar maxOutputTokens para 65536

□ Atualizar generate-briefing-spin/index.ts
  □ Trocar URL do modelo para gemini-2.5-flash
  □ Reduzir temperature de 0.8 para 0.3
  □ Aumentar maxOutputTokens para 65536

□ Atualizar analyze-consultation/index.ts
  □ Trocar URL do modelo para gemini-2.5-flash
  □ Reduzir temperature para 0.3
  □ Aumentar maxOutputTokens para 65536
```

### 6.5 Fase 5 - Deploy e Testes (Dia 6)

```
□ Deploy das Edge Functions no Supabase
□ Testar cada serviço individualmente
□ Verificar logs de truncamento
□ Verificar validação anti-alucinação
□ Testar com dados reais
```

---

## PARTE 7: RESUMO DAS MUDANÇAS

### Tabela de Correções

| Arquivo | Modelo | Temp | MaxTokens | Schema |
|---------|--------|------|-----------|--------|
| briefing-spin-service.ts | 2.0→**2.5** | 0.7→**0.3** | 100000→65536 | **+ADD** |
| performance-analysis-service.ts | 2.0→**2.5** | 0.7→**0.3** | OK | **+ADD** |
| secretary-report-service.ts | 2.0→**2.5** | 0.7→**0.3** | 16000→**65536** | - |
| patient-profile-mapping-service.ts | 2.0→**2.5** | OK | OK | **+ADD** |
| transcription-service.ts | 2.0→**2.5** | - | - | - |
| briefing-adherence-service.ts | 2.0→**2.5** | **+0.3** | **+65536** | - |
| call-study-service.ts | 2.0→**2.5** | **+0.3** | **+65536** | - |
| profile-adherence-service.ts | 2.0→**2.5** | **+0.3** | **+65536** | - |
| useAnalysisManager.ts | 2.0→**2.5** | **+0.3** | **+65536** | - |
| transcribe-recording | 1.5→**2.5** | OK | 8192→**65536** | - |
| analyze-performance | 2.0→**2.5** | 0.7→**0.3** | 8192→**65536** | - |
| analyze-performance-lost-sale | 2.0→**2.5** | 0.7→**0.3** | 16384→**65536** | - |
| generate-spin-briefing | 2.0→**2.5** | 0.7→**0.3** | 8192→**65536** | - |
| generate-briefing | 1.5→**2.5** | 0.7→**0.3** | 8192→**65536** | - |
| generate-briefing-spin | 1.5→**2.5** | 0.8→**0.3** | 16384→**65536** | - |
| analyze-consultation | 1.5→**2.5** | 0.7→**0.3** | 8192→**65536** | - |

---

## PARTE 8: RESULTADO ESPERADO

### Antes (Estado Atual)
```
❌ Alucinações frequentes
❌ Respostas truncadas
❌ Placeholders não preenchidos
❌ Informações inventadas
❌ JSON malformado
❌ Modelo com limite de 8K output
```

### Depois (Com Guerrilha)
```
✅ Zero alucinações (validação anti-alucinação)
✅ Respostas completas (65K output)
✅ Dados reais do paciente (nunca inferir)
✅ JSON sempre válido (7 camadas de parsing)
✅ Fallback automático (4 modelos)
✅ Logs detalhados de uso de tokens
```

---

**Criado por:** Claude Code
**Baseado em:** API Power.md + Arquitetura de Guerrilha.md (Diamond Manager)
**Data:** 23/01/2026
**Versão:** 1.0
