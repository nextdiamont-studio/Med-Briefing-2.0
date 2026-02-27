-- ============================================================
-- SQL para adicionar o tipo 'secretary_report' à tabela saved_analyses
-- Execute este script no SQL Editor do Supabase
-- NÃO EXCLUI NENHUM DADO - apenas atualiza a constraint
-- ============================================================

-- Passo 1: Remover a constraint antiga de validação de tipo
ALTER TABLE saved_analyses
DROP CONSTRAINT IF EXISTS saved_analyses_analysis_type_check;

-- Passo 2: Adicionar nova constraint incluindo 'secretary_report'
ALTER TABLE saved_analyses
ADD CONSTRAINT saved_analyses_analysis_type_check
CHECK (analysis_type IN (
  'briefing_spin',
  'performance_venda_realizada',
  'performance_venda_perdida',
  'secretary_report'
));

-- ============================================================
-- Verificação (opcional) - Execute após o script acima
-- ============================================================

-- Verificar se a constraint foi criada corretamente
SELECT
  conname AS constraint_name,
  pg_get_constraintdef(oid) AS constraint_definition
FROM pg_constraint
WHERE conrelid = 'saved_analyses'::regclass
  AND contype = 'c';

-- Verificar os tipos de análise existentes no banco
SELECT DISTINCT analysis_type, COUNT(*) as total
FROM saved_analyses
GROUP BY analysis_type
ORDER BY analysis_type;
