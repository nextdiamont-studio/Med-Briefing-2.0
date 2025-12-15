-- Migration: Adicionar colunas de rastreamento de origem à tabela saved_analyses
-- Data: 2025-12-15

-- 1. Remover a constraint existente do analysis_type para adicionar novos tipos
ALTER TABLE saved_analyses DROP CONSTRAINT IF EXISTS saved_analyses_analysis_type_check;

-- 2. Adicionar nova constraint com todos os tipos de análise
ALTER TABLE saved_analyses ADD CONSTRAINT saved_analyses_analysis_type_check
  CHECK (analysis_type IN (
    'briefing_spin',
    'performance_venda_realizada',
    'performance_venda_perdida',
    'secretary_report',
    'patient_profile',
    'profile_adherence'
  ));

-- 3. Adicionar coluna patient_id (opcional, para vincular a um paciente)
ALTER TABLE saved_analyses ADD COLUMN IF NOT EXISTS patient_id UUID REFERENCES patients(id) ON DELETE SET NULL;

-- 4. Adicionar coluna source_type para rastrear origem da análise
ALTER TABLE saved_analyses ADD COLUMN IF NOT EXISTS source_type TEXT CHECK (source_type IN ('recording', 'profile_mapping'));

-- 5. Adicionar coluna source_mapping_id para vincular ao mapeamento de perfil
ALTER TABLE saved_analyses ADD COLUMN IF NOT EXISTS source_mapping_id UUID REFERENCES patient_profile_mappings(id) ON DELETE SET NULL;

-- 6. Criar índices para as novas colunas
CREATE INDEX IF NOT EXISTS idx_saved_analyses_patient_id ON saved_analyses(patient_id);
CREATE INDEX IF NOT EXISTS idx_saved_analyses_source_type ON saved_analyses(source_type);
CREATE INDEX IF NOT EXISTS idx_saved_analyses_source_mapping_id ON saved_analyses(source_mapping_id);

-- 7. Comentários para documentação
COMMENT ON COLUMN saved_analyses.patient_id IS 'ID do paciente vinculado (opcional)';
COMMENT ON COLUMN saved_analyses.source_type IS 'Origem da análise: recording (via gravação) ou profile_mapping (via mapeamento de perfil)';
COMMENT ON COLUMN saved_analyses.source_mapping_id IS 'ID do mapeamento de perfil que originou esta análise (quando source_type = profile_mapping)';
