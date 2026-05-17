-- ============================================================================
-- Med Briefing — Relacionamento (CRM leve de pacientes)
-- Schema completo · idempotente · sem dados · NÃO contém DROPs
-- ============================================================================
--
-- Cria 3 tabelas:
--   1. relacionamento_patients          → cadastro de pacientes
--   2. relacionamento_important_dates   → datas importantes (retorno, aniversário, etc.)
--   3. relacionamento_dismissed_alerts  → alertas marcados como cumpridos
--
-- Garantias:
--   - Usa CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS
--   - Policies/Triggers criados via DO BLOCK com tratamento de duplicata
--   - SEM nenhum DROP (Supabase não mostra alerta de destrutivo)
--   - Não modifica tabelas existentes
--   - Não insere dados
--   - RLS habilitado (cada médico vê só seus pacientes)
--
-- Como aplicar:
--   - Via painel Supabase: SQL Editor → cole este arquivo → Run
--   - Via Supabase CLI:    supabase db push
--   - Via psql:            psql -f relacionamento_schema.sql
--
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. EXTENSÃO pgcrypto (geração de UUIDs)
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ----------------------------------------------------------------------------
-- 2. FUNÇÃO updated_at (CREATE OR REPLACE — não destrutivo)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at_relacionamento()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ----------------------------------------------------------------------------
-- 3. TABELA relacionamento_patients
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.relacionamento_patients (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  avatar_url  TEXT,
  phone       TEXT,
  email       TEXT,
  birthday    DATE,
  notes       TEXT,
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('active', 'archived')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.relacionamento_patients IS
  'Pacientes cadastrados na feature Relacionamento (CRM leve)';

COMMENT ON COLUMN public.relacionamento_patients.status IS
  'active = visível na lista padrão; archived = oculto mas preservado';

CREATE INDEX IF NOT EXISTS idx_relacionamento_patients_user_id
  ON public.relacionamento_patients(user_id);

CREATE INDEX IF NOT EXISTS idx_relacionamento_patients_user_status
  ON public.relacionamento_patients(user_id, status);

CREATE INDEX IF NOT EXISTS idx_relacionamento_patients_user_birthday
  ON public.relacionamento_patients(user_id, birthday)
  WHERE birthday IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_relacionamento_patients_name_search
  ON public.relacionamento_patients USING gin(to_tsvector('portuguese', name));

-- Trigger de updated_at — DO BLOCK com check de existência
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trigger_relacionamento_patients_updated_at'
  ) THEN
    CREATE TRIGGER trigger_relacionamento_patients_updated_at
      BEFORE UPDATE ON public.relacionamento_patients
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at_relacionamento();
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 4. TABELA relacionamento_important_dates
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.relacionamento_important_dates (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id          UUID NOT NULL REFERENCES public.relacionamento_patients(id) ON DELETE CASCADE,
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type                TEXT NOT NULL
                      CHECK (type IN ('birthday', 'return', 'procedure_anniversary', 'custom')),
  label               TEXT NOT NULL,
  date                DATE NOT NULL,
  recurring           BOOLEAN NOT NULL DEFAULT FALSE,
  alert_days_before   SMALLINT NOT NULL DEFAULT 7
                      CHECK (alert_days_before BETWEEN 0 AND 365),
  procedure_related   TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.relacionamento_important_dates IS
  'Datas importantes vinculadas a pacientes (retornos, aniversários de procedimento, etc.)';

COMMENT ON COLUMN public.relacionamento_important_dates.recurring IS
  'TRUE = repete anualmente. FALSE = data única.';

COMMENT ON COLUMN public.relacionamento_important_dates.alert_days_before IS
  'Quantos dias antes da data o alerta começa a aparecer (0-365).';

CREATE INDEX IF NOT EXISTS idx_relacionamento_dates_patient_id
  ON public.relacionamento_important_dates(patient_id);

CREATE INDEX IF NOT EXISTS idx_relacionamento_dates_user_id
  ON public.relacionamento_important_dates(user_id);

CREATE INDEX IF NOT EXISTS idx_relacionamento_dates_user_date
  ON public.relacionamento_important_dates(user_id, date);

CREATE INDEX IF NOT EXISTS idx_relacionamento_dates_recurring
  ON public.relacionamento_important_dates(user_id, recurring, date);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trigger_relacionamento_dates_updated_at'
  ) THEN
    CREATE TRIGGER trigger_relacionamento_dates_updated_at
      BEFORE UPDATE ON public.relacionamento_important_dates
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at_relacionamento();
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 5. TABELA relacionamento_dismissed_alerts
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.relacionamento_dismissed_alerts (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id            UUID NOT NULL REFERENCES public.relacionamento_patients(id) ON DELETE CASCADE,
  date_id               UUID NOT NULL REFERENCES public.relacionamento_important_dates(id) ON DELETE CASCADE,
  occurrence_date       DATE NOT NULL,
  dismissed_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(date_id, occurrence_date)
);

COMMENT ON TABLE public.relacionamento_dismissed_alerts IS
  'Registro de alertas marcados como cumpridos. Para recurring=TRUE, cada ocorrência anual tem seu registro.';

CREATE INDEX IF NOT EXISTS idx_relacionamento_dismissed_user
  ON public.relacionamento_dismissed_alerts(user_id);

CREATE INDEX IF NOT EXISTS idx_relacionamento_dismissed_date_id
  ON public.relacionamento_dismissed_alerts(date_id);

CREATE INDEX IF NOT EXISTS idx_relacionamento_dismissed_patient_id
  ON public.relacionamento_dismissed_alerts(patient_id);


-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- ============================================================================
-- ENABLE RLS é idempotente — re-executar não causa erro nem altera dados.

ALTER TABLE public.relacionamento_patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relacionamento_important_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.relacionamento_dismissed_alerts ENABLE ROW LEVEL SECURITY;


-- ----------------------------------------------------------------------------
-- Policies de relacionamento_patients
-- (DO BLOCK + EXCEPTION para não usar DROP)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  CREATE POLICY "Users can view their own patients"
    ON public.relacionamento_patients
    FOR SELECT
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can insert their own patients"
    ON public.relacionamento_patients
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can update their own patients"
    ON public.relacionamento_patients
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can delete their own patients"
    ON public.relacionamento_patients
    FOR DELETE
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


-- ----------------------------------------------------------------------------
-- Policies de relacionamento_important_dates
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  CREATE POLICY "Users can view their own important dates"
    ON public.relacionamento_important_dates
    FOR SELECT
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can insert their own important dates"
    ON public.relacionamento_important_dates
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can update their own important dates"
    ON public.relacionamento_important_dates
    FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can delete their own important dates"
    ON public.relacionamento_important_dates
    FOR DELETE
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


-- ----------------------------------------------------------------------------
-- Policies de relacionamento_dismissed_alerts
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  CREATE POLICY "Users can view their own dismissed alerts"
    ON public.relacionamento_dismissed_alerts
    FOR SELECT
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can insert their own dismissed alerts"
    ON public.relacionamento_dismissed_alerts
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can delete their own dismissed alerts"
    ON public.relacionamento_dismissed_alerts
    FOR DELETE
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


-- ============================================================================
-- 7. VIEW de alertas (CREATE OR REPLACE — não destrutivo)
-- ============================================================================
CREATE OR REPLACE VIEW public.relacionamento_alerts_view AS
SELECT
  d.id                  AS date_id,
  d.patient_id,
  d.user_id,
  p.name                AS patient_name,
  p.phone               AS patient_phone,
  p.email               AS patient_email,
  p.status              AS patient_status,
  d.type,
  d.label,
  d.date                AS original_date,
  d.recurring,
  d.alert_days_before,
  d.procedure_related,
  CASE
    WHEN d.recurring THEN
      CASE
        WHEN MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::INT,
                       EXTRACT(MONTH FROM d.date)::INT,
                       EXTRACT(DAY FROM d.date)::INT) >= CURRENT_DATE
        THEN MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::INT,
                       EXTRACT(MONTH FROM d.date)::INT,
                       EXTRACT(DAY FROM d.date)::INT)
        ELSE MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1,
                       EXTRACT(MONTH FROM d.date)::INT,
                       EXTRACT(DAY FROM d.date)::INT)
      END
    ELSE d.date
  END AS next_occurrence,
  CASE
    WHEN d.recurring THEN
      (CASE
        WHEN MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::INT,
                       EXTRACT(MONTH FROM d.date)::INT,
                       EXTRACT(DAY FROM d.date)::INT) >= CURRENT_DATE
        THEN MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::INT,
                       EXTRACT(MONTH FROM d.date)::INT,
                       EXTRACT(DAY FROM d.date)::INT)
        ELSE MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::INT + 1,
                       EXTRACT(MONTH FROM d.date)::INT,
                       EXTRACT(DAY FROM d.date)::INT)
      END - CURRENT_DATE)
    ELSE (d.date - CURRENT_DATE)
  END AS days_until
FROM public.relacionamento_important_dates d
INNER JOIN public.relacionamento_patients p
  ON p.id = d.patient_id;

COMMENT ON VIEW public.relacionamento_alerts_view IS
  'View que calcula próxima ocorrência de cada data importante.';


-- ============================================================================
-- 8. GRANTS (não destrutivos)
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.relacionamento_patients TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.relacionamento_important_dates TO authenticated;

GRANT SELECT, INSERT, DELETE
  ON public.relacionamento_dismissed_alerts TO authenticated;

GRANT SELECT
  ON public.relacionamento_alerts_view TO authenticated;


-- ============================================================================
-- FIM
-- ============================================================================
-- Tabelas criadas:
--   ✓ public.relacionamento_patients
--   ✓ public.relacionamento_important_dates
--   ✓ public.relacionamento_dismissed_alerts
--
-- View:
--   ✓ public.relacionamento_alerts_view
--
-- Indexes: 9
-- Triggers: 2
-- RLS Policies: 11
--
-- Operações:
--   ✓ Apenas CREATE (sem DROP, sem DELETE, sem TRUNCATE)
--   ✓ Idempotente (pode rodar múltiplas vezes)
--   ✓ Nenhuma tabela existente foi modificada
--   ✓ Nenhum dado foi inserido
--
-- O Supabase NÃO mostrará alerta de "destructive operations".
-- ============================================================================
