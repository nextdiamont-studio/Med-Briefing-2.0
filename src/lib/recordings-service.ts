import { supabase } from './supabase';

export type RecordingLifecycleStatus =
  | 'recording'
  | 'uploading'
  | 'interrupted'
  | 'finalizing'
  | 'saved'
  | 'processing'
  | 'completed'
  | 'failed';

export interface Recording {
  id: string;
  user_id: string;
  name: string;
  audio_url: string;
  audio_file_path: string;
  duration_seconds: number | null;
  file_size_bytes: number | null;
  transcription_url: string | null;
  transcription_text: string | null;
  status: RecordingLifecycleStatus;
  error_message: string | null;
  created_at: string;
  updated_at: string;
  patient_id?: string | null;
  session_id?: string | null;
  chunk_count?: number | null;
  last_chunk_at?: string | null;
  parent_recording_id?: string | null;
}

/**
 * Busca todas as gravações de um usuário
 */
export async function getRecordings(userId: string): Promise<Recording[]> {
  const { data, error } = await supabase
    .from('recordings')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Busca gravações com transcrição completa
 */
export async function getCompletedRecordings(userId: string): Promise<Recording[]> {
  const { data, error } = await supabase
    .from('recordings')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'completed')
    .not('transcription_text', 'is', null)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Busca gravações de um paciente específico
 */
export async function getPatientRecordings(patientId: string): Promise<Recording[]> {
  const { data, error } = await supabase
    .from('recordings')
    .select('*')
    .eq('patient_id', patientId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Busca uma gravação pelo ID
 */
export async function getRecordingById(recordingId: string): Promise<Recording | null> {
  const { data, error } = await supabase
    .from('recordings')
    .select('*')
    .eq('id', recordingId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null;
    throw error;
  }
  return data;
}

/**
 * Vincula uma gravação a um paciente
 */
export async function linkRecordingToPatient(
  recordingId: string,
  patientId: string
): Promise<void> {
  const { error } = await supabase
    .from('recordings')
    .update({ patient_id: patientId })
    .eq('id', recordingId);

  if (error) throw error;
}

/**
 * Remove vínculo de gravação com paciente
 */
export async function unlinkRecordingFromPatient(recordingId: string): Promise<void> {
  const { error } = await supabase
    .from('recordings')
    .update({ patient_id: null })
    .eq('id', recordingId);

  if (error) throw error;
}

// ============================================================================
// CICLO DE VIDA (Fase 1) — a gravação nasce no início, não só no finalize.
// Todas as funções abaixo são BEST-EFFORT: se a migration de lifecycle ainda
// não foi aplicada (coluna session_id / status novos inexistentes), elas
// apenas logam e seguem — o app degrada para o fluxo antigo sem quebrar.
// ============================================================================

/**
 * Cria a linha da gravação no INÍCIO (status 'recording'), antes do finalize.
 * Preenche audio_url/audio_file_path com '' (o finalize grava os valores reais),
 * evitando mexer no NOT NULL dessas colunas.
 *
 * @returns o id da linha criada, ou null se não foi possível (fluxo antigo).
 */
export async function createInitialRecording(params: {
  userId: string;
  sessionId: string;
  patientName?: string;
  /** Se for um trecho retomado, id da gravação principal. */
  parentRecordingId?: string | null;
}): Promise<string | null> {
  try {
    const payload: Record<string, unknown> = {
      user_id: params.userId,
      session_id: params.sessionId,
      name: params.patientName || `Gravação ${new Date().toLocaleString('pt-BR')}`,
      audio_url: '',
      audio_file_path: '',
      status: 'recording',
      chunk_count: 0,
    };
    if (params.parentRecordingId) payload.parent_recording_id = params.parentRecordingId;

    const { data, error } = await supabase
      .from('recordings')
      .insert(payload as never)
      .select('id')
      .single();

    if (error) {
      console.warn(
        '[recordings-service] createInitialRecording indisponível (degradando p/ fluxo antigo):',
        error.message
      );
      return null;
    }
    return (data as { id: string } | null)?.id ?? null;
  } catch (err) {
    console.warn('[recordings-service] createInitialRecording exceção (ignorada):', err);
    return null;
  }
}

/**
 * Atualiza o progresso da gravação em andamento (chunks enviados + heartbeat).
 * Só avança o status para 'uploading' enquanto ainda estiver em 'recording'/
 * 'uploading' — nunca regride um estado mais avançado (finalizing/saved/etc).
 * Best-effort: silencioso em caso de erro.
 */
export async function updateRecordingProgress(params: {
  userId: string;
  sessionId: string;
  chunkCount: number;
}): Promise<void> {
  try {
    const { error } = await supabase
      .from('recordings')
      .update({
        status: 'uploading',
        chunk_count: params.chunkCount,
        last_chunk_at: new Date().toISOString(),
      } as never)
      .eq('user_id', params.userId)
      .eq('session_id', params.sessionId)
      .in('status', ['recording', 'uploading']);

    if (error) {
      console.warn('[recordings-service] updateRecordingProgress ignorado:', error.message);
    }
  } catch (err) {
    console.warn('[recordings-service] updateRecordingProgress exceção (ignorada):', err);
  }
}

// ============================================================================
// RESUME (Retomar) — segmentos de uma mesma consulta
// ============================================================================

/**
 * Vincula um trecho retomado à gravação principal e renomeia (best-effort).
 * Chamado após o finalize do novo segmento. Silencioso em caso de erro
 * (ex.: migration de resume ainda não aplicada → segmento fica solto).
 */
export async function linkSegmentToParent(params: {
  segmentId: string;
  parentRecordingId: string;
  name?: string;
}): Promise<void> {
  try {
    const patch: Record<string, unknown> = { parent_recording_id: params.parentRecordingId };
    if (params.name) patch.name = params.name;
    const { error } = await supabase
      .from('recordings')
      .update(patch as never)
      .eq('id', params.segmentId);
    if (error) {
      console.warn('[recordings-service] linkSegmentToParent ignorado:', error.message);
    }
  } catch (err) {
    console.warn('[recordings-service] linkSegmentToParent exceção (ignorada):', err);
  }
}

/**
 * Retorna a gravação principal + todos os trechos retomados, em ordem
 * cronológica (principal primeiro). Se a coluna parent_recording_id não existir
 * (migration de resume não aplicada), retorna apenas a própria gravação.
 */
export async function getRecordingSegments(principalId: string): Promise<Recording[]> {
  const principal = await getRecordingById(principalId);
  if (!principal) return [];

  try {
    const { data, error } = await supabase
      .from('recordings')
      .select('*')
      .eq('parent_recording_id', principalId)
      .order('created_at', { ascending: true });
    if (error) {
      console.warn('[recordings-service] getRecordingSegments sem filhos:', error.message);
      return [principal];
    }
    return [principal, ...((data as Recording[]) || [])];
  } catch (err) {
    console.warn('[recordings-service] getRecordingSegments exceção (ignorada):', err);
    return [principal];
  }
}

/**
 * Remove a linha inicial de uma gravação (usado no DESCARTE, antes do finalize).
 * Best-effort: nunca lança. Evita deixar uma linha 'recording' órfã na lista
 * quando o usuário descarta a gravação de propósito.
 */
export async function deleteInitialRecording(recordingId: string): Promise<void> {
  try {
    const { error } = await supabase.from('recordings').delete().eq('id', recordingId);
    if (error) {
      console.warn('[recordings-service] deleteInitialRecording ignorado:', error.message);
    }
  } catch (err) {
    console.warn('[recordings-service] deleteInitialRecording exceção (ignorada):', err);
  }
}

/**
 * Conta total de gravações de um usuário
 */
export async function countRecordings(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('recordings')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId);

  if (error) throw error;
  return count || 0;
}

/**
 * Conta gravações transcritas de um usuário
 */
export async function countTranscribedRecordings(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('recordings')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'completed');

  if (error) throw error;
  return count || 0;
}
