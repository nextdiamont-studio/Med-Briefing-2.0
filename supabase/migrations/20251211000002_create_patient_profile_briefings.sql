-- Migration: Create Patient Profile Briefings Table
-- Description: Tabela para armazenar os Briefings de Perfil gerados a partir de arquivos do paciente
-- Date: 2024-12-11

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
  -- Estrutura disc_scores: { dominance: number, influence: number, steadiness: number, conscientiousness: number }

  behavioral_characteristics TEXT[] DEFAULT '{}',
  communication_style JSONB DEFAULT '{"doThis": [], "avoidThis": [], "keyPhrases": []}',
  -- Estrutura: { doThis: string[], avoidThis: string[], keyPhrases: string[] }

  decision_making JSONB DEFAULT '{"style": "", "triggers": [], "barriers": []}',
  -- Estrutura: { style: string, triggers: string[], barriers: string[] }

  behavioral_evidence TEXT[] DEFAULT '{}',

  -- Informações de Saúde
  health_info JSONB NOT NULL DEFAULT '{}',
  -- Estrutura: {
  --   mainComplaints: [{ complaint, severity, duration, impact, relatedAreas }],
  --   medicalHistory: string[],
  --   previousProcedures: [{ procedure, date, result, notes }],
  --   contraindications: string[],
  --   expectations: string[],
  --   fears: string[],
  --   motivations: string[]
  -- }

  -- Histórico do Paciente
  patient_history JSONB DEFAULT '{}',
  -- Estrutura: {
  --   personalInfo: { profession, lifestyle, familyStatus, socialContext },
  --   patientJourney: { awareness, previousAttempts, currentSituation },
  --   influencers: { decisionInfluencers, socialCircle }
  -- }

  -- Insights para Venda (SPIN)
  sales_insights JSONB NOT NULL DEFAULT '{}',
  -- Estrutura: {
  --   pains: [{ pain, category, intensity, implications, evidence }],
  --   likelyObjections: [{ objection, type, probability, suggestedResponse, preventionStrategy }],
  --   buyingTriggers: string[],
  --   triggerWords: string[],
  --   recommendedApproach: { opening, keyPoints, closingStrategy },
  --   suggestedProtocols: [{ name, reason, priority, estimatedValue, relatedPains }],
  --   opportunities: [{ type, description, timing }]
  -- }

  -- Resumo Executivo
  executive_summary JSONB NOT NULL DEFAULT '{}',
  -- Estrutura: {
  --   overview: string,
  --   keyAttentionPoints: string[],
  --   keyOpportunities: string[],
  --   recommendedStrategy: string,
  --   lossRisk: { level, mainFactors },
  --   ticketPotential: { level, estimate, factors }
  -- }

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
-- COMENTÁRIOS
-- ====================================================

COMMENT ON TABLE patient_profile_briefings IS 'Briefings de perfil gerados a partir de arquivos do paciente usando IA';
COMMENT ON COLUMN patient_profile_briefings.user_id IS 'ID do usuário (médico) dono do briefing';
COMMENT ON COLUMN patient_profile_briefings.patient_id IS 'ID do paciente associado (opcional, pode ser vinculado depois)';
COMMENT ON COLUMN patient_profile_briefings.patient_name IS 'Nome do paciente informado no momento da geração';
COMMENT ON COLUMN patient_profile_briefings.patient_age IS 'Idade do paciente informada no momento da geração';
COMMENT ON COLUMN patient_profile_briefings.source_file_name IS 'Nome do arquivo fonte usado para gerar o briefing';
COMMENT ON COLUMN patient_profile_briefings.source_file_type IS 'Tipo do arquivo fonte (pdf ou txt)';
COMMENT ON COLUMN patient_profile_briefings.extracted_text_length IS 'Comprimento do texto extraído do arquivo';
COMMENT ON COLUMN patient_profile_briefings.primary_profile IS 'Perfil DISC primário identificado';
COMMENT ON COLUMN patient_profile_briefings.secondary_profile IS 'Perfil DISC secundário identificado (opcional)';
COMMENT ON COLUMN patient_profile_briefings.disc_scores IS 'Scores das 4 dimensões DISC (dominance, influence, steadiness, conscientiousness)';
COMMENT ON COLUMN patient_profile_briefings.behavioral_characteristics IS 'Características comportamentais identificadas';
COMMENT ON COLUMN patient_profile_briefings.communication_style IS 'Estilo de comunicação recomendado (doThis, avoidThis, keyPhrases)';
COMMENT ON COLUMN patient_profile_briefings.decision_making IS 'Análise de tomada de decisão (style, triggers, barriers)';
COMMENT ON COLUMN patient_profile_briefings.behavioral_evidence IS 'Evidências textuais que sustentam o perfil identificado';
COMMENT ON COLUMN patient_profile_briefings.health_info IS 'Informações de saúde/estética do paciente (JSON)';
COMMENT ON COLUMN patient_profile_briefings.patient_history IS 'Histórico e contexto pessoal do paciente (JSON)';
COMMENT ON COLUMN patient_profile_briefings.sales_insights IS 'Insights para venda consultiva - dores, objeções, protocolos (JSON)';
COMMENT ON COLUMN patient_profile_briefings.executive_summary IS 'Resumo executivo com pontos-chave e estratégia (JSON)';
COMMENT ON COLUMN patient_profile_briefings.confidence_score IS 'Score de confiança da análise (0-100)';
COMMENT ON COLUMN patient_profile_briefings.warnings IS 'Avisos ou alertas sobre a análise';

-- ====================================================
-- FUNÇÃO PARA CRIAR PACIENTE A PARTIR DO BRIEFING
-- ====================================================

-- Esta função cria um paciente a partir do briefing e vincula automaticamente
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
-- VIEW PARA LISTAGEM RÁPIDA DE BRIEFINGS
-- ====================================================

CREATE OR REPLACE VIEW patient_profile_briefings_summary AS
SELECT
  ppb.id,
  ppb.user_id,
  ppb.patient_id,
  ppb.patient_name,
  ppb.patient_age,
  ppb.primary_profile,
  ppb.secondary_profile,
  ppb.confidence_score,
  ppb.source_file_name,
  ppb.created_at,
  ppb.executive_summary->>'overview' AS overview,
  ppb.executive_summary->'lossRisk'->>'level' AS loss_risk_level,
  ppb.executive_summary->'ticketPotential'->>'level' AS ticket_potential_level,
  jsonb_array_length(COALESCE(ppb.health_info->'mainComplaints', '[]'::jsonb)) AS complaints_count,
  jsonb_array_length(COALESCE(ppb.sales_insights->'pains', '[]'::jsonb)) AS pains_count,
  jsonb_array_length(COALESCE(ppb.sales_insights->'likelyObjections', '[]'::jsonb)) AS objections_count,
  jsonb_array_length(COALESCE(ppb.sales_insights->'suggestedProtocols', '[]'::jsonb)) AS protocols_count,
  p.name AS linked_patient_name
FROM patient_profile_briefings ppb
LEFT JOIN patients p ON ppb.patient_id = p.id;

-- Permissão para a view
GRANT SELECT ON patient_profile_briefings_summary TO authenticated;
