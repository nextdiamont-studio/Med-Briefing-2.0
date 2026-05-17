import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { corsHeaders, jsonResponse } from './admin-guard.ts'

export interface AuthContext {
  supabaseAdmin: SupabaseClient
  user: {
    id: string
    email: string
  }
}

/**
 * Valida JWT do chamador. Diferente de requireAdmin: aceita qualquer usuário autenticado.
 * Retorna AuthContext em sucesso ou Response (4xx/5xx) em falha — caller deve checar instanceof.
 */
export async function requireAuth(req: Request): Promise<AuthContext | Response> {
  const authHeader = req.headers.get('Authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'unauthorized' }, 401)
  }
  const token = authHeader.replace('Bearer ', '')

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceKey) {
    return jsonResponse({ error: 'server_misconfigured' }, 500)
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: userData, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !userData.user) {
    return jsonResponse({ error: 'invalid_token' }, 401)
  }

  return {
    supabaseAdmin,
    user: { id: userData.user.id, email: userData.user.email ?? '' },
  }
}

export { corsHeaders, jsonResponse }
