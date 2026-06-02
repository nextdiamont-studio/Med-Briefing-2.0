import { corsHeaders, jsonResponse, requireAdmin, logAudit, wrap } from '../_shared/admin-guard.ts'

Deno.serve(wrap(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 200, headers: corsHeaders })
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405)

  const ctxOrResp = await requireAdmin(req)
  if (ctxOrResp instanceof Response) return ctxOrResp
  const ctx = ctxOrResp

  let body: {
    email?: string
    password?: string
    full_name?: string
    specialty?: string
    clinic_name?: string | null
    phone?: string | null
    plan?: 'start' | 'full'
  }
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400)
  }

  if (!body.email || !body.password || !body.full_name || !body.specialty) {
    return jsonResponse({ error: 'missing_fields' }, 400)
  }
  if (body.password.length < 8) {
    return jsonResponse({ error: 'weak_password' }, 400)
  }
  const plan = body.plan ?? 'full'
  if (!['start', 'full'].includes(plan)) {
    return jsonResponse({ error: 'invalid_plan' }, 400)
  }

  const { data: created, error: createErr } = await ctx.supabaseAdmin.auth.admin.createUser({
    email: body.email,
    password: body.password,
    email_confirm: true,
    user_metadata: { full_name: body.full_name },
  })
  if (createErr || !created.user) {
    return jsonResponse({ error: createErr?.message || 'create_failed' }, 400)
  }

  // Trigger handle_new_user() já criou a row em profiles com (id, full_name, email).
  // Completamos os demais campos via UPDATE.
  const { error: profErr } = await ctx.supabaseAdmin
    .from('profiles')
    .update({
      full_name: body.full_name,
      specialty: body.specialty,
      clinic_name: body.clinic_name ?? null,
      phone: body.phone ?? null,
      role: 'user',
      plan,
      is_active: true,
      created_by: ctx.caller.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', created.user.id)
  if (profErr) {
    await ctx.supabaseAdmin.auth.admin.deleteUser(created.user.id).catch(() => {})
    return jsonResponse({ error: 'profile_update_failed', detail: profErr.message }, 500)
  }

  await logAudit(ctx, 'create_user', created.user.id, body.email, {
    full_name: body.full_name,
    specialty: body.specialty,
    plan,
  })

  return jsonResponse({ ok: true, user_id: created.user.id })
}))
