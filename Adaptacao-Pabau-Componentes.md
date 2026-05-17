# Plano de Adaptação Pabau — Componente por Componente

> **Fonte:** `med-briefing-pabau.html` — protótipo de referência fiel
> **Modo:** Local-only (sem deploy)
> **Logo:** PRESERVADA — nenhuma alteração em arquivos de imagem da logo
> **Funcionalidade:** Mantida 100% — apenas adaptação visual

---

## 0. Princípios da Adaptação

### Regras invioláveis

1. **Logo intacta** — Nenhuma modificação em arquivos `.png`, `.svg`, `.jpg` da logo. Componentes que apenas exibem `<img>` da logo permanecem com o `src` original; só o wrapper visual ao redor pode mudar.
2. **Funcionalidade 100% preservada** — Toda lógica, hooks, services, e fluxos de dados permanecem idênticos. Apenas classes CSS, tokens e estrutura visual mudam.
3. **Adaptação fiel** — Cada decisão visual (cor, espaçamento, sombra, radius) deve corresponder ao protótipo `med-briefing-pabau.html`.
4. **Sem dependências novas em runtime** — As únicas adições são fontes (Satoshi via Fontshare e DM Mono via Google Fonts) carregadas via CSS.
5. **Local-only** — Nenhum commit, push, ou alteração em CI/CD durante a execução.
6. **Dark mode temporariamente removido** — O protótipo é light-only. Classes `dark:*` serão removidas ou desativadas via toggling no `ThemeContext` retornando sempre `'light'`.

### Tokens canônicos (extraídos do protótipo)

```css
/* Cores principais */
--brand:        #1AB4D7   /* primária */
--brand-d:      #0D8FAD   /* hover, links */
--gray:         #414749   /* texto principal */
--muted:        #6B7A7D   /* texto secundário */
--white:        #FFFFFF
--bg:           #F0F8FA   /* fundo de página */
--border:       #E0F7FB   /* bordas, dividers */

/* Cores semânticas */
--success:      #22C55E
--error:        #EF4444
--warn:         #F59E0B
--purple:       #8B5CF6   /* identidade Mapeamento */

/* Cores de fundo semântico (badges, alerts) */
--bg-success:   #DCFCE7
--bg-error:     #FEE2E2
--bg-warn:      #FEF3C7
--bg-info:      #E0F7FB
--bg-purple:    #EDE9FE

/* Sombras */
--shadow-xs:    0 1px 2px rgba(65,71,73,.05)
--shadow-sm:    0 1px 3px rgba(65,71,73,.1), 0 1px 2px rgba(65,71,73,.06)
--shadow-md:    0 4px 6px rgba(65,71,73,.07), 0 2px 4px rgba(65,71,73,.06)
--shadow-xl:    0 20px 25px rgba(65,71,73,.1), 0 10px 10px rgba(65,71,73,.04)

/* Border radius */
--r-sm:         4px
--r:            14px
--r-lg:         24px
--r-full:       9999px

/* Tipografia */
--font:         'Satoshi', system-ui, sans-serif
--mono:         'DM Mono', ui-monospace, monospace

/* Animação */
--dur:          200ms
```

---

## 1. ARQUIVOS DE FUNDAÇÃO (Pré-requisito de tudo)

### 1.1 — `index.html`

**O que muda:** Adicionar imports das fontes Satoshi e DM Mono no `<head>`.

**Adições:**
```html
<link rel="preconnect" href="https://api.fontshare.com">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,600,700,900&display=swap" rel="stylesheet">
<link href="https://fonts.googleapis.com/css2?family=DM+Mono:ital,wght@0,400;0,500&display=swap" rel="stylesheet">
```

**Não tocar:** `<title>`, `<meta>` de viewport/charset, scripts existentes, favicon (logo).

---

### 1.2 — `tailwind.config.js`

**O que muda:** Substituir integralmente a paleta de cores e tokens visuais.

**Refatoração da seção `theme.extend`:**

```js
extend: {
  colors: {
    brand: {
      DEFAULT: '#1AB4D7',
      dark: '#0D8FAD',
    },
    gray: {
      DEFAULT: '#414749',
      muted: '#6B7A7D',
    },
    surface: {
      DEFAULT: '#FFFFFF',
      bg: '#F0F8FA',
      border: '#E0F7FB',
    },
    semantic: {
      success: '#22C55E',
      'success-bg': '#DCFCE7',
      error: '#EF4444',
      'error-bg': '#FEE2E2',
      warn: '#F59E0B',
      'warn-bg': '#FEF3C7',
      info: '#E0F7FB',
      'info-fg': '#0D8FAD',
      purple: '#8B5CF6',
      'purple-bg': '#EDE9FE',
    },
  },
  borderRadius: {
    sm: '4px',
    DEFAULT: '14px',
    lg: '24px',
    full: '9999px',
  },
  boxShadow: {
    xs: '0 1px 2px rgba(65,71,73,0.05)',
    sm: '0 1px 3px rgba(65,71,73,0.1), 0 1px 2px rgba(65,71,73,0.06)',
    DEFAULT: '0 4px 6px rgba(65,71,73,0.07), 0 2px 4px rgba(65,71,73,0.06)',
    xl: '0 20px 25px rgba(65,71,73,0.1), 0 10px 10px rgba(65,71,73,0.04)',
  },
  fontFamily: {
    sans: ['Satoshi', 'system-ui', 'sans-serif'],
    mono: ['"DM Mono"', 'ui-monospace', 'monospace'],
  },
  transitionDuration: {
    DEFAULT: '200ms',
  },
},
```

**Manter:** Plugin `tailwindcss-animate`, `darkMode: 'class'` (mas todas as classes `dark:` serão removidas dos componentes).

---

### 1.3 — `src/index.css`

**O que muda:** Reescrever variáveis CSS no `:root` para tokens Pabau.

**Substituir o bloco `:root` por:**

```css
:root {
  --brand: #1AB4D7;
  --brand-d: #0D8FAD;
  --gray: #414749;
  --muted: #6B7A7D;
  --white: #FFFFFF;
  --bg: #F0F8FA;
  --border: #E0F7FB;
  --success: #22C55E;
  --error: #EF4444;
  --warn: #F59E0B;
  --purple: #8B5CF6;
  --bg-success: #DCFCE7;
  --bg-error: #FEE2E2;
  --bg-warn: #FEF3C7;
  --bg-info: #E0F7FB;
  --bg-purple: #EDE9FE;
  --shadow-xs: 0 1px 2px rgba(65,71,73,.05);
  --shadow-sm: 0 1px 3px rgba(65,71,73,.1), 0 1px 2px rgba(65,71,73,.06);
  --shadow-md: 0 4px 6px rgba(65,71,73,.07), 0 2px 4px rgba(65,71,73,.06);
  --shadow-xl: 0 20px 25px rgba(65,71,73,.1), 0 10px 10px rgba(65,71,73,.04);
  --r-sm: 4px;
  --r: 14px;
  --r-lg: 24px;
  --r-full: 9999px;
  --font: 'Satoshi', system-ui, sans-serif;
  --mono: 'DM Mono', ui-monospace, monospace;
  --dur: 200ms;
}

body {
  font-family: var(--font);
  background: var(--bg);
  color: var(--gray);
  line-height: 1.5;
  font-size: 16px;
}
```

**Remover:** Todas as variáveis HSL (`--background`, `--foreground`, `--card`, `--popover`, `--primary`, `--secondary`, `--muted-foreground`, `--accent`, `--destructive`, etc.) que vinham do shadcn default. Bloco `.dark` removido por completo.

**Manter:** iOS optimizations (safe-area, touch-targets 44px, font-size 16px nos inputs), scrollbar customizado, smooth scrolling, animação `keepalive`.

---

### 1.4 — `src/contexts/ThemeContext.tsx`

**O que muda:** Forçar tema `'light'` enquanto adaptação Pabau não tem dark mode.

**Estratégia:** Manter API pública intacta (componentes consumindo `useTheme()` continuam funcionando), mas internamente travar em `'light'`.

```tsx
// Implementação: setTheme passa a ser no-op
// theme sempre retorna 'light'
// document.documentElement.classList nunca recebe 'dark'
```

**Não remover** o contexto inteiro porque `Header.tsx` consome o toggle. O toggle pode permanecer visível mas funcionar como visual-only durante a fase Pabau.

**Pós-Pabau:** Reativar dark mode em uma segunda iteração com tokens dedicados.

---

## 2. SHELL DA APLICAÇÃO

### 2.1 — `src/components/Layout.tsx`

**Mudanças visuais:**

| Elemento | Antes | Depois |
|----------|-------|--------|
| Container raiz | `flex h-screen` | `flex min-h-screen` |
| Background do main | `bg-neutral-50 dark:bg-neutral-900` | `bg-[#F0F8FA]` |
| Padding do conteúdo | inconsistente | `p-7 px-8` (28px 32px do protótipo) |
| Sidebar overlay (mobile) | `bg-black/50` | `bg-[#414749]/45 backdrop-blur-sm` |

**Funcionalidade:** Mantida — toggle de sidebar mobile, outlet do react-router.

---

### 2.2 — `src/components/Sidebar.tsx`

**Reescrita visual completa.** É o arquivo de maior impacto na percepção "Lovable".

**Estrutura:**

```
Aside:
  width: 240px (era 256/w-64)
  background: #F0F8FA (era bg-neutral-800)
  border-right: 1px solid #E0F7FB
  position: fixed top-0 left-0 bottom-0
  display: flex flex-col
  overflow-y: auto

Header (logo area):
  padding: 22px 20px 12px
  font-size: 17px font-weight: 700 color: #414749
  display: flex align-items: center gap: 10px
  ÍCONE: stethoscope ou logo atual (SE for SVG/imagem, MANTER intacta)
  Texto: "Med Briefing"

Nav:
  padding: 6px 10px flex: 1

NavLink (cada item):
  Estado normal:
    display: flex align-items: center gap: 10px
    padding: 9px 12px
    border-radius: 14px
    color: #6B7A7D
    font-size: 13.5px font-weight: 500
    transition: all 200ms

  Estado hover:
    background: rgba(26,180,215,0.08)
    color: #414749

  Estado ativo:
    background: #E0F7FB
    color: #1AB4D7
    font-weight: 600
    border-left: 3px solid #1AB4D7
    padding-left: 9px (compensa borda)
    SEM gradiente

  Ícone: 18px stroke-width 1.75 currentColor

Footer (user area):
  padding: 14px
  border-top: 1px solid #E0F7FB
  margin-top: auto

  Avatar: 34px círculo, bg #1AB4D7, text white, font-weight 700
    SE há logo/avatar de imagem do user, MANTER component existente
  Nome: 13px font-weight 600
  Meta (cargo/plano): 10px DM Mono uppercase tracking 0.04em color #6B7A7D
  Botão sair: ícone log-out 15px color #6B7A7D
```

**Mapeamento dos itens nav (deve refletir as 9 rotas):**

| Rota | Ícone Lucide | Label |
|------|-------------|-------|
| `/dashboard` | `layout-dashboard` | Dashboard |
| `/briefings` | `file-text` | Briefings |
| `/analises` | `bar-chart-2` | Análises |
| `/gravacoes` | `mic` | Gravações |
| `/protocolo` | `clipboard-list` | Protocolo |
| `/analises-salvas` | `bookmark` | Análises Salvas |
| `/scripts` | `scroll-text` | Scripts |
| `/mapeamento-perfil` | `brain` | Mapeamento |
| `/configuracoes` | `settings` | Configurações |

**Logo:** Se atualmente é texto + ícone, manter texto e atualizar cor do ícone para `#1AB4D7`. Se há `<img>` da logo, MANTER `src`, ajustar apenas o wrapper.

---

### 2.3 — `src/components/Header.tsx`

**Reescrita visual:**

```
Header:
  background: #FFFFFF
  border-bottom: 1px solid #E0F7FB
  padding: 0 28px
  height: 56px (era 64-80px)
  display: flex align-items: center justify-content: space-between
  position: sticky top: 0 z-index: 9
  box-shadow: var(--shadow-xs)

Search (lado esquerdo):
  display: flex align-items: center gap: 8px
  background: #F0F8FA
  border: 1px solid #E0F7FB
  border-radius: 9999px (full)
  padding: 7px 16px
  font-size: 13px color: #6B7A7D
  width: 260px
  Ícone search: 14px color #6B7A7D
  Placeholder: "Buscar pacientes, briefings..."

Lado direito:
  display: flex align-items: center gap: 10px

  Botão notificações:
    Ícone bell 16px
    btn-g: transparent, color #6B7A7D, hover bg #F0F8FA color #414749
    padding: 5px 11px font-size: 12.5px

  Theme toggle:
    REMOVER temporariamente OU manter como botão visual sem efeito
    (ThemeContext travado em 'light')

  Avatar:
    34px círculo bg #1AB4D7 text white font-weight 700
    OU manter <img> existente do user
```

**Funcionalidade:** Logout, busca, notificações — tudo mantido.

---

## 3. PÁGINAS

### 3.1 — `src/pages/LoginPage.tsx`

**Reescrita visual completa.**

```
Container:
  min-height: 100vh
  background: #F0F8FA
  display: flex align-items: center justify-content: center
  padding: 20px

Card:
  background: #FFFFFF
  border-radius: 24px
  box-shadow: var(--shadow-xl)
  padding: 38px
  width: 100% max-width: 410px

Logo block:
  text-align: center margin-bottom: 28px

  Logo box (wrapper):
    width: 52px height: 52px
    background: #E0F7FB
    border-radius: 14px
    display: inline-flex center
    margin-bottom: 10px

    DENTRO: SE há imagem de logo, manter <img src="..." />
            SE é apenas ícone Lucide, usar stethoscope 26px color #1AB4D7

  Título "Med Briefing": font-size 20px font-weight 700
  Subtítulo: font-size 13px color #6B7A7D
    Texto: "Inteligência em consultas médicas"

Formulário:
  display: flex flex-direction: column gap: 13px

  Cada campo:
    Label: font-size 13.5px font-weight 500 color #414749
    Input wrapper relative:
      Ícone (mail/lock): position absolute left 11px, 15px color #6B7A7D
      Input: width 100%
             padding: 9px 13px 9px 36px (espaço para ícone)
             border-radius: 14px
             border: 1.5px solid #E0F7FB
             background: white
             font-family: Satoshi font-size: 14px
             color: #414749 placeholder: #6B7A7D
             box-shadow: var(--shadow-xs)
             focus: border-color #1AB4D7 + ring rgba(26,180,215,0.12)

  Botão Entrar:
    width: 100% padding: 8px 16px
    background: #1AB4D7 color: white
    border-radius: 14px font-size: 13.5px font-weight: 600
    hover: bg #0D8FAD
    Ícone log-in à esquerda
    Texto: "Entrar na plataforma"

  Link "Não tem conta?":
    text-align: center font-size: 13px color: #6B7A7D
    Link "Criar conta grátis": color #1AB4D7

Footer:
  text-align: center margin-top: 20px
  font-family: DM Mono font-size: 9.5px
  text-transform: uppercase letter-spacing: 0.1em
  color: #6B7A7D
  Texto: "SISTEMA SEGURO · CRIPTOGRAFIA MÉDICA · LGPD"
```

**Modo cadastro (signup):** Mesmo estilo, com campos adicionais (Nome). Toggle entre login/cadastro mantido com link estilizado.

**Estado de erro:** Bloco com `bg-#FEE2E2`, `border-l-3 border-#EF4444`, ícone alert-triangle 15px, texto color `#DC2626` font-size 13px.

---

### 3.2 — `src/pages/DashboardPage.tsx`

**Header:**

```
Container ph-row:
  display: flex justify-content: space-between align-items: flex-start
  gap: 16px margin-bottom: 24px

Lado esquerdo:
  page-title: 26px font-weight 700 color #414749 letter-spacing -0.02em
  page-sub: 14px color #6B7A7D
    Texto: "Visão geral · [Mês Ano]"

Lado direito:
  Select de período: width 170px estilo input Pabau (border 1.5px #E0F7FB)
```

**KPI Cards Linha 1 (5 colunas):**

Cada card (`KPICard.tsx` refatorado):
```
background: white
border-radius: 14px
box-shadow: var(--shadow-sm)
padding: 18px
display: flex flex-direction: column gap: 10px

Ícone wrapper:
  width: 36px height: 36px
  border-radius: 4px (radius-sm)
  background: cor de fundo semântico (--bg-info, --bg-success, --bg-error, --bg-warn, --bg-purple)
  display: flex center
  Ícone DENTRO: 18px color semântica

Valor:
  font-size: 26px font-weight: 700
  color: #414749
  font-variant-numeric: tabular-nums
  letter-spacing: -0.02em line-height: 1

Label:
  font-size: 12px color: #6B7A7D font-weight: 500
```

Mapeamento de KPIs:
| KPI | Ícone | Cor ícone | Cor fundo |
|-----|-------|-----------|-----------|
| Total Consultas | `users` | `#1AB4D7` | `#E0F7FB` |
| Vendas Realizadas | `trending-up` | `#22C55E` | `#DCFCE7` |
| Vendas Perdidas | `trending-down` | `#EF4444` | `#FEE2E2` |
| Taxa Conversão | `percent` | `#0D8FAD` | `#E0F7FB` |
| Score Médio | `star` | `#8B5CF6` | `#EDE9FE` |

**KPI Cards Linha 2 (3 colunas):** Faturamento, Ticket Perdido, Receita Desperdiçada — mesmo padrão.

**Charts Container (g2 — 2 colunas):**

```
Cada card:
  background: white
  border-radius: 14px
  box-shadow: var(--shadow-sm)
  padding: 20px

Header do card:
  display: flex justify-content: space-between align-items: center
  margin-bottom: 12px
  Title: 14px font-weight 600
  Badge à direita: bg #E0F7FB color #0D8FAD radius-full
```

**Recharts adaptados:**
```js
// Paleta para gráficos
const PABAU_COLORS = [
  '#1AB4D7',  // brand
  '#22C55E',  // success
  '#EF4444',  // error
  '#F59E0B',  // warn
  '#8B5CF6',  // purple
];

// Grid:
<CartesianGrid stroke="#E0F7FB" strokeDasharray="3 3" />

// Tooltip:
contentStyle={{
  background: '#FFFFFF',
  border: '1px solid #E0F7FB',
  borderRadius: '14px',
  boxShadow: '0 4px 6px rgba(65,71,73,0.07)',
}}
```

**Top Errors List (`CriticalStagesAlert.tsx` / `TopErrorsList.tsx`):**

Cada erro vira um `alert`:
```
padding: 11px 14px
border-radius: 14px
border-left: 3px solid (cor semântica)
font-size: 13px
display: flex gap: 8px
margin-bottom: 12px

Variantes:
  a-warn:  bg #FEF3C7 border #F59E0B color #D97706
  a-error: bg #FEE2E2 border #EF4444 color #DC2626
  a-info:  bg #E0F7FB border #1AB4D7 color #0D8FAD
```

**Dica final (alert info):** Mesmo padrão `a-info` com ícone `lightbulb`.

---

### 3.3 — `src/pages/BriefingsPage.tsx`

**Header (`ph-row`):**
- Título "Briefings" 26px
- Subtítulo "Fichas de anamnese dos pacientes"
- Botão "+ Novo Briefing" `btn-p` (bg `#1AB4D7`)

**Grid 3 colunas:**

Cada card:
```
background: white
border-radius: 14px
box-shadow: var(--shadow-sm)
padding: 20px
hover: shadow-md transition 200ms

Header do card:
  display: flex align-items: center gap: 10px
  margin-bottom: 10px

  Ícone wrapper (ic):
    38px círculo bg #E0F7FB
    Ícone file-text 18px color #1AB4D7

  Info middle (flex-1):
    Nome: 14px font-weight 600 truncate
    Meta: 11.5px DM Mono color #6B7A7D
      Formato: "{idade} anos · {data}"

  Badge à direita:
    "Utilizado": badge bs (bg #DCFCE7 color #16A34A)
    "Novo":      badge bd (bg #F0F8FA color #6B7A7D)

Preview da queixa:
  font-size: 13px color: #6B7A7D
  line-clamp: 2 line-height: 1.5
  margin-bottom: 12px

Botões de ação:
  display: flex gap: 6px

  "Abrir": btn-p btn-sm flex-1 justify-center
    Ícone eye + texto

  "Excluir": btn-g btn-sm
    Ícone trash-2 14px (sem texto)
```

**Empty state:**
```
card-fill (bg #F0F8FA border 1px #E0F7FB radius 14px)
padding: 48px 20px
text-align: center

Ícone file-text 28px color #6B7A7D
Texto: "Nenhum briefing criado"
Botão: "Criar Primeiro Briefing" btn-p
```

**Modal "Criar Briefing":** Padrão modal Pabau (ver seção 4. Modais).

---

### 3.4 — `src/pages/RecordingsPage.tsx`

**Header:**
- Título "Gravações" + subtítulo "Áudios de consultas para transcrição"
- Botão "Subir Áudio" `btn-s` (outlined brand)
- Botão "+ Nova Gravação" `btn-p`

**Search bar:** Input wrapper `iw` com ícone search.

**Grid 3 colunas:**

Cada card de gravação:
```
background: white
border-radius: 14px
box-shadow: var(--shadow-sm)
overflow: hidden

Header DO CARD (gradient — única exceção permitida):
  height: 52px
  background: linear-gradient(135deg, #1AB4D7, #0D8FAD)
  display: flex align-items: center
  padding: 0 16px gap: 10px

  Ícone wrapper:
    32px círculo bg rgba(255,255,255,0.2)
    Ícone mic 16px color white stroke-width 1.75

  Nome: 13.5px font-weight 600 color white truncate flex-1

  Status badge: ABSOLUTE top-right OU inline no header
    transcrito:    badge bs
    transcrevendo: badge bi (com loader-2 spinner)
    salvo:         badge bd
    falhou:        badge be

Body:
  padding: 14px

  Meta line:
    display: flex gap: 10px
    font-size: 12px color: #6B7A7D
    Span 1: ícone clock 13px + duração
    Span 2: ícone calendar 13px + data

  Preview transcrição:
    background: #F0F8FA
    border-radius: 4px (radius-sm)
    padding: 9px font-size: 12px color: #6B7A7D
    line-clamp: 2 line-height: 1.5
    margin-bottom: 10px

  Botões (variam por status):

    transcrito (2 botões lado a lado):
      "Ouvir" btn-s btn-sm flex-1 (ícone play)
      "Ver Análise" btn-p btn-sm flex-1 bg #22C55E (override) (ícone eye)

    salvo (1 botão full):
      "Transcrever com IA" btn-p btn-sm btn-full (ícone wand-2)

    transcrevendo (1 badge full):
      badge bi padding 8px 0 width 100%
      Ícone loader-2 (girando) + "Transcrevendo..."

    falhou (1 botão full outlined warn):
      border 1.5px solid #F59E0B color #F59E0B
      Ícone refresh-cw + "Tentar novamente"
```

---

### 3.5 — `src/pages/AnalysesPage.tsx`

**Header simples:**
- Título "Análises" + subtítulo "Análises de consultas processadas por IA"

**Stats Cards (grid 6 colunas):**

Versão compacta dos KPI cards:
```
padding: 14px gap: 8px
ic: 32px (ao invés de 36)
sv (valor): font-size 20px (ao invés de 26)
sl (label): 12px
```

Mapeamento:
| Stat | Ícone | Cor | BG |
|------|-------|-----|-----|
| Total | `bar-chart-2` | `#1AB4D7` | `#E0F7FB` |
| Via SPIN | `brain` | `#0D8FAD` | `#E0F7FB` |
| Realizadas | `check-circle` | `#22C55E` | `#DCFCE7` |
| Perdidas | `x-circle` | `#EF4444` | `#FEE2E2` |
| Secretária | `user` | `#8B5CF6` | `#EDE9FE` |
| Fechamento | `target` | `#F59E0B` | `#FEF3C7` |

**Filtros (linha):**
```
display: flex align-items: center gap: 14px
margin-bottom: 14px

Search wrapper iw flex-1:
  Input estilo Pabau com ícone search

Select tipo: width 170px input Pabau
```

**Tabela (`tw` wrapper + `<table>`):**

```
Wrapper:
  background: white
  border-radius: 14px
  box-shadow: var(--shadow-sm)
  overflow: hidden

Table:
  width: 100% border-collapse: collapse
  font-size: 13.5px

th:
  font-family: DM Mono
  font-size: 10.5px
  text-transform: uppercase
  letter-spacing: 0.08em
  color: #6B7A7D
  text-align: left
  padding: 11px 14px
  background: #F0F8FA
  border-bottom: 1px solid #E0F7FB

td:
  padding: 11px 14px
  border-bottom: 1px solid #E0F7FB
  color: #414749 vertical-align: middle

tr:last-child td: border-bottom none
tr:hover td: background #FAFEFF

Colunas:
  Paciente: font-weight 600 color #414749
  Tipo: badge bi bsq (badge square com radius-sm)
  Score: span style font-variant-numeric tabular-nums font-weight 700
         color dinâmica baseado em scoreColor():
           >=8.5 -> #22C55E
           >=7   -> #1AB4D7
           >=5.5 -> #F59E0B
           <5.5  -> #EF4444
  Valor: texto simples
  Status: badge bs (Realizada) ou be (Perdida)
  Data: DM Mono 11.5px color #6B7A7D
  Ações: flex gap 6px
    "Ver" btn-p btn-sm
    "Excluir" btn-d btn-sm
```

**Edição inline de valor:**
```
Modo display: texto normal R$ X.XXX
Modo edição: input estilo Pabau width 120px + 2 botões 24x24
  Botão check: text #22C55E
  Botão x:     text #EF4444
```

---

### 3.6 — `src/pages/ProtocolPage.tsx`

**Header:** Título "Protocolo" + botão "+ Novo Protocolo" abre modal.

**Stats (3 colunas):**
| Card | Ícone | Cor | BG |
|------|-------|-----|-----|
| Total | `clipboard-list` | `#1AB4D7` | `#E0F7FB` |
| Rascunhos | `file-edit` | `#F59E0B` | `#FEF3C7` |
| Finalizados | `check-circle-2` | `#22C55E` | `#DCFCE7` |

**Filtros:** Search + select de modo (Todos/Flash/Control).

**Tabela de protocolos:**
| Coluna | Conteúdo |
|--------|----------|
| Nome | font-weight 600 |
| Modo | badge bi bsq (Control) ou bw bsq (Flash) com ícone |
| Status | badge bw (Rascunho) ou bs (Finalizado) |
| Atualizado | DM Mono 11.5px #6B7A7D |
| Ações | Ver btn-p btn-sm + Editar btn-s btn-sm + Excluir btn-d btn-sm |

**Modal de seleção de modo (`ov-proto`):**

```
Overlay:
  position: fixed inset-0
  background: rgba(0,0,0,0.45)
  backdrop-filter: blur(4px)
  z-index: 50
  display: flex center
  padding: 16px

Modal:
  background: white
  border-radius: 24px (radius-lg)
  box-shadow: var(--shadow-xl)
  width: 100% max-width: 480px
  padding: 30px

Header:
  display: flex justify-content: space-between align-items: center
  margin-bottom: 18px
  Título: 17px font-weight 700
  Botão fechar: btn-g btn-sm com ícone x 16px

Subtítulo: 13px color #6B7A7D margin-bottom 16px

Grid 2 colunas dos modos:

  Card-out (cada modo):
    background: white
    border-radius: 14px
    border: 1.5px solid #E0F7FB
    padding: 20px
    cursor: pointer
    transition: all 200ms

    Hover: border-color #1AB4D7 background #E0F7FB

    Selecionado:
      border-width: 2px
      border-color: #F59E0B (Flash) ou #1AB4D7 (Control)
      background: #FEF3C7 (Flash) ou #E0F7FB (Control)
      box-shadow: var(--shadow-md)

    Header:
      display: flex align-items: center gap: 10px
      margin-bottom: 12px
      Ícone wrapper: 36px radius-sm bg semântico
        Flash: bg #FEF3C7 ícone zap color #F59E0B
        Control: bg #E0F7FB ícone file-edit color #1AB4D7
      Título: font-weight 600 (Flash ou Control)

    Descrição:
      font-size: 13px color: #6B7A7D
      Texto Flash: "Consulta rápida. Perguntas diretas, diagnóstico ágil, fechamento imediato."
      Texto Control: "Consulta completa. Anamnese aprofundada, SPIN completo, fechamento planejado."

Botão final:
  btn-p btn-full margin-top 16px
  Ícone check + "Criar Protocolo"
```

---

### 3.7 — `src/pages/SavedAnalysesPage.tsx`

**Estrutura idêntica a AnalysesPage**, com diferenças:

**Stats Cards (5 colunas):**
| Stat | Ícone | Cor | BG |
|------|-------|-----|-----|
| Total Salvas | `archive` | `#1AB4D7` | `#E0F7FB` |
| Via SPIN | `brain` | `#0D8FAD` | `#E0F7FB` |
| Realizadas | `check` | `#22C55E` | `#DCFCE7` |
| Perdidas | `x` | `#EF4444` | `#FEE2E2` |
| Via Mapeamento | `user-search` | `#8B5CF6` | `#EDE9FE` |

**Filtros (3 elementos):**
- Search input wrapper iw flex-1
- Select tipo (width 150px)
- Select origem (width 170px)

**Tabela com coluna extra "Origem":**
- Manual: badge bd bsq
- Mapeamento: badge bpu bsq com ícone user-search

---

### 3.8 — `src/pages/ScriptsPage.tsx`

**Header:** Título "Scripts" + subtítulo.

**Layout 2 colunas (`g2`):**

**Coluna esquerda — Lista de scripts:**

```
Header da seção:
  display: flex align-items: center gap: 6px
  margin-bottom: 10px
  Ícone sparkles 16px color #1AB4D7
  Texto: "Selecione um Script" font-weight 600 font-size 13px

ScriptCard (cada item, repete `si-card`):
  padding: 13px 15px
  border-radius: 14px
  border: 1.5px solid #E0F7FB
  cursor: pointer
  transition: all 200ms
  margin-bottom: 8px

  Hover: border-color #1AB4D7 background #E0F7FB
  Selecionado: border-width 2px border-color #1AB4D7
               background #E0F7FB
               box-shadow var(--shadow-md)

  Título (si-title): 13.5px font-weight 600
  Descrição (si-desc): 12px color #6B7A7D margin-top 2px
```

**Coluna direita — Viewer:**

```
Estado vazio (sv-empty):
  card-fill (bg #F0F8FA border 1px #E0F7FB radius 14px)
  padding: 48px 20px text-align: center
  Ícone scroll-text 28px color #6B7A7D margin-bottom 10px
  Texto: 13px color #6B7A7D
    "Selecione um script ao lado para visualizar"

Estado preenchido (sv-card):
  card cp (bg white shadow-sm radius 14px padding 20px)

  Header:
    display: flex justify-content: space-between align-items: center
    margin-bottom: 12px
    Título: 16px font-weight 700
    Badge "Ativo": bs

  Conteúdo:
    font-size: 13px color: #6B7A7D
    line-height: 1.75
    Renderiza HTML do script (mantém formatação atual com <p><strong>)
```

---

### 3.9 — `src/pages/ProfileMappingPage.tsx`

**Identidade roxa preservada (`#8B5CF6`).**

**Header:**
- Título "Mapeamento de Perfil"
- Subtítulo "Perfis comportamentais DISC dos pacientes"
- Botão "+ Novo Mapeamento" `btn-pu` (bg `#8B5CF6`)

**Tabs:**
```
display: flex
border-bottom: 2px solid #E0F7FB
margin-bottom: 18px

Tab:
  padding: 9px 18px
  font-size: 13.5px font-weight: 500
  color: #6B7A7D
  border-bottom: 2px solid transparent
  margin-bottom: -2px
  transition: all 200ms

Tab ativa:
  color: #1AB4D7 (ou #8B5CF6 — escolher manter o roxo da identidade)
  border-bottom-color: mesma cor

Tabs:
  - Todos
  - Dominante (D)
  - Influente (I)
  - Estável / C
```

**Grid 3 colunas de cards de perfil:**

```
Card-out (border 1.5px #E0F7FB):
  padding: 20px

  Header:
    display: flex align-items: center gap: 10px
    margin-bottom: 10px

    Badge DISC (38px círculo):
      background: cor DISC (D=#EF4444, I=#F59E0B, S=#22C55E, C=#1AB4D7)
      color: white
      font-size: 16px font-weight: 900

    Info middle:
      Nome: 13px font-weight 600 truncate
      Meta: 11.5px DM Mono color cor-DISC
        Formato: "Conf. {N}% · {data}"

  Descrição DISC:
    font-size: 11.5px color: #6B7A7D
    line-height: 1.6
    margin-bottom: 12px

  Botões:
    "Ver Perfil" btn-pu btn-sm flex-1 (ícone eye)
    Excluir btn-d btn-sm ícone trash-2 12px
```

**Cores DISC:**
```js
const DISC_COLOR = {
  D: '#EF4444',  // Dominante - vermelho
  I: '#F59E0B',  // Influente - âmbar
  S: '#22C55E',  // Estável - verde
  C: '#1AB4D7',  // Consciencioso - brand
};
```

**Viewer detalhado (ao abrir um perfil):**

Tabs internos (Perfil DISC, SPIN, Perguntas, Objeções) seguem mesmo padrão dos tabs principais.

---

### 3.10 — `src/pages/SettingsPage.tsx`

**Header:** Título "Configurações" + subtítulo "Gerencie seu perfil e preferências".

**Layout 3 colunas (`g3`):**

**Coluna 1 — Avatar e Plano (`card-out`):**

```
card-out (border 1.5px #E0F7FB padding 20px text-align center)

Avatar atual:
  72px círculo bg #1AB4D7 color white font-size 22px font-weight 700
  margin: 0 auto 14px
  OU manter <img> existente

Texto: "Foto do Perfil" font-weight 600 margin-bottom 6px

Drag & drop area:
  border: 2px dashed #1AB4D7
  border-radius: 14px
  padding: 18px
  background: #E0F7FB
  cursor: pointer
  margin-bottom: 8px

  Ícone upload-cloud 22px color #1AB4D7 margin-bottom 6px
  Texto: "Arraste ou clique para upload" font-size 13px color #6B7A7D

Texto fino: "PNG, JPG — máx. 5MB" 11.5px #6B7A7D

Divider: margin-top 16px padding-top 16px border-top 1px #E0F7FB

  DM Mono label "PLANO ATUAL"
  Badge bb (bg #1AB4D7 color white): "Pro"
  Texto: "Próxima cobrança: DD/MM/AAAA" 11.5px #6B7A7D
```

**Coluna 2 — Informações Pessoais (`card`):**

```
card cp (bg white shadow-sm radius 14px padding 20px)

Header:
  display: flex align-items: center gap: 10px
  margin-bottom: 16px
  Ícone wrapper ic (38px bg #E0F7FB):
    Ícone user 18px color #1AB4D7
  Texto: "Informações Pessoais" font-weight 600

Form (gap 11px):
  Cada campo:
    Label: 13.5px font-weight 500 color #414749
    Input estilo Pabau

  Campos:
    - Nome completo (editável)
    - E-mail (disabled, bg #F0F8FA)
    - CRM (editável)
    - Especialidade (editável)
    - Telefone (editável)

Botão "Salvar alterações": btn-p btn-full margin-top 16px (ícone save)
```

**Coluna 3 — Preferências (stack vertical):**

```
Card 1: Notificações (card-fill bg #F0F8FA border #E0F7FB)

Header:
  display: flex align-items: center gap: 10px
  margin-bottom: 12px
  Ícone bell 16px color #1AB4D7
  Texto: "Notificações" font-weight 600 font-size 13px

Toggles (gap 10px):
  Cada linha: flex justify-content space-between align-items center
    Texto: 13px
    Toggle (tgl):
      width: 42px height: 22px
      Track: bg #D1D5DB radius-full transition 200ms
      Thumb: 18px círculo white shadow-xs
      Checked: track bg #1AB4D7, thumb left 22px

  Toggles:
    - "E-mail de análises prontas" (checked)
    - "Push de gravações transcritas"
    - "Relatórios semanais" (checked)
    - "Alertas de score baixo" (checked)

Card 2: Aparência (card-fill)

Header: ícone palette 16px color #1AB4D7 + "Aparência"

Selects (gap 10px):
  - Tema (Claro padrão / Escuro / Sistema)
  - Idioma (PT-BR / EN)

Botão final: "Salvar Preferências" btn-s btn-full (outlined brand) (ícone save)
```

---

## 4. COMPONENTES COMPARTILHADOS

### 4.1 — `src/components/dashboard/KPICard.tsx`

**Reescrita conforme padrão `sc` do protótipo** (já detalhado em 3.2 — Dashboard).

**Props mantidas:** `label`, `value`, `icon`, `iconColor`, `iconBg`.

---

### 4.2 — `src/components/dashboard/ConversionPieChart.tsx`

**Mudanças:**
- Cores: `['#22C55E', '#EF4444']` (Realizada/Perdida)
- Tooltip estilo Pabau (já documentado em 3.2)
- Container: bg white radius 14px shadow-sm padding 20px

---

### 4.3 — `src/components/dashboard/CriticalStagesAlert.tsx`

**Reescrita usando padrão `alert`:**
```
Cada alerta:
  padding: 11px 14px
  border-radius: 14px
  border-left: 3px solid (cor)
  margin-bottom: 12px
  display: flex gap: 8px

  Variantes:
    severity high:   a-error (bg #FEE2E2 border #EF4444)
    severity medium: a-warn  (bg #FEF3C7 border #F59E0B)
    severity low:    a-info  (bg #E0F7FB border #1AB4D7)
```

---

### 4.4 — `src/components/dashboard/DISCBarChart.tsx`

Cores barras: `[#EF4444, #F59E0B, #22C55E, #1AB4D7]` (D, I, S, C).
Grid e tooltip: padrão Pabau.

---

### 4.5 — `src/components/dashboard/StageRadarChart.tsx`

Cor radar fill: `rgba(26,180,215,0.2)`, stroke: `#1AB4D7`.
Grid: stroke `#E0F7FB`.

---

### 4.6 — `src/components/dashboard/TopErrorsList.tsx`

Mesmo padrão de `CriticalStagesAlert` — cada erro vira um `alert` Pabau.

---

### 4.7 — `src/components/dashboard/TrendLineChart.tsx`

Linhas: `#1AB4D7` (primária), `#22C55E` (secundária se houver).
Stroke width: 2.
Grid + tooltip: padrão Pabau.

---

### 4.8 — `src/components/shared/DISCBadge.tsx`

```
Container:
  display: inline-flex align-items: center gap: 4px
  padding: 3px 8px
  border-radius: 9999px (full)
  font-size: 11.5px font-weight: 600

Variantes (props.type):
  D: bg rgba(239,68,68,0.1) color #EF4444
  I: bg rgba(245,158,11,0.1) color #F59E0B
  S: bg rgba(34,197,94,0.1) color #22C55E
  C: bg #E0F7FB color #1AB4D7

Variante "filled" (avatar 38px):
  bg cor DISC color white font-weight 900
```

---

### 4.9 — `src/components/shared/SeverityBadge.tsx`

```
Variantes:
  high:    bg #FEE2E2 color #DC2626 (be)
  medium:  bg #FEF3C7 color #D97706 (bw)
  low:     bg #DCFCE7 color #16A34A (bs)
  info:    bg #E0F7FB color #0D8FAD (bi)

Padrão badge: padding 3px 8px radius-full font-size 11.5px font-weight 600
```

---

### 4.10 — `src/components/analysis/ProfileBadge.tsx`

Estende `DISCBadge` com nome do perfil. Mesmo estilo radius-full.

---

### 4.11 — Modais de Análise (`AnalysisTypeModal`, `AnalysisUploadModal`, `OutcomeModal`, `SecretaryTypeModal`)

**Estrutura comum (padrão Pabau Modal):**

```
Overlay (ov):
  position: fixed inset-0
  background: rgba(0,0,0,0.45)
  backdrop-filter: blur(4px)
  z-index: 50
  display: flex center
  padding: 16px

Modal:
  background: white
  border-radius: 24px
  box-shadow: var(--shadow-xl)
  width: 100% max-width: 480px (ou 600px para forms maiores)
  padding: 30px

Header (mh):
  display: flex justify-content: space-between align-items: center
  margin-bottom: 18px

  Título (mt): font-size 17px font-weight 700 color #414749

  Botão fechar: btn-g btn-sm
    Ícone x 16px

Body:
  Variável conforme modal
  Subtítulo: 13px color #6B7A7D margin-bottom 16px

Footer:
  Botões empilhados ou lado a lado
  Padrão: "Cancelar" btn-g + "Confirmar" btn-p (ou btn-d se destrutivo)
```

**OutcomeModal específico:** 2 cards selecionáveis (Realizada/Perdida) seguem padrão dos cards do modal Protocolo (selectMode).

**SecretaryTypeModal:** Lista de opções tipo `si-card` clicáveis.

---

### 4.12 — `src/components/analysis/ScoreDisplay.tsx`

```
Container:
  font-variant-numeric: tabular-nums
  font-weight: 700

Cor dinâmica via scoreColor():
  >= 8.5: #22C55E
  >= 7:   #1AB4D7
  >= 5.5: #F59E0B
  < 5.5:  #EF4444

Tamanhos (props.size):
  sm: 16px
  md: 22px
  lg: 36px
  xl: 48px
```

---

### 4.13 — `src/components/analysis/Section.tsx`

Wrapper de seção dentro de viewers:

```
Container:
  background: white
  border-radius: 14px
  box-shadow: var(--shadow-sm)
  padding: 20px
  margin-bottom: 16px

Header:
  display: flex align-items: center gap: 10px
  margin-bottom: 14px
  border-bottom: 1px solid #F0F8FA
  padding-bottom: 10px

  Ícone wrapper (ic): 38px círculo bg #E0F7FB
  Título: font-weight 600 font-size 14px

Body: font-size 13.5px color #414749 line-height 1.6
```

---

### 4.14 — `src/components/RecordingModal.tsx`

Modal Pabau (padrão). Conteúdo específico:
- Visualização de waveform (manter wavesurfer)
- Botão de gravar com pulse animado (substituir `animate-pulse` por estilo Pabau)
- Timer em DM Mono

---

### 4.15 — `src/components/UploadRecordingModal.tsx`

Modal Pabau. Drag & drop area:
```
border: 2px dashed #1AB4D7
border-radius: 14px
padding: 32px
background: #E0F7FB
text-align: center

Ícone upload-cloud 32px color #1AB4D7
Texto: "Arraste o arquivo ou clique para selecionar"
Texto fino: formatos aceitos
```

---

### 4.16 — `src/components/AudioPlayer.tsx`

```
Container:
  background: #F0F8FA
  border: 1px solid #E0F7FB
  border-radius: 14px
  padding: 12px

Botão play/pause:
  bg #1AB4D7 color white
  círculo 36px

Waveform container: mantém wavesurfer
  Cor da onda: progresso #1AB4D7, fundo #E0F7FB

Time labels: DM Mono 11.5px color #6B7A7D
```

---

### 4.17 — `src/components/TranscriptionModal.tsx`

Modal Pabau, max-width 720px (texto longo).
Conteúdo: parágrafos com font-size 14px line-height 1.7 color #414749.

---

### 4.18 — `src/components/scripts/ScriptCard.tsx`

Já documentado em 3.8 — `si-card` style.

---

### 4.19 — `src/components/scripts/ScriptViewer.tsx`

Já documentado em 3.8 — viewer card style.

---

### 4.20 — `src/components/protocol/ProtocolEditor.tsx` (Flash mode)

```
Container: bg white shadow-sm radius 14px padding 24px

Header:
  display: flex justify-content: space-between align-items: center
  margin-bottom: 20px
  Botão voltar: btn-g
  Título: 22px font-weight 700
  Badge modo: bw bsq (Flash)
  Botões direita: Salvar btn-p, Excluir btn-d

Form fields: estilo Pabau (já documentado)
```

---

### 4.21 — `src/components/protocol/ProtocolViewer.tsx`

Mesmo padrão de Section.tsx (4.13) para cada bloco do protocolo.

---

### 4.22 — `src/components/protocol/ProtocolControlEditor.tsx` (Control mode)

Editor estilo Google Docs:
```
Container: bg white shadow-sm radius 14px padding 32px max-width 800px mx-auto

Toolbar:
  border-bottom: 1px solid #E0F7FB
  padding-bottom: 12px margin-bottom: 24px
  Botões formatação: btn-g btn-sm

Editor area:
  font-size: 14px line-height: 1.7 color: #414749
  min-height: 600px
```

---

### 4.23 — `src/components/patient-profile-mapping/PatientProfileViewer.tsx`

**Header com badge DISC roxa identidade:**
```
Botão voltar btn-g
Badge DISC 38px círculo
Nome do paciente 22px font-weight 700
Confiança DM Mono 11.5px

Botão "Baixar PDF": btn-p bg #22C55E (override success) ícone download
Badge "Salvo": bs
```

**Tabs:** Padrão Pabau (4 abas: Perfil DISC, SPIN, Perguntas, Objeções).

**Cada section:** Padrão Section.tsx (4.13).

**Rodapé com metadados:**
```
DM Mono 11.5px color #6B7A7D
Display: ID, nome do arquivo, tipo, status
Layout: grid 2-3 colunas
```

---

### 4.24 — `src/components/patient-profile-mapping/PatientProfileUploadModal.tsx`

Modal Pabau com drag & drop (padrão UploadRecordingModal).

---

### 4.25 — `src/components/patient-profile-mapping/sections/*.tsx`

Cada section segue padrão Section.tsx (4.13).

Para SPIN: 4 cards filhos (Situation, Problem, Implication, Need) com mesmo estilo, ícones diferenciados.

Para Strategic Questions: lista numerada com itens estilo `card-fill` (bg #F0F8FA).

Para Fears & Objections: cada item alert a-warn ou a-error baseado na severidade.

---

### 4.26 — `src/components/ProfileImageUpload.tsx`

```
Container central:
  Avatar atual: 96px círculo bg #1AB4D7 (ou imagem do user)

Drag & drop área:
  border: 2px dashed #1AB4D7
  border-radius: 14px
  padding: 24px
  background: #E0F7FB
  Ícone upload-cloud 24px color #1AB4D7

Texto preview do arquivo: DM Mono 11.5px

Botões:
  Cancelar btn-g
  Salvar btn-p
```

---

### 4.27 — `src/components/briefing-spin/BriefingSpinViewer.tsx`

Layout idêntico ao PatientProfileViewer (4.23):
- Header com botão voltar, título, badge tipo, botão PDF
- Section.tsx para cada bloco SPIN
- Resumo executivo em destaque (alert a-info ou card específico)

---

### 4.28 — `src/components/briefing-spin/BriefingSpinResumoExecutivo.tsx`

```
Container:
  background: linear-gradient(135deg, #1AB4D7, #0D8FAD)
  border-radius: 14px
  padding: 24px
  color: white

Título: font-weight 700 font-size 16px margin-bottom 12px
Texto: font-size 14px line-height 1.7 opacity 0.95

Botão copiar: bg rgba(255,255,255,0.2) color white radius 14px
```

---

### 4.29 — `src/components/secretary-report/SecretaryReportViewer.tsx`

Padrão de viewer com Section.tsx (4.13).
Header: título "Relatório da Secretária" badge tipo (Triagem/Agendamento).

---

### 4.30 — `src/components/secretary-report/SecretaryClosingViewer.tsx`

Mesmo padrão. Badge tipo "Fechamento" (bw).

---

### 4.31 — `src/components/performance-analysis/PerformanceLostSaleViewer.tsx`

Header com badge dinâmica:
- Se realizada: badge bs "Venda Realizada" + ícone check
- Se perdida: badge be "Venda Perdida" + ícone x

Sections para cada análise (Behavioral, Critical Observations, Domino, Executive Summary, Script Correction, Stage Analysis).

---

### 4.32 — `src/components/performance-analysis/StageAnalysisEditable.tsx`

Padrão Section.tsx (4.13) com inputs editáveis estilo Pabau quando em modo edição.

Score por estágio: usa ScoreDisplay.tsx (4.12).

---

### 4.33 — `src/components/editable/EditableField.tsx`

```
Modo display:
  texto normal + ícone edit 14px hover

Modo edição:
  Input estilo Pabau
  Botões check (#22C55E) e x (#EF4444) 24px
```

---

### 4.34 — `src/components/editable/EditableSection.tsx`

Wrapper Section.tsx (4.13) com botão de editar no header.

---

### 4.35 — `src/components/ErrorBoundary.tsx`

```
Container:
  min-height: 100vh
  background: #F0F8FA
  display: flex center

Card:
  bg white radius 14px shadow-sm padding 32px max-width 480px

  Ícone alert-triangle 32px color #EF4444 margin 0 auto 16px
  Título: 18px font-weight 700 text-align center
  Mensagem: 14px color #6B7A7D text-align center margin-bottom 16px

  Botão "Recarregar" btn-p btn-full
```

---

## 5. COMPONENTES NÃO ALTERADOS (manter como estão)

Os seguintes componentes são puramente estruturais ou de lógica e não exigem mudanças visuais:

- `src/components/icons.tsx` — definições de ícones (manter)
- `src/components/AudioRecorder.tsx` — lógica de gravação (estilos passam pelo wrapper)
- `src/components/EnhancedAudioRecorder.tsx` — idem
- `src/components/RecordingInterface.tsx` — interface usa AudioPlayer e RecordingModal (já cobertos)
- `src/components/AudioUploadTest.tsx` — teste interno
- `src/components/csv/*` — botões viram btn-p, modais Pabau, mas estrutura mantida
- `src/components/pdf/*` — geração de PDF não afetada
- `src/components/BriefingSPINResult.tsx` — usa Section.tsx
- Hooks (`useAuth`, `useAnalysisManager`, etc.) — sem mudança
- Services (`src/lib/*`) — sem mudança

---

## 6. ORDEM DE EXECUÇÃO RECOMENDADA

> **Crítico:** Seguir esta ordem para evitar quebras visuais durante a transição.

### Bloco A — Fundação (não pode pular)
1. `index.html` — adicionar fontes
2. `tailwind.config.js` — nova paleta
3. `src/index.css` — novos tokens
4. `src/contexts/ThemeContext.tsx` — travar em light

### Bloco B — Shell (impacto global imediato)
5. `src/components/Layout.tsx`
6. `src/components/Sidebar.tsx`
7. `src/components/Header.tsx`

### Bloco C — Componentes compartilhados (usados em múltiplas páginas)
8. `src/components/dashboard/KPICard.tsx`
9. `src/components/shared/DISCBadge.tsx`
10. `src/components/shared/SeverityBadge.tsx`
11. `src/components/analysis/Section.tsx`
12. `src/components/analysis/ScoreDisplay.tsx`
13. `src/components/analysis/ProfileBadge.tsx`
14. `src/components/editable/EditableField.tsx`
15. `src/components/editable/EditableSection.tsx`
16. `src/components/AudioPlayer.tsx`
17. `src/components/ErrorBoundary.tsx`

### Bloco D — Modais (reutilizados)
18. `src/components/analysis/AnalysisTypeModal.tsx`
19. `src/components/analysis/AnalysisUploadModal.tsx`
20. `src/components/analysis/OutcomeModal.tsx`
21. `src/components/analysis/SecretaryTypeModal.tsx`
22. `src/components/RecordingModal.tsx`
23. `src/components/UploadRecordingModal.tsx`
24. `src/components/TranscriptionModal.tsx`
25. `src/components/patient-profile-mapping/PatientProfileUploadModal.tsx`

### Bloco E — Páginas em ordem de impacto
26. `src/pages/LoginPage.tsx` (entrada do app — primeira impressão)
27. `src/pages/DashboardPage.tsx` (uso diário)
28. `src/pages/BriefingsPage.tsx`
29. `src/pages/RecordingsPage.tsx`
30. `src/pages/AnalysesPage.tsx`
31. `src/pages/ProtocolPage.tsx`
32. `src/pages/SavedAnalysesPage.tsx`
33. `src/pages/ScriptsPage.tsx`
34. `src/pages/ProfileMappingPage.tsx`
35. `src/pages/SettingsPage.tsx`

### Bloco F — Componentes de gráfico (Recharts)
36. `src/components/dashboard/ConversionPieChart.tsx`
37. `src/components/dashboard/CriticalStagesAlert.tsx`
38. `src/components/dashboard/DISCBarChart.tsx`
39. `src/components/dashboard/StageRadarChart.tsx`
40. `src/components/dashboard/TopErrorsList.tsx`
41. `src/components/dashboard/TrendLineChart.tsx`

### Bloco G — Viewers especializados
42. `src/components/briefing-spin/BriefingSpinViewer.tsx`
43. `src/components/briefing-spin/BriefingSpinResumoExecutivo.tsx`
44. `src/components/briefing-spin/BriefingSpinMedos.tsx`
45. `src/components/briefing-spin/BriefingSpinResumoExecutivoEditable.tsx`
46. `src/components/briefing-spin/BriefingAnalyzeModal.tsx`
47. `src/components/briefing-adherence/BriefingAdherenceViewer.tsx`
48. `src/components/briefing-adherence/AdherenceAnalysisModal.tsx`
49. `src/components/call-study/CallStudyViewer.tsx`
50. `src/components/call-study/CallStudyModal.tsx`
51. `src/components/secretary-report/SecretaryReportViewer.tsx`
52. `src/components/secretary-report/SecretaryClosingViewer.tsx`
53. `src/components/performance-analysis/PerformanceLostSaleViewer.tsx` (e todos os filhos)
54. `src/components/patient-profile-mapping/PatientProfileViewer.tsx`
55. `src/components/patient-profile-mapping/sections/*.tsx` (7 arquivos)
56. `src/components/patient-profile-mapping/ProfileAdherenceViewer.tsx`
57. `src/components/patient-profile-mapping/ProfileAdherenceSavedViewer.tsx`
58. `src/components/patient-profile-mapping/AdherenceAudioSelectModal.tsx`
59. `src/components/patient-profile-mapping/SaleReportModal.tsx`
60. `src/components/scripts/ScriptCard.tsx`
61. `src/components/scripts/ScriptViewer.tsx`
62. `src/components/protocol/ProtocolEditor.tsx`
63. `src/components/protocol/ProtocolViewer.tsx`
64. `src/components/protocol/ProtocolControlEditor.tsx`
65. `src/components/ProfileImageUpload.tsx`
66. `src/components/csv/CsvBatchProgress.tsx`
67. `src/components/csv/CsvPreviewModal.tsx`

---

## 7. CHECKLIST DE VALIDAÇÃO LOCAL

Após cada bloco, rodar e validar manualmente no browser local:

### Por bloco
- [ ] **Bloco A:** Inspecionar variáveis CSS no DevTools — todos os tokens Pabau presentes em `:root`
- [ ] **Bloco B:** Sidebar clara, header compacto, logo intacta, navegação funcional
- [ ] **Bloco C:** KPICard exibido corretamente em qualquer contexto
- [ ] **Bloco D:** Modais abrem/fecham com overlay correto, conteúdo dentro do modal estilizado
- [ ] **Bloco E:** Cada página carrega sem erros, lista/grid/tabela renderiza
- [ ] **Bloco F:** Gráficos com paleta Pabau, tooltips estilizados
- [ ] **Bloco G:** Viewers abrem com tabs/sections corretas

### Validação cruzada
- [ ] Nenhum uso de `#4ECDC4` no codebase (busca global)
- [ ] Nenhuma classe `dark:` ativa (Theme travado em light)
- [ ] Nenhum gradiente exceto `from-#1AB4D7 to-#0D8FAD` (recordings) e resumo executivo SPIN
- [ ] `shadow-xl` apenas em modais (Login, Modais Pabau)
- [ ] DM Mono aplicado em datas, IDs, metadados, headers de tabela
- [ ] `rounded-full` apenas em badges/pills (não em cards)
- [ ] Logo (imagem/SVG) sem alterações — verificar `git status` no(s) arquivo(s) da logo
- [ ] Console do browser sem erros
- [ ] Navegação entre todas as 10 páginas funcional

### Performance
- [ ] Fontes Satoshi e DM Mono carregando (Network tab)
- [ ] Sem flash de fonte (FOIT/FOUT mitigado por `display=swap`)
- [ ] Build local roda sem erros: `npm run dev`
- [ ] Tipos TypeScript sem erros: `npm run typecheck` (se script existir)
- [ ] Lint sem erros: `npm run lint`

---

## 8. RISCOS E MITIGAÇÕES

| Risco | Probabilidade | Impacto | Mitigação |
|-------|--------------|---------|-----------|
| Quebra de funcionalidade ao reescrever componente | Média | Alto | Manter exatamente as props e callbacks; só alterar JSX/className |
| Logo deformada ao trocar wrapper | Baixa | Alto | Antes de cada commit visual, comparar logo no browser; se houver `<img>`, manter `src` exato |
| Dark mode quebrado em produção | Baixa | Médio | ThemeContext travado em light; mudança reversível se rollback necessário |
| Tailwind purge removendo classes Pabau | Baixa | Médio | Garantir que `content` em `tailwind.config.js` cobre `./src/**/*.{ts,tsx,js,jsx}` |
| Fonte Satoshi não carregando offline | Média | Baixo | Fallback `system-ui` no `font-family` garante legibilidade |
| Recharts não respeitando cores customizadas | Média | Baixo | Passar cores explicitamente em props de cada Chart, não depender só de CSS vars |
| Performance ruim com sombras nas múltiplas cards | Baixa | Baixo | Usar `will-change: box-shadow` se necessário em `.ch:hover` |
| Componentes Radix com estilos default conflitantes | Média | Médio | Verificar cada Dialog, Select, Tooltip e aplicar overrides Pabau |

---

## 9. CONTRATOS DE NÃO-MUDANÇA

Garantias durante a implementação:

1. **Nenhuma alteração em:**
   - Arquivos de imagem da logo (verificar `public/` e `src/assets/` se houver)
   - `package.json` exceto adições documentadas (NENHUMA prevista neste plano)
   - `vite.config.ts`
   - `tsconfig.json`, `tsconfig.app.json`
   - Hooks, services, utilities (`src/hooks/`, `src/lib/`, `src/utils/`)
   - Schemas, types, contracts
   - Banco de dados (Supabase config)
   - APIs e Edge Functions

2. **Sem deploy:** Nenhuma modificação em arquivos relacionados a deploy ou CI:
   - `vercel.json`, `netlify.toml`, `Dockerfile`, `.github/workflows/`

3. **Sem commits durante a implementação** — todas as mudanças locais até validação completa.

---

## 10. RESUMO EXECUTIVO

| Métrica | Valor |
|---------|-------|
| Arquivos de fundação modificados | 4 (index.html, tailwind.config, index.css, ThemeContext) |
| Componentes de shell modificados | 3 (Layout, Sidebar, Header) |
| Páginas modificadas | 10 |
| Componentes compartilhados modificados | ~50 |
| **Total de arquivos afetados** | **~67 arquivos** |
| Componentes de imagem da logo modificados | **0** |
| Mudanças em hooks/services | **0** |
| Mudanças em deploy/CI | **0** |
| Estimativa de tempo total | 18–25h de implementação |
| Risco de quebra funcional | Baixo (props mantidas) |
| Risco de quebra visual durante transição | Médio (mitigado pela ordem de blocos) |

---

*Plano gerado em 2026-05-06 · Med Briefing 2.0.0 → Pabau DS · Local-only · Sem commits*
