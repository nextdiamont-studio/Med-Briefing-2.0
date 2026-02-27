-- ============================================================
-- SQL SEGURO - APENAS CRIA NOVA TABELA
-- ============================================================
-- Tabela: patient_profile_briefings
--
-- GARANTIAS DE SEGURANÇA:
-- ✅ Usa apenas CREATE TABLE IF NOT EXISTS (não sobrescreve)
-- ✅ Usa apenas CREATE INDEX IF NOT EXISTS (não sobrescreve)
-- ✅ Usa apenas CREATE POLICY com verificação prévia
-- ✅ NÃO contém nenhum comando DROP
-- ✅ NÃO contém nenhum comando ALTER em tabelas existentes
-- ✅ NÃO contém nenhum comando DELETE ou UPDATE
-- ✅ NÃO modifica a tabela patients nem nenhuma outra tabela
-- ============================================================

-- ====================================================
-- 1. CRIAR TABELA (SE NÃO EXISTIR)
-- ====================================================

CREATE TABLE IF NOT EXISTS patient_profile_briefings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,

  -- Dados básicos do paciente
  patient_name TEXT NOT NULL,
  patient_age INTEGER NOT NULL,

  -- Dados do arquivo fonte
  source_file_name TEXT NOT NULL,
  source_file_type TEXT NOT NULL CHECK (source_file_type IN ('pdf', 'txt')),
  extracted_text_length INTEGER,

  -- Perfil comportamental DISC
  primary_profile TEXT NOT NULL CHECK (primary_profile IN ('Dominante', 'Influente', 'Estável', 'Analítico')),
  secondary_profile TEXT CHECK (secondary_profile IN ('Dominante', 'Influente', 'Estável', 'Analítico')),
  disc_scores JSONB NOT NULL DEFAULT '{"dominance": 25, "influence": 25, "steadiness": 25, "conscientiousness": 25}',

  behavioral_characteristics TEXT[] DEFAULT '{}',
  communication_style JSONB DEFAULT '{"doThis": [], "avoidThis": [], "keyPhrases": []}',
  decision_making JSONB DEFAULT '{"style": "", "triggers": [], "barriers": []}',
  behavioral_evidence TEXT[] DEFAULT '{}',

  -- Informações de Saúde (JSONB)
  health_info JSONB NOT NULL DEFAULT '{}',

  -- Histórico do Paciente (JSONB)
  patient_history JSONB DEFAULT '{}',

  -- Insights para Venda (JSONB)
  sales_insights JSONB NOT NULL DEFAULT '{}',

  -- Resumo Executivo (JSONB)
  executive_summary JSONB NOT NULL DEFAULT '{}',

  -- Metadata
  confidence_score INTEGER DEFAULT 75 CHECK (confidence_score >= 0 AND confidence_score <= 100),
  warnings TEXT[] DEFAULT '{}',

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================
-- 2. CRIAR ÍNDICES (SE NÃO EXISTIREM)
-- ====================================================

CREATE INDEX IF NOT EXISTS idx_ppb_user_id
  ON patient_profile_briefings(user_id);

CREATE INDEX IF NOT EXISTS idx_ppb_patient_id
  ON patient_profile_briefings(patient_id);

CREATE INDEX IF NOT EXISTS idx_ppb_patient_name
  ON patient_profile_briefings(patient_name);

CREATE INDEX IF NOT EXISTS idx_ppb_primary_profile
  ON patient_profile_briefings(primary_profile);

CREATE INDEX IF NOT EXISTS idx_ppb_created_at
  ON patient_profile_briefings(created_at DESC);

-- ====================================================
-- 3. HABILITAR RLS (SEGURO - IDEMPOTENTE)
-- ====================================================

ALTER TABLE patient_profile_briefings ENABLE ROW LEVEL SECURITY;

-- ====================================================
-- 4. CRIAR POLÍTICAS DE ACESSO (COM VERIFICAÇÃO)
-- ====================================================

DO $$
BEGIN
  -- Política SELECT
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'patient_profile_briefings'
    AND policyname = 'Users can view own patient profile briefings'
  ) THEN
    CREATE POLICY "Users can view own patient profile briefings"
      ON patient_profile_briefings
      FOR SELECT USING (auth.uid() = user_id);
  END IF;

  -- Política INSERT
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'patient_profile_briefings'
    AND policyname = 'Users can insert own patient profile briefings'
  ) THEN
    CREATE POLICY "Users can insert own patient profile briefings"
      ON patient_profile_briefings
      FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;

  -- Política UPDATE
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'patient_profile_briefings'
    AND policyname = 'Users can update own patient profile briefings'
  ) THEN
    CREATE POLICY "Users can update own patient profile briefings"
      ON patient_profile_briefings
      FOR UPDATE USING (auth.uid() = user_id);
  END IF;

  -- Política DELETE
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'patient_profile_briefings'
    AND policyname = 'Users can delete own patient profile briefings'
  ) THEN
    CREATE POLICY "Users can delete own patient profile briefings"
      ON patient_profile_briefings
      FOR DELETE USING (auth.uid() = user_id);
  END IF;
END $$;

-- ====================================================
-- 5. CRIAR TRIGGER PARA UPDATED_AT (COM VERIFICAÇÃO)
-- ====================================================

DO $$
BEGIN
  -- Verificar se o trigger já existe antes de criar
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'update_ppb_updated_at'
  ) THEN
    CREATE TRIGGER update_ppb_updated_at
      BEFORE UPDATE ON patient_profile_briefings
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- ====================================================
-- VERIFICAÇÃO FINAL
-- ====================================================

-- Descomente para verificar se a tabela foi criada:
-- SELECT column_name, data_type FROM information_schema.columns
-- WHERE table_name = 'patient_profile_briefings' ORDER BY ordinal_position;
