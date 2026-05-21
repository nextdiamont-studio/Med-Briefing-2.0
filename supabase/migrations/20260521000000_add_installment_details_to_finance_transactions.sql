-- =============================================================================
-- Migration: add installment detail columns to finance_transactions
-- =============================================================================
-- Adiciona 4 colunas que armazenam metadados de parcelamento:
--   installment_number  → qual parcela é este registro (1, 2, 3...)
--   is_entrada          → true quando o lançamento é o pagamento de entrada
--   entrada_cents       → valor da entrada em centavos (armazenado na transação-mãe)
--   entrada_due_date    → data de vencimento da entrada (armazenada na transação-mãe)
--
-- A coluna `parent_id` e `installments` já existem na tabela desde a migration
-- 20260518000000_crm_gestao_panel.sql — não são criadas aqui.
--
-- Idempotente: pode ser rodada múltiplas vezes sem erro.
-- =============================================================================

ALTER TABLE finance_transactions
  ADD COLUMN IF NOT EXISTS installment_number  INT       DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS is_entrada          BOOLEAN   DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS entrada_cents       BIGINT    DEFAULT 0,
  ADD COLUMN IF NOT EXISTS entrada_due_date    DATE      DEFAULT NULL;

-- Índice para consultas agrupadas por transação-mãe
-- (parent_id já existe, mas pode não ter índice dedicado)
CREATE INDEX IF NOT EXISTS idx_finance_tx_parent_id
  ON finance_transactions(parent_id)
  WHERE parent_id IS NOT NULL;

-- Índice para filtrar apenas entradas de um usuário
CREATE INDEX IF NOT EXISTS idx_finance_tx_user_entrada
  ON finance_transactions(user_id, is_entrada)
  WHERE is_entrada = TRUE;
