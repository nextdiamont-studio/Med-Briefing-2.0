import { supabase } from './supabase';
import type { BriefingSpin } from './types';
import type { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import type { SecretaryReport } from './secretary-report-types';

// ====================================================
// TIPOS
// ====================================================

export type AnalysisType =
  | 'briefing_spin'
  | 'performance_venda_realizada'
  | 'performance_venda_perdida'
  | 'secretary_report';

export interface SavedAnalysis {
  id: string;
  user_id: string;
  recording_id: string | null;
  patient_name: string;
  analysis_type: AnalysisType;
  analysis_data: BriefingSpin | PerformanceLostSaleAnalysis | SecretaryReport;
  created_at: string;
  updated_at: string;
}

export interface SaveAnalysisParams {
  userId: string;
  recordingId: string | null;
  patientName: string;
  analysisType: AnalysisType;
  analysisData: BriefingSpin | PerformanceLostSaleAnalysis | SecretaryReport;
}

// ====================================================
// FUNÇÕES PRINCIPAIS
// ====================================================

/**
 * Salva uma análise no histórico
 */
export async function saveAnalysis(params: SaveAnalysisParams): Promise<SavedAnalysis> {
  const { userId, recordingId, patientName, analysisType, analysisData } = params;

  const { data, error } = await supabase
    .from('saved_analyses')
    .insert({
      user_id: userId,
      recording_id: recordingId,
      patient_name: patientName,
      analysis_type: analysisType,
      analysis_data: analysisData,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Busca todas as análises salvas do usuário
 */
export async function getSavedAnalyses(userId: string): Promise<SavedAnalysis[]> {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Busca análises por tipo
 */
export async function getSavedAnalysesByType(
  userId: string,
  analysisType: AnalysisType
): Promise<SavedAnalysis[]> {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('user_id', userId)
    .eq('analysis_type', analysisType)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Deleta uma análise salva
 */
export async function deleteSavedAnalysis(analysisId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_analyses')
    .delete()
    .eq('id', analysisId);

  if (error) throw error;
}

/**
 * Obtém estatísticas de análises
 */
export async function getAnalysisStats(userId: string) {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('analysis_type')
    .eq('user_id', userId);

  if (error) throw error;

  const stats = {
    total: data.length,
    briefing_spin: 0,
    performance_venda_realizada: 0,
    performance_venda_perdida: 0,
    secretary_report: 0,
  };

  data.forEach((item) => {
    if (item.analysis_type === 'briefing_spin') stats.briefing_spin++;
    if (item.analysis_type === 'performance_venda_realizada') stats.performance_venda_realizada++;
    if (item.analysis_type === 'performance_venda_perdida') stats.performance_venda_perdida++;
    if (item.analysis_type === 'secretary_report') stats.secretary_report++;
  });

  return stats;
}

// ====================================================
// HELPERS
// ====================================================

/**
 * Retorna o label formatado do tipo de análise
 */
export function getAnalysisTypeLabel(type: AnalysisType): string {
  switch (type) {
    case 'briefing_spin':
      return 'Briefing SPIN';
    case 'performance_venda_realizada':
      return 'Venda Realizada';
    case 'performance_venda_perdida':
      return 'Venda Perdida';
    case 'secretary_report':
      return 'Relatório Secretária';
  }
}

/**
 * Retorna a cor da tag do tipo de análise
 */
export function getAnalysisTypeColor(type: AnalysisType): {
  bg: string;
  text: string;
  border: string;
} {
  switch (type) {
    case 'briefing_spin':
      return {
        bg: 'bg-blue-50',
        text: 'text-blue-700',
        border: 'border-blue-200',
      };
    case 'performance_venda_realizada':
      return {
        bg: 'bg-green-50',
        text: 'text-green-700',
        border: 'border-green-200',
      };
    case 'performance_venda_perdida':
      return {
        bg: 'bg-red-50',
        text: 'text-red-700',
        border: 'border-red-200',
      };
    case 'secretary_report':
      return {
        bg: 'bg-purple-50',
        text: 'text-purple-700',
        border: 'border-purple-200',
      };
  }
}
