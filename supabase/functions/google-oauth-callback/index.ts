import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ============================================================================
// google-oauth-callback — recebe o `code` do Google, troca por tokens e grava
// em user_integrations. NÃO autenticado por header (é um redirect GET); o
// usuário é identificado pelo `state` (access_token do Supabase passado pela UI).
//
// Secrets necessários (supabase secrets set):
//   GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI (opcional),
//   APP_BASE_URL (para onde redirecionar de volta — ex.: http://localhost:5173)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (já presentes no ambiente)
// ============================================================================

Deno.serve(async (req) => {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state') // access_token do Supabase
  const errorParam = url.searchParams.get('error')

  const appBase = Deno.env.get('APP_BASE_URL') ?? 'http://localhost:5173'
  const redirectTo = (query: string) =>
    new Response(null, { status: 302, headers: { Location: `${appBase}/calendario?${query}` } })

  if (errorParam) return redirectTo(`google_error=${encodeURIComponent(errorParam)}`)
  if (!code || !state) return redirectTo('google_error=missing_code')

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const clientId = Deno.env.get('GOOGLE_CLIENT_ID')!
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET')!
  const redirectUri =
    Deno.env.get('GOOGLE_REDIRECT_URI') ?? `${supabaseUrl}/functions/v1/google-oauth-callback`

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Identifica o usuário a partir do access_token recebido no state
  const { data: userData, error: userErr } = await admin.auth.getUser(state)
  if (userErr || !userData.user) return redirectTo('google_error=invalid_session')
  const userId = userData.user.id

  // Troca o authorization code por tokens
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })
  const token = await tokenRes.json()
  if (!tokenRes.ok || !token.access_token) {
    return redirectTo('google_error=token_exchange')
  }

  const expiresAt = new Date(Date.now() + (token.expires_in ?? 3600) * 1000).toISOString()

  // Tenta descobrir o e-mail da conta via a agenda primária (id = e-mail).
  let accountEmail: string | null = null
  try {
    const calRes = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary', {
      headers: { Authorization: `Bearer ${token.access_token}` },
    })
    if (calRes.ok) {
      const cal = await calRes.json()
      accountEmail = typeof cal.id === 'string' ? cal.id : null
    }
  } catch {
    /* não-crítico */
  }

  // Monta o upsert. refresh_token só vem no primeiro consentimento (prompt=consent);
  // se não vier, preservamos o existente NÃO incluindo a coluna no payload.
  const row: Record<string, unknown> = {
    user_id: userId,
    provider: 'google',
    access_token: token.access_token,
    scope: token.scope ?? null,
    token_expires_at: expiresAt,
    account_email: accountEmail,
    status: 'connected',
    updated_at: new Date().toISOString(),
  }
  if (token.refresh_token) row.refresh_token = token.refresh_token

  const { error: upErr } = await admin
    .from('user_integrations')
    .upsert(row, { onConflict: 'user_id,provider' })

  if (upErr) return redirectTo('google_error=store_failed')

  return redirectTo('connected=1')
})
