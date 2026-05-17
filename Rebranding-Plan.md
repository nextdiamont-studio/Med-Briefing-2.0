# Rebranding Plan — Med Briefing → Pabau Design System

> **Objetivo:** Eliminar a estética "gerada por IA/Lovable" e adotar o Pabau DS, transformando a aplicação em um produto com identidade visual profissional, consistente e coesa.
>
> **Escopo:** 10 telas · 6 fases · Sem quebra de funcionalidade · Sem commit durante planejamento

---

## Diagnóstico — O que faz parecer "Lovable/IA"

Antes de planejar o que mudar, é necessário entender exatamente o que causa a sensação de template genérico:

| Sintoma | Onde aparece | Causa |
|---------|-------------|-------|
| Sidebar dark (`bg-neutral-800`) com gradiente nos nav items | `Sidebar.tsx` | Padrão copilado de dashboards SaaS no Lovable |
| Cor primária turquesa genérica (`#4ECDC4`) | `tailwind.config.js` | Cor default de projetos gerados |
| Gradientes em headers de cards | `RecordingsPage.tsx`, `DashboardPage.tsx` | Atalho visual sem identidade |
| Sombras excessivas (`shadow-xl`, `shadow-2xl`) | Múltiplos cards | Compensação para profundidade artificial |
| Row-striping em tabelas | `AnalysesPage.tsx`, `ProtocolPage.tsx` | Padrão de UI kit genérico |
| Badges coloridas com fundo sólido saturado | Múltiplas páginas | Paleta sem sistema semântico |
| Login com gradiente de fundo | `LoginPage.tsx` | Template clássico de AI builder |
| Border radius inconsistente (`rounded`, `rounded-lg`, `rounded-full` misturados) | Todo o app | Ausência de tokens centralizados |
| Tipografia puramente system-ui sem hierarquia de mono | Todo o app | Ausência de fonte de dados/metadados |
| Inputs sem personalidade visual | Formulários | Radix default sem customização |

---

## Design System Alvo — Pabau DS v1.0

### Paleta Cromática (6 cores canônicas)

```
Brand Blue:   #1AB4D7   ← cor primária (substitui #4ECDC4)
Blue Dark:    #0D8FAD   ← hover, pressed states
Brand Gray:   #414749   ← texto principal
Text Sec.:    #6B7A7D   ← texto secundário, labels
BG Subtle:    #F0F8FA   ← fundo de página, cards filled
BG Info:      #E0F7FB   ← tokens, chips, badges info
White:        #FFFFFF   ← superfícies primárias
```

**Semânticas (mantidas):**
```
Success:  #22C55E
Error:    #EF4444
Warning:  #F59E0B
Purple:   #8B5CF6   ← identidade Mapeamento de Perfil (mantida)
```

### Tokens de Forma

```
--radius-sm:   4px      ← tags, chips, badges, tokens
--radius:      14px     ← cards, botões, inputs, modais
--radius-lg:   24px     ← containers grandes, modais full
--radius-full: 9999px   ← pills de status
```

### Tokens de Espaçamento (escala 8pt)

```
--gap1: 8px
--gap2: 16px
--gap3: 24px
--gap4: 32px
--gap5: 40px
```

### Tokens de Sombra

```
--shadow-sm: 0 1px 3px rgba(65,71,73,0.10), 0 1px 2px rgba(65,71,73,0.06)
--shadow-md: 0 4px 6px rgba(65,71,73,0.07), 0 2px 4px rgba(65,71,73,0.06)
```

> Nunca usar `shadow-xl` ou `shadow-2xl` — exceção apenas em modais.

### Tipografia

```
Sans:  -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif
Mono:  'DM Mono', ui-monospace, monospace   ← NOVA — metadados, IDs, labels uppercase
```

**Regra:** DM Mono é usado em `font-size: 10-11px` com `letter-spacing: 0.10-0.14em` e `text-transform: uppercase` para:
- Labels de seção
- IDs de paciente/registro
- Tokens/pills de código
- Metadados de data em tabelas
- Headers de tabela

### Animações

```
--duration-fast: 150ms
--duration-base: 200ms
--duration-slow: 300ms
```

> Sem animações decorativas. Apenas transições funcionais (hover, focus, open/close).

---

## Inventário de Arquivos a Modificar

### Arquivos de Design System (Fase 1 — Pré-requisito)

| Arquivo | Tipo de Mudança | Prioridade |
|---------|----------------|------------|
| `tailwind.config.js` | Refatorar toda a paleta de cores para tokens Pabau | CRÍTICO |
| `src/index.css` | Reescrever variáveis CSS (HSL → hex tokens Pabau) | CRÍTICO |
| `src/index.html` | Adicionar import DM Mono (Google Fonts) | CRÍTICO |

### Arquivos de Shell (Fase 1 — Pré-requisito)

| Arquivo | Tipo de Mudança | Prioridade |
|---------|----------------|------------|
| `src/components/Sidebar.tsx` | Redesign completo — sidebar clara, nav sem gradiente | CRÍTICO |
| `src/components/Header.tsx` | Limpar visual, ajustar altura e tokens | ALTA |
| `src/components/Layout.tsx` | Ajustar fundo global para `--bg-subtle` | ALTA |

### Páginas — Fases 2 a 5

| Arquivo | Fase | Mudanças |
|---------|------|---------|
| `src/pages/DashboardPage.tsx` | 2 | KPI cards, gráficos, alertas |
| `src/pages/BriefingsPage.tsx` | 2 | Cards, modal, badges |
| `src/pages/RecordingsPage.tsx` | 2 | Cards, status badges, botões |
| `src/pages/AnalysesPage.tsx` | 3 | Stats, tabela, badges de tipo |
| `src/pages/ProtocolPage.tsx` | 3 | Stats, tabela, modal de modo |
| `src/pages/SavedAnalysesPage.tsx` | 3 | Stats, tabela, badges de origem |
| `src/pages/ScriptsPage.tsx` | 4 | Script cards, seleção, viewer |
| `src/pages/ProfileMappingPage.tsx` | 4 | Lista, viewer, tabs, badges DISC |
| `src/pages/SettingsPage.tsx` | 4 | Inputs, toggles, cards, avatar |
| `src/pages/LoginPage.tsx` | 5 | Fundo, card, inputs, rodapé |

### Componentes Compartilhados a Revisar

| Componente | Mudança |
|-----------|---------|
| `src/components/dashboard/KPICard.tsx` | Aplicar Elevated card Pabau |
| `src/components/shared/DISCBadge.tsx` | Aplicar radius-full + cores semânticas |
| `src/components/shared/SeverityBadge.tsx` | Aplicar radius-full + tokens |
| `src/components/analysis/ProfileBadge.tsx` | Idem |

---

## Fases de Execução

---

### FASE 1 — Design System Base (Pré-requisito de tudo)

**Objetivo:** Criar a fundação. Nenhuma outra fase funciona sem esta.

#### 1.1 — `tailwind.config.js`

Substituir a paleta atual integralmente:

**ANTES:**
```js
colors: {
  primary: {
    500: '#4ECDC4',   // turquesa genérica
    600: '#3DB8AF',
    ...
  },
  secondary: { 500: '#6B7B8A', ... },
  neutral: { light: '#F5F7FA', dark: '#1A2024' },
  ...
}
```

**DEPOIS:**
```js
colors: {
  brand: {
    DEFAULT: '#1AB4D7',
    dark: '#0D8FAD',
  },
  gray: {
    brand: '#414749',
    text: '#6B7A7D',
  },
  bg: {
    subtle: '#F0F8FA',
    info: '#E0F7FB',
  },
  success: '#22C55E',
  error: '#EF4444',
  warning: '#F59E0B',
  purple: '#8B5CF6',
  white: '#FFFFFF',
}
```

Também atualizar `borderRadius`:
```js
borderRadius: {
  sm: '4px',
  DEFAULT: '14px',
  lg: '24px',
  full: '9999px',
}
```

E `boxShadow`:
```js
boxShadow: {
  sm: '0 1px 3px rgba(65,71,73,0.10), 0 1px 2px rgba(65,71,73,0.06)',
  DEFAULT: '0 4px 6px rgba(65,71,73,0.07), 0 2px 4px rgba(65,71,73,0.06)',
}
```

#### 1.2 — `src/index.css`

Remover as variáveis HSL genéricas e introduzir tokens Pabau:

```css
@import url('https://fonts.googleapis.com/css2?family=DM+Mono:ital,wght@0,400;0,500&display=swap');

:root {
  --brand-color:     #1AB4D7;
  --brand-dark:      #0D8FAD;
  --brand-gray:      #414749;
  --text-secondary:  #6B7A7D;
  --bg-subtle:       #F0F8FA;
  --bg-info:         #E0F7FB;
  --color-success:   #22C55E;
  --color-error:     #EF4444;
  --color-warning:   #F59E0B;
  --color-purple:    #8B5CF6;

  --radius-sm:   4px;
  --radius:      14px;
  --radius-lg:   24px;
  --radius-full: 9999px;

  --shadow-sm: 0 1px 3px rgba(65,71,73,0.10), 0 1px 2px rgba(65,71,73,0.06);
  --shadow-md: 0 4px 6px rgba(65,71,73,0.07), 0 2px 4px rgba(65,71,73,0.06);

  --duration-fast: 150ms;
  --duration-base: 200ms;
  --duration-slow: 300ms;

  --font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  --font-mono: 'DM Mono', ui-monospace, monospace;
}
```

**Remover:** Todas as variáveis `--primary`, `--secondary`, `--accent` no formato HSL (`hsl(...)`) que vêm do shadcn default.

#### 1.3 — `src/components/Sidebar.tsx`

Esse é o arquivo que mais grita "Lovable". A sidebar dark com gradiente nos itens ativos é o marcador visual mais forte do problema.

**ANTES:**
```
bg-neutral-800 dark:bg-neutral-900
NavLink ativa: gradient to-r from-primary-500 to-primary-600
Avatar: gradient primary-500/700
```

**DEPOIS — Pabau sidebar:**
```
Fundo: bg-white border-r border-[#E0F7FB]
Largura: w-60 (reduzir de 64 para 60)
Logo area: padding-x-5 padding-y-6, logo brand color #1AB4D7
Nav section label: font-mono 10px uppercase tracking-widest text-[#6B7A7D]
NavLink normal: text-[#6B7A7D] hover:text-[#1AB4D7] hover:bg-[#F0F8FA] rounded-[var(--radius)]
NavLink ativa: text-[#1AB4D7] bg-[#E0F7FB] font-semibold rounded-[var(--radius)]
  — SEM gradiente
  — Apenas borda esquerda: border-l-2 border-[#1AB4D7]
Ícones: stroke-width 1.75, size 18px, currentColor
Avatar base: bg-[#E0F7FB] text-[#1AB4D7] — sem gradiente
```

#### 1.4 — `src/components/Header.tsx`

**ANTES:**
```
bg-white dark:bg-neutral-800, h-16 sm:h-20
Theme dropdown (manter funcionalidade, limpar visual)
```

**DEPOIS:**
```
bg-white border-b border-[#E0F7FB]
Altura: h-14 (reduzir — header Pabau é compacto)
Search: input com bg-[#F0F8FA] border-transparent focus:border-[#1AB4D7]
Botões de ícone: hover:bg-[#F0F8FA] rounded-[var(--radius)]
Avatar: border-2 border-[#E0F7FB]
```

#### 1.5 — `src/components/Layout.tsx`

```
Fundo do main content: bg-[#F0F8FA] (era bg-white ou bg-neutral-50)
Padding interno do content: p-6 (consistente)
```

---

### FASE 2 — Telas de Alto Impacto

**Telas:** Dashboard · Briefings · Gravações

Essas são as telas de uso diário e têm o maior impacto na percepção visual.

---

#### 2.1 — Dashboard (`src/pages/DashboardPage.tsx`)

**KPI Cards — `src/components/dashboard/KPICard.tsx`**

**ANTES:**
```
bg-white shadow-lg rounded-xl
Ícone em badge colorido com fundo saturado
Número em texto simples
```

**DEPOIS — Pabau Elevated:**
```
bg-white shadow-sm (--shadow-sm) rounded-[var(--radius)]
Border: border border-[#E0F7FB]
Ícone: 20px stroke 1.75, cor semântica, SEM badge de fundo — apenas o ícone
Número: font-bold tabular-nums text-[#414749] text-2xl
Label: font-mono uppercase text-[10px] tracking-widest text-[#6B7A7D]
Variação %: small badge com radius-sm, fundo semântico
```

**Gráficos (Recharts)**

```
Paleta principal: ['#1AB4D7', '#22C55E', '#EF4444', '#F59E0B', '#8B5CF6']
Grid: stroke='#E0F7FB' strokeDasharray='3 3'
Tooltip: bg-white border-[#E0F7FB] shadow-sm radius-[var(--radius)]
```

**Alertas**

**ANTES:** Cards com `bg-red-50 border-red-200` genérico

**DEPOIS:**
```
bg-white border border-[--color-error]/20
Ícone: cor semântica stroke 1.75
Título: font-mono uppercase 10px texto semântico
```

**Filtro de período (Dropdown):**
```
Trigger: bg-white border border-[#E0F7FB] shadow-sm rounded-[var(--radius)]
Dropdown: bg-white shadow-md border border-[#E0F7FB] rounded-[var(--radius)]
Item ativo: bg-[#E0F7FB] text-[#1AB4D7]
```

---

#### 2.2 — Briefings (`src/pages/BriefingsPage.tsx`)

**Cards do grid (3 colunas):**

**ANTES:**
```
bg-white rounded-xl shadow
Badge "Utilizado": bg-emerald-100 text-emerald-700 rounded
```

**DEPOIS:**
```
bg-white rounded-[var(--radius)] shadow-sm border border-[#E0F7FB]
hover: shadow-md transition-shadow duration-[200ms]
Badge "Utilizado": bg-[#22C55E]/10 text-[#22C55E] rounded-full text-[10px] font-mono uppercase tracking-wider
Ícone FileText: text-[#1AB4D7] stroke 1.75 — SEM badge de fundo colorido
Data: font-mono text-[11px] text-[#6B7A7D]
Preview texto: text-sm text-[#6B7A7D] line-clamp-2
```

**Empty State:**
```
Ícone: 40px text-[#1AB4D7] (não cinza)
Título: text-[#414749] font-semibold
Subtítulo: text-[#6B7A7D] text-sm
Botão: primary Pabau
```

**Modal — Criar Briefing:**
```
Overlay: bg-[#414749]/40 (sem preto puro)
Dialog: bg-white shadow-xl rounded-[var(--radius-lg)] — shadow-xl APENAS em modais
Header: border-b border-[#E0F7FB]
Inputs: estilo Pabau (ver seção Inputs abaixo)
Botão "Cancelar": outlined border-[#E0F7FB] text-[#6B7A7D]
Botão "Gerar com IA": bg-[#1AB4D7] text-white hover:bg-[#0D8FAD]
```

**Estilo Pabau para Inputs (reutilizado em todas as fases):**
```
bg-white
border border-[#E0F7FB]
rounded-[var(--radius)]
px-3 py-2
focus:border-[#1AB4D7] focus:ring-1 focus:ring-[#1AB4D7]/20
text-[#414749] placeholder:text-[#6B7A7D]
text-sm
```

---

#### 2.3 — Gravações (`src/pages/RecordingsPage.tsx`)

**Header dos Cards:**

**ANTES:**
```
Gradient de fundo (bg-gradient-to-r from-primary-500 to-primary-600)
Ícone Mic em círculo com gradient
```

**DEPOIS:**
```
MANTÉM o gradient — mas com cores Pabau:
from-[#1AB4D7] to-[#0D8FAD]
Ícone Mic: text-white stroke 1.75 20px
Badge de status: absolute top-3 right-3
```

**Status Badges (pills):**
```
Salvo:        bg-[#F0F8FA] text-[#6B7A7D]    rounded-full font-mono text-[10px] uppercase
Transcrevendo: bg-[#E0F7FB] text-[#1AB4D7]    rounded-full + spinner 14px
Transcrito:   bg-[#22C55E]/10 text-[#22C55E]  rounded-full
Falhou:       bg-[#EF4444]/10 text-[#EF4444]  rounded-full
```

**Body do Card:**
```
bg-white rounded-[var(--radius)] shadow-sm border border-[#E0F7FB]
Nome: text-[#414749] font-semibold
Metadados (duração, tamanho, data): font-mono text-[11px] text-[#6B7A7D]
Preview transcrição: bg-[#F0F8FA] rounded-[var(--radius-sm)] p-3 text-sm text-[#6B7A7D]
```

**Botões de Ação nos Cards:**
```
"Ouvir":       outlined border-[#1AB4D7] text-[#1AB4D7] hover:bg-[#E0F7FB]
"Baixar":      outlined border-[#E0F7FB] text-[#6B7A7D]
"Ver":         bg-[#22C55E]/10 text-[#22C55E]
"Transcrever": bg-[#1AB4D7] text-white
"Retry":       bg-[#F59E0B]/10 text-[#F59E0B]
Todos: rounded-[var(--radius)] text-xs font-medium
```

---

### FASE 3 — Fluxo Operacional

**Telas:** Análises · Protocolo · Análises Salvas

---

#### 3.1 — Padrão para Tabelas Pabau (reutilizado nas 3 telas)

**ANTES:** Tabelas com row-striping (`even:bg-gray-50`)

**DEPOIS:**
```
Table container: bg-white rounded-[var(--radius)] shadow-sm border border-[#E0F7FB] overflow-hidden
thead: bg-[#F0F8FA]
  th: font-mono text-[10px] uppercase tracking-widest text-[#6B7A7D] px-4 py-3
tbody tr: border-b border-[#F0F8FA] — SEM striping
  td: text-sm text-[#414749] px-4 py-3
tbody tr hover: bg-[#FAFEFF]
```

#### 3.2 — Padrão para Stats Cards Pabau (reutilizado nas 3 telas)

**ANTES:** Cards com fundo colorido saturado por tipo

**DEPOIS:**
```
bg-white rounded-[var(--radius)] shadow-sm border border-[#E0F7FB] p-4
Número: text-2xl font-bold tabular-nums text-[#414749]
Label: font-mono text-[10px] uppercase tracking-widest text-[#6B7A7D] mt-1
Ícone: à direita, 20px, stroke 1.75, cor semântica (não fundo colorido)
```

#### 3.3 — Análises (`src/pages/AnalysesPage.tsx`)

**Badges de tipo de análise:**
```
Briefing SPIN:        bg-[#E0F7FB] text-[#1AB4D7]   rounded-full font-mono text-[10px] uppercase px-2 py-0.5
Venda Realizada:      bg-[#22C55E]/10 text-[#22C55E]
Venda Perdida:        bg-[#EF4444]/10 text-[#EF4444]
Relatório Secretária: bg-[#8B5CF6]/10 text-[#8B5CF6]
Fechamento:           bg-[#F59E0B]/10 text-[#F59E0B]
```

**Edição inline de valor:**
```
Input em modo edição: estilo Pabau com border-[#1AB4D7]
Botão salvar (CheckCircle): text-[#22C55E]
Botão cancelar (X): text-[#EF4444]
```

#### 3.4 — Protocolo (`src/pages/ProtocolPage.tsx`)

**Stats específicas:**
```
Total:      ícone ClipboardList text-[#6B7A7D]
Rascunhos:  ícone Clock text-[#F59E0B]
Finalizados: ícone CheckCircle2 text-[#22C55E]
```

**Badges de modo na tabela:**
```
Flash:   bg-[#F59E0B]/10 text-[#F59E0B] rounded-full font-mono 10px uppercase
Control: bg-[#E0F7FB] text-[#1AB4D7] rounded-full font-mono 10px uppercase
```

**Badges de status:**
```
Rascunho:   bg-[#F59E0B]/10 text-[#F59E0B] rounded-full
Finalizado: bg-[#22C55E]/10 text-[#22C55E] rounded-full
```

**Modal de seleção de modo:**
```
Dialog: bg-white rounded-[var(--radius-lg)] shadow-xl
Cards de opção (Flash/Control):
  Normal: bg-white border border-[#E0F7FB] rounded-[var(--radius)] hover:border-[#1AB4D7] hover:bg-[#F0F8FA]
  Selecionado: border-2 border-[#1AB4D7] bg-[#E0F7FB]
Ícone do modo: 20px cor semântica, SEM badge de fundo
Título: text-[#414749] font-semibold text-sm
Descrição: text-[#6B7A7D] text-xs
Link "Ideal para...": font-mono text-[10px] text-[#1AB4D7] uppercase
```

#### 3.5 — Análises Salvas (`src/pages/SavedAnalysesPage.tsx`)

**Badge de origem:**
```
Via Mapeamento: bg-[#8B5CF6]/10 text-[#8B5CF6] rounded-full font-mono text-[10px] uppercase
               + ícone UserSearch 12px
Via Gravação:   bg-[#E0F7FB] text-[#1AB4D7] rounded-full font-mono text-[10px] uppercase
```

---

### FASE 4 — Telas Auxiliares

**Telas:** Scripts · Mapeamento de Perfil · Settings

---

#### 4.1 — Scripts (`src/pages/ScriptsPage.tsx`)

**Header da seção:**
```
Eyebrow: font-mono text-[10px] uppercase tracking-widest text-[#1AB4D7]
Título: text-2xl font-bold text-[#414749]
Subtítulo: text-sm text-[#6B7A7D]
```

**Script Cards:**
```
Normal: bg-white border border-[#E0F7FB] rounded-[var(--radius)] shadow-sm
        hover: border-[#1AB4D7]/50 shadow-md cursor-pointer transition-all duration-[200ms]
Selecionado: border-2 border-[#1AB4D7] bg-[#E0F7FB]
             shadow-sm (não shadow-md — já está selecionado)
```

**Script Viewer:**
```
Container: bg-white rounded-[var(--radius)] shadow-sm border border-[#E0F7FB] p-6
Títulos internos: font-mono uppercase text-[10px] tracking-widest text-[#1AB4D7]
Corpo: text-sm text-[#414749] leading-relaxed
```

---

#### 4.2 — Mapeamento de Perfil (`src/pages/ProfileMappingPage.tsx`)

> A identidade roxa `#8B5CF6` é mantida como cor temática desta tela.

**Header:**
```
Ícone UserSearch: text-[#8B5CF6]
Título: text-[#414749] font-bold
Subtítulo: text-[#6B7A7D] text-sm
Badge de contagem: bg-[#8B5CF6]/10 text-[#8B5CF6] rounded-full font-mono text-[10px]
Botão "+ Novo Mapeamento": bg-[#8B5CF6] text-white hover:bg-[#7C3AED]
```

**Badges DISC nos itens da lista:**
```
D (Dominante):    bg-[#EF4444]/10 text-[#EF4444] rounded-full font-mono text-[10px] uppercase
I (Influente):    bg-[#F59E0B]/10 text-[#F59E0B] rounded-full font-mono text-[10px] uppercase
S (Estável):      bg-[#22C55E]/10 text-[#22C55E] rounded-full font-mono text-[10px] uppercase
C (Consciente):   bg-[#1AB4D7]/10 text-[#1AB4D7] rounded-full font-mono text-[10px] uppercase
```

**Tabs do Viewer:**
```
Container tabs: border-b border-[#E0F7FB]
Tab normal: text-[#6B7A7D] text-sm hover:text-[#414749]
Tab ativa: text-[#1AB4D7] border-b-2 border-[#1AB4D7] font-medium
```

**Metadados no rodapé do viewer:**
```
Labels: font-mono text-[10px] uppercase tracking-widest text-[#6B7A7D]
Valores: font-mono text-[11px] text-[#414749]
IDs/hashes: font-mono text-[11px] text-[#1AB4D7]
```

**Box de salvamento automático (empty state):**
```
bg-[#22C55E]/5 border border-[#22C55E]/20 rounded-[var(--radius)]
Ícone: text-[#22C55E] 16px
Texto: text-[#22C55E] text-sm font-medium
```

---

#### 4.3 — Settings (`src/pages/SettingsPage.tsx`)

**Avatar / ProfileImageUpload:**
```
Área de upload: border-2 border-dashed border-[#1AB4D7]/40
                bg-[#F0F8FA] rounded-[var(--radius-lg)]
                hover: border-[#1AB4D7] bg-[#E0F7FB]
Ícone: text-[#1AB4D7]
Texto: text-[#6B7A7D] text-sm
```

**Cards de seção:**
```
bg-white rounded-[var(--radius)] shadow-sm border border-[#E0F7FB] p-5
Header do card: border-b border-[#F0F8FA] pb-4 mb-4
  Ícone: text-[#1AB4D7] 18px stroke 1.75
  Título: text-[#414749] font-semibold text-sm
  Subtítulo: text-[#6B7A7D] text-xs font-mono uppercase tracking-wider
```

**Todos os inputs:** Estilo Pabau (definido na Fase 1)

**Toggles (Switches):**
```
Checked: bg-[#1AB4D7]
Unchecked: bg-[#E0F7FB]
Thumb: bg-white
```

**Dropdown de tema:**
```
Trigger: estilo Pabau input
Options: bg-white border border-[#E0F7FB] shadow-sm
Item ativo: bg-[#E0F7FB] text-[#1AB4D7]
```

---

### FASE 5 — Entrada do Sistema

**Tela:** Login

---

#### 5.1 — Login (`src/pages/LoginPage.tsx`)

**ANTES:**
```
Fundo: gradiente azul primário → azul-100
Card: sombra elevada
```

**DEPOIS — Pabau Login:**
```
Fundo: bg-[#F0F8FA] (liso, sem gradiente)
Card central: bg-white rounded-[var(--radius-lg)] shadow-md border border-[#E0F7FB]
              max-w-sm w-full mx-auto px-8 py-10
```

**Logo:**
```
Texto "Med Briefing": font-bold text-[#414749] text-xl
Acento: um detalhe visual em text-[#1AB4D7] (ex.: underline ou ícone)
Subtítulo logo: font-mono text-[10px] uppercase tracking-widest text-[#6B7A7D]
```

**Formulário:**
```
Todos os inputs: estilo Pabau
Labels: font-mono text-[10px] uppercase tracking-widest text-[#6B7A7D] mb-1
Botão "Entrar": bg-[#1AB4D7] text-white rounded-[var(--radius)] w-full py-2.5
                hover: bg-[#0D8FAD] transition-colors duration-[150ms]
                font-semibold text-sm
Link alternância: text-[#1AB4D7] font-medium hover:underline text-sm
```

**Estado de erro:**
```
bg-[#EF4444]/5 border border-[#EF4444]/20 rounded-[var(--radius-sm)] p-3
Ícone: text-[#EF4444] 16px
Texto: text-[#EF4444] text-sm
```

**Rodapé:**
```
font-mono text-[10px] uppercase tracking-widest text-[#6B7A7D]
"SISTEMA SEGURO · CRIPTOGRAFIA MÉDICA"
```

---

### FASE 6 — Revisão Final e Validação

**Checklist de auditoria após todas as fases:**

#### 6.1 — Consistência de Tokens

- [ ] Nenhum uso de `#4ECDC4` no codebase (busca global)
- [ ] Nenhum uso de `bg-gradient-to-r from-primary-500` exceto no header de card de gravações
- [ ] `shadow-xl` e `shadow-2xl` aparecem APENAS em overlays de modais
- [ ] `rounded-full` usado APENAS em pills de status/badges
- [ ] `font-mono` aplicado em todos os metadados, IDs, headers de tabela
- [ ] `uppercase tracking-wider/widest` presente em todos os labels de seção

#### 6.2 — Contraste e Acessibilidade

- [ ] `#1AB4D7` sobre `white`: verificar ratio (mínimo AA 4.5:1 para texto pequeno)
- [ ] `#6B7A7D` sobre `white`: verificar ratio
- [ ] `#6B7A7D` sobre `#F0F8FA`: verificar ratio
- [ ] Todos os inputs têm `:focus` visível
- [ ] Badges com texto DM Mono 10px: verificar se cor de fundo/foreground passa AA

> Nota: `#1AB4D7` sobre branco resulta em ~3.2:1 — abaixo de AA para texto de corpo.
> **Regra:** `#1AB4D7` NUNCA em texto de corpo. Apenas em ícones, bordas, e labels 10px uppercase (WCAG 3:1 para elementos gráficos/UI).
> Para texto de link ou ação: usar `#0D8FAD` que tem melhor ratio.

#### 6.3 — Responsividade

- [ ] Sidebar colapsa corretamente em mobile
- [ ] Grid de cards (3 colunas → 2 → 1) em breakpoints sm/md
- [ ] Tabelas com scroll horizontal em mobile
- [ ] Modais com scroll em conteúdo longo
- [ ] Touch targets: mínimo 44px (já configurado em `index.css`)

#### 6.4 — Dark Mode

> O dark mode atual usa `dark:bg-neutral-800` em muitos lugares. Após o rebranding:
- [ ] Avaliar se dark mode é prioridade ou pode ser depreciado temporariamente
- [ ] Se mantido: mapear tokens dark (`--bg-subtle-dark: #1A2024`, `--brand-gray-dark: #E0F7FB`)
- [ ] Se depreciado: remover todas as classes `dark:` do código para limpeza

#### 6.5 — DM Mono Verificação

- [ ] Fonte carregando corretamente (checar Network tab no DevTools)
- [ ] Fallback `ui-monospace` funcional quando offline
- [ ] Nenhum uso de DM Mono em texto de corpo (apenas metadados/labels)

---

## Resumo Executivo do Plano

| Fase | Foco | Arquivos | Impacto Visual |
|------|------|---------|----------------|
| 1 | Design System Base | `tailwind.config.js`, `index.css`, `Sidebar.tsx`, `Header.tsx`, `Layout.tsx` | **MÁXIMO** — muda toda a fundação |
| 2 | Alto Impacto | `DashboardPage`, `BriefingsPage`, `RecordingsPage` + `KPICard` | **ALTO** — telas de uso diário |
| 3 | Fluxo Operacional | `AnalysesPage`, `ProtocolPage`, `SavedAnalysesPage` | **MÉDIO-ALTO** — tabelas e fluxos |
| 4 | Auxiliares | `ScriptsPage`, `ProfileMappingPage`, `SettingsPage` | **MÉDIO** — telas de suporte |
| 5 | Entrada | `LoginPage` | **ALTO** — primeira impressão |
| 6 | Validação | Auditoria global | — |

**Arquivos totais afetados:** ~20 arquivos principais + componentes compartilhados

**Estimativa de esforço por fase:**
- Fase 1: ~3-4h (fundação crítica, cada erro propaga)
- Fase 2: ~4-5h (3 telas complexas)
- Fase 3: ~3h (padrão de tabela reutilizável)
- Fase 4: ~3h (3 telas médias)
- Fase 5: ~1h (1 tela simples)
- Fase 6: ~1-2h (auditoria e ajustes)

**Total estimado:** ~15-20h de implementação

---

## Regras Invioláveis Durante a Implementação

1. **Fase 1 primeiro, sempre** — Nenhuma tela antes dos tokens estarem definidos
2. **Sem gradientes novos** — O único gradiente permitido é o header de card em Gravações (`from-[#1AB4D7] to-[#0D8FAD]`)
3. **`shadow-xl` apenas em modais** — Cards usam apenas `shadow-sm`
4. **DM Mono não é texto de corpo** — Apenas labels, metadados, IDs
5. **Sem row-striping** — Tabelas com hairline border apenas
6. **`#1AB4D7` não em texto de corpo** — Use `#0D8FAD` se precisar de link/ação legível
7. **Badges sempre com `rounded-full`** — Nunca `rounded` ou `rounded-md` em status pills
8. **Espaçamento apenas na escala 8pt** — `gap-2(8px)`, `gap-4(16px)`, `gap-6(24px)`, `gap-8(32px)`, `gap-10(40px)`

---

*Med Briefing 2.0.0 → Pabau DS v1.0 · Planejado em 2026-05-06 · Sem commits · 6 fases · ~20 arquivos*
