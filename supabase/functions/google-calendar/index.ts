import { requireAuth, corsHeaders, jsonResponse } from '../_shared/auth-guard.ts'

// ============================================================================
// google-calendar — proxy autenticado da Google Calendar API (conta primary).
// Ações: list (Fase 1) · create | update | delete (Fase 2).
// Renova o access_token via refresh_token quando expira (TokenManager).
//
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (refresh).
// ============================================================================

const CAL_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

interface Integration {
  user_id: string
  access_token: string | null
  refresh_token: string | null
  token_expires_at: string | null
  status: string
}

// Garante um access_token válido; renova se faltar < 60s para expirar.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getValidToken(admin: any, integration: Integration): Promise<string> {
  const now = Date.now()
  const exp = integration.token_expires_at ? new Date(integration.token_expires_at).getTime() : 0
  if (integration.access_token && exp - 60_000 > now) return integration.access_token

  if (!integration.refresh_token) throw new Error('no_refresh_token')

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: Deno.env.get('GOOGLE_CLIENT_ID')!,
      client_secret: Deno.env.get('GOOGLE_CLIENT_SECRET')!,
      refresh_token: integration.refresh_token,
      grant_type: 'refresh_token',
    }),
  })
  const t = await res.json()
  if (!res.ok || !t.access_token) throw new Error('refresh_failed')

  const newExp = new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString()
  await admin
    .from('user_integrations')
    .update({ access_token: t.access_token, token_expires_at: newExp, status: 'connected' })
    .eq('user_id', integration.user_id)
    .eq('provider', 'google')

  return t.access_token
}

function buildEventBody(body: any, tz: string) {
  const ev: Record<string, unknown> = {
    summary: body.title,
    description: body.description ?? undefined,
    location: body.location ?? undefined,
  }
  if (body.allDay) {
    ev.start = { date: body.date }
    ev.end = { date: body.endDate ?? body.date }
  } else {
    ev.start = { dateTime: body.start, timeZone: tz }
    ev.end = { dateTime: body.end, timeZone: tz }
  }
  if (Array.isArray(body.attendees) && body.attendees.length) {
    ev.attendees = body.attendees.map((email: string) => ({ email }))
  }
  // Vínculo com o paciente do app — viaja dentro do próprio evento do Google.
  if (body.patientId) {
    ev.extendedProperties = { private: { patientId: String(body.patientId) } }
  }
  return ev
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  const ctx = await requireAuth(req)
  if (ctx instanceof Response) return ctx
  const { supabaseAdmin, user } = ctx

  try {
    const body = await req.json().catch(() => ({}))
    const action: string = body.action ?? 'list'
    const tz: string = body.timeZone ?? 'America/Sao_Paulo'

    const { data: integration } = await supabaseAdmin
      .from('user_integrations')
      .select('user_id, access_token, refresh_token, token_expires_at, status')
      .eq('user_id', user.id)
      .eq('provider', 'google')
      .maybeSingle()

    if (!integration || integration.status !== 'connected') {
      return jsonResponse({ error: 'not_connected' }, 409)
    }

    const accessToken = await getValidToken(supabaseAdmin, integration as Integration)
    const authHeaders = { Authorization: `Bearer ${accessToken}` }

    if (action === 'list') {
      const params = new URLSearchParams({
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '250',
      })
      if (body.timeMin) params.set('timeMin', body.timeMin)
      if (body.timeMax) params.set('timeMax', body.timeMax)
      const r = await fetch(`${CAL_BASE}?${params.toString()}`, { headers: authHeaders })
      const j = await r.json()
      if (!r.ok) return jsonResponse({ error: 'google_list_failed', detail: j }, 502)
      return jsonResponse({ items: j.items ?? [] })
    }

    if (action === 'create') {
      const r = await fetch(CAL_BASE, {
        method: 'POST',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(buildEventBody(body, tz)),
      })
      const j = await r.json()
      if (!r.ok) return jsonResponse({ error: 'google_create_failed', detail: j }, 502)
      return jsonResponse({ item: j })
    }

    if (action === 'update') {
      if (!body.eventId) return jsonResponse({ error: 'missing_event_id' }, 400)
      const r = await fetch(`${CAL_BASE}/${encodeURIComponent(body.eventId)}`, {
        method: 'PATCH',
        headers: { ...authHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(buildEventBody(body, tz)),
      })
      const j = await r.json()
      if (!r.ok) return jsonResponse({ error: 'google_update_failed', detail: j }, 502)
      return jsonResponse({ item: j })
    }

    if (action === 'delete') {
      if (!body.eventId) return jsonResponse({ error: 'missing_event_id' }, 400)
      const r = await fetch(`${CAL_BASE}/${encodeURIComponent(body.eventId)}`, {
        method: 'DELETE',
        headers: authHeaders,
      })
      // 410 = já removido — tratamos como sucesso (idempotente)
      if (!r.ok && r.status !== 410) {
        const j = await r.json().catch(() => ({}))
        return jsonResponse({ error: 'google_delete_failed', detail: j }, 502)
      }
      return jsonResponse({ ok: true })
    }

    return jsonResponse({ error: 'unknown_action' }, 400)
  } catch (e) {
    return jsonResponse({ error: (e as Error).message }, 500)
  }
})
