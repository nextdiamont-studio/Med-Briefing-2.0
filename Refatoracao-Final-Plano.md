# Plano de Refatoração Final — Med Briefing → Pabau

> **Modo:** Local-only (sem deploy)
> **Logo:** `/logo-completo.png` (preservada)
> **Funcionalidade:** 100% mantida — apenas adaptação visual e fix de bug

---

## Pedidos do usuário

1. **Remover barra de busca do Header** — manter buscas apenas onde já existem nativamente em cada página
2. **Refatorar TODOS os elementos remanescentes:**
   - Páginas (Análises, Gravações, Protocolo, etc.)
   - Relatórios e Viewers (BriefingSPIN, Performance, Secretary, etc.)
   - Componentes compartilhados (badges, score, section)
   - Modais
   - Gráficos (Recharts)
3. **Corrigir bug de scroll** — perfil/sidebar lateral fica scrollando infinitamente em vez de travar quando o conteúdo da página rola

---

## Bug de Scroll — Diagnóstico

### Comportamento atual

```tsx
// Layout.tsx
<div className="flex min-h-screen">
  <div className="fixed lg:static ...">      // ← static no desktop = rola junto
    <Sidebar />
  </div>
  <div className="flex-1 flex flex-col min-h-screen">
    <Header />
    <main className="flex-1 overflow-y-auto"> // ← scroll só no main
      <Outlet />
    </main>
  </div>
</div>
```

### Problema

No desktop (`lg:static`), o wrapper da sidebar é `static` dentro de um `flex min-h-screen`. Como o `<aside>` tem `h-screen` mas seu wrapper rola junto com a página, **o footer da sidebar (avatar do usuário) fica scrollando**. O comportamento esperado é o protótipo HTML:

```css
.sidebar {
  position: fixed;     /* trava na viewport */
  top: 0; left: 0; bottom: 0;
  overflow-y: auto;
}
.main-wrap {
  margin-left: 260px;  /* compensação */
  min-height: 100vh;
}
```

### Fix

| Arquivo | Mudança |
|---------|---------|
| `Layout.tsx` | Sidebar wrapper `fixed lg:fixed` (não `lg:static`); main com `lg:ml-[260px]` |
| `Sidebar.tsx` | Remover `h-screen` interno (já é definido pelo wrapper fixed); manter `overflow-y-auto` na nav |

---

## Mapa de arquivos a modificar

### A. Fixes globais (BLOQUEANTES)

| # | Arquivo | Mudança |
|---|---------|---------|
| A1 | `Layout.tsx` | Fix scroll — sidebar fixed + ml compensação |
| A2 | `Header.tsx` | Remover barra de busca |

### B. Componentes compartilhados (usados em várias páginas)

| # | Arquivo | Mudança |
|---|---------|---------|
| B1 | `analysis/Section.tsx` | Card branco shadow-sm radius-14, header com ic 38px e título 14px font-semibold |
| B2 | `analysis/ScoreDisplay.tsx` | Tabular-nums + cores semânticas Pabau (verde/azul/âmbar/vermelho) |
| B3 | `analysis/ProfileBadge.tsx` | Badge radius-full DISC color-coded |
| B4 | `shared/DISCBadge.tsx` | Variantes filled (38px círculo) e pill (radius-full) |
| B5 | `shared/SeverityBadge.tsx` | Variantes high/medium/low/info com bg semântico |
| B6 | `editable/EditableField.tsx` | Input estilo Pabau + check/x semânticos |
| B7 | `editable/EditableSection.tsx` | Wrapper Section.tsx com botão editar |
| B8 | `AudioPlayer.tsx` | Container Pabau + controles brand color |
| B9 | `ErrorBoundary.tsx` | Card centralizado bg-white shadow-sm |

### C. Modais (padrão Pabau Modal)

| # | Arquivo | Mudança |
|---|---------|---------|
| C1 | `analysis/AnalysisTypeModal.tsx` | Overlay backdrop-blur, modal radius-24 shadow-xl |
| C2 | `analysis/AnalysisUploadModal.tsx` | Drag & drop area dashed brand |
| C3 | `analysis/OutcomeModal.tsx` | 2 cards selecionáveis Realizada/Perdida |
| C4 | `analysis/SecretaryTypeModal.tsx` | Lista de opções si-card |
| C5 | `RecordingModal.tsx` | Modal com waveform + timer DM Mono |
| C6 | `UploadRecordingModal.tsx` | Drag & drop dashed brand |
| C7 | `TranscriptionModal.tsx` | Modal max-w-[720px], texto 14px line-height-1.7 |
| C8 | `briefing-spin/BriefingAnalyzeModal.tsx` | Modal Pabau padrão |
| C9 | `briefing-adherence/AdherenceAnalysisModal.tsx` | Modal Pabau padrão |
| C10 | `call-study/CallStudyModal.tsx` | Modal Pabau padrão |
| C11 | `patient-profile-mapping/PatientProfileUploadModal.tsx` | Drag & drop purpura (identidade Mapeamento) |
| C12 | `patient-profile-mapping/AdherenceAudioSelectModal.tsx` | Modal Pabau + lista si-card |
| C13 | `patient-profile-mapping/SaleReportModal.tsx` | Modal Pabau form + select |
| C14 | `csv/CsvPreviewModal.tsx` | Modal Pabau + tabela com hairline borders |

### D. Páginas restantes

| # | Arquivo | Mudança |
|---|---------|---------|
| D1 | `BriefingsPage.tsx` | Header ph-row, grid 3 col, cards com ic 38px + badge "Utilizado" |
| D2 | `AnalysesPage.tsx` | Stats 6 col, tabela hairline, badges bsq por tipo |
| D3 | `RecordingsPage.tsx` | Cards com header gradient brand (única exceção), status badges pill |
| D4 | `ProtocolPage.tsx` | Stats 3 col, tabela com badges Flash/Control, modal modo |
| D5 | `SavedAnalysesPage.tsx` | Stats 5 col, tabela com origem (Mapeamento/Manual) |
| D6 | `ScriptsPage.tsx` | Layout 2 col, si-cards com sel state, viewer card-elevated |
| D7 | `ProfileMappingPage.tsx` | Identidade roxa #8B5CF6 mantida, tabs Pabau, cards DISC |
| D8 | `SettingsPage.tsx` | 3 col grid: avatar+plano / form / preferências (notif/aparência) |

### E. Componentes de gráfico (Recharts)

| # | Arquivo | Mudança |
|---|---------|---------|
| E1 | `dashboard/ConversionPieChart.tsx` | Cores [#22C55E, #EF4444], tooltip Pabau |
| E2 | `dashboard/TrendLineChart.tsx` | Linha #1AB4D7 stroke-2, grid #E0F7FB dashed |
| E3 | `dashboard/StageRadarChart.tsx` | Fill rgba brand, stroke #1AB4D7 |
| E4 | `dashboard/DISCBarChart.tsx` | Cores DISC [vermelho, âmbar, verde, brand] |
| E5 | `dashboard/TopErrorsList.tsx` | Cada erro = alert Pabau (border-left semântico) |
| E6 | `dashboard/CriticalStagesAlert.tsx` | Alerts com severity (high/med/low) |

### F. Viewers — Relatórios

| # | Arquivo | Mudança |
|---|---------|---------|
| F1 | `briefing-spin/BriefingSpinViewer.tsx` | Header com botão voltar + título + badge tipo + botão PDF |
| F2 | `briefing-spin/BriefingSpinResumoExecutivo.tsx` | Card destaque com gradient brand + texto white + botão copiar |
| F3 | `briefing-spin/BriefingSpinResumoExecutivoEditable.tsx` | Mesmo + modo edição com inputs Pabau |
| F4 | `briefing-spin/BriefingSpinMedos.tsx` | Section com itens alert a-warn |
| F5 | `BriefingSPINResult.tsx` | Layout pages estilo Pabau |
| F6 | `briefing-adherence/BriefingAdherenceViewer.tsx` | Section com score por tópico |
| F7 | `call-study/CallStudyViewer.tsx` | Sections sequenciais |
| F8 | `secretary-report/SecretaryReportViewer.tsx` | Sections com ic 38px |
| F9 | `secretary-report/SecretaryClosingViewer.tsx` | Mesmo padrão |
| F10 | `performance-analysis/PerformanceLostSaleViewer.tsx` | Header com badge dinâmica (verde Realizada / vermelho Perdida) |
| F11 | `performance-analysis/ExecutiveSummary.tsx` | Card destaque |
| F12 | `performance-analysis/BehavioralAnalysis.tsx` | Section padrão |
| F13 | `performance-analysis/AnalisePerfilComportamental.tsx` | Section + DISC badges |
| F14 | `performance-analysis/BriefingAdherence.tsx` | Section + score |
| F15 | `performance-analysis/CriticalObservations.tsx` | Lista alerts Pabau |
| F16 | `performance-analysis/DominoDaPerda.tsx` | Section com timeline |
| F17 | `performance-analysis/ScriptCorrection.tsx` | Section com diff visual |
| F18 | `performance-analysis/StageAnalysis.tsx` | Section + ScoreDisplay |
| F19 | `performance-analysis/StageAnalysisEditable.tsx` | Mesmo + EditableField |
| F20 | `patient-profile-mapping/PatientProfileViewer.tsx` | Header roxo + tabs Pabau (DISC/SPIN/Perguntas/Objeções) |
| F21 | `patient-profile-mapping/sections/BehavioralProfileSection.tsx` | Section DISC com badge |
| F22 | `patient-profile-mapping/sections/ExecutiveSummarySection.tsx` | Card destaque copiável |
| F23 | `patient-profile-mapping/sections/FearsObjectionsSection.tsx` | Lista alerts |
| F24 | `patient-profile-mapping/sections/SpinAnalysisSection.tsx` | 4 cards SPIN (S/P/I/N) |
| F25 | `patient-profile-mapping/sections/StrategicQuestionsSection.tsx` | Lista numerada cards |
| F26 | `patient-profile-mapping/sections/TreatmentOpportunitiesSection.tsx` | Cards de oportunidades |
| F27 | `patient-profile-mapping/sections/RelatedCasesSection.tsx` | Cards de casos |
| F28 | `patient-profile-mapping/ProfileAdherenceViewer.tsx` | Layout viewer Pabau |
| F29 | `patient-profile-mapping/ProfileAdherenceSavedViewer.tsx` | Mesmo padrão |
| F30 | `protocol/ProtocolEditor.tsx` | Editor Flash com cards de seção |
| F31 | `protocol/ProtocolViewer.tsx` | Viewer com Section.tsx |
| F32 | `protocol/ProtocolControlEditor.tsx` | Editor Control estilo Google Docs |

### G. Outros componentes

| # | Arquivo | Mudança |
|---|---------|---------|
| G1 | `scripts/ScriptCard.tsx` | si-card com states normal/hover/sel |
| G2 | `scripts/ScriptViewer.tsx` | Card elevated com header + content |
| G3 | `ProfileImageUpload.tsx` | Avatar + drag&drop dashed brand |
| G4 | `csv/CsvBatchProgress.tsx` | Progress bar Pabau |

---

## Fases de execução

### Fase 1 — Fixes Críticos (BLOQUEANTE)

**Ordem obrigatória — sem isso o resto fica ruim de validar.**

1. A1 — Fix scroll Layout.tsx
2. A2 — Remover busca Header.tsx

**Validação:** Sidebar trava ao rolar, header sem busca.

### Fase 2 — Componentes Compartilhados (alta reutilização)

3. B1–B9 — Section, ScoreDisplay, badges, AudioPlayer, ErrorBoundary, Editable

**Por quê primeiro:** Esses são consumidos por viewers, modais e páginas. Refatorar antes evita inconsistências em cascata.

### Fase 3 — Modais (padrão único)

4. C1–C14 — Todos os 14 modais

**Por quê:** Compartilham padrão visual (overlay backdrop-blur, modal radius-24 shadow-xl). Refatorar em lote garante consistência.

### Fase 4 — Páginas

5. D1–D8 — 8 páginas restantes

**Ordem dentro da fase:**
- D1 Briefings (referência fácil para grid 3 col)
- D2 Análises (tabela padrão Pabau reutilizada em D4, D5)
- D3 Gravações (gradient header card — única exceção do DS)
- D4 Protocolo (tabela + modal modo)
- D5 Análises Salvas (tabela + filtro origem)
- D6 Scripts (layout 2 col)
- D7 Mapeamento (identidade roxa)
- D8 Settings (form 3 col)

### Fase 5 — Gráficos

6. E1–E6 — Recharts adaptados

**Por quê depois das páginas:** Os gráficos são consumidos pelo Dashboard (já refatorado), então só os ajustes internos.

### Fase 6 — Viewers (Relatórios)

7. F1–F32 — Viewers especializados

**Sub-ordem:**
- F1–F5 Briefing SPIN
- F6 Briefing Adherence
- F7 Call Study
- F8–F9 Secretary
- F10–F19 Performance Analysis
- F20–F29 Patient Profile Mapping
- F30–F32 Protocol

### Fase 7 — Outros

8. G1–G4 — Scripts cards, profile upload, CSV progress

### Fase 8 — Validação Final

- Build local sem erros
- Dev server rodando sem warnings
- Navegação por todas as páginas
- Sidebar travada no scroll
- Logo intacta em todos os contextos
- DM Mono visível em metadados, IDs, headers de tabela
- Nenhum gradiente exceto headers de cards de Gravações + resumo executivo SPIN
- Inputs todos com estilo Pabau (radius-14, border-1.5 #E0F7FB, focus ring brand)

---

## Garantias durante a execução

### NÃO mexer em:

- ❌ `package.json` (zero dependências novas)
- ❌ `vite.config.ts`, `tsconfig.json`
- ❌ Hooks (`useAuth`, `useAnalysisManager`, etc.)
- ❌ Services (`src/lib/`)
- ❌ Logo (`/logo-completo.png` e wrappers que apenas a exibem)
- ❌ PDF generators (`src/components/pdf/`)
- ❌ Lógica de negócio (apenas JSX/className)
- ❌ Schemas Supabase
- ❌ Edge Functions
- ❌ Nenhum `git commit` durante implementação

### Manter intactos:

- ✅ Props e callbacks dos componentes
- ✅ Estados (useState/useEffect)
- ✅ Navegação (react-router)
- ✅ Theme context (já travado em light)
- ✅ Funcionalidade de cada feature

---

## Estimativa

| Fase | Arquivos | Tempo |
|------|----------|-------|
| 1 — Fixes críticos | 2 | 15 min |
| 2 — Compartilhados | 9 | 1h |
| 3 — Modais | 14 | 2h |
| 4 — Páginas | 8 | 3h |
| 5 — Gráficos | 6 | 1h |
| 6 — Viewers | 32 | 4h |
| 7 — Outros | 4 | 30 min |
| 8 — Validação | — | 30 min |
| **Total** | **75 arquivos** | **~12h** |

---

## Estratégia de execução

Vou fazer **TODAS as fases de uma vez nesta sessão**, validando o build após cada fase. Você só recarrega o navegador após avisar que está tudo pronto. Caso identifique problema durante a execução, pauso e te aviso antes de continuar.

**Ordem dentro de cada arquivo:**
1. Ler o arquivo (se já não estiver no contexto)
2. Fazer Edit ou Write com o novo conteúdo Pabau
3. Marcar a task como completed
4. Próximo arquivo

**Build incremental:**
- Após Fase 1: build
- Após Fase 2: build
- Após Fase 3: build
- Após Fase 4: build
- Após Fase 5: build
- Após Fase 6: build (final)
- Após Fase 7: build + dev server check final

---

## Checklist final de qualidade

- [ ] Bug de scroll resolvido (sidebar trava no desktop)
- [ ] Search bar removida do Header
- [ ] Logo `/logo-completo.png` em todos os locais previstos (Login + Sidebar)
- [ ] Nenhuma referência a `#4ECDC4` (cor antiga) restante
- [ ] Nenhuma classe `dark:*` em uso
- [ ] DM Mono aplicado em metadados (datas, IDs, headers de tabela)
- [ ] `rounded-full` apenas em pills/badges
- [ ] `shadow-xl` apenas em modais
- [ ] Tabelas com hairline border (sem row-striping)
- [ ] Build production passa
- [ ] Dev server roda sem erros no console

---

*Plano criado em 2026-05-06 · 75 arquivos · 8 fases · Local-only · Sem commits*
