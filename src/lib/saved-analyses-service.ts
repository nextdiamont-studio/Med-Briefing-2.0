import { supabase } from './supabase';
import type { BriefingSpin } from './types';
import type { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import type { SecretaryReport } from './secretary-report-types';
import type { SecretaryClosingReport } from './secretary-closing-types';

// ====================================================
// TIPOS
// ====================================================

export type AnalysisType =
  | 'briefing_spin'
  | 'performance_venda_realizada'
  | 'performance_venda_perdida'
  | 'secretary_report'
  | 'secretary_closing'
  | 'patient_profile'
  | 'profile_adherence'
  | 'protocolo';

export type SourceType = 'recording' | 'profile_mapping';

export interface SavedAnalysis {
  id: string;
  user_id: string;
  patient_id?: string | null;
  recording_id: string | null;
  patient_name: string;
  analysis_type: AnalysisType;
  analysis_data: BriefingSpin | PerformanceLostSaleAnalysis | SecretaryReport | SecretaryClosingReport | any;
  source_type?: SourceType | null;
  source_mapping_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SaveAnalysisParams {
  userId: string;
  patientId?: string | null;
  recordingId?: string | null;
  patientName: string;
  analysisType: AnalysisType;
  analysisData: BriefingSpin | PerformanceLostSaleAnalysis | SecretaryReport | SecretaryClosingReport | any;
  sourceType?: SourceType;
  sourceMappingId?: string;
}

// ====================================================
// FUNÇÕES PRINCIPAIS
// ====================================================

/**
 * Salva uma análise no histórico
 */
export async function saveAnalysis(params: SaveAnalysisParams): Promise<SavedAnalysis> {
  const { userId, patientId, recordingId, patientName, analysisType, analysisData, sourceType, sourceMappingId } = params;

  const { data, error } = await supabase
    .from('saved_analyses')
    .insert({
      user_id: userId,
      patient_id: patientId || null,
      recording_id: recordingId || null,
      patient_name: patientName,
      analysis_type: analysisType,
      analysis_data: analysisData,
      source_type: sourceType || null,
      source_mapping_id: sourceMappingId || null,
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
 * Busca análises de perfil de paciente por patient_id
 */
export async function getPatientProfileAnalysesByPatient(
  patientId: string
): Promise<SavedAnalysis[]> {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('patient_id', patientId)
    .eq('analysis_type', 'patient_profile')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Busca análises por tipo de origem
 */
export async function getSavedAnalysesBySource(
  userId: string,
  sourceType: SourceType
): Promise<SavedAnalysis[]> {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('user_id', userId)
    .eq('source_type', sourceType)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Busca análises originadas de um mapeamento de perfil específico
 */
export async function getSavedAnalysesByMappingId(
  mappingId: string
): Promise<SavedAnalysis[]> {
  const { data, error } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('source_mapping_id', mappingId)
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
    secretary_closing: 0,
    patient_profile: 0,
    profile_adherence: 0,
    protocolo: 0,
    from_profile_mapping: 0,
  };

  data.forEach((item) => {
    if (item.analysis_type === 'briefing_spin') stats.briefing_spin++;
    if (item.analysis_type === 'performance_venda_realizada') stats.performance_venda_realizada++;
    if (item.analysis_type === 'performance_venda_perdida') stats.performance_venda_perdida++;
    if (item.analysis_type === 'secretary_report') stats.secretary_report++;
    if (item.analysis_type === 'secretary_closing') stats.secretary_closing++;
    if (item.analysis_type === 'patient_profile') stats.patient_profile++;
    if (item.analysis_type === 'profile_adherence') stats.profile_adherence++;
    if (item.analysis_type === 'protocolo') stats.protocolo++;
    if (item.source_type === 'profile_mapping') stats.from_profile_mapping++;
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
    case 'secretary_closing':
      return 'Fechamento Secretária';
    case 'patient_profile':
      return 'Perfil do Paciente';
    case 'profile_adherence':
      return 'Aderência ao Perfil';
    case 'protocolo':
      return 'Protocolo';
  }
}

/**
 * Retorna o label formatado do tipo de origem
 */
export function getSourceTypeLabel(sourceType: SourceType | null | undefined): string {
  switch (sourceType) {
    case 'profile_mapping':
      return 'Via Mapeamento de Perfil';
    case 'recording':
      return 'Via Gravação';
    default:
      return '';
  }
}

/**
 * Retorna a cor da tag do tipo de origem
 */
export function getSourceTypeColor(sourceType: SourceType | null | undefined): {
  bg: string;
  text: string;
  border: string;
} {
  switch (sourceType) {
    case 'profile_mapping':
      return {
        bg: 'bg-purple-50 dark:bg-purple-900/30',
        text: 'text-purple-700 dark:text-purple-400',
        border: 'border-purple-200 dark:border-purple-700',
      };
    case 'recording':
      return {
        bg: 'bg-gray-50 dark:bg-gray-800',
        text: 'text-gray-700 dark:text-gray-400',
        border: 'border-gray-200 dark:border-gray-700',
      };
    default:
      return {
        bg: 'bg-gray-50',
        text: 'text-gray-500',
        border: 'border-gray-200',
      };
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
        bg: 'bg-blue-50 dark:bg-blue-900/20',
        text: 'text-blue-700 dark:text-blue-300',
        border: 'border-blue-200 dark:border-blue-800',
      };
    case 'performance_venda_realizada':
      return {
        bg: 'bg-green-50 dark:bg-green-900/20',
        text: 'text-green-700 dark:text-green-300',
        border: 'border-green-200 dark:border-green-800',
      };
    case 'performance_venda_perdida':
      return {
        bg: 'bg-red-50 dark:bg-red-900/20',
        text: 'text-red-700 dark:text-red-300',
        border: 'border-red-200 dark:border-red-800',
      };
    case 'secretary_report':
      return {
        bg: 'bg-purple-50 dark:bg-purple-900/20',
        text: 'text-purple-700 dark:text-purple-300',
        border: 'border-purple-200 dark:border-purple-800',
      };
    case 'secretary_closing':
      return {
        bg: 'bg-amber-50 dark:bg-amber-900/20',
        text: 'text-amber-700 dark:text-amber-300',
        border: 'border-amber-200 dark:border-amber-800',
      };
    case 'patient_profile':
      return {
        bg: 'bg-indigo-50 dark:bg-indigo-900/20',
        text: 'text-indigo-700 dark:text-indigo-300',
        border: 'border-indigo-200 dark:border-indigo-800',
      };
    case 'profile_adherence':
      return {
        bg: 'bg-teal-50 dark:bg-teal-900/20',
        text: 'text-teal-700 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
      };
    case 'protocolo':
      return {
        bg: 'bg-cyan-50 dark:bg-cyan-900/20',
        text: 'text-cyan-700 dark:text-cyan-300',
        border: 'border-cyan-200 dark:border-cyan-800',
      };
  }
}
