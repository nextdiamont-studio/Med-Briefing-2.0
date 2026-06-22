import { requireAuth, corsHeaders, jsonResponse } from '../_shared/auth-guard.ts'

// ============================================================================
// google-disconnect — revoga o token no Google e apaga a integração do usuário.
// ============================================================================

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  const ctx = await requireAuth(req)
  if (ctx instanceof Response) return ctx
  const { supabaseAdmin, user } = ctx

  const { data: integration } = await supabaseAdmin
    .from('user_integrations')
    .select('access_token, refresh_token')
    .eq('user_id', user.id)
    .eq('provider', 'google')
    .maybeSingle()

  const tokenToRevoke = integration?.refresh_token ?? integration?.access_token
  if (tokenToRevoke) {
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenToRevoke)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      })
    } catch {
      /* best-effort — segue apagando localmente */
    }
  }

  await supabaseAdmin
    .from('user_integrations')
    .delete()
    .eq('user_id', user.id)
    .eq('provider', 'google')

  return jsonResponse({ ok: true })
})
