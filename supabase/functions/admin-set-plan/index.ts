import { corsHeaders, jsonResponse, requireAdmin, wrap } from '../_shared/admin-guard.ts'

// Altera o plano (start/full) de um usuário. Restrito a super_admin.
// A auditoria é gravada automaticamente pelo trigger trg_profile_sensitive_changes.
Deno.serve(wrap(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405)

  const ctxOrResp = await requireAdmin(req, { requireSuperAdmin: true })
  if (ctxOrResp instanceof Response) return ctxOrResp
  const ctx = ctxOrResp

  let body: { user_id?: string; new_plan?: 'start' | 'full' }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400)
  }
  if (!body.user_id || !body.new_plan) {
    return jsonResponse({ error: 'missing_fields' }, 400)
  }
  if (!['start', 'full'].includes(body.new_plan)) {
    return jsonResponse({ error: 'invalid_plan' }, 400)
  }

  const { data: target, error: targetErr } = await ctx.supabaseAdmin
    .from('profiles')
    .select('id, email, plan')
    .eq('id', body.user_id)
    .maybeSingle()
  if (targetErr || !target) return jsonResponse({ error: 'target_not_found' }, 404)

  const { error: upErr } = await ctx.supabaseAdmin
    .from('profiles')
    .update({ plan: body.new_plan, updated_at: new Date().toISOString() })
    .eq('id', body.user_id)
  if (upErr) return jsonResponse({ error: upErr.message }, 500)

  // audit é gravado automaticamente pelo trigger
  return jsonResponse({ ok: true })
}))
