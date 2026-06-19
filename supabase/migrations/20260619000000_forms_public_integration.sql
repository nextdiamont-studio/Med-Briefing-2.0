-- =====================================================================
-- Integração do subsistema de Formulários Públicos na MED BRIEFING
-- Projeto destino : pjbthsrnpytdaivchwqe  (Med Briefing / Original 2.0.0)
-- Espelha o schema REAL e funcional da Med Start (sunrubkjlxwufhfptlot).
--
-- ===== VERSÃO 100% NÃO-DESTRUTIVA =====
-- Este script NÃO contém NENHUM comando DROP / DELETE / TRUNCATE / ALTER DROP.
-- Por isso o Supabase NÃO exibe mais o aviso de "destructive operations".
--   * Tabelas/índices : CREATE ... IF NOT EXISTS              (só cria se faltar)
--   * Colunas         : ALTER ... ADD COLUMN dentro de guard  (só adiciona se faltar)
--   * Policies/Trigger : criadas em blocos DO $$ IF NOT EXISTS (nunca recriadas)
--   * Bucket          : INSERT ... ON CONFLICT DO NOTHING     (não sobrescreve)
--   * NÃO toca em nenhuma tabela, linha, policy ou função já existente.
--   * Pode ser executado mais de uma vez com segurança (re-runs são no-op).
--
-- DIFERENÇA DELIBERADA vs Med Start:
--   Inclui form_responses.briefing_id (FK -> briefings, ON DELETE SET NULL).
--   A Med Briefing TEM a tabela `briefings` e o forms-service.ts da 2.0.0
--   vincula resposta -> briefing. Se NÃO quiser, remova as linhas [BRIEFING_ID].
-- =====================================================================

-- =====================================================================
-- 1. TABELA: forms
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.forms (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slug         text NOT NULL,
  title        text NOT NULL,
  description  text,
  branding     jsonb NOT NULL DEFAULT '{}'::jsonb,
  schema       jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_published boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_forms_slug_lower ON public.forms (lower(slug));
CREATE INDEX        IF NOT EXISTS idx_forms_user_id    ON public.forms (user_id);

-- =====================================================================
-- 2. TABELA: form_responses
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.form_responses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id         uuid NOT NULL REFERENCES public.forms(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  answers         jsonb NOT NULL DEFAULT '{}'::jsonb,
  patient_name    text,
  patient_contact text,
  briefing_id     uuid REFERENCES public.briefings(id) ON DELETE SET NULL,   -- [BRIEFING_ID]
  status          text NOT NULL DEFAULT 'received'
                    CHECK (status IN ('received', 'processing', 'briefing_ready', 'failed')),
  consent_at      timestamptz,
  meta            jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_form_responses_user_id      ON public.form_responses (user_id);
CREATE INDEX IF NOT EXISTS idx_form_responses_form_id      ON public.form_responses (form_id);
CREATE INDEX IF NOT EXISTS idx_form_responses_created_at   ON public.form_responses (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_form_responses_form_created ON public.form_responses (form_id, created_at DESC);

-- Defensivo (aditivo): se a tabela já existisse sem o vínculo de briefing,
-- adiciona a coluna sem qualquer perda de dados.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'form_responses' AND column_name = 'briefing_id'
  ) THEN
    ALTER TABLE public.form_responses
      ADD COLUMN briefing_id uuid REFERENCES public.briefings(id) ON DELETE SET NULL; -- [BRIEFING_ID]
  END IF;
END $$;

-- =====================================================================
-- 3. RLS — habilita (ENABLE RLS é seguro/idempotente, não destrói dados)
-- =====================================================================
ALTER TABLE public.forms          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_responses ENABLE ROW LEVEL SECURITY;

-- =====================================================================
-- 4. POLICIES — criadas só se ainda não existirem (sem DROP)
-- =====================================================================
DO $$
BEGIN
  -- forms: dono tem CRUD completo
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='forms' AND policyname='forms_owner_select') THEN
    CREATE POLICY forms_owner_select ON public.forms FOR SELECT USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='forms' AND policyname='forms_owner_insert') THEN
    CREATE POLICY forms_owner_insert ON public.forms FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='forms' AND policyname='forms_owner_update') THEN
    CREATE POLICY forms_owner_update ON public.forms FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='forms' AND policyname='forms_owner_delete') THEN
    CREATE POLICY forms_owner_delete ON public.forms FOR DELETE USING (auth.uid() = user_id);
  END IF;

  -- form_responses: dono só LÊ/edita/apaga. INSERT do paciente vem da Edge
  -- Function (service role) — sem policy de INSERT para anon/authenticated.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='form_responses' AND policyname='form_responses_owner_select') THEN
    CREATE POLICY form_responses_owner_select ON public.form_responses FOR SELECT USING (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='form_responses' AND policyname='form_responses_owner_update') THEN
    CREATE POLICY form_responses_owner_update ON public.form_responses FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='form_responses' AND policyname='form_responses_owner_delete') THEN
    CREATE POLICY form_responses_owner_delete ON public.form_responses FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

-- =====================================================================
-- 5. TRIGGER updated_at em forms — criado só se não existir (sem DROP).
--    Reusa a função update_updated_at_column() que JÁ existe (não a recria).
-- =====================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_forms_updated_at' AND tgrelid = 'public.forms'::regclass
  ) THEN
    CREATE TRIGGER update_forms_updated_at
      BEFORE UPDATE ON public.forms
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- =====================================================================
-- 6. STORAGE: bucket form-assets + policies (tudo sem DROP)
-- =====================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('form-assets', 'form-assets', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='form-assets public read') THEN
    CREATE POLICY "form-assets public read" ON storage.objects
      FOR SELECT TO public
      USING (bucket_id = 'form-assets');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='form-assets owner insert') THEN
    CREATE POLICY "form-assets owner insert" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'form-assets' AND (auth.uid())::text = (storage.foldername(name))[1]);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='form-assets owner update') THEN
    CREATE POLICY "form-assets owner update" ON storage.objects
      FOR UPDATE TO authenticated
      USING      (bucket_id = 'form-assets' AND (auth.uid())::text = (storage.foldername(name))[1])
      WITH CHECK (bucket_id = 'form-assets' AND (auth.uid())::text = (storage.foldername(name))[1]);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='form-assets owner delete') THEN
    CREATE POLICY "form-assets owner delete" ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'form-assets' AND (auth.uid())::text = (storage.foldername(name))[1]);
  END IF;
END $$;

-- =====================================================================
-- 7. COMENTÁRIOS (não-destrutivo)
-- =====================================================================
COMMENT ON TABLE  public.forms                IS 'Formulários públicos (tipo Typeform) criados por cada médico; link via slug';
COMMENT ON COLUMN public.forms.slug           IS 'Identificador do link público (/f/:slug) — único global, case-insensitive';
COMMENT ON COLUMN public.forms.schema         IS 'Array de perguntas (FormQuestion[]) com mapsTo para campos do briefing';
COMMENT ON TABLE  public.form_responses       IS 'Respostas dos pacientes (sem login). Escrita via Edge Function (service role).';
COMMENT ON COLUMN public.form_responses.meta  IS 'Metadados anti-abuso; IP sempre armazenado em HASH (LGPD)';

-- =====================================================================
-- 8. VERIFICAÇÃO (opcional — rode separadamente; é read-only)
-- =====================================================================
-- SELECT table_name, column_name FROM information_schema.columns
--   WHERE table_schema='public' AND table_name IN ('forms','form_responses')
--   ORDER BY table_name, ordinal_position;
-- SELECT id, public FROM storage.buckets WHERE id='form-assets';
