# Plano — Seção **Gestão** (CRM + Financeiro) + Liquid Glass

> **Status:** Draft, pendente de aprovação. Sem commits, sem alterações em código de produção.
> **Data:** 2026-05-18
> **Escopo:** Reorganizar Sidebar criando nova seção `GESTÃO`, integrando Relacionamento + Protocolo + Cadastro + um novo módulo Financeiro completo. Em paralelo, aplicar identidade visual Liquid Glass (Apple) em toda a aplicação, com efeito de "mockup flutuante" ao clicar em elementos.
> **Arquitetura existente respeitada:** Pabau cyan (`#1AB4D7`), Supabase + RLS, React + Vite + Tailwind, layout atual do `Sidebar.tsx`.

---

## Sumário

1. [Visão geral da reorganização](#1-visão-geral-da-reorganização)
2. [Nova Sidebar — seções CLÍNICA e GESTÃO](#2-nova-sidebar--seções-clínica-e-gestão)
3. [Módulo Financeiro — escopo completo](#3-módulo-financeiro--escopo-completo)
4. [Telas e wireframes (Designers)](#4-telas-e-wireframes-designers)
5. [Modelo de dados (Supabase / PostgreSQL)](#5-modelo-de-dados-supabase--postgresql)
6. [Liquid Glass — sistema visual global](#6-liquid-glass--sistema-visual-global)
7. [Efeito "Mockup Flutuante" ao clicar](#7-efeito-mockup-flutuante-ao-clicar)
8. [Integração com Relacionamento e Protocolo](#8-integração-com-relacionamento-e-protocolo)
9. [Roteiro de implementação (fases)](#9-roteiro-de-implementação-fases)
10. [Riscos, limites e fora-de-escopo](#10-riscos-limites-e-fora-de-escopo)

---

## 1. Visão geral da reorganização

Hoje a Sidebar tem **uma única seção CLÍNICA** com 7 itens:

```
CLÍNICA
├── Dashboard
├── Mapeamento de Perfil
├── Análises
├── Gravações
├── Protocolo
├── Relacionamento
└── Scripts
```

A proposta é **dividir em duas seções** com headers visuais, mantendo a CLÍNICA focada em ferramentas de atendimento/análise e criando GESTÃO para o lado administrativo/comercial:

```
CLÍNICA           (consultório → atendimento → análise)
├── Dashboard
├── Mapeamento de Perfil
├── Análises
├── Gravações
└── Scripts

GESTÃO            (CRM + financeiro + relacionamento)
├── Pacientes (CRM)        ← novo hub central
├── Relacionamento         ← movido
├── Protocolo              ← movido
├── Financeiro             ← novo módulo
└── Insumos & Estoque      ← novo (sub-rota do Financeiro)
```

**Princípios da separação:**
- **CLÍNICA** = tudo que envolve o paciente em consulta (gravar, analisar, mapear perfil, gerar script).
- **GESTÃO** = tudo que envolve o paciente fora da consulta (cadastro, follow-up, financeiro, protocolo de cuidados, custos).
- O **Cadastro de Paciente** vira o ponto de entrada único — Relacionamento, Protocolo, Financeiro e Insumos consomem essa mesma entidade.

---

## 2. Nova Sidebar — seções CLÍNICA e GESTÃO

### 2.1 Design da Sidebar (ASCII)

```
┌────────────────────────────────┐
│  [LOGO MED BRIEFING]           │
├────────────────────────────────┤
│                                │
│  CLÍNICA                       │  ← header 10px, font-mono, uppercase, #6B7A7D
│                                │
│  📊  Dashboard                 │
│  🔍  Mapeamento de Perfil      │
│  🧠  Análises                  │
│  🎙️  Gravações                 │
│  📜  Scripts                   │
│                                │
│  ── divisor 1px #E0F7FB ──     │
│                                │
│  GESTÃO                        │  ← header igual ao CLÍNICA
│                                │
│  👥  Pacientes (CRM)           │
│  💗  Relacionamento     [3]    │  ← badge alertas
│  📋  Protocolo                 │
│  💰  Financeiro                │
│  📦  Insumos & Estoque         │
│                                │
├────────────────────────────────┤
│  ⚙️   Configurações            │
│  🔔  Notificações       [5]    │
├────────────────────────────────┤
│  [AVATAR]  Dr. Fulano          │
│            Cardiologia    [↗]  │
└────────────────────────────────┘
```

### 2.2 Estrutura de código proposta (`Sidebar.tsx`)

Substituir o array único `clinicNavigation` por duas listas separadas e renderizá-las com um header reutilizável:

```ts
const clinicNavigation = [
  { name: 'Dashboard',            href: '/dashboard',         icon: BarChart2 },
  { name: 'Mapeamento de Perfil', href: '/mapeamento-perfil', icon: UserSearch },
  { name: 'Análises',             href: '/analises',          icon: Brain },
  { name: 'Gravações',            href: '/gravacoes',         icon: Mic },
  { name: 'Scripts',              href: '/scripts',           icon: ScrollText },
]

const managementNavigation = [
  { name: 'Pacientes (CRM)',  href: '/pacientes',     icon: Users },
  { name: 'Relacionamento',   href: '/relacionamento', icon: Heart, badge: 'alerts' },
  { name: 'Protocolo',        href: '/protocolo',     icon: ClipboardList },
  { name: 'Financeiro',       href: '/financeiro',    icon: DollarSign },
  { name: 'Insumos & Estoque',href: '/insumos',       icon: Package },
]
```

### 2.3 Header de seção

```tsx
<h3 className="px-3.5 pt-4 pb-2 text-[10px] font-mono uppercase tracking-[0.12em] text-[#6B7A7D]">
  Gestão
</h3>
```

---

## 3. Módulo Financeiro — escopo completo

### 3.1 Pilares

| Pilar | O que controla | Origem do dado |
|-------|----------------|----------------|
| **Receitas** | Entradas de clientes (consultas, procedimentos, retornos pagos) | Lançamento manual + integração com cadastro de pacientes |
| **Despesas Operacionais** | Aluguel do consultório, contas (luz, água, internet), salários de secretária/auxiliar | Lançamento manual recorrente |
| **Insumos** | Compra de materiais (seringas, gases, descartáveis, medicamentos) | Lançamento manual + módulo Insumos & Estoque |
| **Equipamentos** | Investimentos pontuais (cadeira, aparelhos, mobília) | Lançamento manual com depreciação opcional |
| **Impostos & Taxas** | Imposto sobre serviço, taxas de máquina de cartão | Lançamento manual ou regra automática (% sobre receita) |
| **Recorrências** | Assinaturas (software, planos, anuidades) | Agenda de recorrência mensal |

### 3.2 Funcionalidades

#### 3.2.1 Lançamento rápido (Quick Add)
- Botão flutuante (FAB) `+ Lançar` visível em todas as telas do Financeiro
- Modal com 2 abas: **Entrada** | **Saída**
- Campos obrigatórios: tipo, categoria, valor, data, descrição
- Campos opcionais: paciente vinculado (busca autocompletada), método de pagamento, comprovante (upload), recorrência

#### 3.2.2 Categorias customizáveis
Cada usuário pode criar/editar/arquivar categorias dentro de buckets pré-definidos:

| Bucket | Categorias default |
|--------|--------------------|
| Receita | Consulta, Procedimento, Retorno, Pacote |
| Custo fixo | Aluguel, Luz, Água, Internet, Salário |
| Insumo | Descartáveis, Medicamentos, Cosméticos, EPIs |
| Equipamento | Móveis, Aparelhos, Tecnologia |
| Imposto | ISS, IR, Taxa Cartão |
| Outros | Marketing, Educação Continuada, Manutenção |

#### 3.2.3 Métodos de pagamento
- Dinheiro, PIX, Cartão Débito, Cartão Crédito (à vista / parcelado N vezes), Boleto, Transferência
- Crédito parcelado gera **N entradas futuras programadas** com data prevista de recebimento

#### 3.2.4 Vinculação com paciente
- Toda receita pode (não obriga) ser amarrada a um paciente do CRM
- A ficha do paciente passa a exibir aba **"Financeiro"** com histórico de pagamentos
- LTV (Life Time Value) calculado automaticamente por paciente

#### 3.2.5 Recorrências
- Despesa pode ser marcada como **recorrente** (mensal, bimestral, anual)
- Sistema cria registros futuros previstos (status: `agendado`) que viram `pago` quando confirmados
- Notificação 3 dias antes do vencimento

#### 3.2.6 Dashboard financeiro
- **Cards superiores (4):** Receita do mês, Despesa do mês, Saldo do mês, Margem (%)
- **Gráfico 1:** Linha — Receita x Despesa nos últimos 12 meses
- **Gráfico 2:** Pizza — Distribuição de despesas por categoria (mês atual)
- **Gráfico 3:** Barras — Top 10 procedimentos por receita (período configurável)
- **Tabela:** Próximos vencimentos (a pagar + a receber) — 30 dias à frente

#### 3.2.7 Relatórios
- Exportação CSV/Excel de qualquer período
- DRE simplificado mensal (Receita Bruta – Custos – Despesas = Resultado)
- Fluxo de caixa diário (saldo acumulado dia a dia)
- Relatório de inadimplência (recebíveis em atraso)
- PDF formatado para contador

#### 3.2.8 Alertas
- Despesa recorrente próxima do vencimento
- Receita prevista não confirmada após X dias do vencimento
- Saldo do mês negativo
- Limite de gasto por categoria estourado (orçamento opcional)

### 3.3 Submódulo Insumos & Estoque

Conectado ao Financeiro mas com identidade própria:

| Funcionalidade | Descrição |
|----------------|-----------|
| Cadastro de insumo | Nome, marca, unidade (cx/un/ml), estoque mínimo, fornecedor |
| Entrada de estoque | Compra → cria despesa automática no Financeiro |
| Saída de estoque | Consumo manual OU vinculado a um procedimento do paciente |
| Alerta de baixo estoque | Quando quantidade ≤ estoque mínimo |
| Histórico de preços | Acompanha variação de preço por fornecedor ao longo do tempo |
| Custo por procedimento | Calcula custo médio de insumos por tipo de procedimento |

---

## 4. Telas e wireframes (Designers)

### 4.1 `/pacientes` — Hub CRM

```
┌──────────────────────────────────────────────────────────────────┐
│  Pacientes                            [+ Novo Paciente]          │
│  Cadastro central · 142 ativos                                    │
├──────────────────────────────────────────────────────────────────┤
│  [🔍 Buscar por nome, telefone, CPF...]   [Filtros ▼] [Export]   │
├──────────────────────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ [AV] Maria Silva           📞 (11) 98765-4321              │ │
│  │      Cardiologia · Última consulta: 12/05/2026             │ │
│  │      💰 R$ 4.500 LTV · 💗 3 datas · 📋 Protocolo ativo     │ │
│  │                                          [Ver ficha →]      │ │
│  ├────────────────────────────────────────────────────────────┤ │
│  │ [AV] João Pereira          📞 (11) 97777-8888              │ │
│  │      Dermatologia · Última consulta: 03/05/2026            │ │
│  │      💰 R$ 1.200 LTV · 💗 1 data · 📋 Sem protocolo        │ │
│  │                                          [Ver ficha →]      │ │
│  └────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

**Ficha do Paciente** (abre em drawer lateral 540px ou rota `/pacientes/:id`):

```
┌─────────────────────────────────────────────────────┐
│  [AV grande]  Maria Silva                    [X]    │
│               45 anos · Cardiologia                  │
├─────────────────────────────────────────────────────┤
│  [Dados] [Relacionamento] [Protocolo] [Financeiro]  │  ← abas
├─────────────────────────────────────────────────────┤
│  ┌── Aba Financeiro ──────────────────────────────┐ │
│  │  LTV total:           R$ 4.500                  │ │
│  │  Pagamentos:          8                          │ │
│  │  Inadimplência:       R$ 0                       │ │
│  │                                                   │ │
│  │  📋 Histórico                                    │ │
│  │  ─────────────────────────────────────────────  │ │
│  │  12/05/2026  Consulta            R$ 350  ✅     │ │
│  │  03/04/2026  Procedimento X    R$ 2.800  ✅     │ │
│  │  15/03/2026  Retorno             R$ 200  ✅     │ │
│  │  ...                                              │ │
│  └───────────────────────────────────────────────── │
└─────────────────────────────────────────────────────┘
```

### 4.2 `/financeiro` — Dashboard

```
┌──────────────────────────────────────────────────────────────────────┐
│  Financeiro                              [Maio/2026 ▼] [+ Lançar]    │
│  Visão geral · Maio de 2026                                           │
├──────────────────────────────────────────────────────────────────────┤
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐                    │
│  │ RECEITA │ │ DESPESA │ │  SALDO  │ │ MARGEM  │                    │
│  │R$ 38.5k │ │R$ 12.2k │ │R$ 26.3k │ │  68%    │                    │
│  │ ↑ 12%   │ │ ↓ 4%    │ │ ↑ 18%   │ │ +3pp    │                    │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘                    │
├──────────────────────────────────────────────────────────────────────┤
│  ┌─────── Receita x Despesa (12m) ──────────────────────────────────┐│
│  │           ╱╲                                                       ││
│  │     ╱╲  ╱  ╲    ╱╲                                                ││
│  │  ──╯  ╲╯    ╲──╯  ╲──                                            ││
│  │ jun jul ago set out nov dez jan fev mar abr mai                  ││
│  └──────────────────────────────────────────────────────────────────┘│
│                                                                       │
│  ┌─── Despesas por categoria ────┐ ┌── Próximos vencimentos ───────┐│
│  │      🟦 Insumos      32%       │ │ 22/05 Aluguel    R$ 3.500 ⏰  ││
│  │      🟪 Aluguel       28%      │ │ 25/05 Internet   R$  220     ││
│  │      🟧 Salários      22%      │ │ 30/05 Pix Maria  R$ 1.200 💚 ││
│  │      🟨 Contas         10%     │ │ 02/06 Software   R$  149     ││
│  │      ⬜ Outros          8%     │ │ ...                            ││
│  └────────────────────────────────┘ └────────────────────────────────┘│
└──────────────────────────────────────────────────────────────────────┘
```

### 4.3 Modal "Lançar Entrada/Saída"

```
┌──────── + Lançar ────────────────────────────┐
│                                               │
│  [● Entrada]  [○ Saída]                       │  ← toggle pill
│                                               │
│  Valor                                        │
│  ┌─────────────────────────────────────────┐ │
│  │ R$  0,00                                │ │
│  └─────────────────────────────────────────┘ │
│                                               │
│  Categoria              Data                  │
│  [Consulta ▼]           [18/05/2026]          │
│                                               │
│  Descrição                                    │
│  [_______________________________________]    │
│                                               │
│  Paciente (opcional)                          │
│  [🔍 Buscar paciente...                  ▼]   │
│                                               │
│  Método de pagamento                          │
│  [○ Dinheiro] [● Pix] [○ Cartão] [○ Boleto]   │
│                                               │
│  [☐ Recorrente]                               │
│  [☐ Anexar comprovante]                       │
│                                               │
│           [Cancelar]  [Salvar Lançamento]     │
└───────────────────────────────────────────────┘
```

### 4.4 `/insumos` — Lista de Insumos & Estoque

```
┌──────────────────────────────────────────────────────────────────┐
│  Insumos & Estoque                         [+ Cadastrar Insumo]  │
│  18 itens · 3 com estoque baixo ⚠                                 │
├──────────────────────────────────────────────────────────────────┤
│  [🔍 Buscar...]   [Filtros ▼]   [Comprar em lote]               │
├──────────────────────────────────────────────────────────────────┤
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ ⚠  Seringa 5ml (descartável)                                │ │
│  │    Estoque: 12 un · Mínimo: 20 un · Custo médio: R$ 0,85   │ │
│  │    Último fornecedor: MedShop · 02/05/2026                 │ │
│  │                          [+ Entrada] [- Saída] [Editar]    │ │
│  ├────────────────────────────────────────────────────────────┤ │
│  │ ✅ Luvas (caixa 100un)                                      │ │
│  │    Estoque: 8 cx · Mínimo: 5 cx · Custo médio: R$ 35,00    │ │
│  │    Último fornecedor: FarmaPlus · 28/04/2026                │ │
│  │                          [+ Entrada] [- Saída] [Editar]    │ │
│  └────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

---

## 5. Modelo de dados (Supabase / PostgreSQL)

Migration nova: `supabase/migrations/20260518000000_gestao_financeiro.sql`

### 5.1 Tabela `patients` (consolidação CRM)

A entidade já existe parcialmente em `relacionamento_patients` — proposta é **renomear/promover** para `patients` (entidade central), mantendo compatibilidade.

```sql
-- A tabela já existe como relacionamento_patients.
-- Estratégia: criar VIEW patients apontando para ela inicialmente,
-- migrar progressivamente os usos para a nova nomenclatura.
CREATE OR REPLACE VIEW public.patients AS
SELECT * FROM public.relacionamento_patients;
```

### 5.2 Tabela `finance_categories`

```sql
CREATE TABLE IF NOT EXISTS public.finance_categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket      TEXT NOT NULL CHECK (bucket IN ('income','fixed','supply','equipment','tax','other')),
  name        TEXT NOT NULL,
  color       TEXT,                   -- hex opcional
  archived_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, bucket, name)
);
```

### 5.3 Tabela `finance_transactions`

```sql
CREATE TABLE IF NOT EXISTS public.finance_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id      UUID REFERENCES public.relacionamento_patients(id) ON DELETE SET NULL,
  category_id     UUID REFERENCES public.finance_categories(id),
  kind            TEXT NOT NULL CHECK (kind IN ('income','expense')),
  amount_cents    BIGINT NOT NULL CHECK (amount_cents >= 0),
  description     TEXT,
  payment_method  TEXT CHECK (payment_method IN ('cash','pix','debit','credit','boleto','transfer')),
  installments    INT DEFAULT 1 CHECK (installments BETWEEN 1 AND 36),
  parent_id       UUID REFERENCES public.finance_transactions(id),  -- para parcelas
  status          TEXT NOT NULL CHECK (status IN ('scheduled','paid','overdue','canceled')) DEFAULT 'paid',
  due_date        DATE NOT NULL,
  paid_at         TIMESTAMPTZ,
  attachment_url  TEXT,
  recurring_rule  JSONB,  -- {freq:'monthly', interval:1, until:'2027-05-01'}
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX ON public.finance_transactions (user_id, due_date DESC);
CREATE INDEX ON public.finance_transactions (user_id, patient_id) WHERE patient_id IS NOT NULL;
CREATE INDEX ON public.finance_transactions (user_id, status, due_date);
```

### 5.4 Tabela `supplies` (Insumos)

```sql
CREATE TABLE IF NOT EXISTS public.supplies (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  brand           TEXT,
  unit            TEXT NOT NULL,             -- 'un','cx','ml','g'
  current_stock   NUMERIC NOT NULL DEFAULT 0,
  min_stock       NUMERIC NOT NULL DEFAULT 0,
  avg_cost_cents  BIGINT,                    -- custo médio
  default_supplier TEXT,
  archived_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT now()
);
```

### 5.5 Tabela `supply_movements`

```sql
CREATE TABLE IF NOT EXISTS public.supply_movements (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  supply_id     UUID NOT NULL REFERENCES public.supplies(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('in','out')),
  quantity      NUMERIC NOT NULL CHECK (quantity > 0),
  unit_cost_cents BIGINT,                    -- só em entradas
  supplier      TEXT,
  patient_id    UUID REFERENCES public.relacionamento_patients(id),
  transaction_id UUID REFERENCES public.finance_transactions(id),  -- se gerou despesa
  occurred_at   TIMESTAMPTZ DEFAULT now(),
  notes         TEXT
);

CREATE INDEX ON public.supply_movements (user_id, supply_id, occurred_at DESC);
```

### 5.6 RLS

Padrão da aplicação: cada tabela só permite ler/escrever onde `user_id = auth.uid()`. Replicar para as 4 tabelas novas.

```sql
ALTER TABLE public.finance_categories  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplies            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supply_movements    ENABLE ROW LEVEL SECURITY;

-- exemplo (replicar com nomes de policy distintos para cada tabela):
CREATE POLICY "owner_all" ON public.finance_transactions
  FOR ALL TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
```

---

## 6. Liquid Glass — sistema visual global

Identidade Apple iOS 26 / macOS Tahoe: superfícies translúcidas com **blur de fundo**, **borda interna luminosa**, **refração suave de cor**, e **highlight especular** que reage à inclinação/hover.

### 6.1 Tokens CSS (adicionar em `src/index.css`)

```css
:root {
  /* Liquid Glass — variáveis base */
  --lg-bg:           rgba(255, 255, 255, 0.55);
  --lg-bg-strong:    rgba(255, 255, 255, 0.72);
  --lg-bg-subtle:    rgba(255, 255, 255, 0.38);
  --lg-border:       rgba(255, 255, 255, 0.65);
  --lg-border-inner: rgba(255, 255, 255, 0.85);
  --lg-blur:         24px;
  --lg-saturate:     180%;
  --lg-shadow:       0 8px 32px rgba(15, 50, 60, 0.12);
  --lg-shadow-lift:  0 24px 64px rgba(15, 50, 60, 0.22);
  --lg-tint-cyan:    rgba(26, 180, 215, 0.08);  /* tint Pabau */
}

@media (prefers-color-scheme: dark) {
  :root {
    --lg-bg:           rgba(20, 28, 32, 0.55);
    --lg-bg-strong:    rgba(20, 28, 32, 0.72);
    --lg-bg-subtle:    rgba(20, 28, 32, 0.38);
    --lg-border:       rgba(255, 255, 255, 0.18);
    --lg-border-inner: rgba(255, 255, 255, 0.28);
    --lg-shadow:       0 8px 32px rgba(0, 0, 0, 0.45);
    --lg-shadow-lift:  0 24px 64px rgba(0, 0, 0, 0.65);
  }
}
```

### 6.2 Classe utilitária `.glass`

```css
.glass {
  background: var(--lg-bg);
  backdrop-filter: blur(var(--lg-blur)) saturate(var(--lg-saturate));
  -webkit-backdrop-filter: blur(var(--lg-blur)) saturate(var(--lg-saturate));
  border: 1px solid var(--lg-border);
  box-shadow:
    var(--lg-shadow),
    inset 0 1px 0 var(--lg-border-inner),     /* highlight superior */
    inset 0 -1px 0 rgba(0, 0, 0, 0.04);       /* sombra inferior interna */
  border-radius: 18px;
  position: relative;
  overflow: hidden;
}

/* Brilho especular animado (camada superior) */
.glass::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(
    135deg,
    rgba(255,255,255,0.45) 0%,
    rgba(255,255,255,0)   42%,
    rgba(255,255,255,0)   60%,
    rgba(255,255,255,0.18) 100%
  );
  pointer-events: none;
  mix-blend-mode: overlay;
}

/* Variantes */
.glass--strong { background: var(--lg-bg-strong); }
.glass--subtle { background: var(--lg-bg-subtle); }
.glass--tint   { background: color-mix(in srgb, var(--lg-bg) 85%, var(--lg-tint-cyan)); }
```

### 6.3 Onde aplicar (mapeamento)

| Componente atual | Antes | Depois |
|------------------|-------|--------|
| `Sidebar.tsx` (aside) | `bg-[#F0F8FA]` sólido | `.glass--subtle` + tint cyan |
| Cards do Dashboard | `bg-white` + `shadow-sm` | `.glass` |
| Modais (`PatientFormModal`, RecordingModal etc.) | `bg-white` | `.glass--strong` |
| Drawer de paciente | `bg-white` | `.glass--strong` |
| Popover de notificações | `bg-white` | `.glass--strong` |
| Botão primário (`#1AB4D7`) | sólido | sólido com **inset highlight** (não vira glass) |
| Inputs | `bg-white border` | `.glass--subtle` (focus: cyan) |

### 6.4 Background da app (importante para o glass funcionar)

Liquid glass exige fundo com cor/imagem por baixo. Sugestão para `<body>` ou container raiz:

```css
body {
  background:
    radial-gradient(at 20% 10%, rgba(26,180,215,0.12), transparent 50%),
    radial-gradient(at 80% 70%, rgba(236,72,153,0.08), transparent 55%),
    linear-gradient(180deg, #F4FAFC 0%, #E8F4F7 100%);
  min-height: 100vh;
}
```

### 6.5 Fallback de browser

`@supports` para navegadores sem `backdrop-filter`:

```css
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  .glass { background: rgba(255,255,255,0.92); }
}
```

### 6.6 Acessibilidade

- Verificar contraste de texto em cima do glass — em alguns tons de fundo o texto cinza claro vira ilegível. Usar **mínimo `#414749`** sobre glass claro.
- Respeitar `prefers-reduced-transparency`:
  ```css
  @media (prefers-reduced-transparency: reduce) {
    .glass { background: rgba(255,255,255,0.96); backdrop-filter: none; }
  }
  ```
- Respeitar `prefers-reduced-motion` para o brilho animado (próximo item).

### 6.7 Brilho que segue o cursor (especular)

Pequeno componente `<GlassSurface>` que captura `mousemove` e atualiza CSS vars `--mx --my`:

```css
.glass--specular::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(
    320px circle at var(--mx, 50%) var(--my, 50%),
    rgba(255,255,255,0.22),
    transparent 60%
  );
  pointer-events: none;
  transition: background 0.08s linear;
}
```

```tsx
function GlassSurface({ children, className = '' }) {
  const ref = useRef<HTMLDivElement>(null)
  return (
    <div
      ref={ref}
      className={`glass glass--specular ${className}`}
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect()
        ref.current!.style.setProperty('--mx', `${e.clientX - r.left}px`)
        ref.current!.style.setProperty('--my', `${e.clientY - r.top}px`)
      }}
    >
      {children}
    </div>
  )
}
```

---

## 7. Efeito "Mockup Flutuante" ao clicar

> Quando o usuário clica num card (paciente, lançamento financeiro, insumo, alerta etc.), o elemento **levanta**, miniaturiza-se ligeiramente, e ganha uma **placa de vidro borrada atrás** projetando sombra — como se fosse um mockup 3D destacado da tela.

### 7.1 Comportamento visual (passos do frame)

```
Frame 0 (repouso)                     Frame 1 (clique → 280ms)
┌──────────────────────┐                  ┌──────────────────────┐
│                      │                  │  ░░░░░ shadow ░░░░░  │  ← glass plate atrás
│   Card normal        │                  │ ┌──────────────────┐ │
│                      │       ───▶       │ │ Card LEVANTADO   │ │  ← scale 1.04, lifted
│                      │                  │ │ +shadow profunda │ │
└──────────────────────┘                  │ └──────────────────┘ │
                                          └──────────────────────┘
```

### 7.2 Especificação

| Propriedade | Repouso | Clicado (lifted) | Easing |
|-------------|---------|------------------|--------|
| `transform` | `translateY(0) scale(1)` | `translateY(-8px) scale(1.04)` | cubic-bezier(.2, .9, .25, 1.2) |
| `box-shadow` | `var(--lg-shadow)` | `var(--lg-shadow-lift)` | linear |
| Glass plate atrás | invisível | aparece (scale 1.10, blur 32px, opacity 0.85) | mesmo easing |
| Duração total | — | 280ms | — |
| Trigger | — | `:active`, `[data-lifted="true"]`, ou foco-clicado | — |

### 7.3 CSS

```css
.lift-target {
  position: relative;
  transition:
    transform 280ms cubic-bezier(.2,.9,.25,1.2),
    box-shadow 280ms ease-out;
  transform-origin: center;
  will-change: transform;
  z-index: 1;
}

.lift-target::before {
  /* Placa de vidro fantasma atrás */
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: var(--lg-bg-strong);
  backdrop-filter: blur(32px) saturate(180%);
  border: 1px solid var(--lg-border);
  box-shadow: var(--lg-shadow-lift);
  opacity: 0;
  transform: scale(0.96);
  transition:
    opacity 220ms ease-out,
    transform 280ms cubic-bezier(.2,.9,.25,1.2);
  z-index: -1;
  pointer-events: none;
}

.lift-target[data-lifted="true"],
.lift-target:active {
  transform: translateY(-8px) scale(1.04);
  box-shadow: var(--lg-shadow-lift);
}

.lift-target[data-lifted="true"]::before,
.lift-target:active::before {
  opacity: 0.85;
  transform: scale(1.10) translateY(2px);
}

@media (prefers-reduced-motion: reduce) {
  .lift-target { transition: none; }
  .lift-target::before { display: none; }
}
```

### 7.4 Hook React reutilizável

```tsx
// src/hooks/useLiftOnClick.ts
import { useCallback, useRef, useState } from 'react'

export function useLiftOnClick(durationMs = 280) {
  const [lifted, setLifted] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const trigger = useCallback(() => {
    setLifted(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setLifted(false), durationMs)
  }, [durationMs])

  return {
    liftProps: {
      className: 'lift-target',
      'data-lifted': lifted ? 'true' : undefined,
      onMouseDown: trigger,
      onTouchStart: trigger,
    },
  }
}
```

Uso:

```tsx
function PatientCard({ patient }) {
  const { liftProps } = useLiftOnClick()
  return (
    <article {...liftProps} className="lift-target glass p-4">
      {/* ... */}
    </article>
  )
}
```

### 7.5 Onde aplicar
- `PatientCard.tsx`
- Cards do Dashboard (KPIs)
- Linhas da tabela de transações financeiras
- Itens da lista de insumos
- Alertas do popover de notificações
- Cards de protocolo

**Não aplicar em:** botões pequenos (já têm seu próprio feedback), inputs, NavLinks da Sidebar (manter o destaque atual).

---

## 8. Integração com Relacionamento e Protocolo

### 8.1 Mudanças mínimas necessárias

| Item | Mudança |
|------|---------|
| Sidebar | Movidos para seção GESTÃO (já coberto na §2) |
| `RelacionamentoPage.tsx` | Sem mudança funcional; ganha `.glass` nos cards |
| `ProtocolPage.tsx` | Sem mudança funcional; ganha `.glass` nos cards |
| Ficha do paciente (drawer) | **Nova aba "Financeiro"** consumindo `finance_transactions` filtrado por `patient_id` |
| Ficha do paciente (drawer) | Botão "Lançar pagamento" abre o modal Quick Add com `patient_id` preenchido |
| `loadPatients` (service) | Adicionar join opcional com soma de receitas (LTV) — query separada para não pesar |

### 8.2 Hub Pacientes (CRM) vs Relacionamento

Importante não duplicar:

- **Pacientes (CRM)** = listagem fria, busca, cadastro, edição, ficha 360º com 4 abas (Dados, Relacionamento, Protocolo, Financeiro).
- **Relacionamento** = visão centrada em **datas e alertas** (aniversários, retornos, follow-ups). Continua existindo como cockpit emocional/CRM ativo.
- **Protocolo** = visão centrada em **planos de cuidado** ativos por paciente.

Os três consomem `patients` (a mesma tabela `relacionamento_patients` por enquanto, futuramente renomeada).

---

## 9. Roteiro de implementação (fases)

> Cada fase é independente e pode ser commitada/revisada isoladamente. Nada de big-bang.

### Fase 1 — Reorganização visual da Sidebar (1-2h)
- Refactor `Sidebar.tsx` para duas listas com header
- Sem novas rotas ainda (só remanejamento + 3 placeholders com "Em construção")
- Critério de aceite: visual abaixo bate com o ASCII da §2.1

### Fase 2 — Liquid Glass base (3-4h)
- Criar tokens e classe `.glass` em `index.css`
- Aplicar progressivamente: Sidebar → Cards Dashboard → Modais → Drawer
- Adicionar fallback `@supports` e `prefers-reduced-transparency`
- Critério de aceite: nenhuma regressão de contraste/legibilidade

### Fase 3 — Efeito Lift on Click (1-2h)
- CSS `.lift-target` + hook `useLiftOnClick`
- Aplicar nos cards listados na §7.5
- Critério de aceite: clique → eleva → volta em 280ms, sem jank

### Fase 4 — Schema Financeiro + Insumos (3-4h)
- Migration `20260518000000_gestao_financeiro.sql`
- Service `src/lib/financeiro-service.ts` (CRUD + agregações)
- Service `src/lib/insumos-service.ts`
- Tests unitários dos cálculos (saldo, LTV, custo médio)

### Fase 5 — Página `/financeiro` (6-8h)
- Dashboard com 4 KPIs + 3 gráficos (Recharts já está no projeto?)
- Tabela de transações com filtros
- Modal Quick Add (Entrada/Saída)
- Recorrências e parcelas

### Fase 6 — Página `/insumos` (3-4h)
- Lista com alerta de estoque baixo
- Modal de cadastro
- Entrada/Saída com vinculação opcional a paciente
- Integração: entrada de insumo cria automaticamente despesa em `finance_transactions`

### Fase 7 — Hub `/pacientes` + ficha 360º (4-6h)
- Listagem unificada
- Drawer com 4 abas (Dados, Relacionamento, Protocolo, Financeiro)
- LTV computed por paciente

### Fase 8 — Relatórios e exportações (3-4h)
- DRE mensal
- Fluxo de caixa diário
- Inadimplência
- Exportações CSV/PDF

### Fase 9 — Polish + testes E2E (2-3h)
- Playwright cobrindo: lançar receita, lançar despesa, gerar recorrência, baixar estoque, ver ficha 360º
- Acessibilidade: contraste, navegação por teclado, focus rings em superfícies glass

**Total estimado:** 26-37h de implementação efetiva.

---

## 10. Riscos, limites e fora-de-escopo

### 10.1 Riscos técnicos
- **Backdrop-filter em telas grandes** pode pesar em GPUs fracas. Mitigar: limitar uso de `glass--specular` a 6-8 elementos visíveis por vez; usar `will-change` com cautela.
- **Cálculo de LTV em tempo real** pode ficar lento com muitos pacientes. Mitigar: materializar via view ou cachear no client.
- **Migration de `relacionamento_patients` → `patients`** é arriscada se feita agora. Por isso a §5.1 usa VIEW como ponte e adia o rename para uma fase futura.

### 10.2 Não está incluso (fora-de-escopo desta entrega)
- Integração com banco real (Open Finance / Pluggy)
- Conciliação bancária automática
- Emissão de nota fiscal eletrônica
- Múltiplos consultórios / multi-tenant financeiro
- Folha de pagamento com cálculo de INSS/IR
- App mobile nativo
- Modo dark completo (tokens já preparados, mas QA visual completo fica para depois)

### 10.3 Decisões pendentes (preciso de input)
1. **Biblioteca de gráficos:** Recharts (leve, já comum no ecossistema) ou Tremor (componentes prontos, mais bonito)?
2. **Moeda:** apenas BRL ou multi-moeda já no v1?
3. **Anexo de comprovante:** Supabase Storage (bucket privado) — confirma uso?
4. **Atalho de teclado:** vale criar `Cmd/Ctrl + L` para abrir o Quick Add em qualquer tela?
5. **Glass: aplicar globalmente ou só na seção GESTÃO** na v1? Aplicar global dá identidade unificada; restringir reduz risco de regressão visual.

---

## Anexo A — Checklist visual (DoD)

- [ ] Sidebar com 2 seções e headers visíveis
- [ ] 5 novas rotas registradas: `/pacientes`, `/financeiro`, `/insumos` (Relacionamento e Protocolo continuam nas rotas existentes)
- [ ] Classe `.glass` aplicada em pelo menos: Sidebar, Cards Dashboard, Modais, Drawer
- [ ] Efeito Lift funcionando em PatientCard, Cards do Dashboard, linhas da tabela financeira
- [ ] Migration roda limpa em ambiente novo
- [ ] RLS testada (usuário A não vê dados de usuário B)
- [ ] LTV bate com soma manual em ao menos 3 pacientes de teste
- [ ] Insumo de teste: entrada cria despesa; saída reduz estoque; alerta dispara abaixo do mínimo
- [ ] Lighthouse a11y ≥ 90 nas novas páginas
- [ ] Reduced motion / reduced transparency honrados

---

*Fim do plano. Aguardando aprovação para iniciar Fase 1.*
