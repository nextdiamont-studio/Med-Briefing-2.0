-- =====================================================
-- Migração: Adicionar 'csv' como tipo de arquivo permitido
-- Data: 23/01/2026
-- Descrição: Atualiza a constraint source_file_type para incluir CSV
-- =====================================================

-- Remover a constraint existente
ALTER TABLE patient_profile_mappings
DROP CONSTRAINT IF EXISTS patient_profile_mappings_source_file_type_check;

-- Adicionar nova constraint incluindo 'csv'
ALTER TABLE patient_profile_mappings
ADD CONSTRAINT patient_profile_mappings_source_file_type_check
CHECK (source_file_type IN ('pdf', 'txt', 'csv'));

-- Comentário atualizado
COMMENT ON COLUMN patient_profile_mappings.source_file_type IS 'Tipo do arquivo fonte: pdf, txt ou csv';
