import { corsHeaders, jsonResponse, requireAdmin, logAudit, wrap } from '../_shared/admin-guard.ts'

Deno.serve(wrap(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders })
  if (req.method !== 'POST' && req.method !== 'PATCH') {
    return jsonResponse({ error: 'method_not_allowed' }, 405)
  }

  const ctxOrResp = await requireAdmin(req)
  if (ctxOrResp instanceof Response) return ctxOrResp
  const ctx = ctxOrResp

  let body: {
    user_id?: string
    full_name?: string
    specialty?: string
    clinic_name?: string | null
    phone?: string | null
  }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400)
  }
  if (!body.user_id) return jsonResponse({ error: 'missing_user_id' }, 400)

  const { data: target, error: targetErr } = await ctx.supabaseAdmin
    .from('profiles')
    .select('id, email, role')
    .eq('id', body.user_id)
    .maybeSingle()
  if (targetErr || !target) return jsonResponse({ error: 'target_not_found' }, 404)

  if (target.role !== 'user' && ctx.caller.role !== 'super_admin') {
    return jsonResponse({ error: 'forbidden_target_is_admin' }, 403)
  }

  const updates: Record<string, unknown> = {}
  if (body.full_name !== undefined) updates.full_name = body.full_name
  if (body.specialty !== undefined) updates.specialty = body.specialty
  if (body.clinic_name !== undefined) updates.clinic_name = body.clinic_name
  if (body.phone !== undefined) updates.phone = body.phone

  if (Object.keys(updates).length === 0) {
    return jsonResponse({ error: 'no_updates' }, 400)
  }
  updates.updated_at = new Date().toISOString()

  const { error: updateErr } = await ctx.supabaseAdmin
    .from('profiles')
    .update(updates)
    .eq('id', body.user_id)
  if (updateErr) return jsonResponse({ error: updateErr.message }, 500)

  await logAudit(ctx, 'update_profile', body.user_id, target.email, updates)

  return jsonResponse({ ok: true })
}))
