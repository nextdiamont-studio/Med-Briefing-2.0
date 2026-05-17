# Análise — Barra branca no topo

## Causa raiz identificada

A "barra branca fina" que aparece no topo da viewport, **acima de modais e overlays**, vem de duas fontes combinadas:

### 1. `padding-top` do body (causa principal)

**Arquivo:** `index.html` linhas 132-137 (CSS inline)

```css
body {
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}
```

**O que faz:** reserva espaço no topo do `<body>` para o "notch" do iPhone/Dynamic Island. Em iOS é `~44px`, em desktop normalmente é `0`.

**Por que vira barra branca em desktop:** quando combinado com:
- Modais usando `fixed inset-0 z-[100]` — o `inset-0` cobre `body` mas **NÃO cobre o padding-top do body** (porque o padding é do body, não do conteúdo)
- O reset do Tailwind preflight (`* { box-sizing: border-box }`) pode interpretar `inset-0` relativo ao container do `body`, deixando o padding visível
- Em Chrome/Edge instalados como PWA com `viewport-fit=cover`, `env(safe-area-inset-top)` pode retornar `~16-20px` mesmo em desktop

### 2. Background sem coverage total

**Arquivos:**
- `index.html` linha 128: `html, body { background-color: #F0F8FA }`
- `src/index.css` linha 153-161: `body { background: var(--bg) }` (sobrescreve)

**Problema:** quando o `<body>` tem `padding-top: Xpx` e o conteúdo dentro tem `inset-0` (que cobre 100% do body INCLUINDO o padding), o padding fica vazio mostrando o `<html>` por baixo. Se o `<html>` em algum momento for sobreposto pelo Tailwind reset (ou por uma classe), aparece a faixa branca.

### 3. Suspeitos secundários (sticky bars internas)

Verifiquei e existem mais 3 elementos `sticky top-0 bg-white` em viewers que NÃO afetam essa tela específica, mas podem confundir em outras telas:

| Arquivo | Linha | Quando aparece |
|---------|-------|----------------|
| `pages/SavedAnalysesPage.tsx` | 367 | Header do modal de visualização de análise |
| `components/protocol/ProtocolControlEditor.tsx` | 95 | Toolbar do editor de protocolo |
| `components/patient-profile-mapping/PatientProfileViewer.tsx` | 91 | Header do viewer de perfil |
| `components/Header.tsx` | 19 | Componente removido do Layout, mas arquivo ainda existe |

Esses são **legítimos** dentro do contexto deles (não causam a barra principal), mas o `Header.tsx` órfão pode ser deletado.

---

## Plano de remoção

### Fase 1 — Corrigir o padding do body (causa principal)

**Arquivo:** `index.html`

**Antes:**
```css
body {
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}
```

**Depois:**
```css
/* Safe-area apenas em PWA standalone (telas com notch).
   Em navegador desktop, env() retorna 0 mas o cálculo causa quirk visual
   em Chromium quando combinado com fixed inset-0. */
@media (display-mode: standalone) {
  body {
    padding-top: env(safe-area-inset-top);
    padding-bottom: env(safe-area-inset-bottom);
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }
}
```

**O que muda:** Em **navegador comum** (não-PWA), o body fica sem padding-top. Em **PWA instalado em iPhone com notch**, mantém o padding pra evitar conteúdo embaixo do Dynamic Island.

### Fase 2 — Garantir cobertura de background

**Arquivo:** `src/index.css` (adicionar no início do `@layer base`)

```css
html {
  background-color: #F0F8FA;
  min-height: 100vh;
}
```

**Por que:** se o body deslocar por algum motivo (zoom, scroll bounce em iOS), o html absorve com a mesma cor — sem revelar branco.

### Fase 3 — Modais com inset cobrindo TUDO

**Arquivo:** `src/index.css` (adicionar)

```css
/* Modais via Portal renderizam em document.body.
   Garantir que cobrem 100% da viewport, ignorando padding do body. */
.modal-portal-overlay {
  position: fixed;
  inset: 0;
  z-index: 100;
}
```

**Não vou usar essa classe agora**, mas é boa prática para o futuro. A correção da Fase 1 já resolve o problema sem precisar disso.

### Fase 4 — Limpeza: deletar arquivo Header.tsx órfão

**Arquivo:** `src/components/Header.tsx`

Já foi removido do `Layout.tsx`, mas o arquivo .tsx ainda existe. Como nenhum arquivo do app o importa (só os PDFs têm `<Header>` próprio), pode deletar.

```bash
rm src/components/Header.tsx
```

---

## Por que isso resolve o problema

**Em desktop normal:**
- Body deixa de ter padding-top
- Modal `fixed inset-0` agora cobre 100% da viewport, incluindo o topo
- Não há mais "zona morta" de padding pra mostrar o html

**Em PWA instalado:**
- Mídia query `@media (display-mode: standalone)` ativa o safe-area-inset
- Continua respeitando o notch do iPhone
- Não afeta o navegador comum

**Em Chromium PWA desktop:**
- A media query também ativa, mas como `safe-area-inset-top` em desktop é 0, não causa visual artifact
- Modal continua cobrindo tudo

---

## Resumo das mudanças

| # | Arquivo | Mudança | Impacto |
|---|---------|---------|---------|
| 1 | `index.html` | Envolve `padding-top env(safe-area-...)` em `@media (display-mode: standalone)` | **Resolve a barra branca** |
| 2 | `src/index.css` | Adiciona `html { bg-[#F0F8FA]; min-h-100vh }` | Defesa em profundidade |
| 3 | `src/components/Header.tsx` | DELETE (arquivo órfão) | Limpeza |

**Nenhum código de app/lógica é tocado.** Apenas 2 arquivos de estilo + 1 arquivo deletado.

---

## Ordem de execução

1. Fase 1 (CSS do `index.html`) — fix principal
2. Fase 2 (CSS do `index.css`) — proteção
3. Fase 4 (deletar Header.tsx órfão) — limpeza
4. Build de validação
5. Recarregar navegador (Ctrl+Shift+R para invalidar cache)

**Tempo estimado:** ~3 minutos.

**Quer que eu aplique?**
