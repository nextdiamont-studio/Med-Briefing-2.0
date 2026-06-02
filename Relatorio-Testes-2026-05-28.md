# Relatório de Testes — Med Briefing 2.0

**Data:** 2026-05-28
**Executado em:** Windows 11, local (sem alterações no projeto)
**Stack:** Vitest 2.1.9 · Playwright 1.60 · Pytest 9.0.3 (Python 3.12.10)
**Branch:** `master` · **Último commit:** `81bb113 Nova Identidade Med Briefing 2.0`

---

## Resumo executivo

| Suíte | Arquivos | Testes | Passaram | Falharam | Pulados | Duração |
|-------|---------:|-------:|---------:|---------:|--------:|--------:|
| Vitest (node) | 6 | 238 | **238** | 0 | 0 | 1,48 s |
| Vitest (DOM/jsdom) | 5 | 33 | **33** | 0 | 0 | 4,41 s |
| Playwright (E2E) | 1 | 4 | **2** | 0 | 2 (*) | < 1 s |
| Pytest (backend Python) | 1 | 12 | **12** | 0 | 0 | 96,6 s |
| **Total** | **13** | **287** | **285** | **0** | **2** | ~1m 42s |

(*) Os 2 testes pulados são E2E de gravação real que exigem variáveis `E2E_USER_EMAIL`/`E2E_USER_PASSWORD` e Supabase real configurado. Eles têm `test.skip()` automático embutido — comportamento esperado em ambiente local sem credenciais.

**Veredito:** **Verde.** Nenhuma falha. 100% do que está configurado para rodar localmente sem credenciais externas passou.

---

## 1. Vitest — testes de lógica pura (node)

**Comando:** `pnpm test`
**Config:** `vitest.config.ts`

| Arquivo | Testes | Status |
|---------|-------:|:------:|
| `src/lib/__tests__/specialty-context.test.ts` | 24 | ✅ |
| `src/lib/__tests__/briefing-spin-service.vitest.test.ts` | 19 | ✅ |
| `src/lib/__tests__/performance-analysis-service.vitest.test.ts` | 21 | ✅ |
| `src/lib/__tests__/integration.vitest.test.ts` | 102 | ✅ |
| `src/lib/supabase/__tests__/gestao-service.vitest.test.ts` | 62 | ✅ |
| `src/components/painel-paciente/__tests__/PreparePanelModal.vitest.test.ts` | 10 | ✅ |

### Funcionalidades cobertas
- **Contexto de especialidade médica** — resolução de especialidade, fallback, validação.
- **Briefing SPIN** — montagem do briefing no formato SPIN (Situação/Problema/Implicação/Necessidade).
- **Análise de performance** — métricas de gravação/transcrição.
- **Integração end-to-end de serviços puros** (102 testes — é o coração da suíte).
- **Supabase Gestão Service** — CRUD financeiro/CRM (62 testes).
- **PreparePanelModal** — modal do painel-paciente em formato unitário.

---

## 2. Vitest — testes DOM (jsdom + fake-indexeddb)

**Comando:** `pnpm test:dom`
**Config:** `vitest.dom.config.ts`

| Arquivo | Testes | Status |
|---------|-------:|:------:|
| `src/hooks/__tests__/useAnalysisManager-storage.dom.test.ts` | 4 | ✅ |
| `src/lib/__tests__/audio-chunk-storage.dom.test.ts` | 8 | ✅ |
| `src/hooks/__tests__/useScalableRecorder-flush.dom.test.ts` | 4 | ✅ |
| `src/hooks/__tests__/useLiftOnClick.dom.test.tsx` | 10 | ✅ |
| `src/lib/__tests__/audio-upload-queue.dom.test.ts` | 7 | ✅ |

### Funcionalidades cobertas
- **AudioChunkStorage (IndexedDB)** — criação de sessão, persistência de chunks, ordenação por `chunkIndex`, listagem de sessões `recording`, mudança para `processed`, limpeza, concatenação em blob único, fila de uploads pendentes.
- **useScalableRecorder — flush concorrente** — validação dos fixes BUG #2 e BUG #3 (reserva de `chunkIndex` ANTES do `await` evita colisão).
- **AudioUploadQueue** — retry com backoff, callback `onUploadFailed` ao exceder `maxRetries`.
- **useAnalysisManager storage** — persistência de análises.
- **useLiftOnClick** — hook de interação UI.

> Observação: este conjunto é o que protege a **pipeline de áudio escalável** (gravação contínua → chunks → IndexedDB → upload). É a área de mais alto risco do produto e está bem coberta.

---

## 3. Playwright — E2E

**Comando:** `E2E_NO_SERVER=1 E2E_BASE_URL=http://localhost:5740 pnpm test:e2e`
**Config:** `playwright.config.ts` · **Spec:** `e2e/recording-pipeline.spec.ts`

| Teste | Status | Notas |
|-------|:------:|-------|
| `grava 30s, finaliza e produz registro no Storage` | ⏭️ skipped | Requer `E2E_USER_EMAIL` + `E2E_USER_PASSWORD` |
| `streaming: 75s com flush intermediário + final` | ⏭️ skipped | Requer credenciais reais (idem) |
| `detectContainer reconhece OGG/WebM/MP4 por header` | ✅ passou | 7 ms |
| `ffprobe disponível imprime status` | ✅ passou | 97 ms — ffprobe **detectado** |

### Observações operacionais
- O `webServer` do Playwright configurado para `http://localhost:5173` deu **timeout em 60 s** porque o `pnpm dev` deste ambiente sobe na porta **5740** (5173 ocupada). Contornado executando com `E2E_NO_SERVER=1` e `E2E_BASE_URL` explícito apontando para a porta real. Não é falha do teste — é mismatch de porta padrão do Vite vs config do Playwright.
- Os dois testes de gravação real fazem `test.skip()` propositalmente quando faltam credenciais, mantendo a suíte verde em ambiente local. Para destravá-los é preciso configurar usuário de teste no Supabase e setar as env vars.

---

## 4. Pytest — backend de transcrição

**Comando:** `python -m pytest`
**Config:** `backend-transcription/pytest.ini`
**Plugins ativos:** `pytest-asyncio`, `pytest-mock`, `anyio`

| Arquivo | Testes | Status |
|---------|-------:|:------:|
| `tests/test_key_rotation.py` | 12 | ✅ |

### Funcionalidades cobertas
- **Rotação de chaves de API Gemini** — exclusivamente. O backend Python só tem este conjunto de testes.

**Aviso registrado:**
- `PytestUnknownMarkWarning: Unknown pytest.mark.integration` — marca não registrada no `pytest.ini`. Não bloqueia, mas convém adicionar `markers = integration: ...` para silenciar.

---

## 5. Lacunas de cobertura observadas

Áreas **sem** testes automatizados no estado atual do repositório:

| Área | Risco | Comentário |
|------|:----:|-----------|
| Componentes React (`*.tsx` em `src/components/`) | Médio | Apenas `PreparePanelModal` tem teste unitário. Telas, formulários, dashboards e modais do CRM/Financeiro não têm. |
| Páginas e rotas (`src/pages/` / `App.tsx`) | Médio | Sem testes de roteamento ou render de página. |
| Supabase Edge Functions (`supabase/functions/...`) | Alto | Funções server-side sem testes (incluindo `finalize-recording`). |
| Backend Python (`main.py`, `transcription_gemini.py`) | Alto | Só rotação de chave testada. Endpoints HTTP, parsing de áudio e integração com Gemini não têm testes. |
| Hooks de React além dos 3 testados | Médio | Maioria dos hooks customizados do `src/hooks/` sem cobertura. |

---

## 6. Comandos usados (reprodutível)

```bash
# Testes unitários (node)
pnpm test

# Testes unitários (DOM/jsdom + fake-indexeddb)
pnpm test:dom

# E2E (servidor Vite separado na porta 5740)
pnpm dev                                # em outro terminal
E2E_NO_SERVER=1 E2E_BASE_URL=http://localhost:5740 pnpm test:e2e

# Backend Python
cd backend-transcription
python -m pytest
```

---

## 7. Conclusão

A suíte automatizada do projeto está **saudável**: 285 testes verdes, zero vermelhos. O núcleo de risco (pipeline de gravação de áudio com chunking, IndexedDB e upload com retry) está bem protegido. As únicas execuções não cobertas localmente são os dois E2E que dependem de Supabase real + credenciais — o próprio teste se auto-desabilita nessa condição, o que é o comportamento correto.

**Pontos de atenção (não bloqueantes):**
1. Porta default do Vite no `playwright.config.ts` está hardcoded em `5173`, mas o ambiente local subiu em `5740`. Recomendado parametrizar o `webServer.url`/`baseURL` pela mesma variável ou definir explicitamente `--port 5173` no script `dev`.
2. Edge Functions e backend Python `main.py` não têm cobertura — gap mais relevante no projeto.
3. Marca `integration` do pytest não registrada (warning cosmético).
