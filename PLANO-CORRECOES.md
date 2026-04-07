# Plano de Correções — Med Briefing 2.0

**Data:** 2026-04-06  
**Status:** Planejamento  
**Versão:** 1.0

---

## Erro 1: Interface Estática na Aderência

### Problema
As barras de progresso no componente de Aderência são estáticas (sem animação). O bullet/barra de percentual aparece fixo, sem transição fluida. A visualização geral da análise de aderência também está visualmente pouco polida.

### Arquivos Afetados

| Arquivo | Linha(s) | Problema |
|---------|----------|----------|
| `src/components/briefing-adherence/BriefingAdherenceViewer.tsx` | 151-183 | Barras de progresso (`informationUsageScore`, `scriptAdherenceScore`, `phaseCompletionScore`) usam `style={{ width }}` sem transição/animação CSS |
| `src/components/performance-analysis/BriefingAdherence.tsx` | 53-56 | Score principal (box com gradiente) é estático, sem animação de entrada |
| `src/components/performance-analysis/BriefingAdherence.tsx` | 60-85 | Mini stats (Palavras-Gatilho, Objetivos, Erros Evitados) sem animação |
| `src/components/patient-profile-mapping/ProfileAdherenceViewer.tsx` | 48-100 | `ScoreGauge` circular tem `transition-all duration-1000` mas pode não estar animando no mount |

### Correções Planejadas

#### 1.1 — Animar barras de progresso no BriefingAdherenceViewer
- **Arquivo:** `src/components/briefing-adherence/BriefingAdherenceViewer.tsx`
- **O que fazer:**
  - Adicionar classe CSS `transition-all duration-1000 ease-out` nas barras de progresso (linhas 153, 166, 179)
  - Usar um state com `useEffect` para iniciar width em `0%` e animar para o valor real após mount
  - Isso torna a barra fluida ao carregar

#### 1.2 — Animar score principal no BriefingAdherence (Performance)
- **Arquivo:** `src/components/performance-analysis/BriefingAdherence.tsx`
- **O que fazer:**
  - Adicionar animação de contagem numérica no percentual de aderência (ex: 0% → 85%)
  - Adicionar animação de entrada (fade-in + scale) no box de score principal
  - Adicionar transição suave nos mini stats cards

#### 1.3 — Melhorar visual da visualização de Aderência
- **Arquivo:** `src/components/briefing-adherence/BriefingAdherenceViewer.tsx`
- **O que fazer:**
  - Revisar espaçamento e padding dos cards
  - Melhorar contraste visual entre tabs ativas/inativas
  - Adicionar micro-interações nos phase cards (hover effects)
  - Verificar responsividade dos grids de 3 colunas em telas menores

#### 1.4 — Garantir animação no ScoreGauge circular
- **Arquivo:** `src/components/patient-profile-mapping/ProfileAdherenceViewer.tsx`
- **O que fazer:**
  - Verificar se `strokeDashoffset` anima corretamente no mount
  - Usar `useEffect` para transicionar de `circumference` (0%) para o valor calculado após render

### Complexidade: Média  
### Risco: Baixo (apenas CSS/animações, sem lógica de negócio)

---

## Erro 2: Impressão do Protocolo cortada / formato incorreto

### Problema
O Protocolo usa `window.print()` que abre a caixa de diálogo nativa do navegador. Isso resulta em:
- Conteúdo cortado pela metade entre páginas
- Elementos da UI visíveis na impressão (sidebar, header do app)
- Layout não otimizado para formato A4
- Resultado parece "scan de tela" em vez de PDF profissional

### Arquivos Afetados

| Arquivo | Linha(s) | Problema |
|---------|----------|----------|
| `src/components/protocol/ProtocolViewer.tsx` | 79 | Usa `window.print()` diretamente |
| `src/components/protocol/ProtocolViewer.tsx` | 40 | Botões com `print:hidden` mas layout não otimizado para print |
| `src/lib/pdf-export-service.tsx` | — | Não existe função `exportProtocolToPDF()` |

### Correções Planejadas

#### 2.1 — Criar função de exportação PDF para Protocolo
- **Arquivo:** `src/lib/pdf-export-service.tsx`
- **O que fazer:**
  - Criar função `exportProtocolToPDF(protocol: ProtocolData)` seguindo o padrão das funções existentes (`exportBriefingSpinToPDF`, `exportSecretaryReportToPDF`, etc.)
  - Usar `jsPDF` para gerar um PDF formatado com:
    - Header profissional com nome do paciente e data
    - Seções bem estruturadas (Dados do Paciente, Queixa, Protocolo Recomendado, Procedimentos, Produtos, Anotações, Observações)
    - Quebra de página controlada para evitar cortes
    - Filename: `protocolo_{pacienteNome}_{data}.pdf`
  - Criar helper `protocolToText()` para converter dados em texto formatado

#### 2.2 — Substituir window.print() por PDF no Protocolo
- **Arquivo:** `src/components/protocol/ProtocolViewer.tsx`
- **O que fazer:**
  - Importar `exportProtocolToPDF` do pdf-export-service
  - Substituir o botão "Imprimir" (`window.print()`, linha 79) por botão "Exportar PDF"
  - Manter o ícone `FileDown` em vez de `Printer`
  - Adicionar estado `isExporting` e feedback visual (loading spinner)

**Alternativa:** Manter `window.print()` mas criar um layout print-specific completo:
- Adicionar CSS `@media print` com `@page { size: A4; margin: 1.5cm }` e `break-inside: avoid` em cada seção
- Esconder toda a UI do app (sidebar, navbar) na impressão
- **Recomendação:** Usar a abordagem PDF (opção 2.1 + 2.2) para consistência com o resto da aplicação

### Complexidade: Média  
### Risco: Baixo

---

## Erro 3: Remover botão "Imprimir" dos módulos (manter apenas "Exportar PDF")

### Problema
Vários módulos possuem dois botões: "Imprimir" (`window.print()`) e "Exportar PDF". O botão "Imprimir" gera resultado inconsistente e de baixa qualidade. A decisão é:
- **Briefings:** Remover "Imprimir", manter apenas "Exportar PDF"
- **Relatório Secretária:** Remover "Imprimir", manter apenas "Exportar PDF"
- **Relatório de Fechamento:** Remover "Imprimir", manter apenas "Exportar PDF"

### Arquivos Afetados

| Arquivo | Linha(s) | Ação |
|---------|----------|------|
| `src/components/briefing-spin/BriefingSpinViewer.tsx` | 28-30, 137-143 | Remover `handlePrint`, remover botão "Imprimir" |
| `src/components/secretary-report/SecretaryReportViewer.tsx` | 25-27, 129-135 | Remover `handlePrint`, remover botão "Imprimir" |
| `src/components/secretary-report/SecretaryClosingViewer.tsx` | 76-78, 218-224 | Remover `handlePrint`, remover botão "Imprimir" |

### Correções Planejadas

#### 3.1 — Remover "Imprimir" do BriefingSpinViewer
- **Arquivo:** `src/components/briefing-spin/BriefingSpinViewer.tsx`
- **O que fazer:**
  - Remover a função `handlePrint` (linhas 28-30)
  - Remover o botão "Imprimir" com ícone `Printer` (linhas 137-143)
  - Remover import de `Printer` do lucide-react (linha 5)
  - Manter o botão "Exportar PDF" com `FileDown` inalterado
  - Remover o bloco `<style>` de print CSS (linhas 171-181) — não será mais necessário

#### 3.2 — Remover "Imprimir" do SecretaryReportViewer
- **Arquivo:** `src/components/secretary-report/SecretaryReportViewer.tsx`
- **O que fazer:**
  - Remover a função `handlePrint` (linhas 25-27)
  - Remover o botão "Imprimir" com ícone `Printer` (linhas 129-135)
  - Remover import de `Printer` do lucide-react (linha 5)
  - Manter o botão "PDF" com `FileDown` inalterado
  - Remover o bloco `<style>` de print CSS (linhas 380-406) — não será mais necessário
  - Limpar classes CSS `print:*` do template que ficam desnecessárias

#### 3.3 — Remover "Imprimir" do SecretaryClosingViewer
- **Arquivo:** `src/components/secretary-report/SecretaryClosingViewer.tsx`
- **O que fazer:**
  - Remover a função `handlePrint` (linhas 76-78)
  - Remover o botão "Imprimir" com ícone `Printer` (linhas 218-224)
  - Remover import de `Printer` do lucide-react (linha 21)
  - Manter o botão "PDF" com `FileDown` inalterado
  - Limpar classes CSS `print:hidden` e `print:*` que ficam desnecessárias

### Nota sobre o ProtocolViewer
- O `ProtocolViewer.tsx` (linha 79) também usa `window.print()`, mas será tratado pelo **Erro 2** — onde o botão "Imprimir" será substituído por "Exportar PDF" com a nova função `exportProtocolToPDF`

### Complexidade: Baixa  
### Risco: Muito Baixo (apenas remoção de funcionalidade redundante)

---

## Resumo da Ordem de Execução

| Prioridade | Erro | Descrição | Complexidade |
|------------|------|-----------|--------------|
| 1 | Erro 3 | Remover botão "Imprimir" dos 3 módulos | Baixa |
| 2 | Erro 2 | Criar PDF profissional para Protocolo | Média |
| 3 | Erro 1 | Animar barras e melhorar visual da Aderência | Média |

### Justificativa da Ordem
1. **Erro 3 primeiro:** É a correção mais rápida e simples — apenas remoção de código
2. **Erro 2 segundo:** Depende da lógica de PDF que já existe no projeto — seguir padrão
3. **Erro 1 terceiro:** Envolve ajustes de CSS/animações que requerem testes visuais

---

## Arquivos que NÃO serão tocados

- `src/lib/pdf-export-service.tsx` — Será **modificado** apenas para adicionar `exportProtocolToPDF`
- `src/components/pdf/BriefingSpinPDF.tsx` — Sem alteração
- `src/components/pdf/PerformanceAnalysisPDF.tsx` — Sem alteração
- `src/components/pdf/PDFComponents.tsx` — Sem alteração
- Nenhuma rota, tipo, ou serviço existente será modificado
