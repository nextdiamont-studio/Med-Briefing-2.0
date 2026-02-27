# Plano de Implementação: Relatório para Secretária

## Visão Geral

O **Relatório para Secretária** é um novo tipo de relatório focado em **fechamento rápido de vendas**. Diferente dos relatórios existentes (Briefing SPIN para pré-consulta e Análise de Performance para pós-consulta), este relatório é um resumo estratégico e conciso para a secretária utilizar no momento do fechamento comercial.

---

## Estrutura do Relatório

### Seções Principais

| Seção | Descrição |
|-------|-----------|
| **Cabeçalho** | Nome do paciente, protocolo recomendado e valor |
| **Dor Principal** | Maior dor emocional + impacto na vida |
| **Desejo/Sonho** | Visualização do resultado ideal + motivação |
| **Objeções Identificadas** | Principal preocupação + objeções secundárias com contra-argumentos |
| **Perfil do Paciente** | Tipo DISC, tomador de decisão, nível de urgência |
| **Estratégia de Fechamento** | O que foi aceito, condição especial, urgência |

---

## Arquivos a Criar/Modificar

### 1. Tipos TypeScript
**Arquivo:** `src/lib/secretary-report-types.ts` (novo)

```typescript
export interface SecretaryReport {
  // Cabeçalho
  pacienteNome: string
  protocolo: string
  valor: string

  // Dor Principal
  dorPrincipal: {
    oQueMaisIncomoda: string
    impactoEmocional: string
  }

  // Desejo/Sonho
  desejoSonho: {
    oQueElaQuer: string
    motivacao: string
  }

  // Objeções
  objecoes: {
    principalPreocupacao: {
      tipo: string
      descricao: string
      comoContornar: string
    }
    objecoesSecundarias: Array<{
      objecao: string
      argumento: string
    }>
  }

  // Perfil do Paciente
  perfilPaciente: {
    tipo: 'Analítica' | 'Emocional' | 'Dominante' | 'Estável'
    tomadorDecisao: 'Ela mesma' | 'Marido' | 'Família' | 'Outro'
    urgencia: 'Alta' | 'Média' | 'Baixa'
    motivoUrgencia?: string // Se alta, qual evento próximo
  }

  // Estratégia de Fechamento
  estrategiaFechamento: {
    oQueFoiAceito: string[]
    condicaoEspecial: {
      valorCheio: string
      valorDesconto: string
      detalhes: string // Ex: "Consulta já abatida | Válido apenas HOJE"
    }
    urgenciaFechamento: string
  }
}
```

---

### 2. Serviço de Geração
**Arquivo:** `src/lib/secretary-report-service.ts` (novo)

**Responsabilidades:**
- Gerar o relatório via Gemini API
- Receber: transcrição da consulta, nome do paciente, protocolo sugerido, valor
- Aplicar correção de JSON (reutilizar padrão existente)
- Sanitizar placeholders

**Prompt de IA deve:**
- Extrair a dor principal e impacto emocional
- Identificar desejo/sonho do paciente
- Mapear objeções levantadas durante a consulta
- Classificar perfil DISC do paciente
- Identificar quem toma a decisão
- Avaliar nível de urgência
- Compilar estratégia de fechamento baseada no que foi acordado

---

### 3. Componente Viewer
**Arquivo:** `src/components/secretary-report/SecretaryReportViewer.tsx` (novo)

**Estrutura de Componentes:**
```
SecretaryReportViewer/
├── SecretaryReportHeader.tsx      # Nome, protocolo, valor
├── SecretaryReportDorPrincipal.tsx # Dor + impacto
├── SecretaryReportDesejo.tsx       # Desejo + motivação
├── SecretaryReportObjecoes.tsx     # Objeções com argumentos
├── SecretaryReportPerfil.tsx       # Perfil, tomador, urgência
├── SecretaryReportFechamento.tsx   # Estratégia de fechamento
└── index.ts                        # Exports
```

**Features do Viewer:**
- Layout limpo e **otimizado para impressão rápida**
- Checkboxes visuais para perfil (como no template original)
- Destaque visual para condição especial
- Botão de impressão rápida (1 página)
- Exportação PDF

---

### 4. Integração no Modal de Upload
**Arquivo:** `src/components/analysis/AnalysisUploadModal.tsx` (modificar)

**Modificações:**
1. Adicionar novo tipo de análise: `'secretary-report'`
2. Adicionar opção no seletor de tipo de relatório
3. Campos específicos para este relatório:
   - Protocolo recomendado (input text)
   - Valor do protocolo (input numérico)
4. Chamar `generateSecretaryReport()` quando selecionado

---

### 5. Armazenamento
**Arquivo:** `src/lib/saved-analyses-service.ts` (modificar)

**Modificações:**
- Adicionar tipo `'secretary-report'` ao enum de tipos
- Garantir que `saveAnalysis()` aceite o novo formato

---

### 6. Página de Listagem
**Arquivo:** `src/pages/SavedAnalysesPage.tsx` (modificar)

**Modificações:**
- Adicionar filtro para tipo `'secretary-report'`
- Renderizar com `SecretaryReportViewer` quando tipo for secretary-report

---

## Ordem de Implementação

### Fase 1: Estrutura Base
1. Criar tipos TypeScript (`secretary-report-types.ts`)
2. Criar serviço de geração (`secretary-report-service.ts`)
3. Testar geração isoladamente

### Fase 2: Interface Visual
4. Criar componente `SecretaryReportViewer` principal
5. Criar sub-componentes de cada seção
6. Implementar exportação PDF

### Fase 3: Integração
7. Modificar `AnalysisUploadModal` para incluir opção
8. Modificar serviço de salvamento para novo tipo
9. Modificar página de listagem para exibir

### Fase 4: Polish
10. Otimizar layout para impressão (1 página A4)
11. Testar fluxo completo
12. Ajustar prompt de IA conforme necessário

---

## Prompt de IA (Rascunho)

```
Você é um especialista em vendas consultivas médicas. Analise a transcrição da consulta e gere um RELATÓRIO PARA SECRETÁRIA focado em fechamento rápido.

DADOS DA CONSULTA:
- Paciente: {nome}
- Protocolo Recomendado: {protocolo}
- Valor: R$ {valor}

TRANSCRIÇÃO:
{transcricao}

GERE UM JSON com a seguinte estrutura:
{
  "pacienteNome": "Nome do paciente",
  "protocolo": "Nome do protocolo",
  "valor": "R$ X.XXX,XX",

  "dorPrincipal": {
    "oQueMaisIncomoda": "Frase curta e direta da maior dor emocional",
    "impactoEmocional": "Como isso afeta a vida dela - máximo 1 linha"
  },

  "desejoSonho": {
    "oQueElaQuer": "Visualização do resultado ideal",
    "motivacao": "Evento, situação ou objetivo específico"
  },

  "objecoes": {
    "principalPreocupacao": {
      "tipo": "Preço/Tempo/Medo/Outro",
      "descricao": "Descrição breve",
      "comoContornar": "Mini-narrativa/argumento pronto para a secretária usar"
    },
    "objecoesSecundarias": [
      {"objecao": "Objeção 2", "argumento": "Argumento rápido"},
      {"objecao": "Objeção 3", "argumento": "Argumento rápido"}
    ]
  },

  "perfilPaciente": {
    "tipo": "Analítica|Emocional|Dominante|Estável",
    "tomadorDecisao": "Ela mesma|Marido|Família",
    "urgencia": "Alta|Média|Baixa",
    "motivoUrgencia": "Se alta, qual evento próximo"
  },

  "estrategiaFechamento": {
    "oQueFoiAceito": [
      "Concordou com protocolo completo",
      "Entendeu necessidade de X etapas"
    ],
    "condicaoEspecial": {
      "valorCheio": "R$ X.XXX",
      "valorDesconto": "R$ X.XXX",
      "detalhes": "Consulta já abatida | Válido apenas HOJE"
    },
    "urgenciaFechamento": "Motivo específico para fechar hoje"
  }
}

INSTRUÇÕES:
1. Extraia informações REAIS da transcrição - não invente
2. Se alguma informação não estiver disponível, use "Não identificado na consulta"
3. Foque em linguagem de VENDA - frases prontas para a secretária usar
4. Argumentos de objeção devem ser persuasivos mas éticos
5. A estratégia de fechamento deve refletir o que realmente foi discutido
```

---

## Considerações de UX

1. **Foco em Impressão**: O relatório deve caber em 1 página A4
2. **Leitura Rápida**: Secretária precisa absorver info em segundos
3. **Argumentos Prontos**: Frases que ela pode usar diretamente
4. **Checkboxes**: Visual rápido para perfil do paciente
5. **Destaque**: Condição especial deve saltar aos olhos

---

## Dependências

- Reutilizar `jsonrepair` para correção de JSON
- Reutilizar padrões de `briefing-spin-service.ts`
- Reutilizar `pdf-export-service.tsx` para exportação
- Reutilizar `ai-service.ts` para rate limiting

---

## Estimativa de Arquivos

| Ação | Arquivo |
|------|---------|
| CRIAR | `src/lib/secretary-report-types.ts` |
| CRIAR | `src/lib/secretary-report-service.ts` |
| CRIAR | `src/components/secretary-report/SecretaryReportViewer.tsx` |
| CRIAR | `src/components/secretary-report/SecretaryReportHeader.tsx` |
| CRIAR | `src/components/secretary-report/SecretaryReportDorPrincipal.tsx` |
| CRIAR | `src/components/secretary-report/SecretaryReportDesejo.tsx` |
| CRIAR | `src/components/secretary-report/SecretaryReportObjecoes.tsx` |
| CRIAR | `src/components/secretary-report/SecretaryReportPerfil.tsx` |
| CRIAR | `src/components/secretary-report/SecretaryReportFechamento.tsx` |
| MODIFICAR | `src/components/analysis/AnalysisUploadModal.tsx` |
| MODIFICAR | `src/lib/saved-analyses-service.ts` |
| MODIFICAR | `src/pages/SavedAnalysesPage.tsx` |
