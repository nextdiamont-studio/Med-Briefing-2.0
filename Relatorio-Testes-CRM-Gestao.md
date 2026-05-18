# Relatório de Testes — Módulo CRM Gestão

> **Data:** 2026-05-18
> **Branch:** master
> **Suítes executadas:** Vitest (node) + Vitest (jsdom)
> **Resultado global:** ✅ **271/271 testes verdes, 0 regressões**

---

## Sumário executivo

| Métrica | Valor |
|---------|-------|
| Testes totais no projeto | **271** |
| Testes adicionados nesta rodada | **82** |
| Suítes do CRM Gestão criadas | **3** |
| Bugs encontrados durante a escrita dos testes | **3** (todos corrigidos antes — já estavam no commit prévio) |
| Regressões em outros componentes | **0** |
| Cobertura dos componentes novos | **alta** nos adaptadores/helpers; **funcional** nos hooks; **manual** nas páginas/viewers |

---

## 1. Componentes/módulos novos cobertos

| Arquivo | Tipo | Cobertura |
|---------|------|-----------|
| `src/lib/supabase/gestao-service.ts` | Lógica pura | ✅ 62 testes unitários |
| `src/components/painel-paciente/PreparePanelModal.tsx` (helpers) | Lógica pura | ✅ 10 testes unitários |
| `src/hooks/useLiftOnClick.ts` | Hook React | ✅ 10 testes DOM |
| `src/components/shared/ModalPortal.tsx` | Wrapper render | ⚪ Não testado (trivial, `createPortal`) |
| `src/components/painel-paciente/ReportViewers.tsx` | Componentes visuais | ⚪ Coberto indiretamente via adapters |
| `src/lib/supabase/gestao-storage.ts` | React Query hooks | ⚪ Não testado (requer mock do Supabase + QueryClient — fora do escopo desta rodada) |
| `src/pages/PacientesPage.tsx` | Página | ⚪ Não testada (E2E recomendado em outra rodada com Playwright) |
| `src/pages/FinanceiroPage.tsx` | Página | ⚪ Idem |
| `src/pages/PainelPacientePage.tsx` | Página | ⚪ Idem |
| `src/pages/painel-paciente/PainelSubPages.tsx` | Página | ⚪ Idem |

---

## 2. Suíte 1 — `gestao-service.vitest.test.ts` (62 testes)

### 2.1 Helpers (28 testes)

| Helper | Casos cobertos |
|--------|----------------|
| `pick()` | 4 casos (chave válida, fallback, null/undefined object, todas chaves null) |
| `asArray()` | 3 casos (array, valor único, null) |
| `toStringSafe()` | 7 casos (string, number/bool, null, array→join, objeto-com-text, objeto-sem-text-padrão, regressão React) |
| `asArrayOfStrings()` | 5 casos (null, array de strings, array de objetos, objeto→entries, string única) |
| `humanize()` | 2 casos (camelCase, snake_case) |
| `prettifyDiscLabel()` | 5 casos (INFLUENTE/ESTAVEL/ANALITICO/CONFORME/casos especiais) |

### 2.2 Adaptadores JSONB → Viewer (34 testes)

| Adapter | Testes principais |
|---------|-------------------|
| **adaptDISC** (11) | Estrutura real do banco (Mariana). Verifica: perfil normalizado, dimensions correctas, resumo, forças, desafios mesclados (pontosAtencao + medos), motivadores, alertas, objeções como string, estratégias (perguntas + oportunidades), payload null não crasha. |
| **adaptSPIN** (10) | Estrutura real do Pedro com `resumoExecutivo` aninhado. Verifica: extração do resumo correto (não do objeto inteiro), `dorPrincipal` de `linhaExpressao`, `desejoSonho` de `buscarDesejos`, medos como array limpo (sem misturar `perfilIdentificado`/`estrategiaAbordagem`), fases com falas+recomendações de `etapas[]`, **regressão React** (todos campos string sempre string). |
| **adaptProtocol** (8) | Estrutura real (Skinbooster). Status "finalizado"→"concluído", medicações de `produtosRecomendados`, cuidados quebrados por `\n` e bullets, restrições, `proximoRetorno=30` → data ISO futura, observações juntando 3 fontes, fallback duracao→valorTotal, payload null. |
| **adaptSecretary** (2) | Estrutura nativa `secretary_report`, defaults quando vazio. |
| **adaptPerformance** (4) | `dominioPerda` objeto, fases via alias `stages`, override de coluna, scriptCorrection. |

### 2.3 Foco de prevenção do bug original

**12 asserções explícitas** verificam que **NUNCA** chega objeto bruto onde se espera string. Isso previne a regressão de:

```
Error: Objects are not valid as a React child (found: object with keys
{influente, motivacao, nomeIdade, ...})
```

---

## 3. Suíte 2 — `PreparePanelModal.vitest.test.ts` (10 testes)

Cobre `encodeSections()` e `decodeSections()` que serializam a seleção de seções na query string `?show=...`:

- `encode([all])` → `'all'` (otimização)
- `decode(null)` → todas as seções (default)
- `decode('all')` → todas as seções
- `decode('csv,parcial')` → lista filtrada
- `decode('mapeamento,inexistente,financeiro')` → ignora valores inválidos
- **Roundtrip:** `decode(encode(subset)) === subset`

Esse helper é crítico porque alimenta a URL e qualquer bug aqui quebra navegação.

---

## 4. Suíte 3 — `useLiftOnClick.dom.test.tsx` (10 testes)

Cobre o hook que dispara o efeito de "mockup flutuante" ao clicar em cards:

| Cenário | Asserção |
|---------|----------|
| Estado inicial | `lifted=false`, `data-lifted=undefined` |
| `onMouseDown` ativa | `lifted=true`, `data-lifted='true'` |
| Default timeout (280ms) | volta para `false` |
| Duração customizada (500ms) | respeitada |
| Cliques sucessivos | **resetam o timer** (não acumulam) |
| `onTouchStart` | também ativa o lift |
| **Cleanup ao desmontar** | não emite warning de "state em unmounted component" |
| `useSpecularGlass` ref | retornado |
| `useSpecularGlass` sem ref | não crasha em `onMouseMove` |
| `useSpecularGlass` com ref | atualiza CSS vars `--mx` e `--my` corretas |

---

## 5. Bugs encontrados e estado atual

Os 3 bugs identificados durante o trabalho **já estavam corrigidos** quando os testes foram escritos. As suítes agora **lockam** o comportamento correto contra regressão:

### 🐛 BUG #1 — "Rendered more hooks than during the previous render" (corrigido)
- **Causa:** `if (!patient) return ...` antes de `useMemo` no `PainelPacientePage`. Quando `patients` chegava da query, hooks adicionais eram chamados → React quebrava.
- **Fix aplicado:** todos os hooks rodam ANTES do early return; usam `patient?.id ?? ''` como fallback.
- **Lock:** indireto via teste manual; recomendado E2E.

### 🐛 BUG #2 — "Objects are not valid as a React child" (corrigido)
- **Causa:** `resumoExecutivo` no `briefing_spin` é objeto aninhado `{influente, motivacao, errosObjecoes...}`, não string. Adaptador passava o objeto inteiro pro viewer.
- **Fix aplicado:** `toStringSafe()` + extração da chave aninhada `resumoExecutivo.resumoExecutivo` quando há objeto.
- **Lock:** 12 asserções explícitas em `adaptSPIN`/`adaptDISC` + suíte específica do `toStringSafe`.

### 🐛 BUG #3 — Adaptadores ignoravam estrutura real do banco
- **Causa:** Adaptadores assumiam chaves genéricas (`forcas`, `objecoes`, etc.) mas o banco real usa chaves específicas em PT (`caracteristicasObservadas`, `medosEObjecoes.objecoesProvaveis`).
- **Fix aplicado:** Adaptadores conhecem ambas as estruturas — específica do banco + fallback genérico.
- **Lock:** 11 testes em `adaptDISC` + 10 em `adaptSPIN` + 8 em `adaptProtocol` usando **payloads idênticos aos do banco real** (consultados via Management API).

---

## 6. Riscos não cobertos por estes testes

| Área | Por que não foi testada | Risco residual | Recomendação |
|------|-------------------------|----------------|--------------|
| `gestao-storage.ts` (React Query hooks) | Requer mock do `supabase` client + `QueryClient` provider | Médio — setters podem ter race conditions | Adicionar suite com `@tanstack/react-query`+`msw` em rodada futura |
| Integração com Edge Function `crm-gestao-cron` | Requer simular fetch externo | Baixo — função já testada manualmente | OK até produção |
| Acessibilidade (a11y) das telas | Fora do escopo de unit/TDD | Médio | Rodar `axe-core` em ambiente E2E |
| Cross-component (clique no botão de excluir vs onClick do card) | Comportamento de DOM event capturing | Baixo (já corrigido) | E2E recomendado |
| RLS / autenticação | Depende do banco real | Baixo — testado manualmente | OK |

---

## 7. Comandos para reproduzir

```bash
# Testes node (lógica pura)
pnpm test

# Testes DOM (hooks React)
pnpm test:dom

# Tudo
pnpm test:all
```

---

## 8. Saída literal das suítes

### Vitest (node)
```
 ✓ src/lib/__tests__/specialty-context.test.ts            (24 tests)   18ms
 ✓ src/lib/__tests__/briefing-spin-service.vitest.test.ts (19 tests)   15ms
 ✓ src/lib/__tests__/performance-analysis-service.vitest.test.ts (21)  22ms
 ✓ src/lib/__tests__/integration.vitest.test.ts           (102 tests)  62ms
 ✓ src/components/painel-paciente/__tests__/PreparePanelModal.vitest.test.ts (10) 8ms
 ✓ src/lib/supabase/__tests__/gestao-service.vitest.test.ts (62 tests) 46ms

 Test Files   6 passed (6)
      Tests   238 passed (238)
```

### Vitest (DOM)
```
 ✓ src/lib/__tests__/audio-chunk-storage.dom.test.ts        (8 tests)
 ✓ src/hooks/__tests__/useScalableRecorder-flush.dom.test.ts (4 tests)
 ✓ src/hooks/__tests__/useLiftOnClick.dom.test.tsx          (10 tests)
 ✓ src/lib/__tests__/audio-upload-queue.dom.test.ts         (7 tests)
 ✓ src/lib/__tests__/integration.dom.test.ts                (4 tests)

 Test Files   5 passed (5)
      Tests   33 passed (33)
```

---

## 9. Próximos passos sugeridos

1. **Suite Supabase mock** — testar `gestao-storage.ts` com `msw` interceptando requests.
2. **E2E Playwright** das 3 páginas principais:
   - Cadastrar paciente → ver na listagem → abrir painel → vincular relatório
   - Lançar transação no painel → ver em `/financeiro`
   - Apagar paciente (soft delete) → confirmar que sai da listagem
3. **Snapshot test** dos viewers (`DISCFullViewer`, `SPINFullViewer`, etc.) com payloads canônicos.
4. **Stress test do adaptador** com payloads aleatórios (property-based) usando `fast-check`.

---

*Relatório gerado após escrever 82 testes novos cobrindo o módulo CRM Gestão e rodar a suite completa (271 testes, 0 falhas).*
