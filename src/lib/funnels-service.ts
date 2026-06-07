// ============================================================================
// funnels-service — CRUD dos Funis de Origem direto no Supabase
// ============================================================================
// Funis personalizáveis por usuário. Usados para marcar de qual funil de
// captação cada cliente veio (tanto no CRM Relacionamento quanto na Gestão).
//
// Funções puras (não-React). Convertem entre o formato da tabela (snake_case)
// e o tipo do front (camelCase). RLS garante isolamento por usuário.
// ============================================================================

import { supabase as supabaseClient } from './supabase'
import { resolveEffectiveUserId } from './effective-user'

// Cast para `any` enquanto os tipos do Database não forem regenerados.
const supabase: any = supabaseClient

// ----------------------------------------------------------------------------
// Tipos
// ----------------------------------------------------------------------------
export interface Funnel {
  id: string
  name: string
  color?: string
  isActive: boolean
  createdAt: string
}

interface FunnelRow {
  id: string
  user_id: string
  name: string
  color: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

// Paleta padrão sugerida para novos funis (usada pela UI de gerenciamento).
export const FUNNEL_COLORS = [
  '#22C55E', // verde
  '#3B82F6', // azul
  '#8B5CF6', // roxo
  '#EC4899', // rosa
  '#F59E0B', // âmbar
  '#EF4444', // vermelho
  '#06B6D4', // ciano
  '#64748B', // cinza
] as const

// ----------------------------------------------------------------------------
// Mapeamento DB ↔ Front
// ----------------------------------------------------------------------------
function rowToFunnel(row: FunnelRow): Funnel {
  return {
    id: row.id,
    name: row.name,
    color: row.color || undefined,
    isActive: row.is_active,
    createdAt: row.created_at,
  }
}

// Resolve o usuário efetivo (cliente em visualização ou autenticado).
async function getUserId(): Promise<string> {
  return resolveEffectiveUserId()
}

// ----------------------------------------------------------------------------
// API pública
// ----------------------------------------------------------------------------

/**
 * Carrega todos os funis do usuário (ativos e inativos), ordenados por nome.
 * Os inativos são necessários para resolver o badge de clientes já marcados.
 */
export async function loadFunnels(): Promise<Funnel[]> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('funnels')
    .select('*')
    .eq('user_id', userId)
    .order('name')

  if (error) {
    console.error('[Funis] Erro ao carregar funis:', error)
    throw new Error(error.message)
  }
  return ((data as FunnelRow[]) || []).map(rowToFunnel)
}

/**
 * Cria um novo funil. `name` é obrigatório e único por usuário.
 */
export async function createFunnel(name: string, color?: string): Promise<Funnel> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('funnels')
    .insert({
      user_id: userId,
      name: name.trim(),
      color: color || null,
      is_active: true,
    } as any)
    .select()
    .single()

  if (error) {
    console.error('[Funis] Erro ao criar funil:', error)
    // 23505 = unique violation → nome duplicado
    if ((error as any).code === '23505') {
      throw new Error(`Já existe um funil chamado "${name.trim()}".`)
    }
    throw new Error(error.message)
  }
  return rowToFunnel(data as FunnelRow)
}

/**
 * Atualiza nome, cor e/ou status (ativar/desativar) de um funil.
 */
export async function updateFunnel(
  id: string,
  patch: { name?: string; color?: string | null; isActive?: boolean }
): Promise<void> {
  const row: Record<string, unknown> = {}
  if (patch.name !== undefined) row.name = patch.name.trim()
  if (patch.color !== undefined) row.color = patch.color || null
  if (patch.isActive !== undefined) row.is_active = patch.isActive

  const { error } = await supabase
    .from('funnels')
    .update(row as any)
    .eq('id', id)

  if (error) {
    console.error('[Funis] Erro ao atualizar funil:', error)
    if ((error as any).code === '23505') {
      throw new Error('Já existe um funil com esse nome.')
    }
    throw new Error(error.message)
  }
}

/**
 * Desativa um funil (soft-delete). Preserva clientes já marcados com ele.
 */
export async function deactivateFunnel(id: string): Promise<void> {
  return updateFunnel(id, { isActive: false })
}

/**
 * Exclui um funil definitivamente. A FK `ON DELETE SET NULL` faz os clientes
 * marcados ficarem sem funil (em vez de quebrar). Use com cautela —
 * preferir `deactivateFunnel` para preservar o histórico de origem.
 */
export async function deleteFunnel(id: string): Promise<void> {
  const { error } = await supabase.from('funnels').delete().eq('id', id)
  if (error) {
    console.error('[Funis] Erro ao excluir funil:', error)
    throw new Error(error.message)
  }
}
