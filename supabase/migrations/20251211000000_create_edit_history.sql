-- Migration: Create Edit History Table
-- Description: Tabela para armazenar histórico de edições manuais em análises
-- Date: 2024-12-11

-- ====================================================
-- CRIAR TABELA DE HISTÓRICO DE EDIÇÕES
-- ====================================================

CREATE TABLE IF NOT EXISTS edit_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL REFERENCES saved_analyses(id) ON DELETE CASCADE,
  analysis_type TEXT NOT NULL CHECK (analysis_type IN ('briefing_spin', 'performance_analysis', 'secretary_report')),
  field_path TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT NOT NULL,
  edited_at TIMESTAMPTZ DEFAULT NOW(),
  edited_by UUID NOT NULL REFERENCES auth.users(id)
);

-- ====================================================
-- ÍNDICES
-- ====================================================

-- Índice para buscar edições de uma análise específica
CREATE INDEX IF NOT EXISTS idx_edit_history_analysis_id ON edit_history(analysis_id);

-- Índice para buscar por data (útil para relatórios)
CREATE INDEX IF NOT EXISTS idx_edit_history_edited_at ON edit_history(edited_at DESC);

-- Índice para buscar por usuário que editou
CREATE INDEX IF NOT EXISTS idx_edit_history_edited_by ON edit_history(edited_by);

-- Índice composto para buscar edições de um campo específico em uma análise
CREATE INDEX IF NOT EXISTS idx_edit_history_analysis_field ON edit_history(analysis_id, field_path);

-- ====================================================
-- ROW LEVEL SECURITY (RLS)
-- ====================================================

ALTER TABLE edit_history ENABLE ROW LEVEL SECURITY;

-- Política: Usuários podem ver apenas edições de suas próprias análises
CREATE POLICY "Users can view edit history of own analyses" ON edit_history
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM saved_analyses sa
      WHERE sa.id = edit_history.analysis_id
      AND sa.user_id = auth.uid()
    )
  );

-- Política: Usuários podem inserir edições apenas em suas próprias análises
CREATE POLICY "Users can insert edit history for own analyses" ON edit_history
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM saved_analyses sa
      WHERE sa.id = edit_history.analysis_id
      AND sa.user_id = auth.uid()
    )
    AND edited_by = auth.uid()
  );

-- Política: Ninguém pode atualizar o histórico (imutável)
-- (Não criar política de UPDATE - o histórico deve ser imutável)

-- Política: Usuários podem deletar histórico de suas próprias análises
-- (Útil se precisar limpar dados antigos)
CREATE POLICY "Users can delete edit history of own analyses" ON edit_history
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM saved_analyses sa
      WHERE sa.id = edit_history.analysis_id
      AND sa.user_id = auth.uid()
    )
  );

-- ====================================================
-- COMENTÁRIOS
-- ====================================================

COMMENT ON TABLE edit_history IS 'Histórico de edições manuais feitas em análises salvas';
COMMENT ON COLUMN edit_history.analysis_id IS 'ID da análise que foi editada (referência a saved_analyses)';
COMMENT ON COLUMN edit_history.analysis_type IS 'Tipo da análise: briefing_spin, performance_analysis, secretary_report';
COMMENT ON COLUMN edit_history.field_path IS 'Caminho do campo editado (ex: resumoExecutivo.protocolo)';
COMMENT ON COLUMN edit_history.old_value IS 'Valor anterior do campo (null se era vazio)';
COMMENT ON COLUMN edit_history.new_value IS 'Novo valor do campo';
COMMENT ON COLUMN edit_history.edited_at IS 'Data/hora da edição';
COMMENT ON COLUMN edit_history.edited_by IS 'ID do usuário que fez a edição';
