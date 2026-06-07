-- ============================================================================
-- Med Briefing — Acesso de leitura do Super Admin (visualização read-only)
-- Migration idempotente · concede SOMENTE leitura (SELECT) · sem DROPs destrutivos
-- ----------------------------------------------------------------------------
-- Objetivo: permitir que um super_admin VISUALIZE os dados de qualquer conta de
-- cliente para fins de análise/suporte, sem alterar nada. Nenhuma policy de
-- INSERT/UPDATE/DELETE é concedida — o acesso é estritamente read-only.
--
-- Depende de public.is_super_admin() (criada em 20260513000000_admin_panel_schema).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Policy de leitura para super_admin em TODAS as tabelas de dados (RLS on)
--    Percorre o schema public dinamicamente, exceto tabelas com regras próprias
--    (profiles, admin_audit_log) já cobertas pela migration do painel admin.
--    Re-rode esta migration ao criar novas tabelas para estendê-las também.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN
    SELECT c.relname
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
      AND c.relrowsecurity = true
      AND c.relname NOT IN ('profiles', 'admin_audit_log')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS super_admin_read_all ON public.%I;', t.relname
    );
    EXECUTE format(
      'CREATE POLICY super_admin_read_all ON public.%I '
      'FOR SELECT TO authenticated USING (public.is_super_admin());',
      t.relname
    );
  END LOOP;
END$$;

-- ----------------------------------------------------------------------------
-- 2. Registrar o evento de acesso na auditoria existente
--    Estende o CHECK de admin_audit_log.action com 'impersonate_account'.
--    Descobre o nome real da constraint (pode variar entre migrations).
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  cname text;
BEGIN
  SELECT con.conname INTO cname
  FROM pg_constraint con
  JOIN pg_class rel    ON rel.oid = con.conrelid
  JOIN pg_namespace ns ON ns.oid = rel.relnamespace
  WHERE ns.nspname = 'public'
    AND rel.relname = 'admin_audit_log'
    AND con.contype = 'c'
    AND pg_get_constraintdef(con.oid) ILIKE '%action%'
  LIMIT 1;

  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.admin_audit_log DROP CONSTRAINT %I', cname);
  END IF;

  ALTER TABLE public.admin_audit_log
    ADD CONSTRAINT admin_audit_log_action_check
    CHECK (action IN (
      'create_user',
      'update_profile',
      'reset_password',
      'deactivate_user',
      'activate_user',
      'promote_to_admin',
      'demote_from_admin',
      'change_plan',
      'impersonate_account'
    ));
END$$;

-- ----------------------------------------------------------------------------
-- 3. RPC para registrar o acesso a uma conta (chamada pelo front)
--    SECURITY DEFINER → ignora o bloqueio de INSERT do client em admin_audit_log.
--    Valida internamente que o chamador é super_admin ativo.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_account_access(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_email  text;
  v_target_email text;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'forbidden: super_admin required';
  END IF;

  SELECT email INTO v_actor_email  FROM public.profiles WHERE id = auth.uid();
  SELECT email INTO v_target_email FROM public.profiles WHERE id = target_user_id;

  INSERT INTO public.admin_audit_log
    (actor_id, actor_email, action, target_user_id, target_email, payload)
  VALUES (
    auth.uid(),
    COALESCE(v_actor_email, 'system'),
    'impersonate_account',
    target_user_id,
    v_target_email,
    jsonb_build_object('mode', 'read_only', 'via', 'admin_panel')
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.log_account_access(uuid) TO authenticated;

-- FIM
