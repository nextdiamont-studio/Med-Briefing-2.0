-- Migration: Adicionar tipo 'secretary_closing' à tabela saved_analyses
-- Data: 2026-01-24
-- Descrição: Adiciona suporte para salvar análises de Fechamento Secretária (Etapas 11-15)

-- 1. Remover a constraint existente do analysis_type
ALTER TABLE saved_analyses DROP CONSTRAINT IF EXISTS saved_analyses_analysis_type_check;

-- 2. Adicionar nova constraint com o tipo 'secretary_closing'
ALTER TABLE saved_analyses ADD CONSTRAINT saved_analyses_analysis_type_check
  CHECK (analysis_type IN (
    'briefing_spin',
    'performance_venda_realizada',
    'performance_venda_perdida',
    'secretary_report',
    'secretary_closing',
    'patient_profile',
    'profile_adherence'
  ));

-- 3. Comentário para documentação
COMMENT ON CONSTRAINT saved_analyses_analysis_type_check ON saved_analyses IS
  'Tipos de análise permitidos: briefing_spin, performance_venda_realizada, performance_venda_perdida, secretary_report, secretary_closing, patient_profile, profile_adherence';
