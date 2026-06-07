# Plano de Implementação — Funil de Origem do Cliente

> **Objetivo:** Permitir que cada cliente cadastrado tenha marcado **de qual funil de captação ele veio** (ex: Instagram, Indicação, Google Ads, Tráfego pago, Site).
>
> **Decisões de produto (já validadas):**
> 1. **Funis personalizáveis** — o usuário cria/edita seus próprios funis em uma tela de configuração (tabela própria no banco), em vez de uma lista fixa no código.
> 2. **Aplicar nas duas estruturas de cliente** — tanto no CRM `relacionamento_patients` quanto na tabela de análises `patients`.

---

## 1. Contexto técnico (estado atual)

O projeto é **Vite + React Router (SPA)** com **Supabase** (Postgres + RLS), gerenciado por **pnpm**. UI em **Tailwind + Radix + Lucide**. Cada usuário (médico) só enxerga seus próprios dados via Row Level Security.

Existem **duas estruturas de cliente** hoje:

| Estrutura | Tabela | Uso | Tipos | Service / UI |
|-----------|--------|-----|-------|--------------|
| **CRM (Relacionamento)** | `relacionamento_patients` | Gestão de relacionamento, datas importantes, alertas | `src/components/relacionamento/types.ts` (`Patient`) | `src/lib/relacionamento-service.ts` · `PatientFormModal.tsx` · `PatientCard.tsx` |
| **Análises / Briefings** | `patients` | Pacientes das análises/briefings | `src/lib/types.ts` (`Patient`) | (mapear durante a implementação) |

Arquivos-chave confirmados:
- Schema CRM: `supabase/migrations/relacionamento_schema.sql`
- Schema análises: `supabase/migrations/20251211000001_create_patients_table.sql`
- Service CRM: `src/lib/relacionamento-service.ts` (funções `loadPatients`, `savePatient`, `bulkInsertPatients`, `rowToPatient`)
- Formulário CRM: `src/components/relacionamento/PatientFormModal.tsx`
- Card CRM: `src/components/relacionamento/PatientCard.tsx`

> **Projeto Supabase:** `pjbthsrnpytdaivchwqe` (Med Briefing). As migrations são aplicadas via SQL Editor do painel ou `supabase db push`.

---

## 2. Modelo de dados proposto

### 2.1 Nova tabela `funnels` (catálogo de funis por usuário)

```sql
CREATE TABLE public.funnels (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  color       TEXT,                       -- hex p/ badge (ex: '#7C3AED'); opcional
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,  -- soft-disable sem apagar histórico
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, name)                  -- evita funis duplicados por usuário
);
```

Decisões importantes:
- **`is_active` (soft-delete) em vez de DELETE físico.** Se um funil for apagado, os clientes já marcados perderiam a origem. Desativar preserva o histórico e apenas tira o funil das opções de novos cadastros.
- **`UNIQUE (user_id, name)`** impede dois funis com o mesmo nome para o mesmo médico.

### 2.2 Coluna `funnel_id` nas duas tabelas de cliente

```sql
-- CRM
ALTER TABLE public.relacionamento_patients
  ADD COLUMN funnel_id UUID REFERENCES public.funnels(id) ON DELETE SET NULL;

-- Análises
ALTER TABLE public.patients
  ADD COLUMN funnel_id UUID REFERENCES public.funnels(id) ON DELETE SET NULL;
```

- **`ON DELETE SET NULL`**: se um funil for removido fisicamente no futuro, o cliente fica sem funil em vez de quebrar (defesa extra além do soft-delete).
- **Nullable**: clientes existentes ficam com `funnel_id = NULL` (sem origem informada) — migração não-destrutiva.
- Índices: `CREATE INDEX ON ...(user_id, funnel_id)` em ambas as tabelas para o filtro/relatório por funil.

### 2.3 RLS

A nova tabela `funnels` precisa de RLS no mesmo padrão das tabelas existentes (4 policies: SELECT/INSERT/UPDATE/DELETE com `auth.uid() = user_id`) + `GRANT` para `authenticated`. Seguir exatamente o padrão de `relacionamento_schema.sql` (DO BLOCK com `EXCEPTION WHEN duplicate_object` para idempotência, sem DROPs).

---

## 3. Fases de implementação

### Fase 1 — Banco de dados (migration)

**Entregável:** `supabase/migrations/20260603000001_add_funnels.sql` (idempotente, sem DROP, mesmo estilo do `relacionamento_schema.sql`).

Conteúdo:
1. `CREATE TABLE IF NOT EXISTS public.funnels (...)`
2. Índices (`user_id`, `user_id + is_active`)
3. Trigger `updated_at` (reaproveitar `set_updated_at_relacionamento()` ou criar uma genérica)
4. RLS + 4 policies + GRANT
5. `ALTER TABLE ... ADD COLUMN IF NOT EXISTS funnel_id ...` nas duas tabelas
6. Índices `(user_id, funnel_id)` nas duas tabelas
7. (Opcional) Seed de funis padrão por usuário — **não automático**; melhor oferecer "criar funis sugeridos" na UI

> ⚠️ Postgres não suporta `ADD COLUMN IF NOT EXISTS` com `REFERENCES` em todas as versões de forma idempotente trivial — usar bloco `DO $$ ... IF NOT EXISTS (information_schema.columns) ...` para garantir reexecução segura.

**Validação:** aplicar no SQL Editor e conferir `\d funnels`, `\d relacionamento_patients`, `\d patients`.

### Fase 2 — Tipos TypeScript

1. **Novo tipo `Funnel`** em um arquivo compartilhado (ex: `src/lib/types.ts`):
   ```ts
   export interface Funnel {
     id: string
     name: string
     color?: string
     isActive: boolean
     createdAt: string
   }
   ```
2. **`src/components/relacionamento/types.ts`** → adicionar a `Patient`:
   ```ts
   funnelId?: string        // FK para Funnel; undefined = sem origem
   ```
3. **`src/lib/types.ts`** (`Patient` das análises) → adicionar `funnel_id: string | null`.

### Fase 3 — Camada de serviço (data layer)

1. **Novo `src/lib/funnels-service.ts`** com CRUD:
   - `loadFunnels(userId)` — lista funis (ativos e inativos, p/ exibir histórico)
   - `createFunnel(name, color, userId)`
   - `updateFunnel(id, patch)` — renomear, mudar cor, ativar/desativar
   - `deactivateFunnel(id)` — soft-delete (`is_active = false`)
   - Mapeamento `FunnelRow ↔ Funnel` (snake_case ↔ camelCase), seguindo o padrão de `rowToPatient`.

2. **`src/lib/relacionamento-service.ts`** — incluir `funnel_id`:
   - `PatientRow`: adicionar `funnel_id: string | null`
   - `rowToPatient`: mapear `funnelId: row.funnel_id || undefined`
   - `savePatient` (upsert): incluir `funnel_id: patient.funnelId || null`
   - `bulkInsertPatients`: incluir `funnel_id` no map (evita esquecer o caminho do "Carregar demo")

3. **Service das análises** (tabela `patients`) — replicar o mesmo mapeamento onde houver insert/update.

### Fase 4 — UI de gerenciamento de funis

**Entregável:** tela/seção "Funis de Origem" dentro de Configurações (ou um modal acessível pelo seletor de funil).

- Lista de funis do usuário (nome + cor + toggle ativo/inativo + contagem de clientes, se barato).
- Botão "Novo funil" → input de nome + seletor de cor.
- Editar/renomear inline; desativar (não apaga).
- Reaproveitar componentes Radix/Tailwind já usados no projeto.

### Fase 5 — Campo de funil no formulário de cadastro

1. **`PatientFormModal.tsx`** (CRM): adicionar na Seção 1 ("Informações pessoais") um `<select>` **"Funil de origem"** que:
   - Carrega funis ativos via `loadFunnels`
   - Mostra opção vazia ("Não informado")
   - Inclui atalho "+ Gerenciar funis" que abre a tela da Fase 4
   - Controla o estado `funnelId` e envia no `savePatient`
2. **Formulário de cadastro das análises** (tabela `patients`): mesmo select.

### Fase 6 — Exibição e filtros na listagem

1. **`PatientCard.tsx`**: badge colorido com o nome do funil (usar `color`); ocultar se `funnelId` ausente.
2. **`RelacionamentoPage.tsx` / `PacientesPage.tsx`**: filtro "Funil" ao lado dos filtros existentes (status, busca, ordenação). Filtrar a lista por `funnelId`.
3. (Opcional, alto valor) **Relatório/contagem**: card de stats "clientes por funil" — agrupamento simples no client ou uma `VIEW` no Postgres.

---

## 4. Ordem de execução recomendada

```
Fase 1 (migration)  →  Fase 2 (tipos)  →  Fase 3 (services)
     →  Fase 4 (gerenciar funis)  →  Fase 5 (campo no form)  →  Fase 6 (exibição/filtros)
```

Cada fase é testável isoladamente. As Fases 1–3 não mudam nada visível; a partir da 4 o usuário começa a ver valor.

---

## 5. Arquivos impactados (checklist)

**Novos:**
- [ ] `supabase/migrations/20260603000001_add_funnels.sql`
- [ ] `src/lib/funnels-service.ts`
- [ ] Componente de gerenciamento de funis (ex: `src/components/funnels/FunnelManager.tsx`)
- [ ] Seletor de funil reutilizável (ex: `src/components/funnels/FunnelSelect.tsx`)

**Modificados:**
- [ ] `src/components/relacionamento/types.ts` (+ `funnelId`)
- [ ] `src/lib/types.ts` (+ `Funnel`, + `funnel_id` em `Patient`)
- [ ] `src/lib/relacionamento-service.ts` (`PatientRow`, `rowToPatient`, `savePatient`, `bulkInsertPatients`)
- [ ] Service da tabela `patients` (insert/update)
- [ ] `src/components/relacionamento/PatientFormModal.tsx` (+ select)
- [ ] Formulário de cadastro das análises (+ select)
- [ ] `src/components/relacionamento/PatientCard.tsx` (+ badge)
- [ ] `src/pages/RelacionamentoPage.tsx` e/ou `src/pages/PacientesPage.tsx` (+ filtro)

---

## 6. Riscos e cuidados

| Risco | Mitigação |
|-------|-----------|
| Apagar funil quebra clientes marcados | Soft-delete (`is_active`) + FK `ON DELETE SET NULL` |
| Migration reexecutada gera erro | Tudo idempotente (`IF NOT EXISTS` / DO BLOCK), sem DROP — padrão já usado no projeto |
| Esquecer um caminho de escrita | Incluir `funnel_id` em **todos** os inserts: `savePatient`, `bulkInsertPatients` e o service das análises |
| Tipagem Supabase (`never`) | Baseline do projeto já tem erros de tipo do Supabase; **validar com `pnpm run build`, não com typecheck** |
| Funis vazam entre usuários | RLS em `funnels` com `auth.uid() = user_id`, igual às tabelas existentes |
| Duas estruturas de cliente divergirem | Reutilizar o mesmo `FunnelSelect` e o mesmo `funnels-service` nas duas |

---

## 7. Critérios de aceite

- [ ] Usuário consegue criar, renomear, recolorir e desativar funis.
- [ ] Ao cadastrar/editar um cliente (CRM **e** análises), é possível selecionar o funil de origem ou deixar em branco.
- [ ] O funil selecionado persiste no banco e reaparece ao reabrir o cliente.
- [ ] O card do cliente exibe um badge com o funil quando houver.
- [ ] É possível filtrar a lista de clientes por funil.
- [ ] Clientes antigos (sem funil) continuam funcionando normalmente.
- [ ] `pnpm run build` passa sem novos erros.
- [ ] Cada médico só vê seus próprios funis e clientes (RLS).

---

## 8. Extensões futuras (fora deste escopo)

- Sub-funis / estágios dentro de um funil (ex: Lead → Agendado → Convertido).
- Captura automática de origem via UTM quando o lead chega por landing page.
- Dashboard de conversão e LTV **por funil**.
- Histórico de mudança de funil (auditoria de origem).
