-- ============================================================
-- EXECUTE ESTE SQL NO SUPABASE SQL EDITOR
-- ============================================================
-- Tabela: patient_profile_briefings
-- Descrição: Armazena os Briefings de Perfil gerados a partir de arquivos do paciente
--
-- IMPORTANTE: Este SQL é seguro e não altera dados existentes.
-- Apenas CRIA uma nova tabela e suas dependências.
-- ============================================================

-- ====================================================
-- CRIAR TABELA DE PATIENT PROFILE BRIEFINGS
-- ====================================================

CREATE TABLE IF NOT EXISTS patient_profile_briefings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,

  -- Dados básicos do paciente (informados pelo usuário)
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

  -- Informações de Saúde (JSONB para flexibilidade)
  health_info JSONB NOT NULL DEFAULT '{}',

  -- Histórico do Paciente
  patient_history JSONB DEFAULT '{}',

  -- Insights para Venda (SPIN)
  sales_insights JSONB NOT NULL DEFAULT '{}',

  -- Resumo Executivo
  executive_summary JSONB NOT NULL DEFAULT '{}',

  -- Metadata
  confidence_score INTEGER DEFAULT 75 CHECK (confidence_score >= 0 AND confidence_score <= 100),
  warnings TEXT[] DEFAULT '{}',

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ====================================================
-- ÍNDICES
-- ====================================================

CREATE INDEX IF NOT EXISTS idx_patient_profile_briefings_user_id
  ON patient_profile_briefings(user_id);

CREATE INDEX IF NOT EXISTS idx_patient_profile_briefings_patient_id
  ON patient_profile_briefings(patient_id);

CREATE INDEX IF NOT EXISTS idx_patient_profile_briefings_patient_name
  ON patient_profile_briefings(patient_name);

CREATE INDEX IF NOT EXISTS idx_patient_profile_briefings_primary_profile
  ON patient_profile_briefings(primary_profile);

CREATE INDEX IF NOT EXISTS idx_patient_profile_briefings_created_at
  ON patient_profile_briefings(created_at DESC);

-- Índice GIN para busca em JSONB
CREATE INDEX IF NOT EXISTS idx_patient_profile_briefings_health_info
  ON patient_profile_briefings USING GIN (health_info);

CREATE INDEX IF NOT EXISTS idx_patient_profile_briefings_sales_insights
  ON patient_profile_briefings USING GIN (sales_insights);

-- ====================================================
-- TRIGGER PARA UPDATED_AT
-- ====================================================

-- Usar a função já existente update_updated_at_column()
DROP TRIGGER IF EXISTS update_patient_profile_briefings_updated_at ON patient_profile_briefings;
CREATE TRIGGER update_patient_profile_briefings_updated_at
  BEFORE UPDATE ON patient_profile_briefings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ====================================================
-- ROW LEVEL SECURITY (RLS)
-- ====================================================

ALTER TABLE patient_profile_briefings ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso
DROP POLICY IF EXISTS "Users can view own patient profile briefings" ON patient_profile_briefings;
CREATE POLICY "Users can view own patient profile briefings" ON patient_profile_briefings
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own patient profile briefings" ON patient_profile_briefings;
CREATE POLICY "Users can insert own patient profile briefings" ON patient_profile_briefings
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own patient profile briefings" ON patient_profile_briefings;
CREATE POLICY "Users can update own patient profile briefings" ON patient_profile_briefings
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own patient profile briefings" ON patient_profile_briefings;
CREATE POLICY "Users can delete own patient profile briefings" ON patient_profile_briefings
  FOR DELETE USING (auth.uid() = user_id);

-- ====================================================
-- FUNÇÃO PARA CRIAR PACIENTE A PARTIR DO BRIEFING
-- ====================================================

CREATE OR REPLACE FUNCTION create_patient_from_briefing(briefing_id UUID)
RETURNS UUID AS $$
DECLARE
  v_patient_id UUID;
  v_briefing RECORD;
  v_main_complaint TEXT;
BEGIN
  -- Buscar o briefing
  SELECT * INTO v_briefing FROM patient_profile_briefings WHERE id = briefing_id;

  IF v_briefing IS NULL THEN
    RAISE EXCEPTION 'Briefing não encontrado';
  END IF;

  -- Extrair a queixa principal do health_info
  v_main_complaint := v_briefing.health_info->'mainComplaints'->0->>'complaint';

  -- Criar o paciente
  INSERT INTO patients (
    user_id,
    name,
    age,
    behavioral_profile,
    main_complaint,
    notes
  ) VALUES (
    v_briefing.user_id,
    v_briefing.patient_name,
    v_briefing.patient_age,
    v_briefing.primary_profile,
    v_main_complaint,
    'Paciente criado a partir do Briefing de Perfil gerado em ' || v_briefing.created_at::TEXT
  )
  RETURNING id INTO v_patient_id;

  -- Vincular o briefing ao paciente
  UPDATE patient_profile_briefings
  SET patient_id = v_patient_id
  WHERE id = briefing_id;

  RETURN v_patient_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ====================================================
-- VERIFICAÇÃO
-- ====================================================

-- Após executar, você pode verificar se a tabela foi criada:
-- SELECT * FROM patient_profile_briefings LIMIT 1;

-- E verificar a estrutura:
-- \d patient_profile_briefings
