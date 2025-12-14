// Serviço de Banco de Dados para Mapeamentos de Perfil de Pacientes
// Integração com Supabase

import { supabase } from './supabase';
import type {
  PatientProfileMapping,
  PatientProfileMappingRow,
  PatientProfileMappingInsert,
  PatientProfileMappingUpdate,
  ProfileMappingListItem,
  DISCProfile,
} from './patient-profile-mapping-types';

// ==================================
// CREATE
// ==================================

/**
 * Cria um novo mapeamento de perfil
 */
export async function createPatientProfileMapping(
  data: PatientProfileMappingInsert
): Promise<PatientProfileMappingRow> {
  console.log('[DB] Criando mapeamento para:', data.patient_name);

  const { data: result, error } = await supabase
    .from('patient_profile_mappings')
    .insert(data)
    .select()
    .single();

  if (error) {
    console.error('[DB] Erro ao criar mapeamento:', error);
    throw new Error(`Erro ao salvar mapeamento: ${error.message}`);
  }

  console.log('[DB] Mapeamento criado:', result.id);
  return result;
}

// ==================================
// READ
// ==================================

/**
 * Busca um mapeamento por ID
 */
export async function getPatientProfileMappingById(
  id: string
): Promise<PatientProfileMappingRow | null> {
  console.log('[DB] Buscando mapeamento:', id);

  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      console.log('[DB] Mapeamento não encontrado:', id);
      return null;
    }
    console.error('[DB] Erro ao buscar mapeamento:', error);
    throw new Error(`Erro ao buscar mapeamento: ${error.message}`);
  }

  return data;
}

/**
 * Lista mapeamentos do usuário com paginação e ordenação
 */
export async function getPatientProfileMappingsByUserId(
  userId: string,
  options?: {
    limit?: number;
    offset?: number;
    orderBy?: 'created_at' | 'updated_at' | 'patient_name';
    orderDirection?: 'asc' | 'desc';
    status?: 'processing' | 'completed' | 'failed';
  }
): Promise<PatientProfileMappingRow[]> {
  console.log('[DB] Listando mapeamentos do usuário:', userId);

  let query = supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('user_id', userId);

  // Filtrar por status se especificado
  if (options?.status) {
    query = query.eq('status', options.status);
  }

  // Ordenação
  const orderBy = options?.orderBy || 'created_at';
  const orderDirection = options?.orderDirection || 'desc';
  query = query.order(orderBy, { ascending: orderDirection === 'asc' });

  // Paginação
  if (options?.limit) {
    query = query.limit(options.limit);
  }
  if (options?.offset) {
    query = query.range(options.offset, options.offset + (options.limit || 10) - 1);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[DB] Erro ao listar mapeamentos:', error);
    throw new Error(`Erro ao listar mapeamentos: ${error.message}`);
  }

  console.log('[DB] Mapeamentos encontrados:', data?.length || 0);
  return data || [];
}

/**
 * Lista mapeamentos por perfil DISC
 */
export async function getPatientProfileMappingsByDiscProfile(
  userId: string,
  discProfile: DISCProfile
): Promise<PatientProfileMappingRow[]> {
  console.log('[DB] Buscando mapeamentos com perfil:', discProfile);

  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('user_id', userId)
    .eq('disc_profile', discProfile)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[DB] Erro ao buscar mapeamentos por perfil:', error);
    throw new Error(`Erro ao buscar mapeamentos: ${error.message}`);
  }

  return data || [];
}

/**
 * Retorna lista simplificada para exibição em listagens
 */
export async function getPatientProfileMappingsList(
  userId: string,
  options?: {
    limit?: number;
    offset?: number;
  }
): Promise<ProfileMappingListItem[]> {
  const mappings = await getPatientProfileMappingsByUserId(userId, {
    ...options,
    orderBy: 'created_at',
    orderDirection: 'desc',
  });

  return mappings.map((m) => ({
    id: m.id,
    patientName: m.patient_name,
    patientAge: m.patient_age,
    perfilIdentificado: m.disc_profile,
    perfilSecundario: m.disc_profile_secondary,
    confidenceScore: m.confidence_score,
    status: m.status,
    createdAt: m.created_at,
  }));
}

// ==================================
// UPDATE
// ==================================

/**
 * Atualiza um mapeamento existente
 */
export async function updatePatientProfileMapping(
  id: string,
  data: PatientProfileMappingUpdate
): Promise<PatientProfileMappingRow> {
  console.log('[DB] Atualizando mapeamento:', id);

  const { data: result, error } = await supabase
    .from('patient_profile_mappings')
    .update(data)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('[DB] Erro ao atualizar mapeamento:', error);
    throw new Error(`Erro ao atualizar mapeamento: ${error.message}`);
  }

  console.log('[DB] Mapeamento atualizado:', id);
  return result;
}

/**
 * Atualiza status do mapeamento
 */
export async function updateMappingStatus(
  id: string,
  status: 'processing' | 'completed' | 'failed',
  errorMessage?: string
): Promise<void> {
  console.log('[DB] Atualizando status do mapeamento:', id, '->', status);

  const { error } = await supabase
    .from('patient_profile_mappings')
    .update({
      status,
      error_message: errorMessage || null,
    })
    .eq('id', id);

  if (error) {
    console.error('[DB] Erro ao atualizar status:', error);
    throw new Error(`Erro ao atualizar status: ${error.message}`);
  }
}

// ==================================
// DELETE
// ==================================

/**
 * Deleta um mapeamento
 */
export async function deletePatientProfileMapping(id: string): Promise<void> {
  console.log('[DB] Deletando mapeamento:', id);

  const { error } = await supabase
    .from('patient_profile_mappings')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('[DB] Erro ao deletar mapeamento:', error);
    throw new Error(`Erro ao deletar mapeamento: ${error.message}`);
  }

  console.log('[DB] Mapeamento deletado:', id);
}

// ==================================
// SEARCH
// ==================================

/**
 * Busca mapeamentos por nome do paciente
 */
export async function searchPatientProfileMappings(
  userId: string,
  searchTerm: string
): Promise<PatientProfileMappingRow[]> {
  console.log('[DB] Buscando mapeamentos com termo:', searchTerm);

  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('user_id', userId)
    .ilike('patient_name', `%${searchTerm}%`)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) {
    console.error('[DB] Erro na busca:', error);
    throw new Error(`Erro ao buscar mapeamentos: ${error.message}`);
  }

  console.log('[DB] Resultados encontrados:', data?.length || 0);
  return data || [];
}

// ==================================
// STATISTICS
// ==================================

/**
 * Retorna estatísticas dos mapeamentos do usuário
 */
export async function getPatientProfileMappingsStats(userId: string): Promise<{
  total: number;
  thisMonth: number;
  avgConfidenceScore: number;
  byProfile: Record<string, number>;
  byStatus: Record<string, number>;
}> {
  console.log('[DB] Calculando estatísticas para usuário:', userId);

  const { data, error } = await supabase
    .from('patient_profile_mappings')
    .select('*')
    .eq('user_id', userId);

  if (error) {
    console.error('[DB] Erro ao buscar estatísticas:', error);
    throw new Error(`Erro ao buscar estatísticas: ${error.message}`);
  }

  const mappings = data || [];
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Contagem deste mês
  const thisMonth = mappings.filter(
    (m) => new Date(m.created_at) >= startOfMonth
  ).length;

  // Média de confidence score
  const scores = mappings
    .filter((m) => m.confidence_score !== null)
    .map((m) => m.confidence_score as number);

  const avgConfidenceScore =
    scores.length > 0
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0;

  // Por perfil DISC
  const byProfile: Record<string, number> = {
    DOMINANTE: 0,
    INFLUENTE: 0,
    ESTAVEL: 0,
    ANALITICO: 0,
  };

  mappings.forEach((m) => {
    const profile = m.mapping_data?.perfilComportamental?.perfilIdentificado;
    if (profile && byProfile[profile] !== undefined) {
      byProfile[profile]++;
    }
  });

  // Por status
  const byStatus: Record<string, number> = {
    processing: 0,
    completed: 0,
    failed: 0,
  };

  mappings.forEach((m) => {
    if (byStatus[m.status] !== undefined) {
      byStatus[m.status]++;
    }
  });

  return {
    total: mappings.length,
    thisMonth,
    avgConfidenceScore,
    byProfile,
    byStatus,
  };
}

// ==================================
// CONTAGEM
// ==================================

/**
 * Conta total de mapeamentos do usuário
 */
export async function countPatientProfileMappings(
  userId: string,
  status?: 'processing' | 'completed' | 'failed'
): Promise<number> {
  let query = supabase
    .from('patient_profile_mappings')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (status) {
    query = query.eq('status', status);
  }

  const { count, error } = await query;

  if (error) {
    console.error('[DB] Erro ao contar mapeamentos:', error);
    throw new Error(`Erro ao contar mapeamentos: ${error.message}`);
  }

  return count || 0;
}
