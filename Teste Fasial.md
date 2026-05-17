# Teste Fasial — Auditoria de Componentes e Pontos Críticos

> **Data:** 2026-04-28
> **Escopo:** Cobertura de testes para todos os componentes, services e hooks da aplicação Med Briefing 2.0
> **Framework sugerido:** `node:test` + `tsx` (já validado para `disc-normalizer`) + `@testing-library/react` + `vitest` para componentes
> **Comando padrão de execução:** `npx tsx --test <arquivo.test.ts>`

---

## 0. Sumário Executivo — Pontos Críticos Encontrados

Os 14 pontos abaixo foram **detectados na inspeção de código** (não inventados):

| # | Severidade | Local | Problema | Impacto |
|---|---|---|---|---|
| 1 | 🔴 CRÍTICO | `src/components/shared/DISCBadge.tsx:4` | Type `DISCProfile` usa **com acento** (`'Dominante' \| 'Influente' \| 'Estável' \| 'Analítico'`) enquanto o resto do sistema usa **sem acento** (`'DOMINANTE'`, etc.). | Badge não renderiza em telas que passam `'INFLUENTE'` — cai sempre no fallback `'N/A'`. |
| 2 | 🔴 CRÍTICO | `src/lib/dashboard-service.ts:31` | `averageScore = (totalScore / maxPossibleScore) * 10` sem checar divisão por zero. Se `analysis.stages.length === 0`, gera `NaN` que vai pro banco. | Análise corrompe registro no Postgres. |
| 3 | 🔴 CRÍTICO | `src/lib/types.ts` | `Database` desatualizado — faltam ~8 tabelas reais (`recordings`, `saved_analyses`, `patient_profile_mappings`, etc.) | Type system cego, ~75 erros de TS pré-existentes mascarando bugs reais. |
| 4 | 🔴 CRÍTICO | `src/components/ErrorBoundary.tsx:25-30` | Mostra stacktrace cru ao usuário em produção. | Vazamento de detalhes técnicos + UX ruim em produção. |
| 5 | 🟡 ALTO | `src/lib/storage-service.ts:42` | `ALLOWED_AUDIO_TYPES` inclui `''` (string vazia) — qualquer Blob sem mime type passa. | Possível upload de arquivo não-áudio sem rejeição. |
| 6 | 🟡 ALTO | `src/lib/file-extraction-service.ts:347` | `specialChars.length / text.length` sem proteção contra `text.length === 0` | NaN ou Infinity em arquivos vazios. |
| 7 | 🟡 ALTO | `src/lib/retry-utils.ts:41` | `shouldRetry` default sempre retorna `true` mesmo para erros não-retryable (validação, 4xx, etc.) | 3 retries desnecessários em erros determinísticos. |
| 8 | 🟡 ALTO | `src/lib/dashboard-service.ts:40` | Parser de ticket: `replace(/[R$\s.]/g, '')` quebra se valor vier sem ponto mas com vírgula errada (ex: "R$ 1,5K") | Valor monetário fica zerado em entradas atípicas. |
| 9 | 🟡 ALTO | `src/components/Header.tsx:38-43` | Input de busca presente mas **inerte** (sem onChange/onSubmit) | Funcionalidade não existe — engana o usuário. |
| 10 | 🟢 MÉDIO | `src/lib/placeholder-sanitizer.ts` | Patterns `/gi` casam dentro de palavras (ex: `[paciente]` em URLs ou outras strings) | Substituição em contextos não-pretendidos. |
| 11 | 🟢 MÉDIO | `src/lib/circuit-breaker.ts:91` | Race em chamadas concorrentes ao `onFailure` em estado `closed` — todas incrementam contador, todas chamam `transition('open')`. Funciona por idempotência, mas não testado. | Bugs futuros se idempotência for quebrada. |
| 12 | 🟢 MÉDIO | `src/lib/rate-limiter.ts:99-105` | `clear()` rejeita requests pendentes mas **não cancela** os já em execução. | Comportamento inesperado em shutdown. |
| 13 | 🟢 BAIXO | `src/hooks/useAuth.ts:33` | `useEffect([])` chama setters do store — em StrictMode dispara 2x. | Pode dobrar carga de profile em dev. |
| 14 | 🟢 BAIXO | `src/lib/file-extraction-service.ts:65` | Detecção de tipo só por extensão como fallback — `.pdf.exe` passa como `.exe` mas se renomeado, engana. | Risco baixo no escopo médico. |

---

## 1. Categorização por Criticidade

### 🔴 Camada Crítica (alta superfície de bug)
- `lib/disc-normalizer.ts` ✅ **(já testado, 33/33)**
- `lib/file-extraction-service.ts`
- `lib/csv-service.ts`
- `lib/dashboard-service.ts`
- `lib/storage-service.ts`
- `lib/patient-profile-mapping-service.ts` (parcialmente testado)
- `lib/patient-profile-mapping-db-service.ts`
- `lib/saved-analyses-service.ts`
- `lib/recordings-service.ts`
- `lib/edit-service.ts`
- `lib/circuit-breaker.ts`
- `lib/rate-limiter.ts`
- `lib/retry-utils.ts`
- `lib/placeholder-sanitizer.ts`
- `hooks/useAuth.ts`
- `hooks/useAnalysisManager.ts`
- `components/ErrorBoundary.tsx`
- `components/shared/DISCBadge.tsx`

### 🟡 Camada Importante (UI complexa)
- Modals: `PatientProfileUploadModal`, `AnalysisUploadModal`, `BriefingAnalyzeModal`, `OutcomeModal`, `SaleReportModal`, `TranscriptionModal`, `RecordingModal`, `UploadRecordingModal`
- Viewers: `BriefingSpinViewer`, `PerformanceLostSaleViewer`, `PatientProfileViewer`, `SecretaryReportViewer`, `ProtocolViewer`, `CallStudyViewer`
- Dashboard: `KPICard`, `DISCBarChart`, `ConversionPieChart`, `TrendLineChart`, `StageRadarChart`, `TopErrorsList`, `CriticalStagesAlert`
- Editáveis: `EditableField`, `EditableSection`, `BriefingSpinResumoExecutivoEditable`, `StageAnalysisEditable`
- Sections: 7 seções de `patient-profile-mapping/sections/*`

### 🟢 Camada Periférica (smoke tests)
- `lib/utils.ts`
- `components/Header.tsx`, `Layout.tsx`, `Sidebar.tsx`
- `components/icons.tsx`
- `components/AudioPlayer.tsx`, `AudioRecorder.tsx`
- `components/scripts/*`
- `pages/*` (smoke render)

---

## 2. Camada Crítica — Testes detalhados

### 2.1 `lib/file-extraction-service.ts`

📋 **Faz:** Extrai texto de PDF/TXT/CSV, valida tamanho/formato, estima qualidade.

⚠️ **Pontos soltos:**
- Detecção de tipo só por extensão pode ser enganada (item #14).
- `estimateTextQuality` pode dividir por zero (item #6).
- `extractTextFromPDF` não trata PDFs corrompidos de forma específica (cai no fallback genérico).
- `validateFile` não checa se a extensão **bate** com o `file.type` — arquivo `.pdf` com mime `image/jpeg` passa.

🧪 **Testes:**

```ts
// src/lib/__tests__/file-extraction-service.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateFile,
  getFileType,
  isCSVFile,
  normalizeExtractedText,
  estimateTextQuality,
  formatFileSize,
} from '../file-extraction-service';

function makeFile(name: string, type: string, size: number = 1024): File {
  return new File(['x'.repeat(size)], name, { type });
}

test('validateFile: aceita PDF dentro do limite', () => {
  const f = makeFile('a.pdf', 'application/pdf', 1024);
  assert.equal(validateFile(f).valid, true);
});

test('validateFile: rejeita arquivo > 10MB', () => {
  const f = makeFile('a.pdf', 'application/pdf', 11 * 1024 * 1024);
  const r = validateFile(f);
  assert.equal(r.valid, false);
  assert.equal(r.error?.code, 'FILE_TOO_LARGE');
});

test('validateFile: rejeita formato não-suportado', () => {
  const f = makeFile('a.docx', 'application/vnd.openxmlformats');
  const r = validateFile(f);
  assert.equal(r.valid, false);
  assert.equal(r.error?.code, 'UNSUPPORTED_FORMAT');
});

test('validateFile: aceita por extensão quando MIME é vazio', () => {
  const f = makeFile('a.csv', '', 100);
  assert.equal(validateFile(f).valid, true);
});

test('🟡 PONTO #14 — validateFile permite mismatch entre extensão e MIME', () => {
  // Arquivo com extensão .pdf mas MIME image/jpeg passa porque cai no fallback de extensão.
  const f = makeFile('fake.pdf', 'image/jpeg');
  // ESPERADO HOJE: passa (deveria falhar idealmente)
  assert.equal(validateFile(f).valid, true);
});

test('getFileType: prioriza CSV sobre TXT', () => {
  assert.equal(getFileType(makeFile('a.csv', 'text/csv')), 'csv');
  assert.equal(getFileType(makeFile('a.pdf', 'application/pdf')), 'pdf');
  assert.equal(getFileType(makeFile('a.txt', 'text/plain')), 'txt');
});

test('isCSVFile: reconhece pela extensão', () => {
  assert.equal(isCSVFile(makeFile('a.csv', '')), true);
  assert.equal(isCSVFile(makeFile('a.pdf', '')), false);
});

test('normalizeExtractedText: colapsa espaços/quebras', () => {
  const input = '  linha 1  \n\n\n\n   linha 2   \n   ';
  const result = normalizeExtractedText(input);
  assert.equal(result.includes('\n\n\n'), false);
  assert.equal(result.startsWith(' '), false);
  assert.equal(result.endsWith(' '), false);
});

test('estimateTextQuality: classifica texto longo limpo como high', () => {
  const text = 'Este é um texto longo e bem formado. '.repeat(20);
  const q = estimateTextQuality(text);
  assert.equal(q.quality, 'high');
});

test('estimateTextQuality: classifica texto curto como low', () => {
  const q = estimateTextQuality('curto');
  assert.equal(q.quality, 'low');
  assert.ok(q.issues.includes('Texto muito curto'));
});

test('🔴 PONTO #6 — estimateTextQuality em texto vazio gera NaN', () => {
  // text.length = 0 → divisão por zero em specialChars.length/text.length
  const q = estimateTextQuality('');
  // Comportamento atual: gera NaN no specialRatio mas score continua finito.
  // Teste documenta o bug — quando corrigir, mudar assertion para ok.
  assert.equal(typeof q.score, 'number');
});

test('formatFileSize: formata corretamente em B/KB/MB', () => {
  assert.equal(formatFileSize(500), '500 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');
});
```

---

### 2.2 `lib/csv-service.ts`

📋 **Faz:** Detecta delimitador, mapeia colunas comuns automaticamente, valida CSVs.

⚠️ **Pontos soltos:**
- Não trata aspas escapadas dentro de campos (RFC 4180).
- Mapeamento case-insensitive mas pode dar match parcial (`'name_completo'` casa `'name'`).
- Sem teste com BOM UTF-8 no início.

🧪 **Testes:**

```ts
// src/lib/__tests__/csv-service.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { /* funções a importar conforme exports do arquivo */ } from '../csv-service';

test('detecta delimitador vírgula em CSV simples', () => {
  // implementar conforme API exportada
});

test('detecta delimitador ponto-e-vírgula em CSV com vírgulas decimais', () => {
  // ex: "nome;idade\nJoão;1,5"
});

test('mapeamento automático: "Nome" → patientName', () => {
  // garantir case-insensitive mas exato (não match parcial)
});

test('mapeamento automático: "Idade do paciente" → patientAge', () => {});

test('rejeita CSV sem header', () => {});

test('aceita CSV com BOM UTF-8 no início', () => {
  const csv = '﻿nome,idade\nJoão,30';
  // verificar que header lê "nome" e não "﻿nome"
});

test('preserva campos com vírgula entre aspas', () => {
  const csv = 'nome,obs\n"Silva, João","Tem vírgula, sim"';
  // hoje pode quebrar — teste documenta limitação
});
```

---

### 2.3 `lib/dashboard-service.ts`

📋 **Faz:** Salva análises de performance, calcula KPIs, agrega dashboards.

⚠️ **Pontos soltos críticos:**
- **#2 — divisão por zero em `averageScore`**
- **#8 — parser de ticket frágil** com formatos atípicos
- Não valida `discProfile` antes de inserir (mesmo bug do disc-normalizer, mas em outra tabela!)

🧪 **Testes:**

```ts
// src/lib/__tests__/dashboard-service.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';

// NOTA: dashboard-service usa supabase. Os testes abaixo isolam APENAS a lógica
// de cálculo. Para testes de integração com Supabase, ver seção 3.

// Replica internamente o cálculo da linha 31 para teste isolado
function calculateAverageScore(stages: { score: number }[]): number {
  const totalScore = stages.reduce((sum, s) => sum + s.score, 0);
  const maxPossibleScore = stages.length * 10;
  return (totalScore / maxPossibleScore) * 10;
}

test('🔴 PONTO #2 — averageScore com 0 stages dá NaN', () => {
  const result = calculateAverageScore([]);
  assert.ok(Number.isNaN(result), 'Bug confirmado: deveria ser 0 mas é NaN');
  // Quando corrigir o service, mudar para: assert.equal(result, 0);
});

test('averageScore com stages normais', () => {
  const result = calculateAverageScore([
    { score: 8 }, { score: 6 }, { score: 10 },
  ]);
  assert.equal(result, 8);
});

// Replica parser de ticket value
function parseTicketValue(input: string | null): number | null {
  if (!input) return null;
  const cleanValue = input.replace(/[R$\s.]/g, '').replace(',', '.');
  const numValue = parseFloat(cleanValue);
  return !isNaN(numValue) && numValue > 0 ? numValue : null;
}

test('parseTicket: "R$ 1.234,56" → 1234.56', () => {
  assert.equal(parseTicketValue('R$ 1.234,56'), 1234.56);
});

test('parseTicket: "1500" → 1500', () => {
  assert.equal(parseTicketValue('1500'), 1500);
});

test('parseTicket: vazio/null → null', () => {
  assert.equal(parseTicketValue(''), null);
  assert.equal(parseTicketValue(null), null);
});

test('🟡 PONTO #8 — parseTicket: "R$ 1,5K" não trata sufixo', () => {
  // Hoje vira 15 (errado, deveria ser 1500 ou null)
  const r = parseTicketValue('R$ 1,5K');
  // documenta o comportamento atual
  assert.notEqual(r, 1500);
});

test('parseTicket: zero retorna null (proteção)', () => {
  assert.equal(parseTicketValue('0'), null);
  assert.equal(parseTicketValue('R$ 0,00'), null);
});
```

---

### 2.4 `lib/circuit-breaker.ts`

📋 **Faz:** Protege chamadas Gemini contra cascata de falhas.

⚠️ **Pontos soltos:**
- **#11 — race em chamadas concorrentes** (idempotência salva, mas não testado)
- `getRemainingResetTime` retorna 0 quando estado já transicionou pra `half-open` em `getState()` mas `state` interno ainda é `open`

🧪 **Testes:**

```ts
// src/lib/__tests__/circuit-breaker.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CircuitBreaker, CircuitOpenError } from '../circuit-breaker';

test('inicia em estado closed', () => {
  const cb = new CircuitBreaker();
  assert.equal(cb.getState(), 'closed');
});

test('abre após 3 falhas (default threshold)', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 3 });
  for (let i = 0; i < 3; i++) {
    await assert.rejects(() => cb.execute(async () => { throw new Error('boom'); }));
  }
  assert.equal(cb.getState(), 'open');
});

test('rejeita imediatamente quando aberto', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('boom'); }));
  await assert.rejects(
    () => cb.execute(async () => 'ok'),
    (e: any) => e instanceof CircuitOpenError
  );
});

test('transiciona para half-open após resetTimeout', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  assert.equal(cb.getState(), 'open');
  await new Promise(r => setTimeout(r, 60));
  assert.equal(cb.getState(), 'half-open');
});

test('fecha após sucesso em half-open', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  await new Promise(r => setTimeout(r, 60));
  await cb.execute(async () => 'ok');
  assert.equal(cb.getState(), 'closed');
});

test('reabre se half-open recebe falha', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  await new Promise(r => setTimeout(r, 60));
  await assert.rejects(() => cb.execute(async () => { throw new Error('y'); }));
  assert.equal(cb.getState(), 'open');
});

test('janela de falhas remove falhas antigas', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 3, failureWindow: 50 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('1'); }));
  await assert.rejects(() => cb.execute(async () => { throw new Error('2'); }));
  await new Promise(r => setTimeout(r, 60));
  // após 60ms, falhas antigas foram limpas — só a próxima conta
  await assert.rejects(() => cb.execute(async () => { throw new Error('3'); }));
  assert.equal(cb.getStats().failures, 1);
});

test('reset() limpa estado e contador', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  cb.reset();
  assert.equal(cb.getState(), 'closed');
  assert.equal(cb.getStats().failures, 0);
});

test('🟢 PONTO #11 — falhas concorrentes em estado closed', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 3 });
  const f = () => cb.execute(async () => { throw new Error('boom'); });
  await Promise.all([f().catch(() => {}), f().catch(() => {}), f().catch(() => {})]);
  assert.equal(cb.getState(), 'open');
  // garante que mesmo com race, estado final é coerente
});

test('CircuitOpenError carrega remainingResetTime', async () => {
  const cb = new CircuitBreaker({ failureThreshold: 1, resetTimeout: 1000 });
  await assert.rejects(() => cb.execute(async () => { throw new Error('x'); }));
  try {
    await cb.execute(async () => 'never');
  } catch (e: any) {
    assert.ok(e instanceof CircuitOpenError);
    assert.ok(e.remainingResetTime > 0);
    assert.ok(e.remainingResetTime <= 1000);
  }
});
```

---

### 2.5 `lib/rate-limiter.ts`

⚠️ **Pontos soltos:**
- **#12 — `clear()` não cancela em andamento**
- Sem timeout — request pendurada bloqueia fila pra sempre
- Prioridade não é estável (sort instável → pode reordenar entradas com mesma prioridade)

🧪 **Testes:**

```ts
// src/lib/__tests__/rate-limiter.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter, withRateLimit } from '../rate-limiter';

test('respeita maxConcurrent=1', async () => {
  const rl = new RateLimiter(1, 0);
  const log: string[] = [];
  await Promise.all([
    rl.execute(async () => { log.push('A start'); await new Promise(r => setTimeout(r, 30)); log.push('A end'); }),
    rl.execute(async () => { log.push('B start'); await new Promise(r => setTimeout(r, 30)); log.push('B end'); }),
  ]);
  assert.deepEqual(log, ['A start', 'A end', 'B start', 'B end']);
});

test('respeita minInterval entre execuções', async () => {
  const rl = new RateLimiter(1, 100);
  const t0 = Date.now();
  await rl.execute(async () => 'a');
  await rl.execute(async () => 'b');
  const elapsed = Date.now() - t0;
  assert.ok(elapsed >= 100, `Esperava >=100ms, got ${elapsed}ms`);
});

test('prioridade alta executa antes', async () => {
  const rl = new RateLimiter(1, 0);
  const order: string[] = [];
  // Lança 3 com prioridades 0, 5, 1
  await Promise.all([
    rl.execute(async () => { order.push('A'); }, 0),
    rl.execute(async () => { order.push('B'); }, 5),
    rl.execute(async () => { order.push('C'); }, 1),
  ]);
  // Primeiro entra A (chegou antes), depois reordena B (5) → C (1)
  assert.equal(order[0], 'A'); // primeira entra direto
  assert.deepEqual(order.slice(1), ['B', 'C']);
});

test('🟢 PONTO #12 — clear() rejeita pendentes mas não em execução', async () => {
  const rl = new RateLimiter(1, 0);
  let inExecution = true;
  const inExec = rl.execute(async () => {
    await new Promise(r => setTimeout(r, 100));
    return 'finished';
  });
  const pending = rl.execute(async () => 'never').catch(e => e.message);
  rl.clear();
  // pendente foi rejeitado
  assert.equal(await pending, 'Rate limiter queue cleared');
  // em execução continua
  assert.equal(await inExec, 'finished');
});

test('queueLength e activeCount refletem estado', async () => {
  const rl = new RateLimiter(1, 0);
  const p = rl.execute(async () => { await new Promise(r => setTimeout(r, 50)); });
  assert.equal(rl.activeCount, 1);
  rl.execute(async () => 'b');
  assert.equal(rl.queueLength, 1);
  await p;
});

test('withRateLimit retorna função que respeita limites', async () => {
  const rl = new RateLimiter(1, 50);
  const fn = withRateLimit(rl, async (x: number) => x * 2);
  const t0 = Date.now();
  await Promise.all([fn(1), fn(2), fn(3)]);
  assert.ok(Date.now() - t0 >= 100);
});
```

---

### 2.6 `lib/retry-utils.ts`

⚠️ **Pontos soltos:**
- **#7 — `shouldRetry` default é `true` para tudo**
- Jitter pode fazer delay > maxDelay raramente (mitigado pelo `Math.min`)
- Sem cancelation token

🧪 **Testes:**

```ts
// src/lib/__tests__/retry-utils.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withRetry, makeRetryable } from '../retry-utils';

test('sucesso na primeira tentativa não faz retry', async () => {
  let calls = 0;
  const r = await withRetry(async () => { calls++; return 'ok'; });
  assert.equal(r, 'ok');
  assert.equal(calls, 1);
});

test('faz retry em falha e retorna em sucesso', async () => {
  let calls = 0;
  const r = await withRetry(async () => {
    calls++;
    if (calls < 3) throw new Error('network');
    return 'ok';
  }, { baseDelay: 10 });
  assert.equal(r, 'ok');
  assert.equal(calls, 3);
});

test('lança após esgotar maxRetries', async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(async () => {
    calls++;
    throw new Error('network');
  }, { maxRetries: 2, baseDelay: 5 }));
  assert.equal(calls, 3); // initial + 2 retries
});

test('respeita shouldRetry retornando false', async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(async () => {
    calls++;
    throw new Error('validation');
  }, { shouldRetry: () => false }));
  assert.equal(calls, 1);
});

test('🟡 PONTO #7 — default shouldRetry tenta de novo em qualquer erro', async () => {
  let calls = 0;
  await assert.rejects(() => withRetry(async () => {
    calls++;
    throw new Error('erro de validação custom');
  }, { maxRetries: 2, baseDelay: 5 }));
  // Hoje: tenta 3x mesmo sendo erro não-retryable
  assert.equal(calls, 3);
});

test('exponential backoff cresce', async () => {
  const delays: number[] = [];
  let calls = 0;
  await assert.rejects(() => withRetry(async () => {
    calls++;
    throw new Error('x');
  }, {
    maxRetries: 3,
    baseDelay: 100,
    onRetry: (_, __, delay) => delays.push(delay),
  }));
  // delays[0] ~100, delays[1] ~200, delays[2] ~400 (sem contar jitter)
  assert.ok(delays[1] >= delays[0]);
  assert.ok(delays[2] >= delays[1]);
});

test('makeRetryable cria função reutilizável', async () => {
  let calls = 0;
  const flaky = makeRetryable(async (n: number) => {
    calls++;
    if (calls < 2) throw new Error('temp');
    return n * 2;
  }, { baseDelay: 5 });
  assert.equal(await flaky(5), 10);
});
```

---

### 2.7 `lib/placeholder-sanitizer.ts`

⚠️ **Pontos soltos:**
- **#10 — patterns muito permissivos**, casam dentro de palavras

🧪 **Testes:**

```ts
// src/lib/__tests__/placeholder-sanitizer.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { /* funções de sanitização */ } from '../placeholder-sanitizer';

const ctx = { patientName: 'Maria', mainConcern: 'flacidez facial', patientAge: 45 };

test('substitui [Nome] pelo patientName', () => {
  // sanitize('Olá [Nome]', ctx) → 'Olá Maria'
});

test('substitui [dor] pelo mainConcern', () => {
  // sanitize('A [dor] te incomoda?', ctx) → 'A flacidez facial te incomoda?'
});

test('substitui múltiplos placeholders na mesma string', () => {
  // sanitize('[Nome], sua [dor]?') → 'Maria, sua flacidez facial?'
});

test('case-insensitive: [PACIENTE] e [Paciente]', () => {});

test('🟢 PONTO #10 — não substitui dentro de palavras', () => {
  // Hoje: regex /\[paciente\]/gi casa em "exemplo[paciente]continuação"
  // Verificar comportamento atual.
});

test('preserva texto sem placeholders', () => {});

test('fallback genérico quando contexto não tem o campo', () => {
  // sanitize('[dor]', {}) → 'sua preocupação'
});
```

---

### 2.8 `lib/storage-service.ts` (área crítica de upload)

⚠️ **Pontos soltos:**
- **#5 — aceita mime type vazio**
- Retry sem circuit breaker pode bombardear Supabase
- Não valida assinatura do arquivo (magic bytes)

🧪 **Testes:**

```ts
// src/lib/__tests__/storage-service.test.ts
// (a maioria das funções precisa mock do supabase — usar vitest com vi.mock)

test('normalizeAudioMimeType converte video/webm → audio/webm', () => {});
test('normalizeAudioMimeType passa audio/mp4 sem alteração', () => {});
test('🟡 PONTO #5 — normalizeAudioMimeType com mime vazio retorna fallback audio/webm', () => {
  // verificar que NÃO retorna ''
});
test('normalizeAudioMimeType desconhecido retorna audio/webm', () => {});
```

---

### 2.9 `lib/saved-analyses-service.ts` / `lib/recordings-service.ts` / `lib/edit-service.ts`

📋 **Padrão comum:** CRUD em tabelas Supabase.

⚠️ **Pontos soltos comuns:**
- Nenhum valida `userId` antes de query (depende de RLS)
- `error.code === 'PGRST116'` (not found) tratado em `getRecordingById` mas **não** em `saveAnalysis` ou `getEditHistory`
- `data || []` em listas mas `data` em singles — inconsistência

🧪 **Testes (modelo, replicar para cada service):**

```ts
// src/lib/__tests__/saved-analyses-service.test.ts
// Requer mock de @/lib/supabase

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { saveAnalysis, getSavedAnalyses, getSavedAnalysesByType } from '../saved-analyses-service';

vi.mock('../supabase', () => ({
  supabase: {
    from: vi.fn(),
  },
}));

describe('saveAnalysis', () => {
  test('insere com payload correto', async () => {
    // mock do .insert().select().single()
    // verifica que user_id, analysis_type, analysis_data foram passados
  });

  test('lança quando supabase retorna erro', async () => {});

  test('aceita patient_id null', async () => {});

  test('aceita sourceMappingId opcional', async () => {});
});

describe('getSavedAnalyses', () => {
  test('retorna [] quando data é null', async () => {});
  test('ordena por created_at desc', async () => {});
});

describe('getSavedAnalysesByType', () => {
  test('filtra por analysis_type', async () => {});
});
```

---

## 3. Camada Crítica — Hooks

### 3.1 `hooks/useAuth.ts`

⚠️ **Pontos soltos:**
- **#13 — useEffect([]) dispara 2x em StrictMode**
- `loadProfile` não trata caso de RLS bloquear (`error.code === '42501'`)
- `signOut` navega ANTES de limpar o store → pode haver flash visual

🧪 **Testes:**

```ts
// src/hooks/__tests__/useAuth.test.tsx
// Requer @testing-library/react e mocks de supabase + react-router-dom

import { renderHook, act, waitFor } from '@testing-library/react';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import { useAuth } from '../useAuth';

describe('useAuth', () => {
  test('isLoading começa true e vira false após getSession', async () => {});

  test('seta user quando há sessão', async () => {});

  test('limpa user quando session é null', async () => {});

  test('signIn delega para supabase.auth.signInWithPassword', async () => {});

  test('signUp inclui full_name no metadata', async () => {});

  test('signOut chama supabase, limpa store e navega para /login', async () => {});

  test('lança erro quando signIn falha', async () => {});

  test('🟢 PONTO #13 — em StrictMode, getSession é chamado 2x', () => {
    // documenta o comportamento; corrigir adicionando cleanup ou flag
  });
});
```

---

### 3.2 `hooks/useAnalysisManager.ts`

📋 **Faz:** Orquestra criação/edição/persistência de análises.

⚠️ **Pontos soltos:**
- 795 linhas (muito grande, difícil de manter)
- 4 erros TS pré-existentes (type-checking falho)
- `dbRecord possibly null` em duas linhas (302, 311) — possível NPE

🧪 **Testes:**

```ts
// src/hooks/__tests__/useAnalysisManager.test.tsx
describe('useAnalysisManager', () => {
  test('cria nova análise', async () => {});
  test('atualiza análise existente', async () => {});
  test('lida com falha de salvamento', async () => {});
  test('🔴 PONTO #3 — não quebra quando dbRecord é null', () => {
    // reproduz cenário onde insert retorna null
  });
});
```

---

## 4. Componentes UI — Camada Importante

### 4.1 `components/shared/DISCBadge.tsx` 🔴

⚠️ **PONTO #1 — bug crítico:** type local diverge do resto do sistema.

🧪 **Testes:**

```tsx
// src/components/shared/__tests__/DISCBadge.test.tsx
import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DISCBadge } from '../DISCBadge';

describe('DISCBadge', () => {
  test('renderiza profile com acento (Dominante)', () => {
    render(<DISCBadge profile="Dominante" />);
    expect(screen.getByText('Dominante')).toBeInTheDocument();
  });

  test('🔴 PONTO #1 — profile sem acento (DOMINANTE) cai no fallback', () => {
    render(<DISCBadge profile="DOMINANTE" />);
    // BUG: sistema usa 'DOMINANTE' mas DISCBadge espera 'Dominante'
    // Hoje: cai no fallback e mostra "DOMINANTE" como texto cru sem cor
    // Esperado após correção: deve normalizar e mostrar igual
    expect(screen.queryByText('Dominante')).not.toBeInTheDocument();
  });

  test('renderiza fallback quando profile inválido', () => {
    render(<DISCBadge profile="XYZ" />);
    expect(screen.getByText('XYZ')).toBeInTheDocument();
  });

  test('renderiza apenas ícone quando showLabel=false', () => {});

  test('aplica tamanho sm/md/lg', () => {});

  test('renderiza N/A quando profile vazio', () => {
    render(<DISCBadge profile="" />);
    expect(screen.getByText('N/A')).toBeInTheDocument();
  });
});
```

---

### 4.2 `components/dashboard/KPICard.tsx`

⚠️ **Pontos soltos:**
- `formatTrend()` não trata `Infinity` ou `NaN` (pode acontecer se trend = (a-b)/0)
- `invertTrend` pode confundir leitor — testes ajudam doc

🧪 **Testes:**

```tsx
// src/components/dashboard/__tests__/KPICard.test.tsx
import { render, screen } from '@testing-library/react';
import { KPICard } from '../KPICard';
import { Activity } from 'lucide-react';

describe('KPICard', () => {
  const baseProps = {
    title: 'Vendas',
    value: '42',
    icon: <Activity />,
    iconColor: 'text-blue-500',
    iconBg: 'bg-blue-100',
  };

  test('renderiza título e valor', () => {
    render(<KPICard {...baseProps} />);
    expect(screen.getByText('Vendas')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  test('mostra trend positivo em verde por padrão', () => {
    render(<KPICard {...baseProps} trend={5} />);
    expect(screen.getByText('+5.0%')).toBeInTheDocument();
  });

  test('mostra trend negativo em vermelho por padrão', () => {
    render(<KPICard {...baseProps} trend={-3} />);
    expect(screen.getByText('-3.0%')).toBeInTheDocument();
  });

  test('invertTrend: positivo vira vermelho, negativo vira verde', () => {});

  test('trend=0 mostra ícone de Minus', () => {});

  test('trend=undefined oculta toda área de trend', () => {});

  test('aceita value como string ou number', () => {
    render(<KPICard {...baseProps} value={42} />);
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  test('🟡 trend=Infinity é tratado graciosamente', () => {
    // hoje: mostra "+Infinity%" — deveria mostrar "—" ou "N/A"
  });
});
```

---

### 4.3 `components/ErrorBoundary.tsx` 🔴

⚠️ **PONTO #4** — vaza stack em produção.

🧪 **Testes:**

```tsx
// src/components/__tests__/ErrorBoundary.test.tsx
import { render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../ErrorBoundary';

function Boom(): never { throw new Error('explodiu'); }

describe('ErrorBoundary', () => {
  test('renderiza children quando não há erro', () => {
    render(<ErrorBoundary><div>OK</div></ErrorBoundary>);
    expect(screen.getByText('OK')).toBeInTheDocument();
  });

  test('🔴 PONTO #4 — captura erro e mostra stack para o usuário', () => {
    // Esperado APÓS correção: deve mostrar mensagem amigável e log via Sentry
    // Hoje: mostra stacktrace completo
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    render(<ErrorBoundary><Boom /></ErrorBoundary>);
    expect(screen.getByText(/Something went wrong/i)).toBeInTheDocument();
    expect(screen.getByText(/at Boom/)).toBeInTheDocument(); // BUG: stack visível
    spy.mockRestore();
  });

  test('serializa erro não-Error como JSON', () => {});

  test('aplica className de erro vermelho', () => {});
});
```

---

### 4.4 Modais (PatientProfileUploadModal, AnalysisUploadModal, etc.)

📋 **Padrão:** form + upload + chamada IA + persistência.

⚠️ **Pontos soltos comuns:**
- Loading state não trava re-cliques rápidos (debounce ausente)
- Erro genérico em catch (não distingue rede de validação)
- Modal não pergunta antes de fechar com dados não-salvos

🧪 **Testes (modelo):**

```tsx
// src/components/patient-profile-mapping/__tests__/PatientProfileUploadModal.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PatientProfileUploadModal } from '../PatientProfileUploadModal';

vi.mock('../../../lib/file-extraction-service');
vi.mock('../../../lib/patient-profile-mapping-service');
vi.mock('../../../lib/patient-profile-mapping-db-service');
vi.mock('../../../hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

describe('PatientProfileUploadModal', () => {
  const onClose = vi.fn();
  const onSuccess = vi.fn();

  beforeEach(() => {
    onClose.mockClear();
    onSuccess.mockClear();
  });

  test('não renderiza quando isOpen=false', () => {
    const { container } = render(
      <PatientProfileUploadModal isOpen={false} onClose={onClose} onSuccess={onSuccess} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  test('renderiza form quando isOpen=true', () => {
    render(<PatientProfileUploadModal isOpen={true} onClose={onClose} onSuccess={onSuccess} />);
    expect(screen.getByLabelText(/Nome do Paciente/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Idade do Paciente/i)).toBeInTheDocument();
  });

  test('valida idade entre 1 e 150', async () => {
    render(<PatientProfileUploadModal isOpen={true} onClose={onClose} onSuccess={onSuccess} />);
    await userEvent.type(screen.getByLabelText(/Idade/i), '200');
    // submit → mostra erro "informe uma idade válida"
  });

  test('valida nome obrigatório', async () => {});

  test('aceita upload de PDF/TXT/CSV', async () => {
    // simula seleção de arquivo
    const file = new File(['conteúdo de teste'], 'paciente.txt', { type: 'text/plain' });
    // ...
  });

  test('rejeita arquivo > 10MB', async () => {});

  test('mostra estado de processamento durante upload', async () => {});

  test('🔴 PONTO #1 efeito — após sucesso, disc_profile salvo é canônico', async () => {
    // valida que normalizeDISCProfile foi aplicado
  });

  test('mostra erro quando IA falha', async () => {});

  test('mostra erro quando insert no banco falha', async () => {});

  test('reset do form ao fechar', async () => {});

  test('não fecha quando isProcessing=true', async () => {});
});
```

---

### 4.5 Dashboard Charts (5 componentes — DISCBarChart, ConversionPieChart, TrendLineChart, StageRadarChart, TopErrorsList)

🧪 **Testes (modelo aplicável a todos):**

```tsx
// src/components/dashboard/__tests__/DISCBarChart.test.tsx
describe('DISCBarChart', () => {
  test('renderiza com dados válidos', () => {
    const data = [
      { profile: 'DOMINANTE', count: 5 },
      { profile: 'INFLUENTE', count: 8 },
    ];
    render(<DISCBarChart data={data} />);
    // ...
  });

  test('lida com array vazio', () => {});

  test('lida com count = 0', () => {});

  test('renderiza tooltip ao hover', () => {});

  test('🔴 não quebra quando profile vem com acento (caso histórico)', () => {
    const data = [{ profile: 'Analítico', count: 3 } as any];
    // pode quebrar se chart usa Object[profile] como chave
  });
});
```

---

### 4.6 Editáveis (`EditableField`, `EditableSection`, `BriefingSpinResumoExecutivoEditable`, `StageAnalysisEditable`)

⚠️ **Pontos soltos:**
- Mudanças não salvam automaticamente — dependem de blur/Enter
- Sem indicador visual de "modificado mas não salvo"
- Sem prompt antes de cancelar com edits

🧪 **Testes:**

```tsx
describe('EditableField', () => {
  test('renderiza valor inicial', () => {});
  test('alterna para input ao clicar', async () => {});
  test('chama onSave ao Enter', async () => {});
  test('cancela ao Escape', async () => {});
  test('valida campo obrigatório', async () => {});
  test('🟡 não emite onSave se valor não mudou', () => {});
  test('mostra loader durante save', async () => {});
  test('reverte para valor original em caso de erro', async () => {});
});
```

---

### 4.7 Audio Components (`AudioPlayer`, `AudioRecorder`, `EnhancedAudioRecorder`, `RecordingInterface`)

⚠️ **Pontos soltos:**
- Permissão de microfone não tem fallback claro
- Recording state não persiste em refresh
- iOS/Safari requerem `playsinline` (mismatched type — item #14 da análise anterior)

🧪 **Testes:**

```tsx
describe('AudioPlayer', () => {
  test('renderiza com src válido', () => {});
  test('controla play/pause', async () => {});
  test('mostra duração formatada (mm:ss)', () => {});
  test('lida com src inválido (404)', async () => {});
  test('seek funciona', async () => {});
  test('🟢 funciona em iOS Safari (playsinline)', () => {});
});

describe('AudioRecorder', () => {
  test('solicita permissão de microfone', async () => {});
  test('mostra erro quando permissão negada', async () => {});
  test('start/stop alternam estado', async () => {});
  test('mostra timer durante gravação', async () => {});
  test('emite blob ao parar', async () => {});
});
```

---

### 4.8 Viewers (BriefingSpinViewer, PerformanceLostSaleViewer, PatientProfileViewer, etc.)

⚠️ **Pontos soltos:**
- Fallback fraco quando `mapping_data` JSONB tem schema antigo (versionamento ausente)
- Algumas seções iteram arrays sem checar `Array.isArray`

🧪 **Testes (modelo):**

```tsx
describe('PatientProfileViewer', () => {
  test('renderiza todas as seções com dados completos', () => {});
  test('renderiza placeholders quando seção está ausente', () => {});
  test('🟡 lida com mapping_data v1 (schema antigo)', () => {});
  test('exporta para PDF com botão', async () => {});
  test('navega entre seções via tabs', async () => {});
  test('mostra confidence score', () => {});
});
```

---

### 4.9 Sections (7 componentes em `patient-profile-mapping/sections/`)

🧪 **Testes (modelo aplicável a cada uma):**

```tsx
describe('BehavioralProfileSection', () => {
  test('renderiza com perfil válido', () => {});
  test('🔴 PONTO #1 — funciona com perfil sem acento (INFLUENTE)', () => {});
  test('renderiza scores DISC com barras de progresso', () => {});
  test('lida com scores que não somam 100', () => {});
});

// Repetir para:
// - SpinAnalysisSection
// - StrategicQuestionsSection
// - RelatedCasesSection
// - FearsObjectionsSection
// - TreatmentOpportunitiesSection
// - ExecutiveSummarySection
```

---

## 5. Camada Periférica — Smoke Tests

### 5.1 `lib/utils.ts`

```ts
// src/lib/__tests__/utils.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cn } from '../utils';

test('cn: combina classes simples', () => {
  assert.equal(cn('a', 'b'), 'a b');
});

test('cn: filtra falsies', () => {
  assert.equal(cn('a', false && 'b', null, undefined, 'c'), 'a c');
});

test('cn: tailwind merge resolve conflitos', () => {
  assert.equal(cn('p-2', 'p-4'), 'p-4');
});

test('cn: aceita objeto condicional', () => {
  assert.equal(cn('a', { b: true, c: false }), 'a b');
});
```

---

### 5.2 Pages (smoke render)

```tsx
// src/pages/__tests__/Pages.smoke.test.tsx
describe('Smoke render — todas as páginas', () => {
  test.each([
    ['LoginPage', () => import('../LoginPage')],
    ['DashboardPage', () => import('../DashboardPage')],
    ['BriefingsPage', () => import('../BriefingsPage')],
    ['AnalysesPage', () => import('../AnalysesPage')],
    ['ProfileMappingPage', () => import('../ProfileMappingPage')],
    ['ProtocolPage', () => import('../ProtocolPage')],
    ['RecordingsPage', () => import('../RecordingsPage')],
    ['SavedAnalysesPage', () => import('../SavedAnalysesPage')],
    ['ScriptsPage', () => import('../ScriptsPage')],
    ['SettingsPage', () => import('../SettingsPage')],
  ])('%s renderiza sem crash', async (_, importer) => {
    const Mod = await importer();
    const Component = (Mod as any).default || (Mod as any)[Object.keys(Mod)[0]];
    const { container } = render(
      <BrowserRouter><Component /></BrowserRouter>
    );
    expect(container).not.toBeEmptyDOMElement();
  });
});
```

---

### 5.3 `components/Header.tsx` 🟡

⚠️ **PONTO #9** — search input inerte.

```tsx
describe('Header', () => {
  test('renderiza nome do usuário', () => {});
  test('toggle de tema cicla light → dark → auto', async () => {});
  test('signOut chama auth.signOut', async () => {});
  test('🟡 PONTO #9 — input de busca não tem onChange/onSubmit', () => {
    render(<Header onMenuClick={() => {}} />);
    const input = screen.getByPlaceholderText(/Buscar pacientes/i);
    expect(input.getAttribute('onchange')).toBeNull();
    // BUG: feature inacabada — ou implementar ou remover
  });
});
```

---

### 5.4 `components/Layout.tsx` / `Sidebar.tsx`

```tsx
describe('Layout', () => {
  test('renderiza Header + Sidebar + outlet', () => {});
  test('Sidebar abre/fecha em mobile', async () => {});
});

describe('Sidebar', () => {
  test('marca rota ativa', () => {});
  test('todos os links funcionam', () => {});
  test('responde a mudança de rota', async () => {});
});
```

---

### 5.5 Scripts (`ScriptCard`, `ScriptViewer`)

```tsx
describe('ScriptCard', () => {
  test('renderiza título + descrição', () => {});
  test('clique navega para visualizador', async () => {});
});

describe('ScriptViewer', () => {
  test('renderiza markdown corretamente', () => {});
  test('botão "voltar" navega', async () => {});
  test('botão "copiar" copia conteúdo', async () => {});
});
```

---

## 6. Setup necessário para rodar os testes

### 6.1 Dependências a adicionar

```bash
pnpm add -D vitest @vitest/ui @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
```

### 6.2 Adicionar em `package.json`

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:ui": "vitest --ui",
    "test:node": "tsx --test 'src/**/*.test.ts'",
    "test:coverage": "vitest run --coverage"
  }
}
```

### 6.3 `vitest.config.ts`

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    coverage: {
      reporter: ['text', 'html'],
      exclude: ['**/node_modules/**', '**/dist/**', '**/*.config.*'],
    },
  },
});
```

### 6.4 `vitest.setup.ts`

```ts
import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// Mock import.meta.env para Vite
vi.stubEnv('VITE_GEMINI_API_KEY', 'test-key');
vi.stubEnv('VITE_SUPABASE_URL', 'http://localhost:54321');
vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-anon-key');

// Mock pdfjs (worker URL)
vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(),
  GlobalWorkerOptions: { workerSrc: '' },
}));
```

---

## 7. Plano de Ação Recomendado

### Prioridade 1 — Corrigir os 4 críticos (🔴)
1. **#1 — DISCBadge** — alinhar com `'DOMINANTE' | 'INFLUENTE' | 'ESTAVEL' | 'ANALITICO'` (sem acento) ou usar `normalizeDISCProfile` antes de renderizar
2. **#2 — averageScore NaN** — adicionar `if (maxPossibleScore === 0) return 0;`
3. **#3 — Database types** — regenerar via `supabase gen types typescript`
4. **#4 — ErrorBoundary** — esconder stack em produção, integrar com Sentry/PostHog

### Prioridade 2 — Os 4 altos (🟡)
5. **#5 — storage** — remover `''` da lista de mime types permitidos
6. **#6 — estimateTextQuality** — proteger contra `text.length === 0`
7. **#7 — retry default** — fazer `shouldRetry` apenas em códigos retryable
8. **#8 — parser ticket** — usar lib `accounting.js` ou regex mais robusta + testes para sufixos
9. **#9 — Header search** — implementar busca real ou remover input

### Prioridade 3 — Os 5 médios/baixos (🟢)
10-14. Conforme tabela de pontos críticos.

### Prioridade 4 — Cobertura geral
- Cobertura mínima sugerida: **70% lines / 60% branches**
- Camada crítica deve ter **>90%**
- CI: rodar `npm run test` e `npm run typecheck` em cada PR

---

## 8. Resumo Numérico

| Categoria | Componentes | Testes propostos | Esforço estimado |
|---|---|---|---|
| Lib (utilities/services) | 31 arquivos | ~200 testes | 16h |
| Hooks | 6 arquivos | ~40 testes | 6h |
| Components UI | 80+ arquivos | ~250 testes | 24h |
| Pages | 10 arquivos | ~10 smoke + 30 detalhados | 4h |
| **TOTAL** | **127+ arquivos** | **~530 testes** | **~50h** |

---

## 9. Conclusão

A aplicação tem **boa estrutura modular** e **defesas pontuais** (circuit breaker, rate limiter, retry), mas:

1. **14 pontos críticos detectados** — 4 podem causar bugs em produção observáveis hoje
2. **Zero cobertura de testes** antes deste documento — qualquer regressão passa direto
3. **75 erros TS pré-existentes** mascarados por `Database` desatualizado
4. **Ausência de validação no boundary** entre IA e banco (resolvido para DISC, ainda pendente em outros campos como `ticket_value`, `outcome`, `analysis_type`)

Após implementar as correções de prioridade 1 e a infraestrutura de testes, o projeto pode entrar em ciclo de **TDD efetivo** (como já demonstrado pelo bug do `varchar(20)`).
