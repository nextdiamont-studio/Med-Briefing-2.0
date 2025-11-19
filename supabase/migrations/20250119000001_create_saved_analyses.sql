-- Criação da tabela saved_analyses (histórico de todas as análises)
CREATE TABLE IF NOT EXISTS saved_analyses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  recording_id UUID REFERENCES recordings(id) ON DELETE SET NULL,

  -- Informações gerais
  patient_name TEXT NOT NULL,
  analysis_type TEXT NOT NULL CHECK (analysis_type IN ('briefing_spin', 'performance_venda_realizada', 'performance_venda_perdida')),

  -- Dados da análise (JSON flexível para diferentes tipos)
  analysis_data JSONB NOT NULL,

  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_saved_analyses_user_id ON saved_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_saved_analyses_type ON saved_analyses(analysis_type);
CREATE INDEX IF NOT EXISTS idx_saved_analyses_created_at ON saved_analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_analyses_recording_id ON saved_analyses(recording_id);

-- RLS (Row Level Security)
ALTER TABLE saved_analyses ENABLE ROW LEVEL SECURITY;

-- Política: usuários podem ver apenas suas próprias análises
CREATE POLICY "Users can view own saved analyses"
  ON saved_analyses
  FOR SELECT
  USING (auth.uid() = user_id);

-- Política: usuários podem inserir suas próprias análises
CREATE POLICY "Users can insert own saved analyses"
  ON saved_analyses
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Política: usuários podem atualizar suas próprias análises
CREATE POLICY "Users can update own saved analyses"
  ON saved_analyses
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Política: usuários podem deletar suas próprias análises
CREATE POLICY "Users can delete own saved analyses"
  ON saved_analyses
  FOR DELETE
  USING (auth.uid() = user_id);

-- Função para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_saved_analyses_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para atualizar updated_at
CREATE TRIGGER update_saved_analyses_timestamp
  BEFORE UPDATE ON saved_analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_saved_analyses_updated_at();
