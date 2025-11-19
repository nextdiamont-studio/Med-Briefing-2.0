-- Criação da tabela performance_analyses
CREATE TABLE IF NOT EXISTS performance_analyses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  recording_id UUID REFERENCES recordings(id) ON DELETE SET NULL,
  patient_name TEXT NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('Venda Realizada', 'Venda Perdida')),

  -- Scores
  average_score DECIMAL(3,1) NOT NULL CHECK (average_score >= 0 AND average_score <= 10),
  total_score INTEGER NOT NULL,
  max_possible_score INTEGER NOT NULL,

  -- Perfil DISC
  disc_profile TEXT CHECK (disc_profile IN ('Estável', 'Influente', 'Dominante', 'Conforme', 'Não Identificado')),

  -- Análise completa (JSON)
  full_analysis JSONB NOT NULL,

  -- Metadata
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_analyses_user_id ON performance_analyses(user_id);
CREATE INDEX IF NOT EXISTS idx_analyses_outcome ON performance_analyses(outcome);
CREATE INDEX IF NOT EXISTS idx_analyses_disc_profile ON performance_analyses(disc_profile);
CREATE INDEX IF NOT EXISTS idx_analyses_created_at ON performance_analyses(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analyses_average_score ON performance_analyses(average_score);

-- RLS (Row Level Security)
ALTER TABLE performance_analyses ENABLE ROW LEVEL SECURITY;

-- Política: usuários podem ver apenas suas próprias análises
CREATE POLICY "Users can view own analyses"
  ON performance_analyses
  FOR SELECT
  USING (auth.uid() = user_id);

-- Política: usuários podem inserir suas próprias análises
CREATE POLICY "Users can insert own analyses"
  ON performance_analyses
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Política: usuários podem atualizar suas próprias análises
CREATE POLICY "Users can update own analyses"
  ON performance_analyses
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Política: usuários podem deletar suas próprias análises
CREATE POLICY "Users can delete own analyses"
  ON performance_analyses
  FOR DELETE
  USING (auth.uid() = user_id);

-- Função para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_performance_analyses_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para atualizar updated_at
CREATE TRIGGER update_performance_analyses_timestamp
  BEFORE UPDATE ON performance_analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_performance_analyses_updated_at();
