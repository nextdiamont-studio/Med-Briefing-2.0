-- =====================================================
-- SCRIPT DE REMOÇÃO DO SISTEMA DE ANÁLISES
-- =====================================================
-- Este script remove TODAS as tabelas, índices, triggers e políticas RLS
-- relacionadas ao sistema de análises, mantendo apenas áudios e transcrições.
--
-- ATENÇÃO: Esta operação é IRREVERSÍVEL e irá deletar todos os dados de análises!
--
-- Execute este script com cuidado em ambiente de produção.
-- =====================================================

-- Desabilitar triggers temporariamente para evitar conflitos
SET session_replication_role = replica;

-- =====================================================
-- PASSO 1: REMOVER TABELAS DE ANÁLISE DE PERFORMANCE
-- =====================================================

-- Remover tabelas de detalhes de análise de performance (ordem inversa de dependências)
DROP TABLE IF EXISTS fatal_errors_checklist CASCADE;
DROP TABLE IF EXISTS essential_control_points CASCADE;
DROP TABLE IF EXISTS critical_observations CASCADE;
DROP TABLE IF EXISTS final_coaching_plans CASCADE;
DROP TABLE IF EXISTS errors_for_correction CASCADE;
DROP TABLE IF EXISTS identified_strengths CASCADE;
DROP TABLE IF EXISTS training_scripts CASCADE;
DROP TABLE IF EXISTS critical_errors CASCADE;
DROP TABLE IF EXISTS lost_sale_details CASCADE;
DROP TABLE IF EXISTS analysis_steps CASCADE;
DROP TABLE IF EXISTS analysis_phases CASCADE;

-- Remover tabela principal de análises de performance
DROP TABLE IF EXISTS performance_analyses CASCADE;

-- =====================================================
-- PASSO 2: REMOVER TABELAS DE SPIN QUALIFICATION
-- =====================================================

-- Remover tabelas de detalhes de SPIN
DROP TABLE IF EXISTS consultation_steps CASCADE;
DROP TABLE IF EXISTS consultation_phases CASCADE;

-- Remover tabela principal de qualificações SPIN
DROP TABLE IF EXISTS spin_qualifications CASCADE;

-- =====================================================
-- PASSO 3: REMOVER TABELA DE BRIEFING SPIN
-- =====================================================

DROP TABLE IF EXISTS briefing_spin_analyses CASCADE;

-- =====================================================
-- PASSO 4: REMOVER TABELAS DE REFERÊNCIA/AUXILIARES
-- =====================================================

DROP TABLE IF EXISTS knowledge_base CASCADE;
DROP TABLE IF EXISTS behavioral_playbook CASCADE;

-- =====================================================
-- PASSO 5: REMOVER TABELA MESTRE DE ANÁLISES
-- =====================================================

-- Esta deve ser removida por último pois outras tabelas podem depender dela
DROP TABLE IF EXISTS analyses CASCADE;

-- =====================================================
-- PASSO 6: REMOVER ÍNDICES ÓRFÃOS (se houver)
-- =====================================================

-- Índices são removidos automaticamente com CASCADE, mas por garantia:
DROP INDEX IF EXISTS idx_analyses_user_id;
DROP INDEX IF EXISTS idx_analyses_type;
DROP INDEX IF EXISTS idx_analyses_created_at;
DROP INDEX IF EXISTS idx_performance_analyses_analysis_id;
DROP INDEX IF EXISTS idx_performance_analyses_outcome;
DROP INDEX IF EXISTS idx_spin_qualifications_analysis_id;
DROP INDEX IF EXISTS idx_analysis_phases_analysis_id;
DROP INDEX IF EXISTS idx_analysis_steps_analysis_id;
DROP INDEX IF EXISTS idx_consultation_phases_spin_id;
DROP INDEX IF EXISTS idx_consultation_steps_spin_id;
DROP INDEX IF EXISTS idx_lost_sale_details_performance_id;
DROP INDEX IF EXISTS idx_critical_errors_performance_id;
DROP INDEX IF EXISTS idx_training_scripts_performance_id;
DROP INDEX IF EXISTS idx_identified_strengths_performance_id;
DROP INDEX IF EXISTS idx_errors_for_correction_performance_id;
DROP INDEX IF EXISTS idx_final_coaching_plans_performance_id;
DROP INDEX IF EXISTS idx_critical_observations_performance_id;
DROP INDEX IF EXISTS idx_essential_control_points_performance_id;
DROP INDEX IF EXISTS idx_fatal_errors_checklist_performance_id;
DROP INDEX IF EXISTS idx_briefing_spin_user_id;
DROP INDEX IF EXISTS idx_briefing_spin_created_at;

-- =====================================================
-- PASSO 7: REMOVER POLÍTICAS RLS (Row Level Security)
-- =====================================================

-- Policies são removidas com CASCADE, mas listando para documentação:
-- DROP POLICY IF EXISTS "Users can view their own analyses" ON analyses;
-- DROP POLICY IF EXISTS "Users can insert their own analyses" ON analyses;
-- DROP POLICY IF EXISTS "Users can delete their own analyses" ON analyses;
-- (e todas as outras policies relacionadas)

-- =====================================================
-- PASSO 8: REMOVER FUNÇÕES E TRIGGERS (se houver)
-- =====================================================

-- Remover funções relacionadas a análises (ajuste conforme necessário)
DROP FUNCTION IF EXISTS update_analysis_updated_at() CASCADE;
DROP FUNCTION IF EXISTS calculate_performance_metrics() CASCADE;
DROP FUNCTION IF EXISTS get_user_analysis_stats() CASCADE;

-- =====================================================
-- PASSO 9: REMOVER TIPOS ENUM PERSONALIZADOS (se houver)
-- =====================================================

-- Remover tipos enum relacionados a análises
DROP TYPE IF EXISTS analysis_type CASCADE;
DROP TYPE IF EXISTS consultation_outcome CASCADE;
DROP TYPE IF EXISTS behavioral_profile_type CASCADE;
DROP TYPE IF EXISTS performance_rating CASCADE;

-- =====================================================
-- PASSO 10: LIMPEZA DE STORAGE (se houver arquivos)
-- =====================================================

-- Se houver bucket específico para análises no Supabase Storage:
-- DELETE FROM storage.objects WHERE bucket_id = 'analyses';
-- DROP BUCKET IF EXISTS analyses;

-- =====================================================
-- FINALIZAÇÃO
-- =====================================================

-- Reabilitar triggers
SET session_replication_role = DEFAULT;

-- Verificar tabelas restantes relacionadas a análises
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
  AND (tablename LIKE '%analys%' OR tablename LIKE '%spin%' OR tablename LIKE '%briefing%')
ORDER BY tablename;

-- Mensagem de confirmação
DO $$
BEGIN
  RAISE NOTICE '============================================';
  RAISE NOTICE 'REMOÇÃO DO SISTEMA DE ANÁLISES CONCLUÍDA';
  RAISE NOTICE '============================================';
  RAISE NOTICE 'Todas as tabelas de análises foram removidas.';
  RAISE NOTICE 'Tabelas de áudios e transcrições foram preservadas.';
  RAISE NOTICE '';
  RAISE NOTICE 'Próximos passos:';
  RAISE NOTICE '1. Verificar a lista de tabelas acima';
  RAISE NOTICE '2. Remover código relacionado no frontend/backend';
  RAISE NOTICE '3. Testar a aplicação';
  RAISE NOTICE '============================================';
END $$;
