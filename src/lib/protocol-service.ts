import { supabase } from './supabase';
import type { ProtocolData } from './protocol-types';
import type { SavedAnalysis } from './saved-analyses-service';

// ====================================================
// PROTOCOLO SERVICE - CRUD usando saved_analyses
// ====================================================

export async function saveProtocol(
  userId: string,
  protocolData: ProtocolData,
  existingId?: string
): Promise<SavedAnalysis> {
  if (existingId) {
    // Atualizar protocolo existente
    const { data, error } = await supabase
      .from('saved_analyses')
      .update({
        patient_name: protocolData.pacienteNome,
        analysis_data: protocolData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  // Criar novo protocolo
  const { data, error } = await supabase
    .from('saved_analyses')
    .insert({
      user_id: userId,
      patient_name: protocolData.pacienteNome,
      analysis_type: 'protocolo',
      analysis_data: protocolData,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getProtocols(userId: string): Promise<SavedAnalysis[]> {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('user_id', userId)
    .eq('analysis_type', 'protocolo')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getProtocolById(protocolId: string): Promise<SavedAnalysis> {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('id', protocolId)
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProtocol(protocolId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_analyses')
    .delete()
    .eq('id', protocolId);

  if (error) throw error;
}

export async function finalizeProtocol(protocolId: string, protocolData: ProtocolData): Promise<SavedAnalysis> {
  const finalized: ProtocolData = {
    ...protocolData,
    status: 'finalizado',
  };

  const { data, error } = await supabase
    .from('saved_analyses')
    .update({
      analysis_data: finalized,
      updated_at: new Date().toISOString(),
    })
    .eq('id', protocolId)
    .select()
    .single();

  if (error) throw error;
  return data;
}
