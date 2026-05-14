import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, PATCH, GET, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

export interface AdminContext {
  supabaseAdmin: SupabaseClient
  caller: {
    id: string
    email: string
    role: 'admin' | 'super_admin'
  }
  ip: string | null
  userAgent: string | null
}

export async function requireAdmin(
  req: Request,
  opts: { requireSuperAdmin?: boolean } = {}
): Promise<AdminContext | Response> {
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

  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token)
  if (userErr || !userData.user) {
    return jsonResponse({ error: 'invalid_token' }, 401)
  }
  const caller = userData.user

  const { data: profile, error: profErr } = await supabaseAdmin
    .from('profiles')
    .select('role, is_active, email')
    .eq('id', caller.id)
    .maybeSingle()

  if (profErr || !profile) {
    return jsonResponse({ error: 'profile_not_found' }, 403)
  }
  if (!profile.is_active) {
    return jsonResponse({ error: 'account_deactivated' }, 403)
  }
  if (!['admin', 'super_admin'].includes(profile.role)) {
    return jsonResponse({ error: 'forbidden' }, 403)
  }
  if (opts.requireSuperAdmin && profile.role !== 'super_admin') {
    return jsonResponse({ error: 'super_admin_required' }, 403)
  }

  return {
    supabaseAdmin,
    caller: {
      id: caller.id,
      email: profile.email,
      role: profile.role as 'admin' | 'super_admin',
    },
    ip: extractClientIp(req),
    userAgent: req.headers.get('user-agent'),
  }
}

function extractClientIp(req: Request): string | null {
  // x-forwarded-for may contain a comma-separated chain of IPs.
  // INET in Postgres only accepts a single valid IP — take the first hop and validate it.
  const xff = req.headers.get('x-forwarded-for')
  const cf = req.headers.get('cf-connecting-ip')
  const raw = (xff?.split(',')[0] || cf || '').trim()
  if (!raw) return null
  // Basic IPv4/IPv6 validation — anything else returns null to avoid INET cast errors.
  const ipv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/
  const ipv6 = /^[0-9a-fA-F:]+$/
  return ipv4.test(raw) || ipv6.test(raw) ? raw : null
}

export async function logAudit(
  ctx: AdminContext,
  action: string,
  targetUserId: string | null,
  targetEmail: string | null,
  payload: Record<string, unknown> = {}
) {
  const { error } = await ctx.supabaseAdmin.from('admin_audit_log').insert({
    actor_id: ctx.caller.id,
    actor_email: ctx.caller.email,
    action,
    target_user_id: targetUserId,
    target_email: targetEmail,
    payload,
    ip_address: ctx.ip,
    user_agent: ctx.userAgent,
  })
  if (error) {
    console.error('[logAudit] failed:', action, error.message)
  }
}

export function wrap(handler: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      return await handler(req)
    } catch (e) {
      const err = e as Error
      console.error('[handler] uncaught:', err.message, err.stack)
      return jsonResponse({ error: 'internal_error', detail: err.message }, 500)
    }
  }
}
