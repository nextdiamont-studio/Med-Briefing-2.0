import { corsHeaders, jsonResponse, requireAdmin, wrap } from '../_shared/admin-guard.ts'

Deno.serve(wrap(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405)

  const ctxOrResp = await requireAdmin(req, { requireSuperAdmin: true })
  if (ctxOrResp instanceof Response) return ctxOrResp
  const ctx = ctxOrResp

  let body: { user_id?: string; new_role?: 'user' | 'admin' | 'super_admin' }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400)
  }
  if (!body.user_id || !body.new_role) {
    return jsonResponse({ error: 'missing_fields' }, 400)
  }
  if (!['user', 'admin', 'super_admin'].includes(body.new_role)) {
    return jsonResponse({ error: 'invalid_role' }, 400)
  }
  if (body.user_id === ctx.caller.id && body.new_role !== 'super_admin') {
    return jsonResponse({ error: 'cannot_demote_self' }, 400)
  }

  const { data: target, error: targetErr } = await ctx.supabaseAdmin
    .from('profiles')
    .select('id, email, role')
    .eq('id', body.user_id)
    .maybeSingle()
  if (targetErr || !target) return jsonResponse({ error: 'target_not_found' }, 404)

  const { error: upErr } = await ctx.supabaseAdmin
    .from('profiles')
    .update({ role: body.new_role, updated_at: new Date().toISOString() })
    .eq('id', body.user_id)
  if (upErr) return jsonResponse({ error: upErr.message }, 500)

  // audit é gravado automaticamente pelo trigger
  return jsonResponse({ ok: true })
}))
