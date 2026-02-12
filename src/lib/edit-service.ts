import { supabase } from './supabase';
import type { BriefingSpin } from './types';
import type { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import type { SecretaryReport } from './secretary-report-types';

// ====================================================
// TIPOS
// ====================================================

export interface EditHistoryEntry {
  id: string;
  analysis_id: string;
  analysis_type: 'briefing_spin' | 'performance_analysis' | 'secretary_report';
  field_path: string;
  old_value: string | null;
  new_value: string;
  edited_at: string;
  edited_by: string;
}

export interface CreateEditHistoryParams {
  analysisId: string;
  analysisType: 'briefing_spin' | 'performance_analysis' | 'secretary_report';
  fieldPath: string;
  oldValue: string | null;
  newValue: string;
  editedBy: string;
}

// ====================================================
// FUNÇÕES DE HISTÓRICO DE EDIÇÕES
// ====================================================

/**
 * Registra uma edição no histórico
 */
export async function recordEdit(params: CreateEditHistoryParams): Promise<EditHistoryEntry> {
  const { analysisId, analysisType, fieldPath, oldValue, newValue, editedBy } = params;

  const { data, error } = await supabase
    .from('edit_history')
    .insert({
      analysis_id: analysisId,
      analysis_type: analysisType,
      field_path: fieldPath,
      old_value: oldValue,
      new_value: newValue,
      edited_by: editedBy,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Busca histórico de edições de uma análise
 */
export async function getEditHistory(analysisId: string): Promise<EditHistoryEntry[]> {
  const { data, error } = await supabase
    .from('edit_history')
    .select('*')
    .eq('analysis_id', analysisId)
    .order('edited_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

// ====================================================
// FUNÇÕES DE ATUALIZAÇÃO DE ANÁLISES
// ====================================================

/**
 * Utilitário para acessar propriedades aninhadas via path (ex: "resumoExecutivo.protocolo")
 */
function getNestedValue(obj: any, path: string): any {
  return path.split('.').reduce((current, key) => current?.[key], obj);
}

/**
 * Utilitário para definir propriedades aninhadas via path
 */
function setNestedValue(obj: any, path: string, value: any): any {
  const keys = path.split('.');
  const lastKey = keys.pop()!;
  const target = keys.reduce((current, key) => {
    if (current[key] === undefined) {
      current[key] = {};
    }
    return current[key];
  }, obj);
  target[lastKey] = value;
  return obj;
}

/**
 * Atualiza um campo de um Briefing SPIN salvo
 */
export async function updateBriefingField(
  analysisId: string,
  fieldPath: string,
  newValue: string,
  userId: string
): Promise<void> {
  // Buscar análise atual
  const { data: analysis, error: fetchError } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('id', analysisId)
    .single();

  if (fetchError) throw fetchError;
  if (!analysis) throw new Error('Análise não encontrada');

  const analysisData = analysis.analysis_data as BriefingSpin;
  const oldValue = getNestedValue(analysisData, fieldPath);

  // Atualizar o campo
  const updatedData = { ...analysisData };
  setNestedValue(updatedData, fieldPath, newValue);

  // Salvar no banco
  const { error: updateError } = await supabase
    .from('saved_analyses')
    .update({
      analysis_data: updatedData,
      updated_at: new Date().toISOString(),
    })
    .eq('id', analysisId);

  if (updateError) throw updateError;

  // Registrar no histórico (se a tabela existir)
  try {
    await recordEdit({
      analysisId,
      analysisType: 'briefing_spin',
      fieldPath,
      oldValue: oldValue !== undefined ? String(oldValue) : null,
      newValue,
      editedBy: userId,
    });
  } catch (historyError) {
    // Ignorar erro se a tabela de histórico não existir
    console.warn('Não foi possível registrar histórico de edição:', historyError);
  }
}

/**
 * Atualiza um campo de uma Análise de Performance salva
 */
export async function updatePerformanceAnalysisField(
  analysisId: string,
  fieldPath: string,
  newValue: string,
  userId: string
): Promise<void> {
  // Buscar análise atual
  const { data: analysis, error: fetchError } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('id', analysisId)
    .single();

  if (fetchError) throw fetchError;
  if (!analysis) throw new Error('Análise não encontrada');

  const analysisData = analysis.analysis_data as PerformanceLostSaleAnalysis;
  const oldValue = getNestedValue(analysisData, fieldPath);

  // Atualizar o campo
  const updatedData = { ...analysisData };
  setNestedValue(updatedData, fieldPath, newValue);

  // Se for um campo de score, converter para número
  if (fieldPath.includes('.score')) {
    const numValue = parseFloat(newValue);
    if (!isNaN(numValue)) {
      setNestedValue(updatedData, fieldPath, Math.min(10, Math.max(0, numValue)));
    }
  }

  // Salvar no banco
  const { error: updateError } = await supabase
    .from('saved_analyses')
    .update({
      analysis_data: updatedData,
      updated_at: new Date().toISOString(),
    })
    .eq('id', analysisId);

  if (updateError) throw updateError;

  // Registrar no histórico (se a tabela existir)
  try {
    await recordEdit({
      analysisId,
      analysisType: 'performance_analysis',
      fieldPath,
      oldValue: oldValue !== undefined ? String(oldValue) : null,
      newValue,
      editedBy: userId,
    });
  } catch (historyError) {
    console.warn('Não foi possível registrar histórico de edição:', historyError);
  }
}

/**
 * Atualiza um campo de um Relatório de Secretária salvo
 */
export async function updateSecretaryReportField(
  analysisId: string,
  fieldPath: string,
  newValue: string,
  userId: string
): Promise<void> {
  // Buscar análise atual
  const { data: analysis, error: fetchError } = await supabase
    .from('saved_analyses')
    .select('*')
    .eq('id', analysisId)
    .single();

  if (fetchError) throw fetchError;
  if (!analysis) throw new Error('Análise não encontrada');

  const analysisData = analysis.analysis_data as SecretaryReport;
  const oldValue = getNestedValue(analysisData, fieldPath);

  // Atualizar o campo
  const updatedData = { ...analysisData };
  setNestedValue(updatedData, fieldPath, newValue);

  // Salvar no banco
  const { error: updateError } = await supabase
    .from('saved_analyses')
    .update({
      analysis_data: updatedData,
      updated_at: new Date().toISOString(),
    })
    .eq('id', analysisId);

  if (updateError) throw updateError;

  // Registrar no histórico (se a tabela existir)
  try {
    await recordEdit({
      analysisId,
      analysisType: 'secretary_report',
      fieldPath,
      oldValue: oldValue !== undefined ? String(oldValue) : null,
      newValue,
      editedBy: userId,
    });
  } catch (historyError) {
    console.warn('Não foi possível registrar histórico de edição:', historyError);
  }
}

// ====================================================
// FUNÇÕES DE ATUALIZAÇÃO GENÉRICA
// ====================================================

export type AnalysisTypeForEdit = 'briefing_spin' | 'performance_venda_realizada' | 'performance_venda_perdida' | 'secretary_report';

/**
 * Atualiza qualquer campo de qualquer tipo de análise
 */
export async function updateAnalysisField(
  analysisId: string,
  analysisType: AnalysisTypeForEdit,
  fieldPath: string,
  newValue: string,
  userId: string
): Promise<void> {
  switch (analysisType) {
    case 'briefing_spin':
      return updateBriefingField(analysisId, fieldPath, newValue, userId);
    case 'performance_venda_realizada':
    case 'performance_venda_perdida':
      return updatePerformanceAnalysisField(analysisId, fieldPath, newValue, userId);
    case 'secretary_report':
      return updateSecretaryReportField(analysisId, fieldPath, newValue, userId);
    default:
      throw new Error(`Tipo de análise não suportado: ${analysisType}`);
  }
}

// ====================================================
// FUNÇÕES DE ATUALIZAÇÃO EM MEMÓRIA (SEM SALVAR NO BD)
// ====================================================

/**
 * Atualiza um campo em um objeto de análise em memória (sem persistir)
 * Útil para preview de edições antes de salvar
 */
export function updateFieldInMemory<T extends object>(
  data: T,
  fieldPath: string,
  newValue: any
): T {
  const updatedData = JSON.parse(JSON.stringify(data)); // Deep clone
  setNestedValue(updatedData, fieldPath, newValue);
  return updatedData;
}

/**
 * Obtém o valor de um campo em um objeto via path
 */
export function getFieldValue<T extends object>(data: T, fieldPath: string): any {
  return getNestedValue(data, fieldPath);
}
