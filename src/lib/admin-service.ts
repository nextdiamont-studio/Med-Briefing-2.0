import { supabase } from './supabase'
import type { AdminAuditLog, Profile, UserRole, UserPlan } from './types'

async function callFn<T = unknown>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body })
  if (error) {
    // supabase.functions.invoke wraps HTTP errors in FunctionsHttpError; the JSON body
    // (with { error, detail }) is on error.context.response — try to extract it.
    let detail = ''
    const ctx = (error as { context?: { response?: Response } }).context
    if (ctx?.response) {
      try {
        const j = await ctx.response.clone().json()
        if (j?.error) detail = String(j.error)
        if (j?.detail) detail += detail ? ` — ${j.detail}` : String(j.detail)
      } catch {
        // ignore
      }
    }
    if (!detail && data && typeof data === 'object' && 'error' in data) {
      detail = String((data as { error: unknown }).error)
    }
    throw new Error(detail || error.message || 'request_failed')
  }
  return data as T
}

export interface CreateUserInput {
  email: string
  password: string
  full_name: string
  specialty: string
  clinic_name?: string | null
  phone?: string | null
  plan?: UserPlan
}

export interface UpdateUserInput {
  user_id: string
  full_name?: string
  specialty?: string
  clinic_name?: string | null
  phone?: string | null
}

export const adminService = {
  async listUsers(filters: { search?: string; status?: 'all' | 'active' | 'inactive' } = {}): Promise<Profile[]> {
    let query = supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false })

    if (filters.status === 'active') query = query.eq('is_active', true)
    if (filters.status === 'inactive') query = query.eq('is_active', false)
    if (filters.search) {
      const s = `%${filters.search}%`
      query = query.or(`full_name.ilike.${s},email.ilike.${s}`)
    }
    const { data, error } = await query
    if (error) throw error
    return (data as Profile[]) || []
  },

  async getUser(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (error) throw error
    return (data as Profile) || null
  },

  async createUser(input: CreateUserInput): Promise<{ user_id: string }> {
    return await callFn<{ user_id: string }>('admin-create-user', { ...input })
  },

  async updateUser(input: UpdateUserInput): Promise<void> {
    await callFn('admin-update-user', { ...input })
  },

  async resetPassword(user_id: string, new_password: string): Promise<void> {
    await callFn('admin-reset-password', { user_id, new_password })
  },

  async setActive(user_id: string, is_active: boolean): Promise<void> {
    await callFn('admin-set-active', { user_id, is_active })
  },

  async setRole(user_id: string, new_role: UserRole): Promise<void> {
    await callFn('admin-set-role', { user_id, new_role })
  },

  async setPlan(user_id: string, new_plan: UserPlan): Promise<void> {
    await callFn('admin-set-plan', { user_id, new_plan })
  },

  /**
   * Registra na auditoria que o super_admin abriu a conta de um cliente para
   * visualização (read-only). Best-effort: a chamada usa a RPC SECURITY DEFINER
   * `log_account_access`, que valida internamente o papel de super_admin.
   */
  async logAccountAccess(target_user_id: string): Promise<void> {
    // RPC não declarada no tipo Database local → chamada destipada.
    const { error } = await (supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ error: unknown }>)('log_account_access', { target_user_id })
    if (error) throw error
  },

  async listAudit(filters: { target_user_id?: string; limit?: number } = {}): Promise<AdminAuditLog[]> {
    let q = supabase
      .from('admin_audit_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(filters.limit ?? 100)
    if (filters.target_user_id) q = q.eq('target_user_id', filters.target_user_id)
    const { data, error } = await q
    if (error) throw error
    return (data as AdminAuditLog[]) || []
  },
}

export function generateStrongPassword(length = 14): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%&*?'
  const all = upper + lower + digits + symbols
  const pick = (s: string) => s[Math.floor(Math.random() * s.length)]
  const required = [pick(upper), pick(lower), pick(digits), pick(symbols)]
  const rest = Array.from({ length: length - required.length }, () => pick(all))
  return [...required, ...rest].sort(() => Math.random() - 0.5).join('')
}
