-- Adiciona coluna ticket_value para rastrear valores de vendas
ALTER TABLE performance_analyses
ADD COLUMN IF NOT EXISTS ticket_value DECIMAL(10,2) CHECK (ticket_value >= 0);

-- Adiciona índice para melhorar performance em queries de faturamento
CREATE INDEX IF NOT EXISTS idx_analyses_ticket_value ON performance_analyses(ticket_value) WHERE ticket_value IS NOT NULL;

-- Comentário da coluna
COMMENT ON COLUMN performance_analyses.ticket_value IS 'Valor do ticket/faturamento da venda em reais (apenas para Venda Realizada)';
