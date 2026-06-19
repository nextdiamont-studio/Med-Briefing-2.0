import { requireAuth, corsHeaders } from '../_shared/auth-guard.ts'

// Edge Function AUTENTICADA (JWT). Acionada pelo botão "Gerar análise" do médico.
// 1. Valida que a resposta pertence ao próprio médico (ownership)
// 2. Mapeia answers → input do briefing (via mapsTo do schema)
// 3. Reusa a Edge `generate-briefing` (Gemini) já existente
// 4. Salva em `briefings` e vincula em `form_responses` (status='briefing_ready')
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  const ctx = await requireAuth(req)
  if (ctx instanceof Response) return ctx
  const { supabaseAdmin, user } = ctx

  let responseId: string | undefined
  try {
    const { form_response_id } = await req.json()
    responseId = form_response_id
    if (!form_response_id) throw new Error('form_response_id obrigatório')

    // Carrega a resposta e confere ownership ANTES de gastar IA
    const { data: resp, error: respErr } = await supabaseAdmin
      .from('form_responses')
      .select('id, form_id, user_id, answers, briefing_id')
      .eq('id', form_response_id)
      .maybeSingle()
    if (respErr) throw respErr
    if (!resp) throw new Error('Resposta não encontrada')
    if (resp.user_id !== user.id) {
      return new Response(
        JSON.stringify({ error: { code: 'forbidden', message: 'Sem permissão' } }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Já gerado? devolve o existente (idempotente)
    if (resp.briefing_id) {
      return new Response(JSON.stringify({ briefing_id: resp.briefing_id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Marca como processando
    await supabaseAdmin
      .from('form_responses')
      .update({ status: 'processing' })
      .eq('id', resp.id)

    // Schema do formulário (para o mapeamento mapsTo)
    const { data: form, error: formErr } = await supabaseAdmin
      .from('forms')
      .select('schema')
      .eq('id', resp.form_id)
      .maybeSingle()
    if (formErr) throw formErr
    const schema = (form?.schema ?? []) as Array<{
      id: string
      label: string
      mapsTo?: string
    }>

    // Especialidade do médico (contexto do briefing)
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('specialty')
      .eq('id', user.id)
      .maybeSingle()

    const answers = (resp.answers ?? {}) as Record<string, string | string[]>
    const val = (qid: string): string => {
      const v = answers[qid]
      return v == null ? '' : Array.isArray(v) ? v.join(', ') : String(v)
    }
    const byMap = (map: string): string => {
      const q = schema.find((s) => s.mapsTo === map)
      return q ? val(q.id) : ''
    }

    const patientName = byMap('patientName') || 'Paciente'
    const patientAgeRaw = byMap('patientAge')
    const patientAge = patientAgeRaw ? parseInt(patientAgeRaw, 10) || null : null
    const mainComplaint = byMap('mainComplaint') || 'Não informado'

    // additionalNotes = perguntas mapeadas como 'additionalNotes' OU 'none' (extras),
    // formatadas como "Pergunta: resposta"
    const extras = schema
      .filter((s) => s.mapsTo === 'additionalNotes' || s.mapsTo === 'none' || !s.mapsTo)
      .map((s) => {
        const a = val(s.id)
        return a ? `${s.label}: ${a}` : ''
      })
      .filter(Boolean)
    const additionalNotes = extras.join('\n')

    // Reusa a Edge `generate-briefing` (Gemini) já existente
    const { data: gen, error: genErr } = await supabaseAdmin.functions.invoke('generate-briefing', {
      body: {
        patientName,
        patientAge,
        mainComplaint,
        additionalNotes,
        doctorSpecialty: profile?.specialty ?? '',
      },
    })
    if (genErr) throw new Error('Falha ao gerar o briefing')
    if (gen?.error) throw new Error(gen.error.message || 'Falha ao gerar o briefing')
    const aiBriefing = gen?.data
    if (!aiBriefing) throw new Error('Briefing vazio')

    // Salva em `briefings`
    const { data: briefing, error: bErr } = await supabaseAdmin
      .from('briefings')
      .insert({
        user_id: user.id,
        patient_id: null,
        patient_name: patientName,
        patient_age: patientAge,
        main_complaint: mainComplaint,
        additional_notes: additionalNotes || null,
        ai_briefing: aiBriefing,
        consultation_id: null,
        used_in_consultation: false,
        consultation_occurred_at: null,
      })
      .select('id')
      .single()
    if (bErr) throw bErr

    // Vincula no form_responses
    await supabaseAdmin
      .from('form_responses')
      .update({ briefing_id: briefing.id, status: 'briefing_ready' })
      .eq('id', resp.id)

    return new Response(JSON.stringify({ briefing_id: briefing.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    // Best-effort: marca a resposta como falha para a UI refletir
    if (responseId) {
      try {
        await supabaseAdmin
          .from('form_responses')
          .update({ status: 'failed' })
          .eq('id', responseId)
          .eq('user_id', user.id)
      } catch {
        /* ignore */
      }
    }
    return new Response(
      JSON.stringify({ error: { code: 'BRIEFING_FROM_FORM_FAILED', message: error.message } }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
