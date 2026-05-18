# Plano — Integração do CRM Gestão ao Banco (Supabase)

> **Status:** Migration SQL pronta, frontend ainda em localStorage. Pendente de aprovação para plug.
> **Migration:** `supabase/migrations/20260518000000_crm_gestao_panel.sql`
> **Princípio:** Estender sem destruir. Nada do que já existe é modificado ou apagado.

---

## Sumário

1. [Estado atual do banco](#1-estado-atual-do-banco)
2. [O que a migration adiciona](#2-o-que-a-migration-adiciona)
3. [Como aplicar com segurança](#3-como-aplicar-com-segurança)
4. [Como verificar que rodou certo](#4-como-verificar-que-rodou-certo)
5. [Como rollback (manual, controlado)](#5-como-rollback-manual-controlado)
6. [Mapeamento Frontend ↔ Banco](#6-mapeamento-frontend--banco)
7. [Plug do front no Supabase (sem quebrar o local)](#7-plug-do-front-no-supabase-sem-quebrar-o-local)
8. [Vínculo paciente ↔ relatórios — modelo polimórfico](#8-vínculo-paciente--relatórios--modelo-polimórfico)
9. [Pontos de atenção](#9-pontos-de-atenção)

---

## 1. Estado atual do banco

Tabelas relevantes que **já existem** (NÃO serão modificadas pela nova migration):

| Tabela | Origem | Propósito |
|--------|--------|-----------|
| `public.patients` | `20251211000001` | Cadastro central de pacientes (já tem `behavioral_profile`, `phone`, `email`, etc.) |
| `public.recordings` | inicial | Gravações de áudio (já tem `patient_id` FK) |
| `public.saved_analyses` | inicial | Análises salvas (já tem `patient_id` FK) |
| `public.performance_analyses` | `20250119000000` | Análises de performance (já tem `patient_id`) |
| `public.briefing_spin_analyses` | `add_briefing_spin_table.sql` | Briefings SPIN |
| `public.patient_profile_mappings` | `20251214000000` | Mapeamentos DISC |
| `public.patient_profile_briefings` | `20251211000002` | Briefings de perfil |
| `public.relacionamento_patients` | `relacionamento_schema.sql` | Pacientes do módulo Relacionamento |
| `public.relacionamento_important_dates` | idem | Datas importantes |
| `public.relacionamento_dismissed_alerts` | idem | Alertas dispensados |
| `public.profiles` | inicial | Profile do usuário (avatar, especialidade) |
| `public.admin_audit_log` | `20260513000000` | Auditoria do painel admin |

**Decisão:** o CRM Gestão usa `public.patients` como **fonte única de pacientes**, não cria uma nova. Os módulos Relacionamento e Protocolo continuam isolados nas suas tabelas; quando o médico "importa" um lead, criamos um novo registro em `patients` e gravamos o vínculo em `patient_imports_log`.

---

## 2. O que a migration adiciona

### 2.1 Extensões em `public.patients` (apenas `ADD COLUMN IF NOT EXISTS`)

| Coluna | Tipo | Propósito |
|--------|------|-----------|
| `birthday` | `DATE` | Aniversário (recorrente anual) |
| `specialty` | `TEXT` | Especialidade do atendimento |
| `first_visit_at` | `DATE` | Data da primeira consulta |
| `last_visit_at` | `DATE` | Última visita registrada |
| `imported_from` | `TEXT` | Origem: `manual` / `relacionamento` / `protocol` / `migration` |
| `imported_from_id` | `UUID` | ID do registro original quando importado |
| `archived_at` | `TIMESTAMPTZ` | Soft delete — paciente "arquivado" sem perder dados |

Nenhuma coluna existente é renomeada ou removida.

### 2.2 Tabelas novas

| Tabela | Função | RLS |
|--------|--------|-----|
| `finance_categories` | Categorias customizáveis de receita/despesa | ✓ owner-only |
| `finance_transactions` | **Fonte única** de movimentações — usada por `/financeiro` E pelo painel | ✓ owner-only |
| `crm_procedures` | Histórico de procedimentos por paciente, vinculável a uma transação financeira | ✓ owner-only |
| `patient_report_links` | Vínculos polimórficos paciente ↔ relatório (qualquer dos 5 tipos) | ✓ owner-only |
| `patient_imports_log` | Auditoria de importações (evita duplicar) | ✓ owner-only |

### 2.3 Views agregadas (somente leitura)

| View | Propósito |
|------|-----------|
| `patient_ltv_view` | LTV, # pagamentos, total pendente por paciente |
| `monthly_finance_summary_view` | Totais mensais — alimenta o gráfico de 12 meses |
| `patient_dashboard_view` | Cabeçalho do painel 360 (DISC, LTV, # procedimentos, # relatórios) |

### 2.4 Função utilitária

`public.import_lead_to_patient(source, source_id, name, phone, birthday, specialty, notes) → UUID`

Cria paciente + log em uma única transação, com idempotência via `UNIQUE` em `patient_imports_log`. Re-chamar com o mesmo `source_id` retorna o `patient_id` existente, em vez de criar duplicado.

---

## 3. Como aplicar com segurança

### Passo 1 — Backup (sempre)

```bash
# Via Supabase CLI
supabase db dump --data-only -f backup_$(date +%Y%m%d).sql

# Ou via painel Supabase → Database → Backups → manual snapshot
```

### Passo 2 — Aplicar a migration

**Opção A — Painel Supabase (mais simples):**
1. Abrir SQL Editor
2. Colar conteúdo de `20260518000000_crm_gestao_panel.sql`
3. Clicar em **Run**
4. Confirmar que aparecem mensagens `NOTICE` ou success (sem erro vermelho)

**Opção B — Supabase CLI:**
```bash
supabase db push
```

**Opção C — psql direto:**
```bash
psql $DATABASE_URL -f supabase/migrations/20260518000000_crm_gestao_panel.sql
```

### Passo 3 — Confirmar idempotência

Rodar o arquivo uma segunda vez — deve completar sem erros. Esse é o teste-chave para garantir que nada destrutivo aconteceu.

---

## 4. Como verificar que rodou certo

```sql
-- 1. Tabelas novas criadas?
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'finance_categories', 'finance_transactions', 'crm_procedures',
    'patient_report_links', 'patient_imports_log'
  );
-- Esperado: 5 linhas

-- 2. Colunas novas em patients?
SELECT column_name FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'patients'
  AND column_name IN (
    'birthday','specialty','first_visit_at','last_visit_at',
    'imported_from','imported_from_id','archived_at'
  );
-- Esperado: 7 linhas

-- 3. RLS habilitado?
SELECT tablename, rowsecurity FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'finance_categories','finance_transactions','crm_procedures',
    'patient_report_links','patient_imports_log'
  );
-- Esperado: rowsecurity = true para todas

-- 4. Views funcionando?
SELECT * FROM public.patient_dashboard_view LIMIT 1;
SELECT * FROM public.monthly_finance_summary_view LIMIT 1;
-- Esperado: query roda sem erro (mesmo retornando 0 linhas)

-- 5. Função utilitária registrada?
SELECT proname FROM pg_proc WHERE proname = 'import_lead_to_patient';
-- Esperado: 1 linha

-- 6. Nada foi tocado nas tabelas existentes?
SELECT COUNT(*) FROM public.recordings;          -- mesmo número de antes
SELECT COUNT(*) FROM public.relacionamento_patients;
SELECT COUNT(*) FROM public.saved_analyses;
```

---

## 5. Como rollback (manual, controlado)

A migration **não fornece script de rollback automático** porque DROPs em produção devem ser sempre conscientes. Se precisar reverter:

```sql
-- ATENÇÃO: isto APAGA dados. Faça backup antes.
DROP VIEW IF EXISTS public.patient_dashboard_view;
DROP VIEW IF EXISTS public.monthly_finance_summary_view;
DROP VIEW IF EXISTS public.patient_ltv_view;

DROP FUNCTION IF EXISTS public.import_lead_to_patient(TEXT, UUID, TEXT, TEXT, DATE, TEXT, TEXT);

DROP TABLE IF EXISTS public.patient_imports_log;
DROP TABLE IF EXISTS public.patient_report_links;
DROP TABLE IF EXISTS public.crm_procedures;
DROP TABLE IF EXISTS public.finance_transactions;
DROP TABLE IF EXISTS public.finance_categories;

-- As 7 colunas adicionadas em patients podem ficar (são opcionais e não afetam o resto).
-- Se quiser remover mesmo assim:
-- ALTER TABLE public.patients DROP COLUMN IF EXISTS archived_at;
-- ALTER TABLE public.patients DROP COLUMN IF EXISTS imported_from_id;
-- ALTER TABLE public.patients DROP COLUMN IF EXISTS imported_from;
-- ALTER TABLE public.patients DROP COLUMN IF EXISTS last_visit_at;
-- ALTER TABLE public.patients DROP COLUMN IF EXISTS first_visit_at;
-- ALTER TABLE public.patients DROP COLUMN IF EXISTS specialty;
-- ALTER TABLE public.patients DROP COLUMN IF EXISTS birthday;
```

---

## 6. Mapeamento Frontend ↔ Banco

### 6.1 Tipos TS atuais → Tabelas SQL

| `MockX` (TS) | Tabela / View | Conversões |
|--------------|---------------|------------|
| `MockPatient` | `public.patients` | `age` é **computado** de `birthday`; `ltv`, `paymentsCount`, `pendingAmount` vêm de `patient_ltv_view`; `hasProtocol` vem de `patient_report_links` (count where type=protocol); `importantDatesCount` vem de `relacionamento_important_dates` |
| `MockTransaction` | `public.finance_transactions` | `amount` (R$) ↔ `amount_cents` (BIGINT). `category` + `categoryColor` denormalizados. `kind`, `status`, `paymentMethod` enums |
| `MockProcedure` | `public.crm_procedures` | `date` → `procedure_date`; `type` → `procedure_type`; `amount` → `amount_cents`; `suppliesUsed` → `supplies_used JSONB` |
| `MockReport` (vínculo) | `public.patient_report_links` | `report_type` + `report_id` apontam para tabela real (`patient_profile_mappings`, `briefing_spin_analyses`, etc.) |
| `MockRelacionamentoLead` | `public.relacionamento_patients` (já existe) | Sem mudança no banco — apenas leitura |
| `MockProtocoloLead` | `public.saved_analyses` (tipo `protocol`) | Sem mudança no banco — apenas leitura |

### 6.2 Conversão de valores monetários

**Front:** trabalha em reais (`number`, ex: `350.00`).
**Banco:** armazena em centavos (`BIGINT`, ex: `35000`).

```ts
// helpers
const reaisToCents = (v: number) => Math.round(v * 100)
const centsToReais = (c: number) => c / 100
```

### 6.3 Conversão de age

`age` deixa de existir no banco — é sempre computado:

```ts
function computeAge(birthday: string | null): number {
  if (!birthday) return 0
  const diff = Date.now() - new Date(birthday).getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25))
}
```

---

## 7. Plug do front no Supabase (sem quebrar o local)

A camada de storage atual está em `src/lib/local-storage/gestao-storage.ts` com hooks como `usePatientsStorage()`. Vamos criar uma camada paralela `gestao-supabase.ts` com **a mesma API** (`[data, setData]`) que usa Supabase, e introduzir um **feature flag** para alternar.

### Passo 7.1 — Criar `src/lib/supabase/gestao-service.ts`

Funções CRUD por entidade:

```ts
import { supabase } from '../supabase'
import type { MockPatient, MockTransaction, MockProcedure } from '../mock-data/gestao'

const reaisToCents = (v: number) => Math.round(v * 100)
const centsToReais = (c: number) => c / 100

// PATIENTS
export async function fetchPatients(): Promise<MockPatient[]> {
  const { data, error } = await supabase
    .from('patient_dashboard_view')  // view que já traz LTV, # procedimentos etc
    .select('*')
    .is('archived_at', null)
    .order('name')
  if (error) throw error
  return (data || []).map(rowToPatient)
}

export async function createPatient(p: Omit<MockPatient, 'id' | 'ltv' | 'paymentsCount' | 'pendingAmount' | 'hasProtocol' | 'importantDatesCount'>) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('patients')
    .insert({
      user_id: user!.id,
      name: p.name,
      phone: p.phone,
      email: p.email,
      birthday: p.birthday,
      specialty: p.specialty,
      first_visit_at: p.firstVisit,
      last_visit_at: p.lastVisit,
      notes: p.notes,
      imported_from: 'manual',
    })
    .select()
    .single()
  if (error) throw error
  return data
}

// TRANSACTIONS
export async function fetchTransactions(): Promise<MockTransaction[]> {
  const { data, error } = await supabase
    .from('finance_transactions')
    .select('*')
    .order('due_date', { ascending: false })
  if (error) throw error
  return (data || []).map(rowToTransaction)
}

export async function createTransaction(tx: Omit<MockTransaction, 'id'>) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('finance_transactions')
    .insert({
      user_id: user!.id,
      patient_id: tx.patientId || null,
      kind: tx.kind,
      amount_cents: reaisToCents(tx.amount),
      description: tx.description,
      category_name: tx.category,
      category_color: tx.categoryColor,
      payment_method: tx.paymentMethod,
      status: tx.status,
      due_date: tx.dueDate,
      paid_at: tx.paidAt || null,
      installments: tx.installments || 1,
      recurring_rule: tx.recurring ? { freq: 'monthly' } : null,
    })
    .select()
    .single()
  if (error) throw error
  return rowToTransaction(data)
}

// helpers de mapeamento de linhas
function rowToPatient(row: any): MockPatient { /* ... */ }
function rowToTransaction(row: any): MockTransaction {
  return {
    id: row.id,
    kind: row.kind,
    amount: centsToReais(row.amount_cents),
    description: row.description,
    category: row.category_name,
    categoryColor: row.category_color,
    paymentMethod: row.payment_method,
    status: row.status,
    dueDate: row.due_date,
    paidAt: row.paid_at,
    patientId: row.patient_id,
    patientName: row.patient_name,
    installments: row.installments,
    recurring: !!row.recurring_rule,
    notes: row.notes,
  }
}

// PROCEDURES, REPORT_LINKS — mesmo padrão
```

### Passo 7.2 — Criar hooks Supabase com a mesma assinatura

```ts
// src/lib/supabase/gestao-storage.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import * as gs from './gestao-service'
import type { MockPatient, MockTransaction } from '../mock-data/gestao'

type Setter<T> = (value: T | ((prev: T) => T)) => void

export function usePatientsStorage(): [MockPatient[], Setter<MockPatient[]>] {
  const qc = useQueryClient()
  const { data = [] } = useQuery({ queryKey: ['patients'], queryFn: gs.fetchPatients })

  const setter: Setter<MockPatient[]> = (value) => {
    // No Supabase, setState não faz sentido direto — usar mutações específicas.
    // Compatibilidade: aceita updater puro detectando ações comuns.
    if (typeof value === 'function') {
      const prev = data
      const next = value(prev)
      // Detecta novos e remove apagados
      const added = next.filter(n => !prev.find(p => p.id === n.id))
      const removed = prev.filter(p => !next.find(n => n.id === p.id))
      Promise.all([
        ...added.map(p => gs.createPatient(p)),
        ...removed.map(p => gs.archivePatient(p.id)),
      ]).then(() => qc.invalidateQueries({ queryKey: ['patients'] }))
    } else {
      // Substituição completa não suportada — log warning
      console.warn('usePatientsStorage: substituição direta não suportada com Supabase. Use createPatient/updatePatient.')
    }
  }

  return [data, setter]
}
```

### Passo 7.3 — Feature flag

```ts
// src/lib/storage-factory.ts
const USE_SUPABASE = import.meta.env.VITE_USE_SUPABASE_CRM === 'true'

export const usePatientsStorage = USE_SUPABASE
  ? require('./supabase/gestao-storage').usePatientsStorage
  : require('./local-storage/gestao-storage').usePatientsStorage

// etc.
```

Adicionar em `.env`:
```
VITE_USE_SUPABASE_CRM=false  # padrão: localStorage
```

Quando trocar para `true`, **as páginas não precisam mudar nada**.

---

## 8. Vínculo paciente ↔ relatórios — modelo polimórfico

A tabela `patient_report_links` aponta para qualquer das 5 tabelas de relatório via `(report_type, report_id)`. Para buscar o conteúdo completo de cada relatório vinculado:

```sql
-- Exemplo: buscar todos os relatórios vinculados a um paciente
SELECT
  rl.id            AS link_id,
  rl.report_type,
  rl.report_id,
  rl.linked_at,
  rl.note,
  CASE rl.report_type
    WHEN 'patient_profile_mapping' THEN (SELECT mapping_data FROM patient_profile_mappings WHERE id = rl.report_id)
    WHEN 'briefing_spin'           THEN (SELECT analysis_data FROM briefing_spin_analyses WHERE id = rl.report_id)
    WHEN 'performance_analysis'    THEN (SELECT full_analysis FROM performance_analyses WHERE id = rl.report_id)
    WHEN 'protocol'                THEN (SELECT analysis_data FROM saved_analyses WHERE id = rl.report_id AND analysis_type = 'protocol')
    WHEN 'secretary_report'        THEN (SELECT analysis_data FROM saved_analyses WHERE id = rl.report_id AND analysis_type = 'secretary_report')
  END AS report_data
FROM patient_report_links rl
WHERE rl.patient_id = $1
ORDER BY rl.linked_at DESC;
```

No frontend, faríamos uma função `fetchReportContent(type, id)` que despacha pra a tabela certa.

**Sugestão para o front:** criar `src/lib/supabase/reports-service.ts` com `fetchLinkedReports(patientId)` que retorna `MockReport[]` já hidratado com `keyData` extraído do payload real.

---

## 9. Pontos de atenção

### 9.1 Pacientes duplicados
O frontend hoje cria pacientes localmente sem checar duplicata exata. Quando plugar no Supabase, considerar:
- Adicionar índice único parcial em `(user_id, lower(name), phone)` se quiser bloquear duplicatas exatas
- OU manter a tela de "Importar com sugestão de match" como guarda manual (mais flexível)

### 9.2 Recurring transactions
A coluna `recurring_rule JSONB` aceita estrutura livre. Para gerar parcelas/recorrências reais, sugiro:
- Manter `recurring_rule` como **declaração** (não material)
- Criar uma Edge Function `cron`-agendada que materializa próximas N ocorrências em `finance_transactions` com `parent_id` apontando para a transação-mãe
- Ou materializar no client ao criar (mais simples para v1)

### 9.3 Performance dos views
`patient_dashboard_view` faz subqueries para `crm_procedures` e `patient_report_links`. Em escala (> 5k pacientes/usuário), considerar:
- Trocar por **materialized view** com `REFRESH` agendado
- Ou cachear no client com React Query (TTL de 30s já resolve)

### 9.4 RLS performance
As políticas usam `auth.uid() = user_id`. Para queries grandes, isso vira filtro implícito no plano de execução. Os índices que criei já cobrem `(user_id, ...)` em todas as tabelas, então deve voar.

### 9.5 Tipos no client TypeScript
Após aplicar a migration, regenerar tipos do Supabase:
```bash
supabase gen types typescript --linked > src/lib/database.types.ts
```

Os tipos de `patient_dashboard_view` virão como readonly — ok porque é só leitura.

### 9.6 Migrações futuras
Se quiser, podemos adicionar (em migrations separadas):
- `patient_documents` — uploads de PDFs/imagens por paciente
- `patient_consents` — registros de consentimento (LGPD)
- `appointment_slots` + `appointments` — agenda integrada

---

## Anexo A — Checklist final antes de aplicar em produção

- [ ] Backup do banco feito
- [ ] Migration testada em ambiente local (Supabase local ou staging)
- [ ] Verificações da §4 executadas com sucesso
- [ ] Idempotência testada (rodar 2x sem erro)
- [ ] Tipos TS regenerados (`supabase gen types`)
- [ ] Feature flag `VITE_USE_SUPABASE_CRM` adicionada em `.env`
- [ ] Hooks Supabase implementados (`gestao-service.ts` + `gestao-storage.ts`)
- [ ] Teste end-to-end: criar paciente → lançar transação → ver no `/financeiro` → ver no painel
- [ ] Teste de RLS: criar segundo usuário e confirmar que não vê dados do primeiro

---

*Migration: `supabase/migrations/20260518000000_crm_gestao_panel.sql`*
*Frontend permanece em localStorage até o passo 7.3 ser concluído.*
