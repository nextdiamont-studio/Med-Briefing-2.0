# Med Briefing — Design System

Sistema visual do Med Briefing 2.0 (baseado no Pabau Design System, adaptado para a identidade verde da marca).

Fontes-base no projeto:
- `src/index.css` — tokens CSS (`:root`) e dark mode
- `tailwind.config.js` — escalas Tailwind e mapeamento `hsl(var(--*))`

> A paleta **ativa** é a verde (`#22C55E`). O `tailwind.config.js` ainda contém uma escala azul-ciano (`primary.50–900` com `#1AB4D7`) que é **legado** da identidade anterior — manter ou remover ao replicar.

---

## 1. Cores

### 1.1 Brand (verde — primária ativa)

| Token | Hex | Uso |
|-------|-----|-----|
| `--brand` | `#22C55E` | Botão primário, links, ícones de destaque, ring focus |
| `--brand-d` | `#16A34A` | Hover de elementos brand, gradientes profundos |
| (success/brand light) | `#4ADE80` | Variante clara no dark mode |
| (gradiente fundo) | `#F4FCF6 → #E8F7EC` | Background ambient (light) |

### 1.2 Neutros (texto + superfícies)

| Token | Hex | Uso |
|-------|-----|-----|
| `--gray` | `#414749` | Texto principal |
| `--muted` | `#6B7A7D` | Texto secundário, placeholders |
| `--bg` | `#F0FDF4` | Background da página |
| Surface | `#FFFFFF` | Cards, modais, inputs |
| Border | `#DCFCE7` | Bordas de cards, divisórias |
| Border 2 | `#E0F7FB` | Borda alternativa (legado Pabau cyan) |

### 1.3 Semânticas (estados)

| Estado | BG | Foreground | Hex foreground |
|--------|----|-----------|---------------|
| Success | `--bg-success` `#DCFCE7` | `--color-success` | `#22C55E` (dark `#16A34A`) |
| Error / Destructive | `--bg-error` `#FEE2E2` | `--color-error` | `#EF4444` (dark `#DC2626`) |
| Warning | `--bg-warn` `#FEF3C7` | `--color-warn` | `#F59E0B` (dark `#D97706`) |
| Info | `--bg-info` `#DCFCE7` | brand | `#22C55E` |
| Purple / Premium | `--bg-purple` `#EDE9FE` | `--color-purple` | `#8B5CF6` (dark `#7C3AED`) |

### 1.4 Tokens shadcn / Radix (HSL)

Em `:root` para compatibilidade com shadcn-ui:

```css
--background: 141 84% 97%;        /* #F0FDF4 */
--foreground: 198 6% 27%;         /* #414749 */
--card: 0 0% 100%;                /* #FFFFFF */
--card-foreground: 198 6% 27%;
--popover: 0 0% 100%;
--popover-foreground: 198 6% 27%;
--primary: 142 71% 45%;           /* #22C55E */
--primary-foreground: 0 0% 100%;
--secondary: 141 85% 93%;         /* #DCFCE7 */
--secondary-foreground: 198 6% 27%;
--muted: 141 85% 93%;
--muted-foreground: 197 7% 45%;   /* #6B7A7D */
--accent: 142 71% 45%;
--accent-foreground: 0 0% 100%;
--destructive: 0 84% 60%;         /* #EF4444 */
--destructive-foreground: 0 0% 100%;
--border: 141 85% 93%;            /* #DCFCE7 */
--input: 141 85% 93%;
--ring: 142 71% 45%;
```

Sidebar:

```css
--sidebar-background: 141 84% 97%;
--sidebar-foreground: 197 7% 45%;
--sidebar-primary: 142 71% 45%;
--sidebar-primary-foreground: 0 0% 100%;
--sidebar-accent: 141 85% 93%;
--sidebar-accent-foreground: 142 71% 45%;
--sidebar-border: 141 85% 93%;
--sidebar-ring: 142 71% 45%;
```

### 1.5 Dark Mode

| Papel | Light | Dark |
|-------|-------|------|
| BG principal | `#F0FDF4` | `#1B1F20` |
| Surface card | `#FFFFFF` | `#2E3334` |
| Border | `#DCFCE7` | `#414749` |
| Texto | `#414749` | `#DCFCE7` |
| Muted | `#6B7A7D` | `#A8C0C7` |
| Success texto | `#22C55E` / `#16A34A` | `#4ADE80` |
| Error texto | `#DC2626` | `#F87171` |
| Warning texto | `#D97706` | `#FBBF24` |
| Purple texto | `#7C3AED` | `#C4B5FD` |
| Success bg | `#DCFCE7` | `#0D3B22` |
| Error bg | `#FEE2E2` | `#4A1717` |
| Warning bg | `#FEF3C7` | `#3D2D08` |
| Purple bg | `#EDE9FE` | `#2D1F4D` |
| Modal overlay | `rgba(65,71,73,0.45)` | `rgba(0,0,0,0.6)` |

### 1.6 Escala Tailwind (`tailwind.config.js`)

Escalas adicionais expostas como classes utilitárias:

**`secondary` (cinza Pabau, base `#6B7A7D`)**
| Step | Hex |
|------|-----|
| 50 | `#F0F8FA` |
| 100 | `#E0F7FB` |
| 200 | `#C7DDE2` |
| 300 | `#A8C0C7` |
| 400 | `#8A9DA4` |
| 500 | `#6B7A7D` |
| 600 | `#525E61` |
| 700 | `#414749` |
| 800 | `#2E3334` |
| 900 | `#1B1F20` |

**`neutral`** — mesma escala de `secondary`, mapeada para uso direto (`bg-neutral-50`, `border-neutral-100`, etc.).

**`success` / `warning` / `error`** — escalas reduzidas:
- success: 50 `#DCFCE7`, 100 `#BBF7D0`, 500 `#22C55E`, 600 `#16A34A`
- warning: 50 `#FEF3C7`, 100 `#FDE68A`, 500 `#F59E0B`, 600 `#D97706`
- error:   50 `#FEE2E2`, 100 `#FECACA`, 500 `#EF4444`, 600 `#DC2626`

**Atalhos diretos** (`bg-brand`, `bg-surface`, `text-gray`, etc.):
```js
brand:   { DEFAULT: '#1AB4D7', dark: '#0D8FAD' }   // ⚠️ legado cyan
gray:    { DEFAULT: '#414749', muted: '#6B7A7D' }
surface: { DEFAULT: '#FFFFFF', bg: '#F0F8FA', border: '#E0F7FB' }
semantic:{ 'success-bg':'#DCFCE7', 'error-bg':'#FEE2E2', 'warn-bg':'#FEF3C7',
           'info-bg':'#E0F7FB', 'purple-bg':'#EDE9FE', purple:'#8B5CF6' }
```

> ⚠️ Ao replicar com a identidade verde, substitua `brand.DEFAULT` para `#22C55E` e `brand.dark` para `#16A34A`. A escala `primary.50–900` em cyan no Tailwind é legado — pode ser removida.

---

## 2. Tipografia

```css
--font:      'Satoshi', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
--font-mono: 'DM Mono', ui-monospace, SFMono-Regular, monospace;
```

- Família principal: **Satoshi**
- Mono (números, código): **DM Mono**
- `line-height` base: `1.5`
- Anti-aliasing: `-webkit-font-smoothing: antialiased`
- Inputs em mobile: `font-size: 16px` (evita zoom no iOS); ≥640px volta a `0.875rem`
- Utilitário: `.tabular-nums` para números monoespaçados

---

## 3. Border Radius

```css
--r-sm:   4px;
--r:      14px;   /* default */
--r-lg:   24px;
--r-full: 9999px;
```

Mapeamento Tailwind:
| Classe | Valor |
|--------|-------|
| `rounded-none` | 0 |
| `rounded-sm` | 4px |
| `rounded` / `rounded-md` / `rounded-lg` / `rounded-xl` | **14px** |
| `rounded-2xl` / `rounded-3xl` | 24px |
| `rounded-full` | 9999px |

---

## 4. Sombras

Sombras base com tinta `rgba(65,71,73, …)` (cinza do texto, não preto puro):

```css
--shadow-xs: 0 1px 2px rgba(65,71,73,.05);
--shadow-sm: 0 1px 3px rgba(65,71,73,.1), 0 1px 2px rgba(65,71,73,.06);
--shadow-md: 0 4px 6px rgba(65,71,73,.07), 0 2px 4px rgba(65,71,73,.06);
--shadow-xl: 0 20px 25px rgba(65,71,73,.1), 0 10px 10px rgba(65,71,73,.04);
```

Tailwind: `shadow-xs`, `shadow-sm`, `shadow` (= `md`), `shadow-md`, `shadow-lg` (= `md`), `shadow-xl`, `shadow-2xl` (= `xl`), `shadow-inner`.

---

## 5. Movimento

```css
--dur: 200ms;
```

- Duração default das transições: **200ms**
- Animações Radix: `accordion-down` e `accordion-up` (`0.2s ease-out`)
- Respeitar `@media (prefers-reduced-motion: reduce)` (já aplicado em `.lift-target`)

---

## 6. Liquid Glass (efeito Apple)

Sistema visual translúcido para cards, modais e elementos flutuantes.

```css
/* Light */
--lg-bg:           rgba(255,255,255,0.55);
--lg-bg-strong:    rgba(255,255,255,0.72);
--lg-bg-subtle:    rgba(255,255,255,0.38);
--lg-border:       rgba(255,255,255,0.65);
--lg-border-inner: rgba(255,255,255,0.85);
--lg-blur:         24px;
--lg-saturate:     180%;
--lg-shadow:       0 8px 32px rgba(10,50,20,0.12);
--lg-shadow-lift:  0 24px 64px rgba(10,50,20,0.22);
--lg-tint-cyan:    rgba(34,197,94,0.08);

/* Dark */
--lg-bg:           rgba(20,28,32,0.55);
--lg-bg-strong:    rgba(20,28,32,0.72);
--lg-bg-subtle:    rgba(20,28,32,0.38);
--lg-border:       rgba(255,255,255,0.18);
--lg-border-inner: rgba(255,255,255,0.28);
--lg-shadow:       0 8px 32px rgba(0,0,0,0.45);
--lg-shadow-lift:  0 24px 64px rgba(0,0,0,0.65);
```

Classes utilitárias:
- `.glass` — base translúcida (blur 24px, saturate 180%, border radius 18px)
- `.glass--strong` / `.glass--subtle` — variações de opacidade
- `.glass--tint` — mistura com tint brand
- `.glass--specular` — destaque especular que segue cursor (`--mx`, `--my`)
- `.lift-target` — efeito de "elevar" com placa de vidro atrás no `:active` / `[data-lifted="true"]`

Background ambient (necessário para o blur refratar):
```css
body.app-glass-bg {
  background:
    radial-gradient(at 20% 10%, rgba(34,197,94,0.14), transparent 50%),
    radial-gradient(at 80% 70%, rgba(236,72,153,0.08), transparent 55%),
    radial-gradient(at 50% 100%, rgba(139,92,246,0.06), transparent 50%),
    linear-gradient(180deg, #F4FCF6 0%, #E8F7EC 100%);
}
```

Fallback automático para navegadores sem `backdrop-filter` e respeito a `prefers-reduced-transparency`.

---

## 7. Componentes recorrentes

### KPI Card
```css
background: #fff;
border-radius: 14px;
box-shadow: var(--shadow-sm);
padding: 1.25rem;
/* hover */ box-shadow: var(--shadow-md);
```
Dark: fundo `rgba(15,25,18,0.68)` + blur 24px + border `rgba(255,255,255,0.08)`.

### Stat Card
```css
background: #fff;
border-radius: 8px;
border: 1px solid #DCFCE7;
box-shadow: var(--shadow-sm);
padding: 1rem;
```

### Record Card
```css
background: #fff;
border-radius: 12px;
border: 2px solid #DCFCE7;
box-shadow: var(--shadow-sm);
/* hover */ border-color: #22C55E;
```

---

## 8. Acessibilidade & Mobile

- Touch targets mínimos de **44px** (`@media (hover: none) and (pointer: coarse)`)
- Inputs com `font-size: 16px` para não disparar zoom no iOS
- `scroll-behavior: smooth` no `html`
- Scrollbars finas (`4px`) em ≤1024px
- `-webkit-tap-highlight-color: transparent` no body
- Safe-area insets ativos apenas em PWA standalone (notch)
- `user-select: none` em `button` e `a`

---

## 9. Snippet pronto para colar em outro projeto

```css
:root {
  /* Brand */
  --brand:   #22C55E;
  --brand-d: #16A34A;

  /* Neutros */
  --gray:  #414749;
  --muted: #6B7A7D;
  --bg:    #F0FDF4;

  /* Semânticas */
  --bg-success: #DCFCE7;  --color-success: #22C55E;
  --bg-error:   #FEE2E2;  --color-error:   #EF4444;
  --bg-warn:    #FEF3C7;  --color-warn:    #F59E0B;
  --bg-purple:  #EDE9FE;  --color-purple:  #8B5CF6;
  --bg-info:    #DCFCE7;

  /* Radius */
  --r-sm: 4px;  --r: 14px;  --r-lg: 24px;  --r-full: 9999px;

  /* Shadows */
  --shadow-xs: 0 1px 2px rgba(65,71,73,.05);
  --shadow-sm: 0 1px 3px rgba(65,71,73,.1), 0 1px 2px rgba(65,71,73,.06);
  --shadow-md: 0 4px 6px rgba(65,71,73,.07), 0 2px 4px rgba(65,71,73,.06);
  --shadow-xl: 0 20px 25px rgba(65,71,73,.1), 0 10px 10px rgba(65,71,73,.04);

  /* Tipografia */
  --font:      'Satoshi', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  --font-mono: 'DM Mono', ui-monospace, monospace;

  /* Animação */
  --dur: 200ms;

  /* shadcn (HSL) */
  --background: 141 84% 97%;
  --foreground: 198 6% 27%;
  --card: 0 0% 100%;          --card-foreground: 198 6% 27%;
  --popover: 0 0% 100%;       --popover-foreground: 198 6% 27%;
  --primary: 142 71% 45%;     --primary-foreground: 0 0% 100%;
  --secondary: 141 85% 93%;   --secondary-foreground: 198 6% 27%;
  --muted-bg: 141 85% 93%;    --muted-foreground: 197 7% 45%;
  --accent: 142 71% 45%;      --accent-foreground: 0 0% 100%;
  --destructive: 0 84% 60%;   --destructive-foreground: 0 0% 100%;
  --border: 141 85% 93%;
  --input:  141 85% 93%;
  --ring:   142 71% 45%;
}
```
