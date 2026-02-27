-- =====================================================
-- ADICIONAR COLUNA patient_id NA TABELA saved_analyses
-- Execute este SQL no Supabase SQL Editor
-- =====================================================

-- Adicionar coluna patient_id (se não existir)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'saved_analyses'
        AND column_name = 'patient_id'
    ) THEN
        ALTER TABLE saved_analyses
        ADD COLUMN patient_id UUID REFERENCES patients(id) ON DELETE SET NULL;
    END IF;
END $$;

-- Criar índice para melhorar performance de buscas por patient_id
CREATE INDEX IF NOT EXISTS idx_saved_analyses_patient_id
ON saved_analyses(patient_id);

-- Verificar se a coluna foi criada
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'saved_analyses'
ORDER BY ordinal_position;
