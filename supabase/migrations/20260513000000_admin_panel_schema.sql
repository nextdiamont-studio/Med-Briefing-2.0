-- ============================================================================
-- Med Briefing — Painel de Gestão e Onboarding (Admin)
-- Migration idempotente · sem DROPs destrutivos · RLS endurecido
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUM de roles
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('user', 'admin', 'super_admin');
  END IF;
END$$;

-- ----------------------------------------------------------------------------
-- 2. Colunas em profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role            public.user_role NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS is_active       BOOLEAN          NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS deactivated_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deactivated_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_password_reset_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_role      ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

-- ----------------------------------------------------------------------------
-- 3. Tabela de auditoria
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email   TEXT NOT NULL,
  action        TEXT NOT NULL CHECK (action IN (
                  'create_user',
                  'update_profile',
                  'reset_password',
                  'deactivate_user',
                  'activate_user',
                  'promote_to_admin',
                  'demote_from_admin'
                )),
  target_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  target_email   TEXT,
  payload        JSONB NOT NULL DEFAULT '{}'::JSONB,
  ip_address     INET,
  user_agent     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_actor      ON public.admin_audit_log(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_target     ON public.admin_audit_log(target_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_action     ON public.admin_audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_created_at ON public.admin_audit_log(created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Funções utilitárias (SECURITY DEFINER → safe para usar em RLS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'super_admin')
      AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'super_admin'
      AND is_active = true
  );
$$;

-- ----------------------------------------------------------------------------
-- 5. RLS em public.profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 5.0 Substituir policies pré-existentes (mesma funcionalidade + bloqueio de
--     auto-alteração de role/is_active). Em RLS, múltiplas policies UPDATE
--     são combinadas com OR — manter a antiga junto criaria escalation.
DROP POLICY IF EXISTS "Users can view own profile"   ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

-- 5.1 self select
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_self_select') THEN
    CREATE POLICY profiles_self_select
      ON public.profiles
      FOR SELECT
      USING (auth.uid() = id);
  END IF;
END$$;

-- 5.2 self update (bloqueia auto-promoção e auto-desativação)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_self_update') THEN
    CREATE POLICY profiles_self_update
      ON public.profiles
      FOR UPDATE
      USING (auth.uid() = id)
      WITH CHECK (
        auth.uid() = id
        AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
        AND is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
      );
  END IF;
END$$;

-- 5.3 admin select (admin vê users; super_admin vê tudo)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_admin_select_all') THEN
    CREATE POLICY profiles_admin_select_all
      ON public.profiles
      FOR SELECT
      USING (
        public.is_admin()
        AND (
          public.is_super_admin()
          OR role = 'user'
          OR id = auth.uid()
        )
      );
  END IF;
END$$;

-- 5.4 admin update (somente users comuns; não pode promover via UPDATE)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_admin_update_users') THEN
    CREATE POLICY profiles_admin_update_users
      ON public.profiles
      FOR UPDATE
      USING (
        public.is_admin()
        AND role = 'user'
      )
      WITH CHECK (
        public.is_admin()
        AND role = 'user'
      );
  END IF;
END$$;

-- 5.5 super admin update (atualiza qualquer um; não pode rebaixar a si mesmo)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_super_admin_update_all') THEN
    CREATE POLICY profiles_super_admin_update_all
      ON public.profiles
      FOR UPDATE
      USING (public.is_super_admin())
      WITH CHECK (
        public.is_super_admin()
        AND NOT (id = auth.uid() AND role <> 'super_admin')
      );
  END IF;
END$$;

-- 5.6 insert direto bloqueado (criação só via Edge Function service_role ou trigger pós-signup)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_block_client_insert') THEN
    CREATE POLICY profiles_block_client_insert
      ON public.profiles
      FOR INSERT
      WITH CHECK (false);
  END IF;
END$$;

-- 5.7 delete bloqueado para todos os clients (regra de negócio)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='profiles'
                 AND policyname='profiles_block_all_delete') THEN
    CREATE POLICY profiles_block_all_delete
      ON public.profiles
      FOR DELETE
      USING (false);
  END IF;
END$$;

-- ----------------------------------------------------------------------------
-- 6. RLS em admin_audit_log
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_admin_select_own') THEN
    CREATE POLICY audit_admin_select_own
      ON public.admin_audit_log
      FOR SELECT
      USING (public.is_admin() AND actor_id = auth.uid());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_super_admin_select_all') THEN
    CREATE POLICY audit_super_admin_select_all
      ON public.admin_audit_log
      FOR SELECT
      USING (public.is_super_admin());
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_block_client_write') THEN
    CREATE POLICY audit_block_client_write
      ON public.admin_audit_log
      FOR INSERT
      WITH CHECK (false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_block_client_update') THEN
    CREATE POLICY audit_block_client_update
      ON public.admin_audit_log
      FOR UPDATE
      USING (false);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies
                 WHERE schemaname='public' AND tablename='admin_audit_log'
                 AND policyname='audit_block_client_delete') THEN
    CREATE POLICY audit_block_client_delete
      ON public.admin_audit_log
      FOR DELETE
      USING (false);
  END IF;
END$$;

-- ----------------------------------------------------------------------------
-- 7. Trigger de auditoria automática (role e is_active)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_profile_sensitive_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (OLD.role IS DISTINCT FROM NEW.role) THEN
    INSERT INTO public.admin_audit_log
      (actor_id, actor_email, action, target_user_id, target_email, payload)
    VALUES (
      auth.uid(),
      COALESCE((SELECT email FROM public.profiles WHERE id = auth.uid()), 'system'),
      CASE WHEN NEW.role IN ('admin','super_admin') THEN 'promote_to_admin'
           ELSE 'demote_from_admin' END,
      NEW.id,
      NEW.email,
      jsonb_build_object('old_role', OLD.role, 'new_role', NEW.role)
    );
  END IF;

  IF (OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    INSERT INTO public.admin_audit_log
      (actor_id, actor_email, action, target_user_id, target_email, payload)
    VALUES (
      auth.uid(),
      COALESCE((SELECT email FROM public.profiles WHERE id = auth.uid()), 'system'),
      CASE WHEN NEW.is_active THEN 'activate_user' ELSE 'deactivate_user' END,
      NEW.id,
      NEW.email,
      jsonb_build_object('old_is_active', OLD.is_active, 'new_is_active', NEW.is_active)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_sensitive_changes ON public.profiles;
CREATE TRIGGER trg_profile_sensitive_changes
  AFTER UPDATE OF role, is_active ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.log_profile_sensitive_changes();

-- ----------------------------------------------------------------------------
-- 8. Revogar DELETE para todos os roles client (defesa adicional)
-- ----------------------------------------------------------------------------
REVOKE DELETE ON public.profiles        FROM anon, authenticated;
REVOKE DELETE ON public.admin_audit_log FROM anon, authenticated;

-- FIM
