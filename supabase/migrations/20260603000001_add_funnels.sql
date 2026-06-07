-- ============================================================================
-- Med Briefing — Funis de Origem (mapeamento de captação do cliente)
-- Schema completo · idempotente · sem dados · NÃO contém DROPs destrutivos
-- ============================================================================
--
-- Cria:
--   1. public.funnels                       → catálogo de funis por usuário
--   2. relacionamento_patients.funnel_id    → origem do cliente no CRM
--   3. patients.funnel_id                   → origem do cliente na Gestão
--
-- Garantias:
--   - CREATE TABLE / COLUMN IF NOT EXISTS (via information_schema)
--   - Policies/Triggers via DO BLOCK com tratamento de duplicata (sem DROP)
--   - RLS habilitado (cada médico vê só seus próprios funis)
--   - funnel_id é NULLABLE → clientes existentes não quebram
--   - ON DELETE SET NULL → apagar um funil não apaga o cliente
--
-- Como aplicar:
--   - Painel Supabase: SQL Editor → cole este arquivo → Run
--   - Supabase CLI:    supabase db push
--
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. EXTENSÃO pgcrypto (geração de UUIDs)
-- ----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ----------------------------------------------------------------------------
-- 2. FUNÇÃO updated_at (CREATE OR REPLACE — não destrutivo)
--    Reutiliza o padrão já existente no projeto.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at_funnels()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- ----------------------------------------------------------------------------
-- 3. TABELA funnels
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.funnels (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  color       TEXT,                              -- hex p/ badge (ex: '#7C3AED')
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,     -- soft-disable sem apagar histórico
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT funnels_user_name_unique UNIQUE (user_id, name)
);

COMMENT ON TABLE public.funnels IS
  'Funis de origem (captação) cadastrados por cada médico. Personalizáveis.';
COMMENT ON COLUMN public.funnels.is_active IS
  'FALSE = desativado: some das opções de novos cadastros mas preserva histórico.';

CREATE INDEX IF NOT EXISTS idx_funnels_user_id
  ON public.funnels(user_id);

CREATE INDEX IF NOT EXISTS idx_funnels_user_active
  ON public.funnels(user_id, is_active);

-- Trigger de updated_at — DO BLOCK com check de existência
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_funnels_updated_at'
  ) THEN
    CREATE TRIGGER trigger_funnels_updated_at
      BEFORE UPDATE ON public.funnels
      FOR EACH ROW
      EXECUTE FUNCTION public.set_updated_at_funnels();
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS) — funnels
-- ----------------------------------------------------------------------------
ALTER TABLE public.funnels ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  CREATE POLICY "Users can view their own funnels"
    ON public.funnels FOR SELECT
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can insert their own funnels"
    ON public.funnels FOR INSERT
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can update their own funnels"
    ON public.funnels FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY "Users can delete their own funnels"
    ON public.funnels FOR DELETE
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.funnels TO authenticated;


-- ----------------------------------------------------------------------------
-- 5. COLUNA funnel_id em relacionamento_patients (CRM)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'relacionamento_patients'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'relacionamento_patients' AND column_name = 'funnel_id'
  ) THEN
    ALTER TABLE public.relacionamento_patients
      ADD COLUMN funnel_id UUID REFERENCES public.funnels(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_relacionamento_patients_funnel
      ON public.relacionamento_patients(user_id, funnel_id);
  END IF;
END $$;


-- ----------------------------------------------------------------------------
-- 6. COLUNA funnel_id em patients (Gestão)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'patients'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'patients' AND column_name = 'funnel_id'
  ) THEN
    ALTER TABLE public.patients
      ADD COLUMN funnel_id UUID REFERENCES public.funnels(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_patients_funnel
      ON public.patients(user_id, funnel_id);
  END IF;
END $$;


-- ============================================================================
-- FIM
-- ============================================================================
-- Criado:
--   ✓ public.funnels (+ RLS, 4 policies, trigger, 2 índices)
--   ✓ relacionamento_patients.funnel_id (FK ON DELETE SET NULL, índice)
--   ✓ patients.funnel_id (FK ON DELETE SET NULL, índice)
--
-- Operações: apenas CREATE/ALTER ADD (sem DROP, DELETE ou TRUNCATE)
-- Idempotente: pode rodar múltiplas vezes sem erro.
-- ============================================================================
