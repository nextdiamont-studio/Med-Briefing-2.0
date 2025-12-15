import { supabase } from './supabase';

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
  status: 'saved' | 'processing' | 'completed' | 'failed';
  error_message: string | null;
  created_at: string;
  updated_at: string;
  patient_id?: string | null;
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
