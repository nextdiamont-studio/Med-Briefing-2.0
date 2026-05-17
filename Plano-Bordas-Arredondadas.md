# Plano — Padronização de Bordas Arredondadas

## Diagnóstico

A imagem mostra que os sub-cards "Foco Imediato" e "Foco da Próxima Call" dentro do card "Estratégia de Correção" parecem **quadrados** comparados com o padrão Pabau (cards principais do Dashboard, Briefings, etc).

### Causas identificadas

| # | Causa | Impacto |
|---|-------|---------|
| 1 | Uso de `rounded-lg` herdado do design system antigo (8px no Tailwind default) | Mesmo com Pabau redefinindo `rounded-lg` para 14px no `tailwind.config.js`, ficou visualmente "menor" que o esperado por contraste com outros elementos |
| 2 | `border-2` (2px de espessura) em vez de `border` (1px) | Borda grossa reforça a percepção de canto reto |
| 3 | Inconsistência de tokens: `rounded-lg`, `rounded-xl`, `rounded-md`, `rounded-2xl` espalhados entre os mesmos componentes | Mesmo todos resolvendo para 14px no Pabau, fica difícil manter consistência futura |

## Componentes mapeados (por pasta)

### `performance-analysis/` (afeta Venda Realizada/Perdida — foco do usuário)

| Arquivo | Ocorrências `rounded-lg`/`rounded-xl` | Border-2 problemáticos |
|---------|---------------------------------------|------------------------|
| `ScriptCorrection.tsx` | 2 (cards Foco Imediato e Próxima Call) | ✅ 2 |
| `ExecutiveSummary.tsx` | 4 | — |
| `DominoDaPerda.tsx` | 4 | — |
| `BehavioralAnalysis.tsx` | 4 | — |
| `CriticalObservations.tsx` | 3 | — |
| `StageAnalysis.tsx` | 4 | ✅ 1 |
| `StageAnalysisEditable.tsx` | 7 | ✅ 1 |
| `AnalisePerfilComportamental.tsx` | 5 | ✅ 1 |
| `BriefingAdherence.tsx` | 9 (rounded-xl/lg/2xl) | ✅ 1 |
| `PerformanceLostSaleViewer.tsx` | 7 | — |

### `briefing-spin/`

| Arquivo | Ocorrências |
|---------|-------------|
| `BriefingSpinViewer.tsx` | 4 |
| `BriefingSpinResumoExecutivo.tsx` | 12 |
| `BriefingSpinResumoExecutivoEditable.tsx` | 18 |
| `BriefingSpinMedos.tsx` | 3 |

### `secretary-report/`

| Arquivo | Ocorrências |
|---------|-------------|
| `SecretaryReportViewer.tsx` | 12 |
| `SecretaryClosingViewer.tsx` | 49 |

### `briefing-adherence/`

| Arquivo | Ocorrências |
|---------|-------------|
| `BriefingAdherenceViewer.tsx` | 35+ |

### `call-study/`

| Arquivo | Ocorrências |
|---------|-------------|
| `CallStudyViewer.tsx` | 60+ |

### `patient-profile-mapping/`

| Arquivo | Ocorrências |
|---------|-------------|
| `PatientProfileViewer.tsx` | 8+ |
| `ProfileAdherenceViewer.tsx` | 12+ |
| `ProfileAdherenceSavedViewer.tsx` | 15+ |
| `sections/*.tsx` | ~10 (vários arquivos) |

---

## Estratégia de correção

### 1. Padronização de tokens

| Antes | Depois | Razão |
|-------|--------|-------|
| `rounded-lg` | `rounded-[14px]` | Token Pabau explícito (mesmo valor, mas claro) |
| `rounded-xl` | `rounded-[14px]` | Padronizar com o default Pabau |
| `rounded-md` | `rounded-[14px]` | Idem |
| `rounded` (default) | `rounded-[14px]` | Idem |
| `rounded-2xl` | `rounded-[24px]` | Token Pabau lg (containers grandes/modais) |
| `rounded-full` | (mantém) | Pills de status |

### 2. Border thickness

Em cards/containers que tenham `bg-*-50 border-2 border-*-200`, trocar `border-2` por `border`. Isso afina a linha e ajuda a percepção de arredondamento.

**Padrão a manter:**
- `border-2` apenas em estados ativos/selecionados (ex: card selecionado em modais de tipo)
- `border-2` em cards de destaque "ação principal" (ex: cards selecionáveis)

**Padrão a corrigir:**
- `border-2 border-*-200` em cards informativos → `border border-*-200`

### 3. Consistência interna

Containers (cards principais que envolvem seções) e sub-cards (boxes internos) usam o mesmo radius `14px` — isso é correto pelo Pabau DS. Não há hierarquia de radius por nível.

---

## Plano de execução

### Fase 1 — Substituições em massa (script Python)

Aplicar em todos os arquivos das pastas:
- `src/components/performance-analysis/`
- `src/components/briefing-spin/`
- `src/components/secretary-report/`
- `src/components/briefing-adherence/`
- `src/components/call-study/`
- `src/components/patient-profile-mapping/`

Padrões:
```
rounded-lg          → rounded-[14px]
rounded-xl          → rounded-[14px]
rounded-md          → rounded-[14px]
rounded-2xl         → rounded-[24px]
rounded-3xl         → rounded-[24px]
```

### Fase 2 — Ajustes pontuais de border-2

Casos específicos onde border-2 fica feio (em cards de informação, não em cards selecionáveis):
- `ScriptCorrection.tsx` — 2 cards de foco
- `StageAnalysis.tsx` — card de "boa prática"
- `StageAnalysisEditable.tsx` — idem
- `AnalisePerfilComportamental.tsx` — card de perfil

Mudança: `border-2 border-*-200` → `border border-*-200`

### Fase 3 — Validação

- Build de produção
- Comparação visual: abrir Venda Perdida e conferir se os sub-cards ficaram visualmente arredondados

---

## Garantias

- **Funcionalidade:** zero impacto. Apenas classes Tailwind/JSX
- **Outros viewers:** as substituições aplicam o mesmo padrão Pabau em todos os viewers, mantendo consistência cross-feature
- **Logo, hooks, services:** não tocados

---

## Estimativa

- ~25 arquivos afetados
- ~250 substituições no total
- Tempo: ~5-10 minutos

---

*Plano criado em 2026-05-06 · Foco: padronização visual cross-viewer*
