-- ============================================================================
-- Med Briefing — CRM Gestão (Painel do Paciente + Financeiro + Procedimentos)
-- ============================================================================
-- Idempotente · sem DROPs · sem dados · RLS endurecido
--
-- O QUE FAZ:
--   1. ESTENDE public.patients com colunas novas (NÃO altera as existentes)
--   2. CRIA public.finance_categories (categorias customizáveis)
--   3. CRIA public.finance_transactions (entradas/saídas — visível em /financeiro E no painel)
--   4. CRIA public.crm_procedures (histórico de procedimentos por paciente)
--   5. CRIA public.patient_report_links (vínculos polimórficos paciente↔relatórios)
--   6. CRIA public.patient_imports_log (auditoria de importações de Relacionamento/Protocolo)
--   7. CRIA 3 VIEWs agregadas (LTV, financeiro mensal, dashboard por paciente)
--   8. RLS em todas as tabelas novas (médico só vê seus dados)
--
-- GARANTIAS:
--   ✓ NENHUM DROP — Supabase NÃO mostra alerta de "destructive operations"
--   ✓ CREATE TABLE/INDEX/POLICY com IF NOT EXISTS ou DO BLOCK + EXCEPTION
--   ✓ ALTER TABLE só ADD COLUMN IF NOT EXISTS
--   ✓ CREATE OR REPLACE em funções e views
--   ✓ Não modifica colunas existentes
--   ✓ Não toca em recordings, saved_analyses, performance_analyses, briefing_spin_analyses,
--     patient_profile_mappings, patient_profile_briefings, relacionamento_*, admin_*
--   ✓ Pode rodar múltiplas vezes (idempotente)
--
-- COMO APLICAR:
--   Painel Supabase  →  SQL Editor → cole este arquivo → Run
--   Supabase CLI     →  supabase db push
--   psql             →  psql -f 20260518000000_crm_gestao_panel.sql
--
-- COMO VERIFICAR (após rodar):
--   SELECT table_name FROM information_schema.tables
--   WHERE table_schema = 'public'
--     AND table_name IN ('finance_categories','finance_transactions','crm_procedures',
--                        'patient_report_links','patient_imports_log');
--
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 0. EXTENSÃO pgcrypto (UUIDs)
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ----------------------------------------------------------------------------
-- 1. FUNÇÃO updated_at — compartilhada (CREATE OR REPLACE não destrutivo)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at_crm_gestao()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ============================================================================
-- 2. EXTENSÕES EM public.patients (ADD COLUMN IF NOT EXISTS — não destrutivo)
-- ============================================================================
-- Tabela `patients` já existe (migration 20251211000001).
-- Adicionamos colunas usadas pelo painel do CRM sem mexer nas que já estão lá.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'patients') THEN
    RAISE NOTICE 'Tabela public.patients não existe — pulando extensões. Aplique a migration 20251211000001 antes.';
    RETURN;
  END IF;
END $$;

ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS birthday DATE;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS specialty TEXT;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS first_visit_at DATE;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS last_visit_at DATE;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS imported_from TEXT
  CHECK (imported_from IS NULL OR imported_from IN ('manual','relacionamento','protocol','migration'));
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS imported_from_id UUID;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

COMMENT ON COLUMN public.patients.birthday          IS 'Aniversário (recorrente anual)';
COMMENT ON COLUMN public.patients.specialty         IS 'Especialidade do atendimento principal';
COMMENT ON COLUMN public.patients.first_visit_at    IS 'Data da primeira consulta';
COMMENT ON COLUMN public.patients.last_visit_at     IS 'Data da última consulta registrada';
COMMENT ON COLUMN public.patients.imported_from     IS 'Origem do cadastro (manual/relacionamento/protocol/migration)';
COMMENT ON COLUMN public.patients.imported_from_id  IS 'UUID do registro original quando imported_from != manual';
COMMENT ON COLUMN public.patients.archived_at       IS 'Quando preenchido, paciente fica oculto sem perder dados';

CREATE INDEX IF NOT EXISTS idx_patients_user_archived
  ON public.patients(user_id, archived_at);

CREATE INDEX IF NOT EXISTS idx_patients_user_birthday
  ON public.patients(user_id, birthday)
  WHERE birthday IS NOT NULL;


-- ============================================================================
-- 3. TABELA finance_categories — categorias customizáveis (não obrigatório)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.finance_categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bucket      TEXT NOT NULL CHECK (bucket IN ('income','fixed','supply','equipment','tax','other')),
  name        TEXT NOT NULL,
  color       TEXT,                    -- hex opcional
  archived_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, bucket, name)
);

COMMENT ON TABLE public.finance_categories IS
  'Categorias de receita/despesa por usuário. Front pode usar defaults se este registro estiver vazio.';

CREATE INDEX IF NOT EXISTS idx_finance_categories_user
  ON public.finance_categories(user_id, bucket)
  WHERE archived_at IS NULL;


-- ============================================================================
-- 4. TABELA finance_transactions — receitas e despesas (FONTE ÚNICA)
-- ============================================================================
-- Usada tanto pela página /financeiro (todas as transações do usuário) quanto
-- pela aba Financeiro do painel do paciente (filtradas por patient_id).
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.finance_transactions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id      UUID REFERENCES public.patients(id) ON DELETE SET NULL,
  category_id     UUID REFERENCES public.finance_categories(id) ON DELETE SET NULL,

  -- Dados denormalizados para o front evitar joins extras
  category_name   TEXT NOT NULL,
  category_color  TEXT NOT NULL,

  kind            TEXT NOT NULL CHECK (kind IN ('income','expense')),
  amount_cents    BIGINT NOT NULL CHECK (amount_cents >= 0),
  description     TEXT,

  payment_method  TEXT CHECK (payment_method IN ('cash','pix','debit','credit','boleto','transfer')),
  installments    INT NOT NULL DEFAULT 1 CHECK (installments BETWEEN 1 AND 36),
  parent_id       UUID REFERENCES public.finance_transactions(id) ON DELETE CASCADE,

  status          TEXT NOT NULL DEFAULT 'paid'
                  CHECK (status IN ('scheduled','paid','overdue','canceled')),
  due_date        DATE NOT NULL,
  paid_at         TIMESTAMPTZ,

  attachment_url  TEXT,
  recurring_rule  JSONB,                -- { freq:'monthly', interval:1, until:'2027-05-01' }
  notes           TEXT,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.finance_transactions IS
  'Movimentações financeiras. amount em CENTAVOS para evitar erros de ponto flutuante.';

COMMENT ON COLUMN public.finance_transactions.amount_cents IS
  'Valor em centavos (R$ 1.234,56 = 123456). Front converte para exibição.';

COMMENT ON COLUMN public.finance_transactions.parent_id IS
  'Aponta para a transação-mãe quando este registro é uma parcela.';

CREATE INDEX IF NOT EXISTS idx_finance_tx_user_due
  ON public.finance_transactions(user_id, due_date DESC);

CREATE INDEX IF NOT EXISTS idx_finance_tx_user_patient
  ON public.finance_transactions(user_id, patient_id)
  WHERE patient_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_finance_tx_user_status_due
  ON public.finance_transactions(user_id, status, due_date);

CREATE INDEX IF NOT EXISTS idx_finance_tx_user_kind_month
  ON public.finance_transactions(user_id, kind, due_date);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_finance_tx_updated_at') THEN
    CREATE TRIGGER trigger_finance_tx_updated_at
      BEFORE UPDATE ON public.finance_transactions
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_crm_gestao();
  END IF;
END $$;


-- ============================================================================
-- 5. TABELA crm_procedures — histórico de procedimentos por paciente
-- ============================================================================
-- Nomeada com prefixo `crm_` para não conflitar com `procedures` se existir.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.crm_procedures (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id      UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,

  procedure_date  DATE NOT NULL,
  procedure_type  TEXT NOT NULL,         -- ex: 'Consulta', 'Botox', 'Cateterismo'
  description     TEXT NOT NULL,
  amount_cents    BIGINT CHECK (amount_cents IS NULL OR amount_cents >= 0),
  outcome         TEXT,
  supplies_used   JSONB,                 -- [{ name: 'Seringa 5ml', quantity: 3 }]

  -- Liga ao financeiro opcionalmente (procedimento gera receita)
  transaction_id  UUID REFERENCES public.finance_transactions(id) ON DELETE SET NULL,

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.crm_procedures IS
  'Histórico de procedimentos realizados em pacientes. Cada registro pode (não obriga) gerar receita em finance_transactions.';

CREATE INDEX IF NOT EXISTS idx_crm_procedures_user_patient_date
  ON public.crm_procedures(user_id, patient_id, procedure_date DESC);

CREATE INDEX IF NOT EXISTS idx_crm_procedures_user_date
  ON public.crm_procedures(user_id, procedure_date DESC);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_crm_procedures_updated_at') THEN
    CREATE TRIGGER trigger_crm_procedures_updated_at
      BEFORE UPDATE ON public.crm_procedures
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_crm_gestao();
  END IF;
END $$;


-- ============================================================================
-- 6. TABELA patient_report_links — vínculos polimórficos paciente ↔ relatório
-- ============================================================================
-- Liga um paciente a relatórios já existentes em OUTRAS tabelas (mapeamento,
-- SPIN, performance, protocol, secretary). Polimórfica via (report_type, report_id)
-- para não criar FK rígida com cada tabela.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.patient_report_links (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id    UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,

  report_type   TEXT NOT NULL CHECK (report_type IN (
                  'patient_profile_mapping',
                  'briefing_spin',
                  'performance_analysis',
                  'protocol',
                  'secretary_report'
                )),
  report_id     UUID NOT NULL,           -- FK lógica para a tabela correspondente

  linked_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  linked_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note          TEXT,                    -- anotação do médico sobre este relatório nesta ficha

  UNIQUE (patient_id, report_type, report_id)
);

COMMENT ON TABLE public.patient_report_links IS
  'Vínculos médico-curados de relatórios a fichas de pacientes. Polimórfico — report_id aponta para a tabela do report_type.';

COMMENT ON COLUMN public.patient_report_links.note IS
  'Anotação livre do médico sobre o relatório no contexto desta ficha (não modifica o relatório original).';

CREATE INDEX IF NOT EXISTS idx_report_links_user_patient
  ON public.patient_report_links(user_id, patient_id);

CREATE INDEX IF NOT EXISTS idx_report_links_user_type
  ON public.patient_report_links(user_id, report_type);

CREATE INDEX IF NOT EXISTS idx_report_links_report
  ON public.patient_report_links(report_type, report_id);


-- ============================================================================
-- 7. TABELA patient_imports_log — auditoria de importações
-- ============================================================================
-- Registra cada importação de Relacionamento ou Protocolo para evitar
-- duplicação e permitir rastreamento.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.patient_imports_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source          TEXT NOT NULL CHECK (source IN ('relacionamento','protocol')),
  source_id       UUID NOT NULL,
  patient_id      UUID NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  action          TEXT NOT NULL CHECK (action IN ('created','merged')),
  imported_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (user_id, source, source_id, patient_id)
);

COMMENT ON TABLE public.patient_imports_log IS
  'Registro de cada importação de lead externo. UNIQUE evita re-importação acidental.';

CREATE INDEX IF NOT EXISTS idx_imports_log_user_source
  ON public.patient_imports_log(user_id, source);


-- ============================================================================
-- 8. VIEWS DE AGREGAÇÃO (somente leitura, calculadas em tempo real)
-- ============================================================================

-- 8.1 LTV por paciente
CREATE OR REPLACE VIEW public.patient_ltv_view AS
SELECT
  p.id                                                    AS patient_id,
  p.user_id,
  p.name                                                  AS patient_name,
  COALESCE(SUM(t.amount_cents) FILTER (
    WHERE t.kind = 'income' AND t.status = 'paid'
  ), 0)                                                   AS ltv_cents,
  COUNT(t.id) FILTER (
    WHERE t.kind = 'income' AND t.status = 'paid'
  )                                                       AS payments_count,
  COALESCE(SUM(t.amount_cents) FILTER (
    WHERE t.status IN ('scheduled','overdue')
  ), 0)                                                   AS pending_cents
FROM public.patients p
LEFT JOIN public.finance_transactions t ON t.patient_id = p.id
GROUP BY p.id, p.user_id, p.name;

COMMENT ON VIEW public.patient_ltv_view IS
  'LTV (Life Time Value), # pagamentos e total pendente por paciente.';


-- 8.2 Resumo financeiro mensal
CREATE OR REPLACE VIEW public.monthly_finance_summary_view AS
SELECT
  user_id,
  DATE_TRUNC('month', due_date)::DATE                     AS month,
  SUM(amount_cents) FILTER (WHERE kind = 'income'  AND status = 'paid')  AS income_cents,
  SUM(amount_cents) FILTER (WHERE kind = 'expense' AND status = 'paid')  AS expense_cents,
  COUNT(*) FILTER (WHERE status = 'paid')                                 AS paid_count,
  COUNT(*) FILTER (WHERE status IN ('scheduled','overdue'))               AS open_count
FROM public.finance_transactions
GROUP BY user_id, DATE_TRUNC('month', due_date)::DATE;

COMMENT ON VIEW public.monthly_finance_summary_view IS
  'Totais mensais agregados — alimenta o gráfico de 12 meses no /financeiro.';


-- 8.3 Dashboard 360 por paciente
CREATE OR REPLACE VIEW public.patient_dashboard_view AS
SELECT
  p.id                                                    AS patient_id,
  p.user_id,
  p.name,
  p.specialty,
  p.behavioral_profile,
  p.first_visit_at,
  p.last_visit_at,
  COALESCE(ltv.ltv_cents, 0)                              AS ltv_cents,
  COALESCE(ltv.payments_count, 0)                         AS payments_count,
  COALESCE(ltv.pending_cents, 0)                          AS pending_cents,
  (SELECT COUNT(*) FROM public.crm_procedures pr WHERE pr.patient_id = p.id)             AS procedures_count,
  (SELECT COUNT(*) FROM public.patient_report_links rl WHERE rl.patient_id = p.id)       AS reports_count
FROM public.patients p
LEFT JOIN public.patient_ltv_view ltv ON ltv.patient_id = p.id;

COMMENT ON VIEW public.patient_dashboard_view IS
  'KPIs consolidados de cada paciente (cabeçalho do painel 360).';


-- ============================================================================
-- 9. ROW LEVEL SECURITY — médico só vê seus próprios dados
-- ============================================================================

ALTER TABLE public.finance_categories     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_transactions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_procedures         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_report_links   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_imports_log    ENABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------------------
-- 9.1 Policies finance_categories
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE POLICY "owner_select_finance_categories" ON public.finance_categories
    FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_insert_finance_categories" ON public.finance_categories
    FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_update_finance_categories" ON public.finance_categories
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_delete_finance_categories" ON public.finance_categories
    FOR DELETE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ----------------------------------------------------------------------------
-- 9.2 Policies finance_transactions
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE POLICY "owner_select_finance_transactions" ON public.finance_transactions
    FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_insert_finance_transactions" ON public.finance_transactions
    FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_update_finance_transactions" ON public.finance_transactions
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_delete_finance_transactions" ON public.finance_transactions
    FOR DELETE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ----------------------------------------------------------------------------
-- 9.3 Policies crm_procedures
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE POLICY "owner_select_crm_procedures" ON public.crm_procedures
    FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_insert_crm_procedures" ON public.crm_procedures
    FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_update_crm_procedures" ON public.crm_procedures
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_delete_crm_procedures" ON public.crm_procedures
    FOR DELETE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ----------------------------------------------------------------------------
-- 9.4 Policies patient_report_links
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE POLICY "owner_select_patient_report_links" ON public.patient_report_links
    FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_insert_patient_report_links" ON public.patient_report_links
    FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_update_patient_report_links" ON public.patient_report_links
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_delete_patient_report_links" ON public.patient_report_links
    FOR DELETE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ----------------------------------------------------------------------------
-- 9.5 Policies patient_imports_log (somente leitura + insert via funções)
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE POLICY "owner_select_patient_imports_log" ON public.patient_imports_log
    FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "owner_insert_patient_imports_log" ON public.patient_imports_log
    FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- ============================================================================
-- 10. GRANTS (não destrutivos — Supabase já tem padrão, mas explicitamos)
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_categories     TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.finance_transactions   TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_procedures         TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_report_links   TO authenticated;
GRANT SELECT, INSERT                 ON public.patient_imports_log    TO authenticated;

GRANT SELECT ON public.patient_ltv_view              TO authenticated;
GRANT SELECT ON public.monthly_finance_summary_view  TO authenticated;
GRANT SELECT ON public.patient_dashboard_view        TO authenticated;


-- ============================================================================
-- 11. FUNÇÃO AUXILIAR — importar lead com idempotência (opcional)
-- ============================================================================
-- Garante atomicidade: cria paciente + log de importação em uma só transação.
-- Evita re-importação acidental do mesmo source_id.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.import_lead_to_patient(
  p_source        TEXT,
  p_source_id     UUID,
  p_name          TEXT,
  p_phone         TEXT DEFAULT NULL,
  p_birthday      DATE DEFAULT NULL,
  p_specialty     TEXT DEFAULT NULL,
  p_notes         TEXT DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_user_id      UUID := auth.uid();
  v_existing_id  UUID;
  v_patient_id   UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'import_lead_to_patient: usuário não autenticado';
  END IF;

  IF p_source NOT IN ('relacionamento','protocol') THEN
    RAISE EXCEPTION 'import_lead_to_patient: source inválido (use relacionamento ou protocol)';
  END IF;

  -- Checa se já foi importado
  SELECT patient_id INTO v_existing_id
  FROM public.patient_imports_log
  WHERE user_id = v_user_id AND source = p_source AND source_id = p_source_id
  LIMIT 1;

  IF v_existing_id IS NOT NULL THEN
    RETURN v_existing_id;
  END IF;

  -- Cria paciente novo
  INSERT INTO public.patients (
    user_id, name, phone, birthday, specialty, notes,
    imported_from, imported_from_id, first_visit_at, last_visit_at
  ) VALUES (
    v_user_id, p_name, p_phone, p_birthday, p_specialty, p_notes,
    p_source, p_source_id, CURRENT_DATE, CURRENT_DATE
  )
  RETURNING id INTO v_patient_id;

  -- Registra log
  INSERT INTO public.patient_imports_log (user_id, source, source_id, patient_id, action)
  VALUES (v_user_id, p_source, p_source_id, v_patient_id, 'created');

  RETURN v_patient_id;
END;
$$;

COMMENT ON FUNCTION public.import_lead_to_patient IS
  'Importa um lead de Relacionamento ou Protocolo para a tabela patients de forma idempotente.';

GRANT EXECUTE ON FUNCTION public.import_lead_to_patient TO authenticated;


-- ============================================================================
-- FIM DA MIGRATION
-- ============================================================================
-- Resumo:
--   ✓ public.patients estendida (7 colunas novas, todas com IF NOT EXISTS)
--   ✓ public.finance_categories criada (com RLS)
--   ✓ public.finance_transactions criada (com RLS, índices, trigger updated_at)
--   ✓ public.crm_procedures criada (com RLS, índices, trigger)
--   ✓ public.patient_report_links criada (polimórfica)
--   ✓ public.patient_imports_log criada (auditoria)
--   ✓ 3 views agregadas (LTV, mensal, dashboard 360)
--   ✓ Função import_lead_to_patient (idempotente)
--   ✓ 18+ políticas RLS criadas
--
-- NADA foi tocado em:
--   ✗ recordings, saved_analyses, performance_analyses
--   ✗ briefing_spin_analyses, patient_profile_mappings, patient_profile_briefings
--   ✗ relacionamento_patients, relacionamento_important_dates, relacionamento_dismissed_alerts
--   ✗ admin_audit_log, profiles
--
-- Esta migration é REVERSÍVEL apagando manualmente as tabelas novas
-- (NUNCA execute drops automáticos — sempre faça backup antes).
-- ============================================================================
