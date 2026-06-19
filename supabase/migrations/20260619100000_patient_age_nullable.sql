-- =====================================================
-- Migração: Tornar patient_age opcional em patient_profile_mappings
-- Data: 19/06/2026
-- Motivo: O upload de mapeamento deixou de solicitar a idade do paciente
--         (o app envia patient_age = null). A coluna ainda exigia NOT NULL,
--         causando: null value in column "patient_age" violates not-null constraint.
-- =====================================================

ALTER TABLE patient_profile_mappings
  ALTER COLUMN patient_age DROP NOT NULL;

-- A CHECK (patient_age > 0 AND patient_age < 150) permanece válida:
-- em PostgreSQL, CHECK passa quando o valor é NULL, então idades informadas
-- continuam validadas e ausência de idade é aceita.

COMMENT ON COLUMN patient_profile_mappings.patient_age IS 'Idade do paciente (opcional; pode ser nula quando não informada no upload)';
