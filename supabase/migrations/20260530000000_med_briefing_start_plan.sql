-- ============================================================================
-- Med Briefing Start — Downsell por status de conta (campo `plan`)
-- Migration idempotente · sem DROPs destrutivos · RLS endurecido
-- ----------------------------------------------------------------------------
-- Adiciona o campo `plan` em profiles para distinguir o downsell (Start) da
-- aplicação completa (Full). Usuários existentes recebem 'full' por padrão
-- para não perderem acesso. O super_admin/admin define 'start' nos clientes
-- do downsell via Edge Function (admin-set-plan / admin-create-user).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Coluna `plan` em profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan TEXT NOT NULL DEFAULT 'full'
    CHECK (plan IN ('start', 'full'));

CREATE INDEX IF NOT EXISTS idx_profiles_plan ON public.profiles(plan);

-- ----------------------------------------------------------------------------
-- 2. Estende o CHECK de actions do audit log para incluir 'change_plan'
--    (recria a constraint de forma idempotente)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_audit_log
  DROP CONSTRAINT IF EXISTS admin_audit_log_action_check;

ALTER TABLE public.admin_audit_log
  ADD CONSTRAINT admin_audit_log_action_check CHECK (action IN (
    'create_user',
    'update_profile',
    'reset_password',
    'deactivate_user',
    'activate_user',
    'promote_to_admin',
    'demote_from_admin',
    'change_plan'
  ));

-- ----------------------------------------------------------------------------
-- 3. Recria a policy de self-update para também TRAVAR o campo `plan`
--    (impede um usuário Start de se auto-promover para Full).
--    Mantém o bloqueio já existente de role/is_active.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_self_update ON public.profiles;

CREATE POLICY profiles_self_update
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role      = (SELECT p.role      FROM public.profiles p WHERE p.id = auth.uid())
    AND is_active = (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid())
    AND plan      = (SELECT p.plan      FROM public.profiles p WHERE p.id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 4. Trigger de auditoria: registra mudanças de `plan` (além de role/is_active)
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

  IF (OLD.plan IS DISTINCT FROM NEW.plan) THEN
    INSERT INTO public.admin_audit_log
      (actor_id, actor_email, action, target_user_id, target_email, payload)
    VALUES (
      auth.uid(),
      COALESCE((SELECT email FROM public.profiles WHERE id = auth.uid()), 'system'),
      'change_plan',
      NEW.id,
      NEW.email,
      jsonb_build_object('old_plan', OLD.plan, 'new_plan', NEW.plan)
    );
  END IF;

  RETURN NEW;
END;
$$;

-- Atualiza o trigger para também disparar quando `plan` mudar
DROP TRIGGER IF EXISTS trg_profile_sensitive_changes ON public.profiles;
CREATE TRIGGER trg_profile_sensitive_changes
  AFTER UPDATE OF role, is_active, plan ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.log_profile_sensitive_changes();

-- ----------------------------------------------------------------------------
-- 5. Helper: retorna o plano do usuário atual (útil em RLS de outras tabelas)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_plan()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT plan FROM public.profiles WHERE id = auth.uid();
$$;

-- FIM
