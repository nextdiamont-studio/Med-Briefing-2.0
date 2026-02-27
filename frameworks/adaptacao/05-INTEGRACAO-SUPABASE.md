# Integracao Supabase - Mapeamento de Perfil do Paciente

## 1. Nova Tabela: patient_profile_mappings

### SQL de Criacao
```sql
-- Tabela para armazenar mapeamentos de perfil de pacientes
CREATE TABLE IF NOT EXISTS patient_profile_mappings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,

  -- Dados basicos
  patient_name VARCHAR(255) NOT NULL,
  patient_age INTEGER NOT NULL CHECK (patient_age > 0 AND patient_age < 150),

  -- Arquivo fonte
  source_file_name VARCHAR(255) NOT NULL,
  source_file_type VARCHAR(10) NOT NULL CHECK (source_file_type IN ('pdf', 'txt')),
  source_file_size INTEGER, -- bytes

  -- Dados do mapeamento (JSON completo)
  mapping_data JSONB NOT NULL,

  -- Metadados
  confidence_score INTEGER CHECK (confidence_score >= 0 AND confidence_score <= 100),
  warnings TEXT[],

  -- Status
  status VARCHAR(20) DEFAULT 'completed' CHECK (status IN ('processing', 'completed', 'failed')),
  error_message TEXT,

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indices para performance
CREATE INDEX idx_patient_profile_mappings_user_id ON patient_profile_mappings(user_id);
CREATE INDEX idx_patient_profile_mappings_patient_id ON patient_profile_mappings(patient_id);
CREATE INDEX idx_patient_profile_mappings_created_at ON patient_profile_mappings(created_at DESC);
CREATE INDEX idx_patient_profile_mappings_status ON patient_profile_mappings(status);

-- Indice GIN para busca em JSONB
CREATE INDEX idx_patient_profile_mappings_mapping_data ON patient_profile_mappings USING GIN (mapping_data);

-- Trigger para atualizar updated_at
CREATE OR REPLACE FUNCTION update_patient_profile_mappings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_patient_profile_mappings_updated_at
  BEFORE UPDATE ON patient_profile_mappings
  FOR EACH ROW
  EXECUTE FUNCTION update_patient_profile_mappings_updated_at();

-- RLS (Row Level Security)
ALTER TABLE patient_profile_mappings ENABLE ROW LEVEL SECURITY;

-- Politica: usuarios so veem seus proprios mapeamentos
CREATE POLICY "Users can view own mappings"
  ON patient_profile_mappings
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own mappings"
  ON patient_profile_mappings
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own mappings"
  ON patient_profile_mappings
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own mappings"
  ON patient_profile_mappings
  FOR DELETE
  USING (auth.uid() = user_id);
```

---

## 2. Tipos TypeScript para Supabase

```typescript
// src/lib/patient-profile-mapping-types.ts

export interface PatientProfileMappingRow {
  id: string;
  user_id: string;
  patient_id: string | null;
  patient_name: string;
  patient_age: number;
  source_file_name: string;
  source_file_type: 'pdf' | 'txt';
  source_file_size: number | null;
  mapping_data: PatientProfileMapping; // JSON completo
  confidence_score: number | null;
  warnings: string[] | null;
  status: 'processing' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface PatientProfileMappingInsert {
  user_id: string;
  patient_id?: string | null;
  patient_name: string;
  patient_age: number;
  source_file_name: string;
  source_file_type: 'pdf' | 'txt';
  source_file_size?: number;
  mapping_data: PatientProfileMapping;
  confidence_score?: number;
  warnings?: string[];
  status?: 'processing' | 'completed' | 'failed';
  error_message?: string;
}

export interface PatientProfileMappingUpdate {
  patient_id?: string | null;
  patient_name?: string;
  patient_age?: number;
  mapping_data?: PatientProfileMapping;
  confidence_score?: number;
  warnings?: string[];
  status?: 'processing' | 'completed' | 'failed';
  error_message?: string;
}
```

---

## 3. Service Layer

```typescript
// src/lib/patient-profile-mapping-db-service.ts

import { supabase } from './supabase';
import type {
  PatientProfileMappingRow,
  PatientProfileMappingInsert,
  PatientProfileMappingUpdate,
} from './patient-profile-mapping-types';

// ============================================
// CREATE
// ============================================

export async function createPatientProfileMapping(
  data: PatientProfileMappingInsert
): Promise<PatientProfileMappingRow> {
  const { data: result, error } = await supabase
    .from('patient_profile_mappings')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('[DB] Erro ao criar mapping:', error);
    throw new Error(`Erro ao salvar mapeamento: ${error.message}`);
  }

  return result;
}

// ============================================
// READ
// ============================================

export async function getPatientProfileMappingById(
  id: string
): Promise<PatientProfileMappingRow | null> {
  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw new Error(`Erro ao buscar mapeamento: ${error.message}`);
  }

  return data;
}

export async function getPatientProfileMappingsByUserId(
  userId: string,
  options?: {
    limit?: number;
    offset?: number;
    orderBy?: 'created_at' | 'updated_at' | 'patient_name';
    orderDirection?: 'asc' | 'desc';
  }
): Promise<PatientProfileMappingRow[]> {
  let query = supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('user_id', userId);

  // Ordenacao
  const orderBy = options?.orderBy || 'created_at';
  const orderDirection = options?.orderDirection || 'desc';
  query = query.order(orderBy, { ascending: orderDirection === 'asc' });

  // Paginacao
  if (options?.limit) {
    query = query.limit(options.limit);
  }
  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Erro ao listar mapeamentos: ${error.message}`);
  }

  return data || [];
}

export async function getPatientProfileMappingsByPatientId(
  patientId: string
): Promise<PatientProfileMappingRow[]> {
  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Erro ao buscar mapeamentos do paciente: ${error.message}`);
  }

  return data || [];
}

// ============================================
// UPDATE
// ============================================

export async function updatePatientProfileMapping(
  id: string,
  data: PatientProfileMappingUpdate
): Promise<PatientProfileMappingRow> {
  const { data: result, error } = await supabase
    .from('patient_profile_mappings')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    throw new Error(`Erro ao atualizar mapeamento: ${error.message}`);
  }

  return result;
}

export async function linkMappingToPatient(
  mappingId: string,
  patientId: string
): Promise<PatientProfileMappingRow> {
  return updatePatientProfileMapping(mappingId, { patient_id: patientId });
}

export async function unlinkMappingFromPatient(
  mappingId: string
): Promise<PatientProfileMappingRow> {
  return updatePatientProfileMapping(mappingId, { patient_id: null });
}

// ============================================
// DELETE
// ============================================

export async function deletePatientProfileMapping(id: string): Promise<void> {
  const { error } = await supabase
    .from('patient_profile_mappings')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(`Erro ao deletar mapeamento: ${error.message}`);
  }
}

// ============================================
// SEARCH
// ============================================

export async function searchPatientProfileMappings(
  userId: string,
  searchTerm: string
): Promise<PatientProfileMappingRow[]> {
  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('user_id', userId)
    .ilike('patient_name', `%${searchTerm}%`)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    throw new Error(`Erro ao buscar mapeamentos: ${error.message}`);
  }

  return data || [];
}

// ============================================
// STATISTICS
// ============================================

export async function getPatientProfileMappingsStats(userId: string): Promise<{
  total: number;
  thisMonth: number;
  avgConfidenceScore: number;
  byProfile: Record<string, number>;
}> {
  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('user_id', userId);

  if (error) {
    throw new Error(`Erro ao buscar estatisticas: ${error.message}`);
  }

  const mappings = data || [];
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const thisMonth = mappings.filter(
    m => new Date(m.created_at) >= startOfMonth
  ).length;

  const scores = mappings
    .filter(m => m.confidence_score !== null)
    .map(m => m.confidence_score as number);

  const avgConfidenceScore = scores.length > 0
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;

  const byProfile: Record<string, number> = {};
  mappings.forEach(m => {
    const profile = m.mapping_data?.perfilComportamental?.perfilIdentificado;
    if (profile) {
      byProfile[profile] = (byProfile[profile] || 0) + 1;
    }
  });

  return {
    total: mappings.length,
    thisMonth,
    avgConfidenceScore,
    byProfile,
  };
}
```

---

## 4. Queries Uteis

### 4.1 Buscar mapeamentos com dados do paciente vinculado
```sql
SELECT
  ppm.*,
  p.name AS patient_linked_name,
  p.email AS patient_email,
  p.phone AS patient_phone
FROM patient_profile_mappings ppm
LEFT JOIN patients p ON ppm.patient_id = p.id
WHERE ppm.user_id = $1
ORDER BY ppm.created_at DESC;
```

### 4.2 Buscar por perfil comportamental
```sql
SELECT *
FROM patient_profile_mappings
WHERE user_id = $1
  AND mapping_data->>'perfilComportamental'->>'perfilIdentificado' = 'INFLUENTE'
ORDER BY created_at DESC;
```

### 4.3 Buscar mapeamentos com alta confianca
```sql
SELECT *
FROM patient_profile_mappings
WHERE user_id = $1
  AND confidence_score >= 80
ORDER BY confidence_score DESC;
```

### 4.4 Estatisticas por periodo
```sql
SELECT
  DATE_TRUNC('month', created_at) AS month,
  COUNT(*) AS total_mappings,
  AVG(confidence_score) AS avg_confidence
FROM patient_profile_mappings
WHERE user_id = $1
  AND created_at >= NOW() - INTERVAL '6 months'
GROUP BY DATE_TRUNC('month', created_at)
ORDER BY month DESC;
```

---

## 5. Migracao

### Arquivo de Migracao
```
supabase/migrations/20251214000000_create_patient_profile_mappings.sql
```

### Comando para Rodar
```bash
npx supabase db push
# ou
npx supabase migration up
```

---

## 6. Consideracoes de Performance

### Indices Recomendados
1. **user_id**: Todas as queries filtram por usuario
2. **patient_id**: Para buscar por paciente vinculado
3. **created_at DESC**: Ordenacao padrao por data
4. **GIN em mapping_data**: Para buscas dentro do JSON

### Limites
- JSONB `mapping_data`: Nao definir limite rigido, mas monitorar tamanho medio
- Recomendado: < 1MB por registro
- Se necessario, comprimir JSON antes de salvar

### Limpeza
```sql
-- Remover mapeamentos com status 'failed' mais antigos que 30 dias
DELETE FROM patient_profile_mappings
WHERE status = 'failed'
  AND created_at < NOW() - INTERVAL '30 days';
```

---

*Documento de Planejamento - Med Briefing*
*Versao: 1.0 - Dezembro 2025*
