// ============================================================================
// crm-gestao-cron — Edge Function de jobs diários do CRM Gestão
// ============================================================================
// JOBS:
//   1. mark-overdue       — marca finance_transactions como 'overdue' quando
//                           status='scheduled' E due_date < hoje
//   2. materialize-recurring — gera próximas N ocorrências de transações com
//                           recurring_rule (mensal por padrão), criando filhos
//                           com parent_id apontando para a transação-mãe
//
// AUTENTICAÇÃO:
//   Exige header `Authorization: Bearer <CRON_SECRET>`.
//   O segredo CRON_SECRET deve ser configurado em:
//     supabase/dashboard → Edge Functions → crm-gestao-cron → Secrets
//
// COMO INVOCAR:
//   curl -X POST 'https://pjbthsrnpytdaivchwqe.supabase.co/functions/v1/crm-gestao-cron' \
//     -H 'Authorization: Bearer <CRON_SECRET>' \
//     -H 'Content-Type: application/json' \
//     -d '{"job":"all"}'
//
//   Jobs disponíveis: "all" (default), "mark-overdue", "materialize-recurring"
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4'

interface JobResult {
  job: string
  ok: boolean
  affected: number
  details?: string
  error?: string
}

interface RecurringRule {
  freq?: 'monthly' | 'weekly' | 'yearly'
  interval?: number
  until?: string
  count?: number
}

// Materializa próximas N ocorrências para os próximos 90 dias
const HORIZON_DAYS = 90

Deno.serve(async (req) => {
  // -------- CORS preflight --------
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    })
  }

  // -------- Auth via CRON_SECRET --------
  const cronSecret = Deno.env.get('CRON_SECRET')
  const authHeader = req.headers.get('Authorization') ?? ''
  if (!cronSecret) {
    return json({ ok: false, error: 'CRON_SECRET não configurado nos Secrets da função' }, 500)
  }
  if (authHeader !== `Bearer ${cronSecret}`) {
    return json({ ok: false, error: 'Unauthorized' }, 401)
  }

  // -------- Body parsing --------
  let body: { job?: string } = {}
  try {
    if (req.method === 'POST') body = await req.json().catch(() => ({}))
  } catch { /* ignora — usa default */ }
  const job = (body.job ?? 'all').toLowerCase()

  // -------- Supabase admin client --------
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const results: JobResult[] = []

  // ------------------------------------------------------------------
  // JOB 1 — mark-overdue
  // ------------------------------------------------------------------
  if (job === 'all' || job === 'mark-overdue') {
    try {
      const today = new Date().toISOString().slice(0, 10)
      const { data, error } = await admin
        .from('finance_transactions')
        .update({ status: 'overdue' })
        .eq('status', 'scheduled')
        .lt('due_date', today)
        .select('id')

      if (error) throw error
      results.push({
        job: 'mark-overdue',
        ok: true,
        affected: data?.length ?? 0,
        details: `Marcou ${data?.length ?? 0} transações como overdue`,
      })
    } catch (err) {
      results.push({
        job: 'mark-overdue',
        ok: false,
        affected: 0,
        error: (err as Error).message,
      })
    }
  }

  // ------------------------------------------------------------------
  // JOB 2 — materialize-recurring
  // ------------------------------------------------------------------
  if (job === 'all' || job === 'materialize-recurring') {
    try {
      const horizon = new Date()
      horizon.setDate(horizon.getDate() + HORIZON_DAYS)
      const horizonISO = horizon.toISOString().slice(0, 10)

      // Busca transações-mãe ativas com recurring_rule
      const { data: parents, error: parentsErr } = await admin
        .from('finance_transactions')
        .select('*')
        .not('recurring_rule', 'is', null)
        .is('parent_id', null)
        .neq('status', 'canceled')

      if (parentsErr) throw parentsErr

      let totalCreated = 0
      const errors: string[] = []

      for (const parent of parents ?? []) {
        try {
          const rule = parent.recurring_rule as RecurringRule
          const freq = rule.freq ?? 'monthly'
          const interval = Math.max(1, rule.interval ?? 1)
          const until = rule.until ? new Date(rule.until) : null

          // Acha a última ocorrência materializada (ou usa a mãe)
          const { data: existing } = await admin
            .from('finance_transactions')
            .select('due_date')
            .eq('parent_id', parent.id)
            .order('due_date', { ascending: false })
            .limit(1)

          const lastDate = existing?.[0]?.due_date
            ? new Date(existing[0].due_date)
            : new Date(parent.due_date)

          // Gera próximas ocorrências até o horizonte
          const newRows: any[] = []
          let next = advance(lastDate, freq, interval)

          while (next <= horizon) {
            if (until && next > until) break
            const nextISO = next.toISOString().slice(0, 10)

            newRows.push({
              user_id: parent.user_id,
              patient_id: parent.patient_id,
              category_id: parent.category_id,
              category_name: parent.category_name,
              category_color: parent.category_color,
              kind: parent.kind,
              amount_cents: parent.amount_cents,
              description: parent.description,
              payment_method: parent.payment_method,
              installments: 1,
              parent_id: parent.id,
              status: 'scheduled',
              due_date: nextISO,
              recurring_rule: null,  // filhos não recriam recorrência
              notes: parent.notes,
            })

            next = advance(next, freq, interval)
          }

          if (newRows.length > 0) {
            const { error: insErr } = await admin
              .from('finance_transactions')
              .insert(newRows)
            if (insErr) throw insErr
            totalCreated += newRows.length
          }
        } catch (e) {
          errors.push(`tx ${parent.id}: ${(e as Error).message}`)
        }
      }

      results.push({
        job: 'materialize-recurring',
        ok: errors.length === 0,
        affected: totalCreated,
        details: `Criou ${totalCreated} ocorrências futuras (${parents?.length ?? 0} mães processadas)`,
        error: errors.length > 0 ? errors.join(' | ') : undefined,
      })
    } catch (err) {
      results.push({
        job: 'materialize-recurring',
        ok: false,
        affected: 0,
        error: (err as Error).message,
      })
    }
  }

  // ------------------------------------------------------------------
  // Resposta final
  // ------------------------------------------------------------------
  const allOk = results.every(r => r.ok)
  return json({
    ok: allOk,
    requested_job: job,
    results,
    timestamp: new Date().toISOString(),
  }, allOk ? 200 : 207)
})

// ============================================================================
// HELPERS
// ============================================================================
function advance(d: Date, freq: 'monthly' | 'weekly' | 'yearly', interval: number): Date {
  const next = new Date(d)
  if (freq === 'monthly') next.setMonth(next.getMonth() + interval)
  else if (freq === 'yearly') next.setFullYear(next.getFullYear() + interval)
  else if (freq === 'weekly') next.setDate(next.getDate() + 7 * interval)
  return next
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
  })
}
