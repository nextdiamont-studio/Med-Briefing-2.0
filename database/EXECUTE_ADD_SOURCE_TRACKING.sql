-- ============================================
-- EXECUTE ESTE SCRIPT NO SUPABASE SQL EDITOR
-- Adiciona colunas de rastreamento de origem
-- ============================================

-- 1. Remover a constraint existente do analysis_type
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

-- 3. Adicionar coluna source_type
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'saved_analyses' AND column_name = 'source_type') THEN
    ALTER TABLE saved_analyses ADD COLUMN source_type TEXT CHECK (source_type IN ('recording', 'profile_mapping'));
  END IF;
END $$;

-- 4. Adicionar coluna source_mapping_id
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'saved_analyses' AND column_name = 'source_mapping_id') THEN
    ALTER TABLE saved_analyses ADD COLUMN source_mapping_id UUID;
  END IF;
END $$;

-- 5. Adicionar coluna patient_id (se não existir)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_name = 'saved_analyses' AND column_name = 'patient_id') THEN
    ALTER TABLE saved_analyses ADD COLUMN patient_id UUID;
  END IF;
END $$;

-- 6. Criar índices
CREATE INDEX IF NOT EXISTS idx_saved_analyses_source_type ON saved_analyses(source_type);
CREATE INDEX IF NOT EXISTS idx_saved_analyses_source_mapping_id ON saved_analyses(source_mapping_id);
CREATE INDEX IF NOT EXISTS idx_saved_analyses_patient_id ON saved_analyses(patient_id);

-- Confirmar sucesso
SELECT 'Colunas adicionadas com sucesso!' AS resultado;
