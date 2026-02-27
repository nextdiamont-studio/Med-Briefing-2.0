-- ============================================================
-- SQL para adicionar o tipo 'protocolo' à tabela saved_analyses
-- Execute este script no SQL Editor do Supabase
-- NÃO EXCLUI NENHUM DADO - apenas atualiza a constraint
-- ============================================================

-- ============================================================
-- PASSO 1: Atualizar constraint de analysis_type
-- ============================================================

-- Remover a constraint antiga de validação de tipo
ALTER TABLE saved_analyses
DROP CONSTRAINT IF EXISTS saved_analyses_analysis_type_check;

-- Adicionar nova constraint incluindo 'protocolo'
ALTER TABLE saved_analyses
ADD CONSTRAINT saved_analyses_analysis_type_check
CHECK (analysis_type IN (
  'briefing_spin',
  'performance_venda_realizada',
  'performance_venda_perdida',
  'secretary_report',
  'secretary_closing',
  'patient_profile',
  'profile_adherence',
  'protocolo'
));

-- Documentação da constraint
COMMENT ON CONSTRAINT saved_analyses_analysis_type_check ON saved_analyses IS
  'Tipos permitidos: briefing_spin, performance_venda_realizada, performance_venda_perdida, secretary_report, secretary_closing, patient_profile, profile_adherence, protocolo';

-- ============================================================
-- PASSO 2: Índice para consultas de protocolo por status/modo
-- ============================================================

-- Índice GIN no analysis_data para filtrar protocolos por status e mode via JSONB
CREATE INDEX IF NOT EXISTS idx_saved_analyses_protocol_status
  ON saved_analyses ((analysis_data->>'status'))
  WHERE analysis_type = 'protocolo';

CREATE INDEX IF NOT EXISTS idx_saved_analyses_protocol_mode
  ON saved_analyses ((analysis_data->>'mode'))
  WHERE analysis_type = 'protocolo';

-- ============================================================
-- VERIFICAÇÃO (opcional) - Execute após o script acima
-- ============================================================

-- Verificar se a constraint foi criada corretamente
SELECT
  conname AS constraint_name,
  pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'saved_analyses'::regclass
  AND contype = 'c';

-- Verificar os tipos de análise existentes no banco
SELECT DISTINCT analysis_type, COUNT(*) AS total
FROM saved_analyses
GROUP BY analysis_type
ORDER BY analysis_type;

-- Verificar se os índices foram criados
SELECT
  indexname,
  indexdef
FROM pg_indexes
WHERE tablename = 'saved_analyses'
  AND indexname LIKE '%protocol%';
