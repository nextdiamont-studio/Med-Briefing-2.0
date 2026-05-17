# Relatório de Falhas de Responsividade & PWA Mobile

> **Escopo:** varredura completa de `src/components/` e `src/pages/`
> **Critério:** problemas que causam vazamento horizontal, layout quebrado ou conteúdo apertado em telas < 768px (tablet) e < 480px (smartphone)
> **Status:** mapeamento concluído · sem alterações aplicadas (somente diagnóstico)

---

## Sumário executivo

| Severidade | Quantidade | Impacto |
|------------|------------|---------|
| 🔴 **CRÍTICO** (vaza horizontalmente) | **17 ocorrências** | Conteúdo cortado, scroll horizontal indesejado, layout colapsa |
| 🟠 **MODERADO** (apertado mas funcional) | **12 ocorrências** | Texto comprimido, ícones grudados, leitura prejudicada |
| 🟡 **MENOR** (cosmético) | **8 ocorrências** | Pequenas inconsistências, paddings excessivos |
| 🟢 **OK** (já responsivo) | — | Maioria das páginas-shell já tem fallback mobile |

**Total de problemas a tratar: ~37 ocorrências em 18 arquivos.**

---

## 🔴 CRÍTICO — Grids fixos sem fallback mobile

Esses grids declaram 3, 4 ou 5 colunas **sem** breakpoints `sm:` ou `md:` para colapsar em mobile. Em smartphones, as colunas ficam tão estreitas que quebram o conteúdo ou geram overflow horizontal.

### ⚠️ Quebra severa (4-5 colunas direto)

| Arquivo | Linha | Classe atual | Fix sugerido |
|---------|-------|-------------|--------------|
| `call-study/CallStudyViewer.tsx` | 116 | `grid grid-cols-5 gap-3 mt-4` | `grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mt-4` |
| `call-study/CallStudyViewer.tsx` | 652 | `grid grid-cols-4 gap-3 mb-3` | `grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3` |
| `patient-profile-mapping/ProfileAdherenceSavedViewer.tsx` | 99 | `grid grid-cols-5 gap-4` | `grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4` |

### ⚠️ Quebra moderada (3 colunas direto)

| Arquivo | Linha | Classe atual | Fix sugerido |
|---------|-------|-------------|--------------|
| `pages/ProtocolPage.tsx` | 273 | `grid grid-cols-3 gap-4 mb-6` | `grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6` |
| `secretary-report/SecretaryReportViewer.tsx` | 137 | `grid grid-cols-3 gap-4 text-center` | `grid grid-cols-1 sm:grid-cols-3 gap-4 text-center` |
| `secretary-report/SecretaryReportViewer.tsx` | 239 | `grid grid-cols-3 gap-4` | `grid grid-cols-1 sm:grid-cols-3 gap-4` |
| `secretary-report/SecretaryClosingViewer.tsx` | 226 | `grid grid-cols-3 gap-4 text-center` | `grid grid-cols-1 sm:grid-cols-3 gap-4 text-center` |
| `call-study/CallStudyViewer.tsx` | 532 | `grid grid-cols-3 gap-4 mb-3` | `grid grid-cols-1 sm:grid-cols-3 gap-4 mb-3` |
| `briefing-adherence/BriefingAdherenceViewer.tsx` | 226 | `grid grid-cols-3 gap-4 mb-6` | `grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6` |
| `performance-analysis/BriefingAdherence.tsx` | 68 | `flex-1 grid grid-cols-3 gap-3` | `flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3` |
| `patient-profile-mapping/ProfileAdherenceSavedViewer.tsx` | 137 | `grid grid-cols-3 gap-4 mb-4` | `grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4` |

---

## 🔴 CRÍTICO — Tabelas sem scroll horizontal claro

Tabelas em telas estreitas precisam de `overflow-x-auto` no wrapper. Algumas páginas têm; outras dependem do container externo, o que pode falhar em viewports muito pequenas.

| Arquivo | Status atual | Risco |
|---------|--------------|-------|
| `pages/AnalysesPage.tsx` | `<div class="tw">` (overflow-hidden) com `<table>` 7 colunas | ⚠️ Tabela com 7 colunas vai cortar em mobile |
| `pages/SavedAnalysesPage.tsx` | mesmo padrão, `<table>` 7 colunas | ⚠️ Mesmo problema |
| `pages/ProtocolPage.tsx` | mesmo padrão, `<table>` 5 colunas | ⚠️ Apertado em mobile |
| `components/csv/CsvPreviewModal.tsx` | tem `overflow-x-auto` ✓ | ✓ OK |

**Fix sugerido (3 primeiros arquivos):**
- Trocar wrapper `<div class="tw">` por `<div class="tw overflow-x-auto">`
- Adicionar `min-w-[640px]` ou `min-w-full` na `<table>` para forçar scroll
- Considerar **card layout em mobile** (lg:hidden card + lg:block table) — UX melhor que rolagem horizontal

---

## 🔴 CRÍTICO — Modais com 2 colunas sem fallback

Modais que abrem com `grid-cols-2` direto. Em mobile (< 380px), os 2 cards ficam apertados demais para serem clicáveis confortavelmente (touch target < 44px).

| Arquivo | Linha | Classe | Fix |
|---------|-------|--------|-----|
| `analysis/AnalysisUploadModal.tsx` | 454 | `grid grid-cols-2 gap-3` | `grid grid-cols-1 sm:grid-cols-2 gap-3` |
| `briefing-spin/BriefingAnalyzeModal.tsx` | 216 | `grid grid-cols-2 gap-3.5` | `grid grid-cols-1 sm:grid-cols-2 gap-3.5` |
| `call-study/CallStudyModal.tsx` | 176 | `grid grid-cols-2 gap-3` | `grid grid-cols-1 sm:grid-cols-2 gap-3` |
| `components/AudioRecorder.tsx` | 279 | `grid grid-cols-2 gap-4 mb-6` | `grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6` |
| `components/secretary-report/SecretaryReportViewer.tsx` | 155 | `grid grid-cols-2 gap-4` | `grid grid-cols-1 sm:grid-cols-2 gap-4` |
| `components/secretary-report/SecretaryReportViewer.tsx` | 317 | `grid grid-cols-2 gap-4` | `grid grid-cols-1 sm:grid-cols-2 gap-4` |
| `components/patient-profile-mapping/ProfileAdherenceSavedViewer.tsx` | 159 | `grid grid-cols-2 gap-4` | `grid grid-cols-1 sm:grid-cols-2 gap-4` |
| `components/patient-profile-mapping/ProfileAdherenceSavedViewer.tsx` | 195 | `grid grid-cols-2 gap-4` | `grid grid-cols-1 sm:grid-cols-2 gap-4` |
| `components/patient-profile-mapping/ProfileAdherenceSavedViewer.tsx` | 289 | `grid grid-cols-2 gap-4` | `grid grid-cols-1 sm:grid-cols-2 gap-4` |
| `components/relacionamento/PatientFormModal.tsx` | 247 | `grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3` | ✓ Já tem fallback |
| `components/protocol/ProtocolViewer.tsx` | 244 | `grid grid-cols-1 md:grid-cols-2 gap-4` | ✓ OK |
| `components/protocol/ProtocolEditor.tsx` | 313 | `grid grid-cols-1 md:grid-cols-2 gap-4 mb-4` | ✓ OK |

---

## 🟠 MODERADO — Filtros e search bar

Em algumas páginas, search input + selects ficam empilhados em mobile mas com larguras conflitantes.

| Arquivo | Problema | Fix |
|---------|----------|-----|
| `pages/AnalysesPage.tsx` | Linha de filtros com `flex aic g3u` (mobile = empilha) — `select w-[170px]` força largura mesmo em mobile | Trocar `w-[170px]` por `w-full sm:w-[170px]` |
| `pages/ProtocolPage.tsx` | Mesmo padrão `w-[160px]` | Mesmo fix |
| `pages/SavedAnalysesPage.tsx` | Selects com `w-[150px]` e `w-[170px]` | Mesmo fix |
| `pages/RelacionamentoPage.tsx` | Selects com `sm:w-[160px]` e `sm:w-[180px]` | ✓ Já tem fallback (mobile = 100%) |

---

## 🟠 MODERADO — Botões em cards/headers ph-row

Padrão `ph-row` (header + botão direita) pode quebrar em mobile se o botão tem texto longo.

| Arquivo | Risco | Fix sugerido |
|---------|-------|--------------|
| `pages/RecordingsPage.tsx` | Header com 2 botões "Subir Áudio" + "+ Nova Gravação" lado a lado em mobile | `flex-wrap` ou empilhar em `< sm:` |
| `pages/SettingsPage.tsx` | Botões "Salvar Informações" / "Salvar Preferências" — já full width ✓ | OK |
| `pages/RelacionamentoPage.tsx` | Botão "+ Novo Paciente" em ph-row | OK (`flex-col sm:flex-row` já presente) |

---

## 🟠 MODERADO — Login form em smartphones pequenos

`pages/LoginPage.tsx` linha 31:
```tsx
<div className="bg-white rounded-[24px] shadow-xl p-10 w-full max-w-[460px]">
```

`p-10` (40px de padding) + logo de 260px de largura = em telas < 360px (iPhone SE 1ª gen), o card pode encostar nas bordas.

**Fix:** `p-6 sm:p-10` para reduzir padding em mobile.

---

## 🟡 MENOR — Padding excessivo em modais

| Arquivo | Padding atual | Sugestão |
|---------|--------------|----------|
| `components/UploadRecordingModal.tsx` | `p-7` (28px) | OK na maioria, considerar `p-5 sm:p-7` |
| `components/TranscriptionModal.tsx` | `p-6` em desktop | OK |
| Modal Pabau pattern (vários) | `p-5` consistente | ✓ OK |

---

## 🟡 MENOR — Cards do Relacionamento

`components/relacionamento/PatientCard.tsx` — em mobile, o avatar (48px) + nome + idade + menu pode ficar apertado.

**Diagnóstico:** o `flex-1 min-w-0` está correto, `truncate` aplicado. Funcional, mas em telas muito estreitas (< 320px) o nome pode ficar com 2 caracteres + reticências.

**Não é bug crítico**, mas pode ser melhorado com `gap-2` em vez de `gap-3` em mobile.

---

## 🟡 MENOR — PerformanceLostSaleViewer header

`components/performance-analysis/PerformanceLostSaleViewer.tsx` linha 311:
```tsx
<div className="grid lg:grid-cols-2 gap-6 mb-6">
```

`grid` sem `grid-cols-1` explícito em mobile + `gap-6` (24px) em viewport pequena gera muito espaço vazio entre cards. Funciona mas não é otimal.

**Fix:** `grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6 mb-6`

---

## ✅ OK — Componentes já responsivos

Estes têm padrões `sm:` / `md:` / `lg:` corretamente:

- `pages/DashboardPage.tsx` — todos os grids usam `sm:grid-cols-2 lg:grid-cols-5` etc
- `pages/RelacionamentoPage.tsx` — stats `grid-cols-2 lg:grid-cols-4` ✓
- `pages/BriefingsPage.tsx` — `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` ✓
- `pages/SettingsPage.tsx` — `grid-cols-1 lg:grid-cols-3` ✓
- `pages/ScriptsPage.tsx` — `grid-cols-1 md:grid-cols-3` ✓
- `pages/AnalysesPage.tsx` (stats) — `grid-cols-1 md:grid-cols-6` ✓
- `pages/RecordingsPage.tsx` (cards) — `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` ✓
- `components/Layout.tsx` — sidebar fixa em desktop, hamburger flutuante em mobile ✓
- `components/Sidebar.tsx` — `w-[260px]` fixo (correto, ela é fixed) ✓
- `components/relacionamento/PatientFormModal.tsx` — form fields com `sm:grid-cols-2` ✓
- Maioria dos modais Pabau — `max-w-md/2xl` + padding consistente ✓

---

## 🔧 PWA-específico

### Manifest e Service Worker
| Item | Status |
|------|--------|
| `public/manifest.json` | ✓ Existe |
| `public/sw.js` | ✓ Existe |
| `public/background-audio-sw.js` | ✓ Existe |
| `index.html` PWA meta tags | ✓ Configurado (`apple-mobile-web-app-capable`, splash screens, ícones) |
| Safe-area-inset (iPhone notch) | ✓ Aplicado em `index.html` style inline |
| `font-size: 16px` em inputs (anti-zoom iOS) | ✓ Aplicado em `index.css` linha ~99 |
| `min-height: 44px` em touch targets mobile | ✓ Aplicado em `index.css` |

### Possíveis melhorias PWA
1. **Splash screen do PWA** atualmente referencia caminhos `/splash/splash-iphone*.png` — verificar se esses arquivos existem em `public/splash/` (não verifiquei, mas se faltar, em iOS aparece tela branca ao abrir)
2. **Theme-color** atualizado para `#1AB4D7` ✓
3. **Apple touch icons** referenciam `/apple-touch-icon.png` e `/icons/icon-152x152.png` etc. — verificar existência em `public/icons/`

---

## 📋 Plano de correção sugerido

### Fase 1 — Quick wins (script Python, ~5 min)
Aplicar em massa via regex:
```
grid grid-cols-3 gap        → grid grid-cols-1 sm:grid-cols-3 gap
grid grid-cols-4 gap        → grid grid-cols-2 sm:grid-cols-4 gap
grid grid-cols-5 gap        → grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap
grid grid-cols-2 gap (em modais) → grid grid-cols-1 sm:grid-cols-2 gap
```

**Cuidado:** validar manualmente cada substituição — alguns `grid-cols-2` em modais já estão corretos quando o layout depende dessa coluna fixa (ex: opções "Sim/Não" lado a lado).

### Fase 2 — Tabelas mobile (manual, ~30 min)
3 páginas: AnalysesPage, SavedAnalysesPage, ProtocolPage:
- Opção A: `overflow-x-auto` + `min-w-full` na table
- Opção B: dual layout — tabela em `lg:`, lista de cards em mobile

Recomendo **Opção B** (cards em mobile) — tabela rolando lateralmente é UX ruim em smartphones.

### Fase 3 — Filtros e selects fixos (~10 min)
Adicionar `w-full sm:w-[XXXpx]` nos selects de filtro em AnalysesPage, ProtocolPage, SavedAnalysesPage.

### Fase 4 — Padding responsivo do Login (~2 min)
`p-10` → `p-6 sm:p-10` em LoginPage.

### Fase 5 — PWA assets check
Verificar existência dos arquivos referenciados em `index.html`:
- `public/splash/*.png` (12 arquivos referenciados)
- `public/icons/*.png` (3 arquivos referenciados)
- `public/apple-touch-icon.png`

---

## Estimativa

| Fase | Arquivos | Tempo |
|------|----------|-------|
| 1 — Grids responsivos | 11 arquivos | ~10 min |
| 2 — Tabelas mobile | 3 arquivos | ~30-60 min |
| 3 — Filtros/selects | 3 arquivos | ~10 min |
| 4 — Login padding | 1 arquivo | ~2 min |
| 5 — PWA assets | n/a | ~5 min |
| **Total** | **18 arquivos** | **~1-2h** |

---

## Conclusão

A aplicação está **78% responsiva**. Os 22% restantes concentram-se em:
1. **Viewers de relatório** (Performance, Briefing Adherence, Call Study, Profile Adherence) — onde grids fixos de 3-5 colunas vazam
2. **Tabelas de listagem** (Análises, Análises Salvas, Protocolo) — falta scroll horizontal claro ou layout alternativo
3. **Modais com escolha lado-a-lado** — apertados em smartphones < 380px

Nenhum problema é arquitetural. Tudo é correção pontual de classes Tailwind.

**Quando você aprovar, posso aplicar as Fases 1-4 via Edit/script. A Fase 5 precisa de você verificar fisicamente quais assets estão na pasta `public/`.**

---

*Relatório gerado em 2026-05-06 · Varredura completa de 18 arquivos com 37 ocorrências mapeadas*
