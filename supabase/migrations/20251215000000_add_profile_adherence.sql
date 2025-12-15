-- Migration: Adicionar suporte a Análise de Aderência de Perfil
-- Data: 2024-12-15
-- Descrição: Cria tabela para análises de aderência e adiciona campos de origem na saved_analyses

-- ================================================
-- 1. ADICIONAR CAMPOS DE ORIGEM NA SAVED_ANALYSES
-- ================================================

-- Adicionar campo para tipo de origem
ALTER TABLE saved_analyses
ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT NULL;

-- Adicionar campo para ID do mapeamento de origem
ALTER TABLE saved_analyses
ADD COLUMN IF NOT EXISTS source_mapping_id UUID DEFAULT NULL;

-- Comentários descritivos
COMMENT ON COLUMN saved_analyses.source_type IS 'Origem da análise: recording (direto da gravação), profile_mapping (via mapeamento de perfil)';
COMMENT ON COLUMN saved_analyses.source_mapping_id IS 'ID do mapeamento de perfil de origem, quando source_type = profile_mapping';

-- Índice para busca por origem
CREATE INDEX IF NOT EXISTS idx_saved_analyses_source_type
ON saved_analyses(source_type);

CREATE INDEX IF NOT EXISTS idx_saved_analyses_source_mapping
ON saved_analyses(source_mapping_id)
WHERE source_mapping_id IS NOT NULL;

-- ================================================
-- 2. CRIAR TABELA DE ANÁLISES DE ADERÊNCIA
-- ================================================

CREATE TABLE IF NOT EXISTS profile_adherence_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mapping_id UUID NOT NULL REFERENCES patient_profile_mappings(id) ON DELETE CASCADE,
  recording_id UUID NOT NULL REFERENCES recordings(id) ON DELETE CASCADE,

  -- Dados do paciente
  patient_name TEXT NOT NULL,

  -- Scores
  adherence_score INTEGER NOT NULL CHECK (adherence_score >= 0 AND adherence_score <= 100),
  adherence_level TEXT NOT NULL CHECK (adherence_level IN ('excellent', 'good', 'moderate', 'needs_improvement', 'poor')),

  -- Dados completos da análise
  analysis_data JSONB NOT NULL,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Comentários descritivos
COMMENT ON TABLE profile_adherence_analyses IS 'Análises de aderência entre mapeamentos de perfil e transcrições de consultas';
COMMENT ON COLUMN profile_adherence_analyses.mapping_id IS 'Referência ao mapeamento de perfil usado como base';
COMMENT ON COLUMN profile_adherence_analyses.recording_id IS 'Referência à gravação/transcrição analisada';
COMMENT ON COLUMN profile_adherence_analyses.adherence_score IS 'Score geral de aderência (0-100)';
COMMENT ON COLUMN profile_adherence_analyses.adherence_level IS 'Nível de aderência: excellent, good, moderate, needs_improvement, poor';
COMMENT ON COLUMN profile_adherence_analyses.analysis_data IS 'Dados completos da análise em JSON';

-- ================================================
-- 3. ÍNDICES PARA PERFORMANCE
-- ================================================

-- Índice por usuário
CREATE INDEX IF NOT EXISTS idx_profile_adherence_user
ON profile_adherence_analyses(user_id);

-- Índice por mapeamento
CREATE INDEX IF NOT EXISTS idx_profile_adherence_mapping
ON profile_adherence_analyses(mapping_id);

-- Índice por gravação
CREATE INDEX IF NOT EXISTS idx_profile_adherence_recording
ON profile_adherence_analyses(recording_id);

-- Índice por data de criação
CREATE INDEX IF NOT EXISTS idx_profile_adherence_created
ON profile_adherence_analyses(created_at DESC);

-- Índice composto para busca comum
CREATE INDEX IF NOT EXISTS idx_profile_adherence_user_created
ON profile_adherence_analyses(user_id, created_at DESC);

-- ================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ================================================

ALTER TABLE profile_adherence_analyses ENABLE ROW LEVEL SECURITY;

-- Policy: Usuários podem ver apenas suas próprias análises
CREATE POLICY "Users can view own profile adherence analyses"
ON profile_adherence_analyses FOR SELECT
USING (auth.uid() = user_id);

-- Policy: Usuários podem inserir suas próprias análises
CREATE POLICY "Users can insert own profile adherence analyses"
ON profile_adherence_analyses FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Policy: Usuários podem atualizar suas próprias análises
CREATE POLICY "Users can update own profile adherence analyses"
ON profile_adherence_analyses FOR UPDATE
USING (auth.uid() = user_id);

-- Policy: Usuários podem deletar suas próprias análises
CREATE POLICY "Users can delete own profile adherence analyses"
ON profile_adherence_analyses FOR DELETE
USING (auth.uid() = user_id);

-- ================================================
-- 5. TRIGGER PARA ATUALIZAR updated_at
-- ================================================

-- Função para atualizar timestamp (se não existir)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger para profile_adherence_analyses
DROP TRIGGER IF EXISTS update_profile_adherence_analyses_updated_at ON profile_adherence_analyses;
CREATE TRIGGER update_profile_adherence_analyses_updated_at
  BEFORE UPDATE ON profile_adherence_analyses
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ================================================
-- 6. VERIFICAÇÃO
-- ================================================

-- Verificar se as colunas foram adicionadas
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_analyses' AND column_name = 'source_type'
  ) THEN
    RAISE EXCEPTION 'Coluna source_type não foi criada em saved_analyses';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'saved_analyses' AND column_name = 'source_mapping_id'
  ) THEN
    RAISE EXCEPTION 'Coluna source_mapping_id não foi criada em saved_analyses';
  END IF;

  RAISE NOTICE 'Migration executada com sucesso!';
END $$;
