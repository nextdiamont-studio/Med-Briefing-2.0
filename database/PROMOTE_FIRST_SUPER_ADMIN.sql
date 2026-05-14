-- ============================================================================
-- Bootstrap do primeiro super_admin do painel de Gestão e Onboarding
-- Executar UMA ÚNICA VEZ no SQL Editor do Supabase.
-- Após este UPDATE, o usuário poderá promover os demais admins pelo painel.
-- ============================================================================

UPDATE public.profiles
SET
  role       = 'super_admin',
  is_active  = true,
  updated_at = NOW()
WHERE id = 'd4d301f7-c8d0-4d2b-81cb-ccedc513baf4'   -- Felipe Carlos Lemes (lemescoprodutor@gmail.com)
RETURNING id, full_name, email, role, is_active;
