-- =====================================================
-- Migração: Criar tabela patient_profile_mappings
-- Data: 14/12/2025
-- Descrição: Armazena mapeamentos de perfil de pacientes gerados por IA
-- =====================================================

-- Tabela principal
CREATE TABLE IF NOT EXISTS patient_profile_mappings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Dados básicos do paciente
  patient_name VARCHAR(255) NOT NULL,
  patient_age INTEGER NOT NULL CHECK (patient_age > 0 AND patient_age < 150),

  -- Perfil DISC identificado (para filtros e consultas rápidas)
  disc_profile VARCHAR(20) NOT NULL DEFAULT 'INFLUENTE' CHECK (disc_profile IN ('DOMINANTE', 'INFLUENTE', 'ESTAVEL', 'ANALITICO')),
  disc_profile_secondary VARCHAR(20) CHECK (disc_profile_secondary IN ('DOMINANTE', 'INFLUENTE', 'ESTAVEL', 'ANALITICO')),

  -- Arquivo fonte
  source_file_name VARCHAR(500) NOT NULL,
  source_file_type VARCHAR(10) NOT NULL CHECK (source_file_type IN ('pdf', 'txt')),
  source_file_size INTEGER,

  -- Dados do mapeamento (JSON completo com todas as seções)
  mapping_data JSONB NOT NULL,

  -- Metadados da análise
  confidence_score INTEGER CHECK (confidence_score >= 0 AND confidence_score <= 100),
  warnings TEXT[],

  -- Status do processamento
  status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('processing', 'completed', 'failed')),
  error_message TEXT,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================
-- ÍNDICES
-- =====================================================

-- Índice para busca por usuário
CREATE INDEX IF NOT EXISTS idx_ppm_user_id ON patient_profile_mappings(user_id);

-- Índice para busca por nome do paciente (case-insensitive)
CREATE INDEX IF NOT EXISTS idx_ppm_patient_name ON patient_profile_mappings(LOWER(patient_name));

-- Índice para filtro por perfil DISC
CREATE INDEX IF NOT EXISTS idx_ppm_disc_profile ON patient_profile_mappings(disc_profile);

-- Índice para ordenação por data
CREATE INDEX IF NOT EXISTS idx_ppm_created_at ON patient_profile_mappings(created_at DESC);

-- Índice para filtro por status
CREATE INDEX IF NOT EXISTS idx_ppm_status ON patient_profile_mappings(status);

-- Índice GIN para busca em JSONB
CREATE INDEX IF NOT EXISTS idx_ppm_mapping_data ON patient_profile_mappings USING GIN (mapping_data);

-- =====================================================
-- TRIGGER: Atualizar updated_at automaticamente
-- =====================================================
CREATE OR REPLACE FUNCTION update_patient_profile_mappings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_patient_profile_mappings_updated_at ON patient_profile_mappings;
CREATE TRIGGER trigger_update_patient_profile_mappings_updated_at
  BEFORE UPDATE ON patient_profile_mappings
  FOR EACH ROW
  EXECUTE FUNCTION update_patient_profile_mappings_updated_at();

-- =====================================================
-- ROW LEVEL SECURITY (RLS)
-- =====================================================
ALTER TABLE patient_profile_mappings ENABLE ROW LEVEL SECURITY;

-- Políticas: usuários só podem acessar seus próprios mapeamentos
DROP POLICY IF EXISTS "Users can view own mappings" ON patient_profile_mappings;
CREATE POLICY "Users can view own mappings"
  ON patient_profile_mappings
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own mappings" ON patient_profile_mappings;
CREATE POLICY "Users can insert own mappings"
  ON patient_profile_mappings
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own mappings" ON patient_profile_mappings;
CREATE POLICY "Users can update own mappings"
  ON patient_profile_mappings
  FOR UPDATE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own mappings" ON patient_profile_mappings;
CREATE POLICY "Users can delete own mappings"
  ON patient_profile_mappings
  FOR DELETE
  USING (auth.uid() = user_id);

-- =====================================================
-- COMENTÁRIOS
-- =====================================================
COMMENT ON TABLE patient_profile_mappings IS 'Mapeamentos de perfil comportamental de pacientes usando metodologia DISC e SPIN';
COMMENT ON COLUMN patient_profile_mappings.id IS 'Identificador único do mapeamento';
COMMENT ON COLUMN patient_profile_mappings.user_id IS 'ID do médico que criou o mapeamento';
COMMENT ON COLUMN patient_profile_mappings.patient_name IS 'Nome do paciente analisado';
COMMENT ON COLUMN patient_profile_mappings.patient_age IS 'Idade do paciente';
COMMENT ON COLUMN patient_profile_mappings.disc_profile IS 'Perfil DISC principal identificado (D/I/S/C)';
COMMENT ON COLUMN patient_profile_mappings.disc_profile_secondary IS 'Perfil DISC secundário (opcional)';
COMMENT ON COLUMN patient_profile_mappings.mapping_data IS 'JSON completo: perfilComportamental, spinDoPaciente, perguntasEstrategicas, medosEObjecoes, resumoExecutivo';
COMMENT ON COLUMN patient_profile_mappings.confidence_score IS 'Score de confiança da análise (0-100)';
COMMENT ON COLUMN patient_profile_mappings.status IS 'Status: processing, completed, failed';
