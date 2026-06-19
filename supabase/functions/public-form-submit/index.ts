import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Edge Function PÚBLICA (verify_jwt = false).
// Recebe as respostas do paciente (sem login), valida contra o schema, aplica
// rate-limit anti-flood e grava em form_responses via service role com
// status='received'. NÃO chama IA — o Mapeamento de Perfil é gerado depois, sob
// demanda, pelo médico autenticado (Mapeamento de Perfil / ProfileMappingPage).
Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '86400',
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const body = await req.json()
    const { slug, answers, consent, website } = body

    // Honeypot: bots costumam preencher campos ocultos. Se veio preenchido, descarta
    // silenciosamente (responde ok para não dar pista ao bot).
    if (website) {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Slug no formato canônico (a-z, 0-9, hífen): bloqueia curingas de LIKE (%/_).
    const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
    if (!slug || typeof slug !== 'string' || slug.length < 3 || slug.length > 60 || !SLUG_RE.test(slug)) {
      throw new Error('slug inválido')
    }
    if (!consent) throw new Error('Consentimento é obrigatório')
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      throw new Error('Respostas inválidas')
    }
    // Limite anti-abuso: nº de campos e tamanho total do payload. Protege o
    // armazenamento e o custo de IA (as respostas viram prompt no Mapeamento).
    if (Object.keys(answers).length > 100) throw new Error('Número de respostas excede o limite')
    if (JSON.stringify(answers).length > 50_000) throw new Error('Conteúdo das respostas muito grande')

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceKey) throw new Error('Servidor mal configurado')

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // Carrega o formulário (precisa estar publicado)
    const { data: form, error: formErr } = await admin
      .from('forms')
      .select('id, user_id, schema, is_published')
      .ilike('slug', slug)
      .maybeSingle()

    if (formErr) throw formErr
    if (!form || !form.is_published) {
      return new Response(
        JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Formulário indisponível' } }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const schema = (form.schema ?? []) as Array<{
      id: string
      label: string
      type: string
      required?: boolean
      mapsTo?: string
    }>

    // ── Validação server-side contra o schema ──
    for (const q of schema) {
      if (q.required) {
        const v = answers[q.id]
        const empty =
          v == null || (Array.isArray(v) ? v.length === 0 : String(v).trim().length === 0)
        if (empty) throw new Error(`Pergunta obrigatória não respondida: ${q.label}`)
      }
    }

    // ── Rate-limit anti-flood: máx. respostas por formulário nos últimos 60s ──
    const since = new Date(Date.now() - 60_000).toISOString()
    const { count } = await admin
      .from('form_responses')
      .select('*', { count: 'exact', head: true })
      .eq('form_id', form.id)
      .gte('created_at', since)
    if ((count ?? 0) >= 15) {
      return new Response(
        JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Muitas respostas. Tente em instantes.' } }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // ── Extrai nome e contato a partir do mapeamento ──
    const findByMap = (map: string): string | null => {
      const q = schema.find((s) => s.mapsTo === map)
      if (!q) return null
      const v = answers[q.id]
      return v == null ? null : Array.isArray(v) ? v.join(', ') : String(v)
    }
    const contactQ = schema.find((s) => s.type === 'email' || s.type === 'phone')
    const patientName = findByMap('patientName')
    const patientContact = contactQ
      ? (() => {
          const v = answers[contactQ.id]
          return v == null ? null : Array.isArray(v) ? v.join(', ') : String(v)
        })()
      : null

    // ── Hash do IP (LGPD: nunca armazenar IP em claro) ──
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('cf-connecting-ip') ||
      ''
    let ipHash = ''
    if (ip) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip))
      ipHash = Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 32)
    }

    const { error: insErr } = await admin.from('form_responses').insert({
      form_id: form.id,
      user_id: form.user_id,
      answers,
      patient_name: patientName,
      patient_contact: patientContact,
      status: 'received',
      consent_at: new Date().toISOString(),
      meta: { ipHash, userAgent: req.headers.get('user-agent') ?? '' },
    })
    if (insErr) throw insErr

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(
      JSON.stringify({ error: { code: 'SUBMIT_FAILED', message: error.message } }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
