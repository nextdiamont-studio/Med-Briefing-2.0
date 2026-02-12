-- Migration: Create Patients Table and Link to Analyses
-- Description: Tabela centralizada de pacientes para gerenciamento no painel lateral
-- Date: 2024-12-11

-- ====================================================
-- CRIAR TABELA DE PACIENTES
-- ====================================================

-- Primeiro verificar se a tabela já existe
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'patients') THEN
    CREATE TABLE patients (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      age INTEGER,
      phone TEXT,
      email TEXT,
      gender TEXT CHECK (gender IN ('Masculino', 'Feminino', 'Outro', 'Prefiro não informar')),
      main_complaint TEXT,
      medical_history TEXT,
      notes TEXT,
      behavioral_profile TEXT CHECK (behavioral_profile IN ('Dominante', 'Influente', 'Estável', 'Analítico')),
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  END IF;
END $$;

-- ====================================================
-- ÍNDICES
-- ====================================================

CREATE INDEX IF NOT EXISTS idx_patients_user_id ON patients(user_id);
CREATE INDEX IF NOT EXISTS idx_patients_name ON patients(name);
CREATE INDEX IF NOT EXISTS idx_patients_created_at ON patients(created_at DESC);

-- ====================================================
-- TRIGGER PARA UPDATED_AT
-- ====================================================

-- Criar função de atualização de timestamp se não existir
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Criar trigger para patients
DROP TRIGGER IF EXISTS update_patients_updated_at ON patients;
CREATE TRIGGER update_patients_updated_at
  BEFORE UPDATE ON patients
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ====================================================
-- ROW LEVEL SECURITY (RLS)
-- ====================================================

ALTER TABLE patients ENABLE ROW LEVEL SECURITY;

-- Políticas de acesso
DROP POLICY IF EXISTS "Users can view own patients" ON patients;
CREATE POLICY "Users can view own patients" ON patients
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own patients" ON patients;
CREATE POLICY "Users can insert own patients" ON patients
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own patients" ON patients;
CREATE POLICY "Users can update own patients" ON patients
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own patients" ON patients;
CREATE POLICY "Users can delete own patients" ON patients
  FOR DELETE USING (auth.uid() = user_id);

-- ====================================================
-- ADICIONAR COLUNA patient_id NAS TABELAS EXISTENTES
-- ====================================================

-- Adicionar coluna patient_id em recordings (se não existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_name = 'recordings' AND column_name = 'patient_id'
  ) THEN
    ALTER TABLE recordings ADD COLUMN patient_id UUID REFERENCES patients(id) ON DELETE SET NULL;
    CREATE INDEX idx_recordings_patient_id ON recordings(patient_id);
  END IF;
END $$;

-- Adicionar coluna patient_id em saved_analyses (se não existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_name = 'saved_analyses' AND column_name = 'patient_id'
  ) THEN
    ALTER TABLE saved_analyses ADD COLUMN patient_id UUID REFERENCES patients(id) ON DELETE SET NULL;
    CREATE INDEX idx_saved_analyses_patient_id ON saved_analyses(patient_id);
  END IF;
END $$;

-- Adicionar coluna patient_id em performance_analyses (se não existir)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_name = 'performance_analyses' AND column_name = 'patient_id'
  ) THEN
    ALTER TABLE performance_analyses ADD COLUMN patient_id UUID REFERENCES patients(id) ON DELETE SET NULL;
    CREATE INDEX idx_performance_analyses_patient_id ON performance_analyses(patient_id);
  END IF;
END $$;

-- ====================================================
-- COMENTÁRIOS
-- ====================================================

COMMENT ON TABLE patients IS 'Tabela centralizada de pacientes para gerenciamento no painel lateral';
COMMENT ON COLUMN patients.user_id IS 'ID do usuário (médico) dono do registro';
COMMENT ON COLUMN patients.name IS 'Nome completo do paciente';
COMMENT ON COLUMN patients.age IS 'Idade do paciente';
COMMENT ON COLUMN patients.phone IS 'Telefone de contato';
COMMENT ON COLUMN patients.email IS 'E-mail de contato';
COMMENT ON COLUMN patients.gender IS 'Gênero do paciente';
COMMENT ON COLUMN patients.main_complaint IS 'Queixa principal do paciente';
COMMENT ON COLUMN patients.medical_history IS 'Histórico médico relevante';
COMMENT ON COLUMN patients.notes IS 'Observações gerais';
COMMENT ON COLUMN patients.behavioral_profile IS 'Perfil DISC identificado';
