-- ============================================================================
-- Med Briefing — SCHEMA COMPLETO DE GERENCIAMENTO DE CONTAS / LOGINS
-- ----------------------------------------------------------------------------
-- Arquivo de REFERÊNCIA consolidado (idempotente). Reúne, num único lugar,
-- tudo que envolve autenticação, perfis, papéis (role), plano (Start/Full),
-- status da conta (ativo/inativo) e auditoria administrativa.
--
-- Pode ser rodado de ponta a ponta num banco Supabase local para testes:
--   supabase db reset            (aplica migrations) ou
--   psql "$DATABASE_URL" -f supabase/schema/account-management-schema.sql
--
-- NÃO contém DROPs destrutivos de dados. Seguro para reexecução.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. TABELA: profiles  (espelha auth.users, 1:1 via id)
-- ----------------------------------------------------------------------------
-- A row é criada automaticamente por trigger no signup (handle_new_user).
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id                      UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name               TEXT        NOT NULL DEFAULT '',
  email                   TEXT        NOT NULL DEFAULT '',
  avatar_url              TEXT,
  specialty               TEXT        NOT NULL DEFAULT '',
  clinic_name             TEXT,
  phone                   TEXT,
  onboarding_completed    BOOLEAN     NOT NULL DEFAULT false,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 1.1 ENUM de papéis (role)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('user', 'admin', 'super_admin');
  END IF;
END$$;

-- ----------------------------------------------------------------------------
-- 1.2 Colunas de gestão de conta
--   role        → permissão (user / admin / super_admin)
--   plan        → produto contratado: 'start' (downsell) | 'full' (completo)
--   is_active   → conta ativa? (false = login bloqueado, dados preservados)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role                   public.user_role NOT NULL DEFAULT 'user',
  ADD COLUMN IF NOT EXISTS plan                   TEXT             NOT NULL DEFAULT 'full'
    CHECK (plan IN ('start', 'full')),
  ADD COLUMN IF NOT EXISTS is_active              BOOLEAN          NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS deactivated_at         TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deactivated_by         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS created_by             UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS last_password_reset_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_profiles_role      ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_plan      ON public.profiles(plan);
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON public.profiles(is_active);

-- ============================================================================
-- 2. TABELA: admin_audit_log  (trilha de auditoria de ações sensíveis)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email    TEXT NOT NULL,
  action         TEXT NOT NULL CHECK (action IN (
                   'create_user',
                   'update_profile',
                   'reset_password',
                   'deactivate_user',
                   'activate_user',
                   'promote_to_admin',
                   'demote_from_admin',
                   'change_plan'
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

-- ============================================================================
-- 3. FUNÇÕES UTILITÁRIAS  (SECURITY DEFINER → seguras para uso em RLS)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT role FROM public.profiles WHERE id = auth.uid(); $$;

CREATE OR REPLACE FUNCTION public.current_user_plan()
RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT plan FROM public.profiles WHERE id = auth.uid(); $$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin','super_admin') AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin' AND is_active = true
  );
$$;

-- ============================================================================
-- 4. TRIGGER: cria profile automaticamente no signup
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 5. TRIGGER: auditoria automática de mudanças sensíveis (role / is_active / plan)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.log_profile_sensitive_changes()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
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
      NEW.id, NEW.email,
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
      NEW.id, NEW.email,
      jsonb_build_object('old_is_active', OLD.is_active, 'new_is_active', NEW.is_active)
    );
  END IF;

  IF (OLD.plan IS DISTINCT FROM NEW.plan) THEN
    INSERT INTO public.admin_audit_log
      (actor_id, actor_email, action, target_user_id, target_email, payload)
    VALUES (
      auth.uid(),
      COALESCE((SELECT email FROM public.profiles WHERE id = auth.uid()), 'system'),
      'change_plan',
      NEW.id, NEW.email,
      jsonb_build_object('old_plan', OLD.plan, 'new_plan', NEW.plan)
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profile_sensitive_changes ON public.profiles;
CREATE TRIGGER trg_profile_sensitive_changes
  AFTER UPDATE OF role, is_active, plan ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.log_profile_sensitive_changes();

-- ============================================================================
-- 6. RLS — public.profiles
-- ----------------------------------------------------------------------------
-- Regras:
--   • usuário vê e edita só o próprio profile, MAS não pode mudar role/plan/is_active
--   • admin vê/edita usuários comuns (role='user')
--   • super_admin vê/edita todos (não pode rebaixar a si mesmo)
--   • INSERT só via service_role (Edge Function) ou trigger de signup
--   • DELETE bloqueado (política de retenção)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile"   ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS profiles_self_select           ON public.profiles;
DROP POLICY IF EXISTS profiles_self_update           ON public.profiles;
DROP POLICY IF EXISTS profiles_admin_select_all      ON public.profiles;
DROP POLICY IF EXISTS profiles_admin_update_users    ON public.profiles;
DROP POLICY IF EXISTS profiles_super_admin_update_all ON public.profiles;
DROP POLICY IF EXISTS profiles_block_client_insert   ON public.profiles;
DROP POLICY IF EXISTS profiles_block_all_delete      ON public.profiles;

-- 6.1 self select
CREATE POLICY profiles_self_select
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

-- 6.2 self update (NÃO pode alterar role, is_active nem plan)
CREATE POLICY profiles_self_update
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role      = (SELECT p.role      FROM public.profiles p WHERE p.id = auth.uid())
    AND is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
    AND plan      = (SELECT p.plan      FROM public.profiles p WHERE p.id = auth.uid())
  );

-- 6.3 admin select
CREATE POLICY profiles_admin_select_all
  ON public.profiles FOR SELECT
  USING (
    public.is_admin()
    AND (public.is_super_admin() OR role = 'user' OR id = auth.uid())
  );

-- 6.4 admin update (somente users comuns)
CREATE POLICY profiles_admin_update_users
  ON public.profiles FOR UPDATE
  USING (public.is_admin() AND role = 'user')
  WITH CHECK (public.is_admin() AND role = 'user');

-- 6.5 super admin update (todos; não rebaixa a si mesmo)
CREATE POLICY profiles_super_admin_update_all
  ON public.profiles FOR UPDATE
  USING (public.is_super_admin())
  WITH CHECK (
    public.is_super_admin()
    AND NOT (id = auth.uid() AND role <> 'super_admin')
  );

-- 6.6 INSERT direto bloqueado (só service_role / trigger)
CREATE POLICY profiles_block_client_insert
  ON public.profiles FOR INSERT
  WITH CHECK (false);

-- 6.7 DELETE bloqueado
CREATE POLICY profiles_block_all_delete
  ON public.profiles FOR DELETE
  USING (false);

-- ============================================================================
-- 7. RLS — public.admin_audit_log
-- ----------------------------------------------------------------------------
-- admin vê suas próprias ações; super_admin vê tudo; nenhum client escreve.
-- ============================================================================
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_admin_select_own       ON public.admin_audit_log;
DROP POLICY IF EXISTS audit_super_admin_select_all ON public.admin_audit_log;
DROP POLICY IF EXISTS audit_block_client_write     ON public.admin_audit_log;
DROP POLICY IF EXISTS audit_block_client_update    ON public.admin_audit_log;
DROP POLICY IF EXISTS audit_block_client_delete    ON public.admin_audit_log;

CREATE POLICY audit_admin_select_own
  ON public.admin_audit_log FOR SELECT
  USING (public.is_admin() AND actor_id = auth.uid());

CREATE POLICY audit_super_admin_select_all
  ON public.admin_audit_log FOR SELECT
  USING (public.is_super_admin());

CREATE POLICY audit_block_client_write
  ON public.admin_audit_log FOR INSERT
  WITH CHECK (false);

CREATE POLICY audit_block_client_update
  ON public.admin_audit_log FOR UPDATE
  USING (false);

CREATE POLICY audit_block_client_delete
  ON public.admin_audit_log FOR DELETE
  USING (false);

-- ============================================================================
-- 8. Defesa adicional: revoga DELETE de clients
-- ============================================================================
REVOKE DELETE ON public.profiles        FROM anon, authenticated;
REVOKE DELETE ON public.admin_audit_log FROM anon, authenticated;

-- ============================================================================
-- 9. SEED para testes locais (OPCIONAL — descomente para popular)
-- ----------------------------------------------------------------------------
-- Para testar os 2 planos rapidamente, promova manualmente um usuário já
-- cadastrado. Troque o e-mail pelos seus usuários de teste.
--
--   UPDATE public.profiles SET role = 'super_admin'
--     WHERE email = 'admin@medbriefing.local';
--
--   UPDATE public.profiles SET plan = 'start'
--     WHERE email = 'cliente.start@medbriefing.local';
--
--   UPDATE public.profiles SET plan = 'full'
--     WHERE email = 'cliente.full@medbriefing.local';
-- ============================================================================

-- FIM
