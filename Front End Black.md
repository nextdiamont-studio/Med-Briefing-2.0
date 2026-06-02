# Pré-Commit — Resumo das Edições Locais

> Feitas em 29/05/2026. Nenhum commit foi realizado.  
> Ao chegar no próximo local de trabalho, revisar e fazer o commit.

---

## ✅ Já no repositório (commits anteriores desta sessão)

| Commit | Descrição |
|--------|-----------|
| `7eb5c9c` | **Logo PWA 2.0** — ícones PWA substituídos pela logo Med Briefing com bordas arredondadas |

---

## 📝 Pendentes de commit (arquivos modificados localmente)

### 1. Dark mode — Análises de Performance (Venda Perdida / Venda Realizada)

**Arquivos:**
- `src/components/performance-analysis/CriticalObservations.tsx`
- `src/components/performance-analysis/StageAnalysis.tsx`
- `src/components/performance-analysis/ScriptCorrection.tsx`

**O que foi feito:**
- Cards `bg-green-50`, `bg-red-50`, `bg-blue-50` receberam `dark:bg-*/20`
- Bordas e textos internos com variantes dark
- Bullets (`•`) com `mt-1` removido → `leading-5 shrink-0` para alinhar corretamente

---

### 2. Dark mode — Relatórios da Secretária

**Arquivos:**
- `src/components/secretary-report/SecretaryReportViewer.tsx`
- `src/components/secretary-report/SecretaryClosingViewer.tsx`

**O que foi feito:**
- Todos os cards coloridos (vermelho, verde, amarelo, roxo, azul, laranja) receberam `dark:bg-*/20` e `dark:border-*-800`
- `SectionHeader` com `color` prop atualizado para incluir `dark:bg-*-900/20 dark:text-*-200`
- Textos internos com variantes dark em todos os cards

---

### 3. Remoção do módulo Scripts

**Arquivos:**
- `src/components/Sidebar.tsx` — item `Scripts` removido do `clinicNavigation`, import `ScrollText` removido
- `src/App.tsx` — import `ScriptsPage` e rota `path="scripts"` removidos

---

### 4. Dark mode — Lista do Mapeamento de Perfil

**Arquivo:** `src/pages/ProfileMappingPage.tsx`

**O que foi feito:**
- `hover:bg-[#F0FDF4]/50` → `hover:bg-[#F0FDF4]` para que o override global do dark mode funcione

**Arquivo:** `src/index.css`

**O que foi feito:**
- Adicionado override: `.dark .divide-[#F0FDF4] > :not([hidden]) ~ :not([hidden]) { border-color: #2E3334 !important; }`

---

### 5. Dark mode — Cards de Gravação (RecordingsPage)

**Arquivo:** `src/pages/RecordingsPage.tsx`

**O que foi feito:**
- Badges de status (`Transcrevendo`, `Transcrito`, `Falhou`) com `dark:bg-*/20` e `dark:text-*-400`
- Botão delete: `dark:bg-red-900/20 dark:text-red-400`
- Preview da transcrição: `bg-[#F0FDF4]/50` → `bg-[#F0FDF4] dark:bg-white/5`
- Divisor de ações: `dark:border-white/10`
- Botão "Ver": `dark:bg-green-900/20 dark:text-green-400`

---

### 6. Dark mode — Badges de Tipo de Análise (centralizado)

**Arquivo:** `src/lib/saved-analyses-service.ts`

**O que foi feito:**
- Função `getAnalysisTypeColor` atualizada para todos os 8 tipos com `dark:bg-*/20`, `dark:text-*-300`, `dark:border-*-800`
- Tipos cobertos: `briefing_spin`, `performance_venda_realizada`, `performance_venda_perdida`, `secretary_report`, `secretary_closing`, `patient_profile`, `profile_adherence`, `protocolo`

---

### 7. Dark mode — Painel de Notificações (Sidebar)

**Arquivo:** `src/components/Sidebar.tsx`

**O que foi feito:**
- `bg-[#F7FFF9]` → `bg-[#F0FDF4]` em todos os cabeçalhos de seção e container de tabs
- `hover:bg-white/60` → adicionado `dark:hover:bg-white/10`
- Ícones financeiros convertidos de `inline style` para classes Tailwind:
  - Atrasado: `bg-red-100 dark:bg-red-900/20` + `text-red-600 dark:text-red-400`
  - A vencer: `bg-amber-100 dark:bg-amber-900/20` + `text-amber-600 dark:text-amber-400`
- Labels de prazo com variantes dark

---

### 8. Dark mode — Seletor de mês (FinanceiroPage)

**Arquivo:** `src/pages/FinanceiroPage.tsx`

**O que foi feito:**
- Container `bg-white/70` → adicionado `dark:bg-white/10`
- Borda `border-white/50` → adicionado `dark:border-white/15`
- Botões seta `hover:bg-white/60` → adicionado `dark:hover:bg-white/10`
- Input `type="month"` recebeu `dark:[color-scheme:dark]` para forçar tema escuro no widget nativo do browser

---

## 🚀 Comando para commit quando chegar

```bash
git add src/components/performance-analysis/CriticalObservations.tsx
git add src/components/performance-analysis/StageAnalysis.tsx
git add src/components/performance-analysis/ScriptCorrection.tsx
git add src/components/secretary-report/SecretaryReportViewer.tsx
git add src/components/secretary-report/SecretaryClosingViewer.tsx
git add src/components/Sidebar.tsx
git add src/App.tsx
git add src/index.css
git add src/lib/saved-analyses-service.ts
git add src/pages/ProfileMappingPage.tsx
git add src/pages/RecordingsPage.tsx
git add src/pages/FinanceiroPage.tsx
git add public/icons/
git commit -m "Dark mode fixes + remove Scripts + PWA icons"
```
