-- Migration: Formulários públicos (tipo Typeform) → Briefing
-- Description: Cada médico cria um formulário personalizável com link público
--   próprio (/f/:slug). O paciente preenche SEM login; as respostas alimentam a
--   Análise de Briefing, gerada SOB DEMANDA pelo médico (botão "Gerar análise").
-- Isolamento: RLS owner por user_id (mesmo padrão de patients/recordings).
-- O canal público (leitura por slug + submit) passa por Edge Functions com
--   service role — o cliente anon NUNCA insere/lê estas tabelas diretamente.
-- Date: 2026-06-17

-- ====================================================
-- TABELA: forms (definição do formulário, do médico)
-- ====================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'forms') THEN
    CREATE TABLE public.forms (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      slug         TEXT NOT NULL,
      title        TEXT NOT NULL,
      description  TEXT,
      branding     JSONB NOT NULL DEFAULT '{}'::jsonb,
      schema       JSONB NOT NULL DEFAULT '[]'::jsonb,
      is_published BOOLEAN NOT NULL DEFAULT false,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  END IF;
END $$;

-- slug único GLOBAL (case-insensitive) — o link de um médico nunca colide com o de outro
CREATE UNIQUE INDEX IF NOT EXISTS idx_forms_slug_lower ON public.forms (lower(slug));
CREATE INDEX IF NOT EXISTS idx_forms_user_id ON public.forms (user_id);

-- ====================================================
-- TABELA: form_responses (respostas dos pacientes, sem login)
-- ====================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'form_responses') THEN
    CREATE TABLE public.form_responses (
      id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      form_id         UUID NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
      user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, -- denormalizado p/ RLS simples
      answers         JSONB NOT NULL DEFAULT '{}'::jsonb,
      patient_name    TEXT,
      patient_contact TEXT,
      briefing_id     UUID REFERENCES public.briefings(id) ON DELETE SET NULL,
      status          TEXT NOT NULL DEFAULT 'received'
                       CHECK (status IN ('received', 'processing', 'briefing_ready', 'failed')),
      consent_at      TIMESTAMPTZ,
      meta            JSONB NOT NULL DEFAULT '{}'::jsonb, -- { ipHash, userAgent } — IP sempre em HASH (LGPD)
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_form_responses_user_id ON public.form_responses (user_id);
CREATE INDEX IF NOT EXISTS idx_form_responses_form_id ON public.form_responses (form_id);
CREATE INDEX IF NOT EXISTS idx_form_responses_created_at ON public.form_responses (created_at DESC);

-- ====================================================
-- TRIGGER updated_at (reusa update_updated_at_column())
-- ====================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_forms_updated_at ON public.forms;
CREATE TRIGGER update_forms_updated_at
  BEFORE UPDATE ON public.forms
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ====================================================
-- ROW LEVEL SECURITY
-- ====================================================

ALTER TABLE public.forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_responses ENABLE ROW LEVEL SECURITY;

-- forms: o dono tem CRUD completo; ninguém mais acessa via cliente.
-- (super_admin read-only já é coberto pelo loop genérico de super_admin_read_access.sql)
DROP POLICY IF EXISTS forms_owner_select ON public.forms;
CREATE POLICY forms_owner_select ON public.forms
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS forms_owner_insert ON public.forms;
CREATE POLICY forms_owner_insert ON public.forms
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS forms_owner_update ON public.forms;
CREATE POLICY forms_owner_update ON public.forms
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS forms_owner_delete ON public.forms;
CREATE POLICY forms_owner_delete ON public.forms
  FOR DELETE USING (auth.uid() = user_id);

-- form_responses: o dono SÓ LÊ. A escrita (submit do paciente) vem da Edge
-- Function via service role, que bypassa o RLS. Nenhuma policy de INSERT para
-- anon/authenticated → impossível floodar/ler a tabela direto pela API REST.
DROP POLICY IF EXISTS form_responses_owner_select ON public.form_responses;
CREATE POLICY form_responses_owner_select ON public.form_responses
  FOR SELECT USING (auth.uid() = user_id);

-- O dono pode marcar/excluir respostas (ex.: limpar spam, vincular briefing manualmente).
DROP POLICY IF EXISTS form_responses_owner_update ON public.form_responses;
CREATE POLICY form_responses_owner_update ON public.form_responses
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS form_responses_owner_delete ON public.form_responses;
CREATE POLICY form_responses_owner_delete ON public.form_responses
  FOR DELETE USING (auth.uid() = user_id);

-- ====================================================
-- COMENTÁRIOS
-- ====================================================

COMMENT ON TABLE public.forms IS 'Formulários públicos (tipo Typeform) criados por cada médico; link via slug';
COMMENT ON COLUMN public.forms.slug IS 'Identificador do link público (/f/:slug) — único global, case-insensitive';
COMMENT ON COLUMN public.forms.schema IS 'Array de perguntas (FormQuestion[]) com mapsTo para campos do briefing';
COMMENT ON TABLE public.form_responses IS 'Respostas dos pacientes (sem login). Escrita via Edge Function (service role).';
COMMENT ON COLUMN public.form_responses.meta IS 'Metadados anti-abuso; IP sempre armazenado em HASH (LGPD)';
