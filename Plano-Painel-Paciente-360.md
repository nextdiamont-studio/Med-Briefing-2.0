# Plano — Painel Completo do Paciente (Prontuário 360 no CRM)

> **Status:** Draft, pendente de aprovação.
> **Data:** 2026-05-18
> **Escopo:** Transformar a ficha lateral do paciente (drawer) em um **prontuário comercial completo** dentro do CRM. Cada relatório vinculado deve poder ser visualizado em tela cheia, com todo o seu conteúdo (não só resumo), reaproveitando os viewers que já existem no projeto (`BriefingSpinViewer`, `PerformanceLostSaleViewer`, `PatientProfileViewer`, `SecretaryReportViewer`, `ProtocolViewer`).
> **Não cobre:** persistência em banco. Tudo continua mock/local até aprovação.

---

## Sumário

1. [Conceito](#1-conceito)
2. [Arquitetura de navegação](#2-arquitetura-de-navegação)
3. [Layout do painel `/pacientes/:id`](#3-layout-do-painel-pacientesid)
4. [Seções (tabs) do painel](#4-seções-tabs-do-painel)
5. [Viewers reutilizados — mapeamento técnico](#5-viewers-reutilizados--mapeamento-técnico)
6. [Mock data necessário para visualização completa](#6-mock-data-necessário-para-visualização-completa)
7. [Drawer vs Painel — quando usar cada um](#7-drawer-vs-painel--quando-usar-cada-um)
8. [Funcionalidades complementares do painel](#8-funcionalidades-complementares-do-painel)
9. [Roteiro de implementação](#9-roteiro-de-implementação)
10. [Decisões pendentes](#10-decisões-pendentes)

---

## 1. Conceito

Hoje o drawer lateral mostra apenas **um resumo** dos relatórios (3-4 badges + sumário curto). Para virar um CRM-prontuário de verdade, cada paciente precisa de um **espaço próprio** onde:

- O médico abre **e lê o relatório inteiro** (todas as fases SPIN, todo o DISC, o plano de cuidados, a transcrição, os scores detalhados).
- Vê **tudo num só lugar** — timeline de procedimentos, histórico financeiro, relacionamento, e os relatórios em si — sem precisar voltar para Análises/Mapeamento.
- Pode **navegar entre os relatórios** do mesmo paciente sem perder contexto.
- Pode **imprimir/exportar** o painel inteiro como PDF para entregar ao paciente ou ao plano de saúde.

**Em uma frase:** "O paciente é o centro; tudo que existe sobre ele orbita aqui."

---

## 2. Arquitetura de navegação

```
/pacientes                                  ← lista (já existe)
    │
    ├── [click no card]
    │     └─→ Drawer lateral (já existe)         ← visão rápida (Visão 360 + 4 abas)
    │           │
    │           └─→ Botão "Abrir painel completo →"
    │                 │
    └────────────────▼
/pacientes/:id                              ← painel completo (NOVO)
    │
    ├── /pacientes/:id                      ← Visão geral
    ├── /pacientes/:id/mapeamento           ← Mapeamento DISC vinculado
    ├── /pacientes/:id/spin                 ← Briefings SPIN vinculados
    ├── /pacientes/:id/performance          ← Análises de Performance
    ├── /pacientes/:id/protocolo            ← Protocolos
    ├── /pacientes/:id/secretaria           ← Relatórios da secretária
    ├── /pacientes/:id/procedimentos        ← Histórico de procedimentos
    ├── /pacientes/:id/financeiro           ← Movimentações financeiras
    └── /pacientes/:id/relacionamento       ← Datas importantes
```

**Princípio de roteamento:** sub-rotas dentro de `/pacientes/:id` para que cada seção tenha URL própria (compartilhável, voltar do browser funciona, painel pode ser linkado direto numa conversa).

**Layout React:** uma rota pai `PainelPacientePage` renderiza header + tabs + `<Outlet />`. Cada sub-rota é um sub-componente.

---

## 3. Layout do painel `/pacientes/:id`

### 3.1 Visão geral em ASCII

```
┌───────────────────────────────────────────────────────────────────────────────┐
│ ← Voltar para Pacientes                                       [Imprimir] [⋯]  │
├───────────────────────────────────────────────────────────────────────────────┤
│  ╔═══════════════════════════════════════════════════════════════════════╗   │
│  ║  [AV grande]  Maria Silva Oliveira                                     ║   │
│  ║               45 anos · Cardiologia · paciente desde ago/2023          ║   │
│  ║                                                                         ║   │
│  ║  📞 (11) 98765-4321   ✉ maria.silva@gmail.com   🎂 14/mar              ║   │
│  ║                                                                         ║   │
│  ║  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐               ║   │
│  ║  │ DISC:I │ │R$ 4500 │ │ 4 proc │ │3 relat │ │ 3 datas│               ║   │
│  ║  │ Influ. │ │  LTV   │ │  feitos│ │vincul. │ │importantes│            ║   │
│  ║  └────────┘ └────────┘ └────────┘ └────────┘ └────────┘               ║   │
│  ╚═══════════════════════════════════════════════════════════════════════╝   │
│                                                                                │
│  [Visão Geral] [Mapeamento] [SPIN] [Performance] [Protocolo] [Procedi-       │
│   mentos] [Financeiro] [Secretária] [Relacionamento]                          │
│  ─────────────────────────────────────────────────────────────────────       │
│                                                                                │
│  ┌──────────────────────────── CONTEÚDO DA TAB ATIVA ────────────────────┐   │
│  │                                                                         │   │
│  │   (varia por seção — ver §4)                                           │   │
│  │                                                                         │   │
│  └────────────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Header consolidado (sticky)

- **Avatar** 80px gradiente cyan + iniciais (ou foto)
- **Nome** 24-28px bold + chip de especialidade
- **Contatos** linha discreta com ícones
- **Anel de KPIs** — 5 cards `glass` pequenos sempre visíveis:
  1. Perfil DISC (do último mapeamento vinculado) — colorido por tipo
  2. LTV total — verde
  3. # procedimentos
  4. # relatórios vinculados
  5. # datas importantes
- **Ações** topo-direita: voltar, imprimir/PDF, menu (editar, arquivar)

### 3.3 Tabs horizontais

- Sticky abaixo do header.
- Cada tab mostra badge com contagem (ex: `Performance (2)`).
- Tabs **sem relatórios vinculados** aparecem em cinza claro — clicar leva ao estado vazio com CTA "+ Vincular agora".

---

## 4. Seções (tabs) do painel

### 4.1 Visão Geral

Página de abertura. Mostra:

```
┌──────────────────────────────────────────────────────────────┐
│  ÚLTIMOS ACONTECIMENTOS                                       │
│  ──────────────────────────────────                           │
│  • 12/05  Consulta cardiológica realizada · R$ 350           │
│  • 12/05  Briefing SPIN gerado                                │
│  • 08/05  Análise de Performance: Venda Realizada · 8.5/10   │
│  • 28/04  Mapeamento DISC atualizado                          │
│  • 14/02  Cateterismo realizado · R$ 8.500                    │
│                                                                │
│  RELATÓRIOS VINCULADOS (3)                          [+ Vincular]│
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  📊 Mapeamento DISC (28/04)        [Abrir →]            │ │
│  │  🧠 Briefing SPIN (12/05)          [Abrir →]            │ │
│  │  📈 Performance Analysis (12/05)   [Abrir →]            │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                                │
│  HISTÓRICO DE PROCEDIMENTOS (4)                  [+ Adicionar] │
│  ──────────────────────────────────                           │
│  Timeline cronológica (mesma da Visão 360 atual)              │
│                                                                │
│  RESUMO FINANCEIRO                                             │
│  ┌──────────┬──────────┬──────────┐                          │
│  │ LTV 4500 │ 8 pagto. │ 0 pend.  │                          │
│  └──────────┴──────────┴──────────┘                          │
│                                                                │
│  PRÓXIMOS COMPROMISSOS / DATAS                                 │
│  ──────────────────────────────────                           │
│  • 14/07 Aniversário                                           │
│  • 14/02/27 1 ano de stent                                    │
└──────────────────────────────────────────────────────────────┘
```

### 4.2 Mapeamento

- Lista todos os mapeamentos DISC vinculados (em ordem cronológica).
- **Mapeamento ativo destacado** (o mais recente).
- Clica → expande o `<PatientProfileViewer />` (componente já existe em `src/components/patient-profile-mapping/PatientProfileViewer.tsx`).
- Mostra todas as 4 dimensões (D/I/S/C) com gráficos de radar/barras.
- Inclui aderência ao perfil se houver (`<ProfileAdherenceViewer />`).

### 4.3 SPIN

- Lista briefings SPIN vinculados.
- Clica → expande `<BriefingSpinViewer />`.
- Conteúdo completo: Resumo Executivo + Medos + Análise de Perfil + as 4 fases (Situação, Problema, Implicação, Necessidade).

### 4.4 Performance

- Lista análises de performance.
- Clica → expande `<PerformanceLostSaleViewer />`.
- Mostra: Executive Summary, Behavioral Analysis, Domínio da Perda, Critical Observations, Stage Analysis, Script Correction.

### 4.5 Protocolo

- Lista protocolos.
- Clica → expande `<ProtocolViewer />`.
- Editável inline (médico pode atualizar o protocolo direto na ficha do paciente).
- **Protocolo ativo** destacado no topo.

### 4.6 Secretária

- Lista relatórios da secretária.
- Clica → expande `<SecretaryReportViewer />`.
- Útil para acompanhar histórico de contato pré-consulta.

### 4.7 Procedimentos

Já existe (Visão 360 atual). Move para uma aba própria com:
- Timeline cronológica em coluna única
- Filtros: por tipo, por período, com/sem insumos
- Estatística no topo: total gasto, n° procedimentos, ticket médio
- Botão "+ Adicionar"

### 4.8 Financeiro

Já existe (aba Financeiro atual). Expande para:
- KPIs (LTV, # pagamentos, pendente)
- Gráfico **pagamentos por mês** (linha) — específico do paciente
- Tabela completa de transações vinculadas
- Botão "+ Lançar pagamento" pré-preenche com `patient_id`

### 4.9 Relacionamento

Datas importantes específicas do paciente.
- Aniversário, retornos, marcos pessoais.
- Reutiliza componente `PatientDetailDrawer` do módulo Relacionamento.

---

## 5. Viewers reutilizados — mapeamento técnico

| Tab | Viewer existente | Localização | Adaptação necessária |
|-----|------------------|-------------|---------------------|
| Mapeamento | `PatientProfileViewer` | `src/components/patient-profile-mapping/` | Receber `mappingData` por prop em vez de buscar por ID |
| SPIN | `BriefingSpinViewer` | `src/components/briefing-spin/` | Idem |
| Performance | `PerformanceLostSaleViewer` | `src/components/performance-analysis/` | Idem |
| Protocolo | `ProtocolViewer` | `src/components/protocol/` | Verificar se já aceita `data` por prop |
| Secretária | `SecretaryReportViewer` | `src/components/secretary-report/` | Idem |

**Estratégia:** wrappers finos `<ReportSectionMapeamento />`, `<ReportSectionSPIN />` etc, que recebem o relatório vinculado, extraem o `analysis_data` mock, e renderizam o viewer correspondente.

**Em modo mock:** os viewers podem precisar de dados estruturados completos (não só o `summary` curto que existe no `MOCK_REPORTS` atual). Veja §6.

---

## 6. Mock data necessário para visualização completa

Hoje cada `MockReport` tem apenas:
```ts
{ id, type, title, summary, keyData }
```

Para os viewers funcionarem, precisamos adicionar um campo `analysisData` com o payload completo (no formato que cada viewer espera). Exemplo para Mapeamento DISC:

```ts
{
  id: 'r1',
  type: 'patient_profile_mapping',
  title: 'Mapeamento DISC — Maria Silva',
  summary: 'Perfil predominante: Influente (I)...',
  keyData: { ... },
  analysisData: {
    perfilComportamental: 'Influente',
    confidenceScore: 87,
    dimensions: { D: 22, I: 38, S: 24, C: 16 },
    forcas: [...],
    desafios: [...],
    estiloComunicacao: '...',
    motivadores: [...],
    objecoes: [...],
    estrategiasVenda: [...],
    // ... estrutura completa que o PatientProfileViewer consome
  }
}
```

**Trabalho de mock:**
- 3-4 mapeamentos DISC completos (com dimensões, forças, objeções, estratégias)
- 2-3 briefings SPIN completos (4 fases × campos por fase)
- 2 análises de performance completas (todas as seções: stages, behavioral, domínio da perda)
- 2 protocolos completos (com plano de cuidado estruturado)
- 1-2 relatórios de secretária completos

Estimativa: **~600-900 linhas de mock data realista**, mantendo `gestao.ts` como single source. Posso quebrar em `gestao-reports.ts` para legibilidade.

---

## 7. Drawer vs Painel — quando usar cada um

Decisão: **manter os dois**, com papéis distintos.

| Caso de uso | Onde abre | Por quê |
|-------------|-----------|---------|
| Conferir rápido se paciente tem protocolo, LTV, próximas datas | Drawer | Não precisa sair da lista, decisão em 5s |
| Vincular um novo relatório | Drawer (modal) | Ação rápida, não exige imersão |
| Ler o briefing SPIN inteiro de uma consulta | **Painel** | Conteúdo longo, precisa de tela |
| Comparar 2 mapeamentos DISC do mesmo paciente (evolução) | **Painel** | Necessita lado-a-lado ou navegação livre |
| Apresentar prontuário ao próprio paciente | **Painel** + imprimir | Visual completo + PDF |
| Pesquisar pacientes e dar overview | Drawer | Eficiente para batches |

**Trigger:** drawer tem botão `[Abrir painel completo →]` que navega para `/pacientes/:id`.

---

## 8. Funcionalidades complementares do painel

### 8.1 Imprimir / Exportar PDF
- Botão `Imprimir` no header.
- `@react-pdf/renderer` já está no projeto (dependência usada para PDFs de análise).
- Gera PDF do **painel inteiro** (todas as seções com relatórios) ou só de uma aba específica.
- Útil para entregar ao paciente, plano de saúde, perícia.

### 8.2 Modo apresentação
- Botão `Apresentar` esconde sidebar e tabs, mostra só o conteúdo da aba ativa em fullscreen.
- Útil quando o médico mostra o relatório DISC ao paciente na consulta.

### 8.3 Linha do tempo unificada
- Aba "Visão Geral" tem uma **timeline cronológica** que mistura:
  - Procedimentos
  - Relatórios gerados
  - Pagamentos
  - Datas importantes vencidas
- Visual: linha vertical com ícones coloridos por tipo de evento.

### 8.4 Comparação temporal (futuro)
- Quando o paciente tem ≥2 mapeamentos DISC, mostrar gráfico de **evolução** entre eles.
- Idem para Performance Analyses (evolução do score do médico nesse paciente ao longo do tempo).

### 8.5 Edição inline
- Algumas seções permitem edição direta:
  - Protocolo (reutiliza `ProtocolEditor` já existente)
  - Procedimentos (modal de edição)
  - Observações gerais do paciente
- Outras são **somente leitura** (mapeamento, SPIN, performance — geradas por IA, não editáveis manualmente).

### 8.6 Comentários do médico
- Cada relatório vinculado pode ter um campo "anotação do médico" — observação livre que o profissional escreve sobre aquele relatório (ex: "concordo, mas preciso ajustar abordagem em retornos").
- Mock: array de comentários por `reportId`.

---

## 9. Roteiro de implementação

### Fase A — Estrutura base (3-4h)
- [ ] Criar rota `/pacientes/:id` em `App.tsx` com sub-rotas (`Outlet`)
- [ ] Página `PainelPacientePage.tsx` com header consolidado + tabs sticky
- [ ] Cada sub-página como componente próprio (`PainelVisaoGeral`, `PainelMapeamento`, etc.) — começam vazios
- [ ] Drawer ganha botão `Abrir painel completo →` que faz `navigate('/pacientes/' + id)`
- [ ] Voltar do painel preserva o estado da lista

### Fase B — Visão Geral (2-3h)
- [ ] Cards de KPI no header (DISC, LTV, # proc, # relat, # datas)
- [ ] Lista de "Últimos acontecimentos" (timeline unificada cronológica)
- [ ] Lista compacta de relatórios vinculados (cards expansíveis OU links para tabs)
- [ ] Timeline de procedimentos (move do drawer atual)
- [ ] Resumo financeiro
- [ ] Próximas datas

### Fase C — Mock data full para viewers (3-4h)
- [ ] Expandir `MOCK_REPORTS` adicionando `analysisData` completo
- [ ] Quebrar em `gestao-reports.ts` para não inflar `gestao.ts`
- [ ] Cobrir 3-4 mapeamentos, 2-3 SPIN, 2 performance, 2 protocolos, 2 secretária
- [ ] Garantir que os formatos batem com o que cada viewer espera (ler `types.ts` de cada módulo)

### Fase D — Integração dos viewers (4-6h)
Uma sub-fase por aba:
- [ ] **Mapeamento:** `PatientProfileViewer` + `ProfileAdherenceViewer`
- [ ] **SPIN:** `BriefingSpinViewer`
- [ ] **Performance:** `PerformanceLostSaleViewer`
- [ ] **Protocolo:** `ProtocolViewer` (com botão editar inline)
- [ ] **Secretária:** `SecretaryReportViewer`
- [ ] Lidar com casos: relatório vinculado mas `analysisData` ausente (estado de fallback)

### Fase E — Procedimentos, Financeiro, Relacionamento (2-3h)
- [ ] Mover timeline de procedimentos da Visão 360 para aba própria + filtros
- [ ] Aba Financeiro com gráfico por paciente + tabela
- [ ] Aba Relacionamento com datas + reutilização de `PatientDetailDrawer`

### Fase F — Exportar PDF (3-4h)
- [ ] Componente `<PainelPacientePDF />` usando `@react-pdf/renderer`
- [ ] Botão "Imprimir" gera PDF do painel inteiro
- [ ] Opção "Exportar apenas aba ativa"

### Fase G — Polish (2-3h)
- [ ] Glass + lift em todos os cards das tabs
- [ ] Estados vazios bonitos
- [ ] Loading states (caso viewer espere dados async no futuro)
- [ ] Responsividade — em mobile tabs viram dropdown
- [ ] Atalhos de teclado: `←/→` navega entre tabs, `P` abre print

**Total estimado:** 19-27h de implementação efetiva.

---

## 10. Decisões pendentes

Antes de eu codar, preciso de input em:

1. **Comportamento do drawer:** mantém com Visão 360 resumida? Ou drawer vira apenas atalho mínimo (com botão grande "Abrir painel")?
2. **Visualização múltipla:** se o paciente tem 3 mapeamentos DISC, mostro o mais recente expandido + lista colapsada dos antigos? Ou todos colapsados e médico clica para abrir?
3. **Edição:**
   - Mapeamento DISC e Performance — somente leitura (geradas por IA), de acordo?
   - Protocolo — editável inline, de acordo?
   - Procedimentos — editáveis, de acordo?
4. **PDF:** prioridade alta (Fase F) ou pode ficar para v2?
5. **Aba "Secretária":** vale a pena ter aba dedicada ou junto em "Visão Geral"? (depende de quanto vocês usam esse relatório)
6. **Persistência de comentários do médico** (§8.6) — entra agora ou v2?

---

## Anexo A — Wireframe da aba Mapeamento (exemplo de conteúdo)

```
┌─────────────────────────────────────────────────────────────────┐
│  MAPEAMENTOS DE PERFIL (2)                       [+ Vincular]   │
│  ─────────────────────────────────────────                      │
│  📅 28/04/2026 · ATIVO ◀── card destacado, viewer expandido     │
│  📅 15/01/2026 · histórico (colapsado, expande ao clicar)       │
│                                                                  │
│  ┌─── MAPEAMENTO ATIVO ── 28/04/2026 ────────────────────────┐ │
│  │                                                              │ │
│  │    PERFIL DOMINANTE: INFLUENTE (I)                          │ │
│  │    Confiança: 87% · Estilo: Relacional                      │ │
│  │                                                              │ │
│  │    [Gráfico Radar 4 dimensões]                              │ │
│  │         D ──── 22                                            │ │
│  │         I ────────── 38                                      │ │
│  │         S ───── 24                                           │ │
│  │         C ─── 16                                             │ │
│  │                                                              │ │
│  │    🟢 FORÇAS                                                 │ │
│  │       • Comunicativa e envolvente                            │ │
│  │       • Otimista sobre o tratamento                          │ │
│  │       • Cria vínculo rapidamente                             │ │
│  │                                                              │ │
│  │    🟡 DESAFIOS                                               │ │
│  │       • Pode subestimar riscos                               │ │
│  │       • Decisões impulsivas                                  │ │
│  │                                                              │ │
│  │    💬 ESTILO DE COMUNICAÇÃO                                  │ │
│  │       Prefere conversa, histórias, exemplos concretos.       │ │
│  │       Evite jargão técnico e gráficos densos.                │ │
│  │                                                              │ │
│  │    🎯 ESTRATÉGIAS DE VENDA                                   │ │
│  │       1. Use depoimentos de outros pacientes                 │ │
│  │       2. Foque no resultado emocional                        │ │
│  │       3. Garanta acompanhamento próximo pós-procedimento     │ │
│  │                                                              │ │
│  │    [Editar]  [Exportar PDF]  [Ver aderência →]              │ │
│  └──────────────────────────────────────────────────────────────┘ │
│                                                                    │
│  ▼ 15/01/2026 (histórico)                                          │
└──────────────────────────────────────────────────────────────────┘
```

Visualmente: o "card ATIVO" tem borda cyan + glass mais forte + altura completa expandida; histórico aparece em cards menores, colapsados, com glass mais sutil.

---

*Fim do plano. Aguardando aprovação para iniciar Fase A.*
