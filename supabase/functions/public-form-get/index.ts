import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Edge Function PÚBLICA (verify_jwt = false).
// Serve a estrutura de um formulário publicado, por slug. NÃO expõe user_id nem
// qualquer dado de outras respostas — só o necessário para renderizar o form.
Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Max-Age': '86400',
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const { slug } = await req.json()
    // Slug deve casar o formato canônico (a-z, 0-9, hífen). Isso bloqueia os
    // curingas de LIKE (% e _) e qualquer entrada fora do padrão, evitando
    // casamento amplo / enumeração de formulários. Entrada inválida → 404
    // (mesma resposta de "não existe", sem dar pistas).
    const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
    if (!slug || typeof slug !== 'string' || slug.length < 3 || slug.length > 60 || !SLUG_RE.test(slug)) {
      return new Response(JSON.stringify({ form: null }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceKey) {
      throw new Error('Servidor mal configurado')
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data, error } = await admin
      .from('forms')
      .select('slug, title, description, branding, schema, is_published')
      .ilike('slug', slug)
      .maybeSingle()

    if (error) throw error

    // Formulário inexistente ou não publicado → 404 sem vazar nada
    if (!data || !data.is_published) {
      return new Response(JSON.stringify({ form: null }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Devolve SOMENTE os campos públicos (sem user_id, is_published, etc.)
    const form = {
      slug: data.slug,
      title: data.title,
      description: data.description,
      branding: data.branding ?? {},
      schema: data.schema ?? [],
    }

    return new Response(JSON.stringify({ form }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(
      JSON.stringify({ error: { code: 'FORM_GET_FAILED', message: error.message } }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
