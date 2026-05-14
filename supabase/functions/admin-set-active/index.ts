import { corsHeaders, jsonResponse, requireAdmin, wrap } from '../_shared/admin-guard.ts'

Deno.serve(wrap(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405)

  const ctxOrResp = await requireAdmin(req)
  if (ctxOrResp instanceof Response) return ctxOrResp
  const ctx = ctxOrResp

  let body: { user_id?: string; is_active?: boolean }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400)
  }
  if (!body.user_id || typeof body.is_active !== 'boolean') {
    return jsonResponse({ error: 'missing_fields' }, 400)
  }
  if (body.user_id === ctx.caller.id) {
    return jsonResponse({ error: 'cannot_deactivate_self' }, 400)
  }

  const { data: target, error: targetErr } = await ctx.supabaseAdmin
    .from('profiles')
    .select('id, email, role, is_active')
    .eq('id', body.user_id)
    .maybeSingle()
  if (targetErr || !target) return jsonResponse({ error: 'target_not_found' }, 404)

  if (target.role !== 'user' && ctx.caller.role !== 'super_admin') {
    return jsonResponse({ error: 'forbidden_target_is_admin' }, 403)
  }

  const profileUpdates: Record<string, unknown> = {
    is_active: body.is_active,
    updated_at: new Date().toISOString(),
  }
  if (!body.is_active) {
    profileUpdates.deactivated_at = new Date().toISOString()
    profileUpdates.deactivated_by = ctx.caller.id
  } else {
    profileUpdates.deactivated_at = null
    profileUpdates.deactivated_by = null
  }

  const { error: upErr } = await ctx.supabaseAdmin
    .from('profiles')
    .update(profileUpdates)
    .eq('id', body.user_id)
  if (upErr) return jsonResponse({ error: upErr.message }, 500)

  // ban / unban no auth.users (impede login imediato)
  const banDuration = body.is_active ? 'none' : '876000h'
  const { error: banErr } = await ctx.supabaseAdmin.auth.admin.updateUserById(body.user_id, {
    ban_duration: banDuration,
  } as { ban_duration: string })
  if (banErr) {
    return jsonResponse({ error: 'ban_failed', detail: banErr.message }, 500)
  }

  // audit é gravado automaticamente pelo trigger trg_profile_sensitive_changes
  return jsonResponse({ ok: true })
}))
