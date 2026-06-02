# Configurações a Serem Feitas

Arquivo de pendências técnicas — diagnósticos identificados que ainda não foram corrigidos.
Cada item aqui descreve o problema, o impacto e a solução proposta, mas **não está implementado**.

---

## 1. CORS no Gemini — IA chamada direto do browser

**Quando foi identificado:** 2026-05-21
**Origem:** Erro em produção (Vercel) ao gerar Briefing SPIN
**Severidade:** 🔴 **Crítico** quando ocorre (todas as features de IA quebram em produção)
**Status atual:** Ocorreu uma única vez, depois voltou a funcionar — **mas é falha estrutural, não pontual**

### Mensagem do erro

```
Access to fetch at 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'
from origin 'https://med-briefing-2-0-0.vercel.app'
has been blocked by CORS policy:
No 'Access-Control-Allow-Origin' header is present on the requested resource.

[BriefingSpin] Erro ao gerar briefing: [GoogleGenerativeAI Error]:
Error fetching from https://generativelanguage.googleapis.com/...: Failed to fetch
```

### O que está acontecendo

```
[Browser do usuário]  ─❌──→  [Google Gemini API]
        ↑ med-briefing-2-0-0.vercel.app
```

O frontend chama a API do Gemini **diretamente do browser**. O Google bloqueia (não autoriza CORS para origens web) e o browser barra a leitura da resposta.

### Por que começou a acontecer

Possibilidades não confirmadas:
1. Google apertou a política de CORS (vêm fazendo aos poucos)
2. Mudança no SDK `@google/generative-ai`
3. Algum proxy que existia (talvez via `vercel.json` rewrites) deixou de funcionar
4. API key tinha HTTP referrer permitido para `med-briefing-2-0-0.vercel.app` e foi removido

### Problema oculto MAIOR (segurança)

```ts
const model = genAI.getGenerativeModel({ ... })
const result = await model.generateContent(prompt)
```

Esse código roda **no browser** do usuário. Para funcionar, a `API_KEY` do Google está **embedada no bundle JavaScript** publicado no Vercel.

**Qualquer pessoa pode:**
1. Abrir `https://med-briefing-2-0-0.vercel.app`
2. F12 → Sources → procurar `vendor-gemini`
3. **Roubar a API key**
4. Gerar custo na conta Google do projeto

O CORS só está **revelando** o problema que já existia.

### Features afetadas

| Feature | Arquivo |
|---|---|
| Mapeamento de Perfil | `src/lib/patient-profile-mapping-service.ts` |
| Briefing SPIN | `src/lib/briefing-spin-service.ts` |
| Performance Analysis | `src/lib/performance-analysis-service.ts` |
| Secretary Closing | `src/lib/secretary-closing-service.ts` |
| Secretary Report | `src/lib/secretary-report-service.ts` |
| Transcrições (se usam Gemini) | a verificar |

### Solução proposta

Arquitetura correta:

```
[Browser]  ──→  [Backend seguro]  ──→  [Google Gemini]
                  ↑ guarda a key, faz a chamada
```

**Caminho mais curto:** mover as chamadas Gemini para **Supabase Edge Functions** (o projeto já usa Supabase).

**Esforço estimado:** algumas horas — uma Edge Function por feature, ou uma genérica que aceita prompt + configType.

**Ordem sugerida de migração (por criticidade de uso):**
1. Briefing SPIN
2. Mapeamento de Perfil
3. Performance Analysis
4. Secretary Closing
5. Secretary Report

### Probabilidade de reincidência

- Em **dev local** (`localhost`): pode funcionar mesmo assim, regras de CORS diferentes
- Em **produção (Vercel)**: vai acontecer de novo. É questão de tempo. Da próxima vez pode quebrar tudo de IA por completo

---

## 2. Parse de JSON da IA — retries placebo + parser robusto não utilizado

**Quando foi identificado:** 2026-05-21
**Origem:** Erro ocasional `JSON inválido após múltiplas tentativas` no Mapeamento de Perfil
**Severidade:** 🟡 **Médio** — quebra geração ocasionalmente (~1% das chamadas estimado)
**Status atual:** Ocorreu uma vez, mas é certo que vai acontecer de novo (matematicamente)

### Mensagem do erro

```
JSON inválido após múltiplas tentativas:
Expected ',' or ']' after array element in JSON at position 7902 (line 132 column 3)
```

### Origem exata no código

`src/lib/patient-profile-mapping-service.ts:396`

```ts
if (attempt === 4) {
  throw new Error(`JSON inválido após múltiplas tentativas: ${parseError.message}`);
}
```

### 4 falhas críticas na lógica atual

#### 1. Retries são placebo

```ts
for (let attempt = 0; attempt < 5; attempt++) {
  try {
    jsonText = aggressiveCommaFix(jsonText);  // ← mesma função
    jsonText = attemptJsonFix(jsonText);      // ← mesma função
    jsonText = jsonrepair(jsonText);          // ← mesma função
    mappingData = JSON.parse(jsonText);
    break;
  } catch (e) {
    if (attempt === 4) throw new Error(...)
  }
}
```

Aplica exatamente as mesmas correções 5x na mesma string. Se falhou na 1ª tentativa, vai falhar nas 4 seguintes. As "múltiplas tentativas" são teatro.

#### 2. Não usa o parser robusto que já existe

Em `src/lib/gemini-config.ts:157` existe `parseJSONRobust` com **7 camadas** de recuperação progressiva:
- Camada 1: parse direto
- Camada 2: limpar markdown
- Camada 3: extrair JSON de texto misto
- Camada 4: remover caracteres invisíveis
- Camada 5: corrigir aspas
- Camada 6: fechar chaves truncadas
- Camada 7: jsonrepair

O `patient-profile-mapping-service.ts` ignora isso e usa funções locais inferiores.

#### 3. Regex podem CORROMPER o JSON

`aggressiveCommaFix` aplica padrões como `"(\s+)" → '", "'` cegamente. Se uma string contém `"texto interno"`, vira `", "texto interno", "`, **destruindo a estrutura**. JSON válido pode virar inválido.

#### 4. Sem log do JSON quebrado

Em `briefing-spin-service.ts:466` o JSON com erro é salvo no `sessionStorage` para debug. O `patient-profile-mapping-service.ts` **não tem esse log** — quando falha, fica sem o JSON original pra inspecionar.

### Probabilidade de reincidência

Assumindo taxa típica de **~1%** de falha por chamada do Gemini sem `responseSchema`:

| Cenário | Probabilidade de ≥ 1 falha |
|---|---|
| 10 chamadas | ~10% |
| 50 chamadas | ~40% |
| 100 chamadas | ~63% |
| Equipe de 5 médicos × 50 chamadas | ~92% |
| 6 meses de uso real | ~100% |

### Mitigação parcial já no código

- `temperature: 0.3` baixa
- `topP: 0.8` conservador
- `jsonrepair` no caminho de fallback
- `responseMimeType: 'application/json'` ativo

Isso explica por que aconteceu **só 1 vez** — funciona na maioria das vezes, não em todas.

### Solução proposta

1. Trocar o trecho `attemptJsonFix` + retry placebo pelo `parseJSONRobust` que já existe
2. Adicionar `responseSchema` na config do Gemini (forçar validação server-side)
3. Adicionar log do JSON original no `sessionStorage` (padrão do `briefing-spin-service.ts`)

**Esforço estimado:** ~10 linhas de código alteradas em cada service que usa Gemini.

### Features com o mesmo padrão problemático

| Feature | Arquivo |
|---|---|
| Mapeamento de Perfil | `src/lib/patient-profile-mapping-service.ts` (já falhou aqui) |
| Briefing SPIN | `src/lib/briefing-spin-service.ts` |
| Performance Analysis | `src/lib/performance-analysis-service.ts` |
| Secretary Closing | `src/lib/secretary-closing-service.ts` |
| Secretary Report | `src/lib/secretary-report-service.ts` |

---

## Prioridade sugerida

| # | Item | Urgência | Esforço |
|---|---|---|---|
| 1 | Mover Gemini para Edge Function (CORS + segurança da API key) | 🔴 Alta | ~2-4h |
| 2 | Trocar parser de JSON pelo `parseJSONRobust` + adicionar `responseSchema` | 🟡 Média | ~1-2h |

Quando o item 1 for resolvido, o item 2 fica trivial — basta atualizar o código em um único lugar (a Edge Function).

---

_Documento criado em 2026-05-21 após diagnósticos de erros em produção._
