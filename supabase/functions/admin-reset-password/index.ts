import { corsHeaders, jsonResponse, requireAdmin, logAudit, wrap } from '../_shared/admin-guard.ts'

Deno.serve(wrap(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405)

  const ctxOrResp = await requireAdmin(req)
  if (ctxOrResp instanceof Response) return ctxOrResp
  const ctx = ctxOrResp

  let body: { user_id?: string; new_password?: string }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400)
  }
  if (!body.user_id || !body.new_password) {
    return jsonResponse({ error: 'missing_fields' }, 400)
  }
  if (body.new_password.length < 8) {
    return jsonResponse({ error: 'weak_password' }, 400)
  }

  const { data: target, error: targetErr } = await ctx.supabaseAdmin
    .from('profiles')
    .select('id, email, role')
    .eq('id', body.user_id)
    .maybeSingle()
  if (targetErr || !target) return jsonResponse({ error: 'target_not_found' }, 404)

  if (target.role !== 'user' && ctx.caller.role !== 'super_admin') {
    return jsonResponse({ error: 'forbidden_target_is_admin' }, 403)
  }

  const { error: pwErr } = await ctx.supabaseAdmin.auth.admin.updateUserById(body.user_id, {
    password: body.new_password,
  })
  if (pwErr) return jsonResponse({ error: pwErr.message }, 500)

  await ctx.supabaseAdmin
    .from('profiles')
    .update({ last_password_reset_at: new Date().toISOString() })
    .eq('id', body.user_id)

  await logAudit(ctx, 'reset_password', body.user_id, target.email, {})

  return jsonResponse({ ok: true })
}))
