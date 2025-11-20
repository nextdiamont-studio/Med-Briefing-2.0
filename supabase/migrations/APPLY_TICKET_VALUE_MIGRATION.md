# Migração: Adicionar Campo de Faturamento (ticket_value)

## Descrição
Esta migração adiciona a coluna `ticket_value` à tabela `performance_analyses` para rastrear valores de vendas e calcular métricas de faturamento no dashboard.

## Arquivo de Migração
- `20250120000000_add_ticket_value.sql`

## Como Aplicar

### Opção 1: Via Supabase Dashboard
1. Acesse o Supabase Dashboard do seu projeto
2. Vá para a seção "SQL Editor"
3. Abra o arquivo `20250120000000_add_ticket_value.sql`
4. Copie todo o conteúdo
5. Cole no SQL Editor e clique em "Run"

### Opção 2: Via CLI do Supabase (se instalado)
```bash
supabase db push
```

### Opção 3: Executar SQL diretamente
Execute o seguinte SQL no seu banco de dados:

```sql
-- Adiciona coluna ticket_value para rastrear valores de vendas
ALTER TABLE performance_analyses
ADD COLUMN IF NOT EXISTS ticket_value DECIMAL(10,2) CHECK (ticket_value >= 0);

-- Adiciona índice para melhorar performance em queries de faturamento
CREATE INDEX IF NOT EXISTS idx_analyses_ticket_value ON performance_analyses(ticket_value) WHERE ticket_value IS NOT NULL;

-- Comentário da coluna
COMMENT ON COLUMN performance_analyses.ticket_value IS 'Valor do ticket/faturamento da venda em reais (apenas para Venda Realizada)';
```

## Verificação
Após aplicar a migração, verifique se a coluna foi criada:

```sql
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'performance_analyses'
AND column_name = 'ticket_value';
```

Resultado esperado:
```
column_name  | data_type
-------------+-----------
ticket_value | numeric
```

## O que foi implementado

### 1. Banco de Dados
- ✅ Coluna `ticket_value` adicionada (DECIMAL(10,2))
- ✅ Índice criado para otimizar queries de faturamento
- ✅ Constraint CHECK para garantir valores positivos

### 2. Backend (TypeScript)
- ✅ Tipos atualizados em `dashboard-types.ts`:
  - `PerformanceAnalysisRecord.ticket_value`
  - `DashboardKPIs.totalRevenue`
  - `DashboardKPIs.averageTicket`
  - `DashboardKPIs.trendVsPreviousPeriod.totalRevenue`

- ✅ Função `savePerformanceAnalysis` atualizada para:
  - Aceitar parâmetro `ticketValue`
  - Parsear valor (remover R$, pontos, vírgulas)
  - Salvar na coluna `ticket_value`

- ✅ Função `calculateKPIs` atualizada para:
  - Calcular `totalRevenue` (soma de todos os ticket_value)
  - Calcular `averageTicket` (média dos ticket_value)
  - Calcular `totalRevenueTrend` (comparação com período anterior)

### 3. Frontend (React)
- ✅ `AnalysisUploadModal`: passa ticketValue no callback
- ✅ `AnalysesPage`: state atualizado para incluir ticketValue
- ✅ `PerformanceLostSaleViewer`: recebe e usa ticketValue
- ✅ `DashboardPage`: exibe 2 novos cards KPI:
  - **Faturamento Total**: R$ X.XXX,XX com trend
  - **Ticket Médio**: R$ X.XXX,XX por venda

## Notas Importantes
- A coluna `ticket_value` é **opcional** (nullable)
- Apenas vendas realizadas devem ter valor preenchido
- O sistema já valida e parseia valores no formato "R$ 1.234,56"
- Análises antigas (sem ticket_value) não afetam os cálculos
