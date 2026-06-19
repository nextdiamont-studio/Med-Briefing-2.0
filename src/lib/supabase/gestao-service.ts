// ============================================================================
// gestao-service — CRUD do CRM Gestão direto no Supabase
// ============================================================================
// Funções puras (não-React) que falam com o banco. Convertem entre o formato
// das tabelas (snake_case, cents) e os tipos do front (camelCase, reais).
// ============================================================================

import { supabase as supabaseClient } from '../supabase'
import { resolveEffectiveUserId } from '../effective-user'

// Cast geral para `any` enquanto os tipos do Database não forem regenerados
// (rodar `supabase gen types typescript --linked > src/lib/types.ts` para tipar).
const supabase: any = supabaseClient
import type {
  MockPatient, MockTransaction, MockProcedure, MockReport,
  RelacionamentoLead, ProtocoloLead, ReportType, FinanceCategory,
} from '../mock-data/gestao'

// ---------------------------------------------------------------------------
// Helpers de conversão
// ---------------------------------------------------------------------------
const reaisToCents = (v: number) => Math.round((Number(v) || 0) * 100)
const centsToReais = (c: number | null | undefined) => (c ?? 0) / 100

function computeAge(birthday: string | null | undefined): number {
  if (!birthday) return 0
  const diff = Date.now() - new Date(birthday).getTime()
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25)))
}

// Resolve o usuário efetivo: durante a visualização de conta (super_admin
// read-only) aponta para o cliente analisado; caso contrário, o autenticado.
async function getUserId(): Promise<string> {
  return resolveEffectiveUserId()
}

// ============================================================================
// PATIENTS
// ============================================================================

function rowToPatient(row: any, dashboard?: any): MockPatient {
  const d = dashboard ?? {}
  return {
    id: row.id,
    name: row.name ?? '',
    avatar: row.avatar_url ?? undefined,
    phone: row.phone ?? '—',
    email: row.email ?? '—',
    birthday: row.birthday ?? '',
    age: row.age ?? computeAge(row.birthday),
    specialty: row.specialty ?? 'A definir',
    firstVisit: row.first_visit_at ?? row.created_at?.slice(0, 10) ?? '',
    lastVisit: row.last_visit_at ?? row.created_at?.slice(0, 10) ?? '',
    ltv: centsToReais(d.ltv_cents),
    paymentsCount: d.payments_count ?? 0,
    pendingAmount: centsToReais(d.pending_cents),
    hasProtocol: false,                 // resolvido depois via report_links
    importantDatesCount: 0,             // integração com Relacionamento futura
    notes: row.notes ?? '',
    funnelId: row.funnel_id ?? undefined,
  }
}

export async function fetchPatients(): Promise<MockPatient[]> {
  const userId = await getUserId()

  // 1. Pacientes ativos
  const { data: patients, error } = await supabase
    .from('patients')
    .select('*')
    .eq('user_id', userId)
    .is('archived_at', null)
    .order('name')

  if (error) throw error

  // 2. View dashboard (LTV, # payments, pending) — agrega tudo
  const { data: dashboard } = await supabase
    .from('patient_dashboard_view')
    .select('*')
    .eq('user_id', userId)

  const dashMap = new Map((dashboard ?? []).map(d => [d.patient_id, d]))

  // 3. has_protocol: paciente tem ≥ 1 vínculo do tipo protocol
  const { data: protocolLinks } = await supabase
    .from('patient_report_links')
    .select('patient_id')
    .eq('user_id', userId)
    .eq('report_type', 'protocol')

  const hasProtocolSet = new Set((protocolLinks ?? []).map(l => l.patient_id))

  return (patients ?? []).map(p => {
    const m = rowToPatient(p, dashMap.get(p.id))
    m.hasProtocol = hasProtocolSet.has(p.id)
    return m
  })
}

export async function createPatient(
  p: Omit<MockPatient, 'id' | 'ltv' | 'paymentsCount' | 'pendingAmount' | 'hasProtocol' | 'importantDatesCount' | 'age'> & { age?: number }
): Promise<MockPatient> {
  const userId = await getUserId()

  const { data, error } = await supabase
    .from('patients')
    .insert({
      user_id: userId,
      name: p.name,
      phone: p.phone === '—' ? null : p.phone,
      email: p.email === '—' ? null : p.email,
      birthday: p.birthday || null,
      specialty: p.specialty,
      first_visit_at: p.firstVisit || null,
      last_visit_at: p.lastVisit || null,
      notes: p.notes,
      funnel_id: p.funnelId || null,
      imported_from: 'manual',
    } as any)
    .select()
    .single()

  if (error) throw error
  return rowToPatient(data)
}

export async function updatePatient(p: MockPatient): Promise<void> {
  const { error } = await supabase
    .from('patients')
    .update({
      name: p.name,
      phone: p.phone === '—' ? null : p.phone,
      email: p.email === '—' ? null : p.email,
      birthday: p.birthday || null,
      specialty: p.specialty,
      first_visit_at: p.firstVisit || null,
      last_visit_at: p.lastVisit || null,
      notes: p.notes,
      funnel_id: p.funnelId || null,
    } as any)
    .eq('id', p.id)
  if (error) throw error
}

export async function archivePatient(id: string): Promise<void> {
  const { error } = await supabase
    .from('patients')
    .update({ archived_at: new Date().toISOString() } as any)
    .eq('id', id)
  if (error) throw error
}

// ============================================================================
// FINANCE TRANSACTIONS
// ============================================================================

function rowToTransaction(row: any): MockTransaction {
  return {
    id: row.id,
    kind: row.kind,
    amount: centsToReais(row.amount_cents),
    description: row.description ?? '',
    category: row.category_name ?? '',
    categoryColor: row.category_color ?? '#22C55E',
    paymentMethod: row.payment_method ?? 'pix',
    status: row.status,
    dueDate: row.due_date,
    paidAt: row.paid_at ?? undefined,
    patientId: row.patient_id ?? undefined,
    patientName: undefined,
    installments: row.installments ?? 1,
    recurring: !!row.recurring_rule,
    notes: row.notes ?? undefined,
    parentId: row.parent_id ?? undefined,
    installmentNumber: row.installment_number ?? undefined,
    isEntrada: row.is_entrada ?? undefined,
  }
}

export async function fetchTransactions(): Promise<MockTransaction[]> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('finance_transactions')
    .select('*, patient:patients(name)')
    .eq('user_id', userId)
    .order('due_date', { ascending: false })

  if (error) throw error
  return (data ?? []).map((r: any) => ({
    ...rowToTransaction(r),
    patientName: r.patient?.name ?? undefined,
  }))
}

function txToInsertRow(tx: MockTransaction, userId: string) {
  return {
    user_id: userId,
    patient_id: tx.patientId ?? null,
    kind: tx.kind,
    amount_cents: reaisToCents(tx.amount),
    description: tx.description,
    category_name: tx.category,
    category_color: tx.categoryColor,
    payment_method: tx.paymentMethod,
    status: tx.status ?? 'paid',
    due_date: tx.dueDate,
    paid_at: tx.paidAt ?? null,
    installments: tx.installments ?? 1,
    // parent_id não é enviado: a FK exige que aponte para uma linha existente,
    // mas geramos o ID localmente apenas para agrupamento visual.
    // Identificação de parcelas é feita por installment_number + installments + is_entrada.
    installment_number: tx.installmentNumber ?? null,
    is_entrada: tx.isEntrada ?? false,
    recurring_rule: tx.recurring ? { freq: 'monthly', interval: 1 } : null,
    notes: tx.notes ?? null,
  }
}

export async function createTransaction(tx: MockTransaction): Promise<MockTransaction> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('finance_transactions')
    .insert(txToInsertRow(tx, userId) as any)
    .select()
    .single()

  if (error) throw error
  return rowToTransaction(data)
}

// Bulk insert — 1 HTTP request, 1 DB transaction.
// Usado em parcelamento para evitar inconsistência parcial.
export async function createTransactionsBulk(txs: MockTransaction[]): Promise<MockTransaction[]> {
  if (txs.length === 0) return []
  const userId = await getUserId()
  const rows = txs.map(t => txToInsertRow(t, userId))
  const { data, error } = await supabase
    .from('finance_transactions')
    .insert(rows as any)
    .select()

  if (error) throw error
  return (data ?? []).map(rowToTransaction)
}

export async function removeTransaction(id: string): Promise<void> {
  const { error } = await supabase.from('finance_transactions').delete().eq('id', id)
  if (error) throw error
}

export async function updateTransaction(tx: MockTransaction): Promise<MockTransaction> {
  const { data, error } = await supabase
    .from('finance_transactions')
    .update({
      patient_id: tx.patientId ?? null,
      kind: tx.kind,
      amount_cents: reaisToCents(tx.amount),
      description: tx.description,
      category_name: tx.category,
      category_color: tx.categoryColor,
      payment_method: tx.paymentMethod,
      status: tx.status ?? 'paid',
      due_date: tx.dueDate,
      paid_at: tx.paidAt ?? null,
      notes: tx.notes ?? null,
    } as any)
    .eq('id', tx.id)
    .select()
    .single()

  if (error) throw error
  return rowToTransaction(data)
}

// ============================================================================
// CRM PROCEDURES
// ============================================================================

function rowToProcedure(row: any): MockProcedure {
  return {
    id: row.id,
    patientId: row.patient_id,
    date: row.procedure_date,
    type: row.procedure_type,
    description: row.description,
    amount: row.amount_cents !== null && row.amount_cents !== undefined
      ? centsToReais(row.amount_cents) : undefined,
    suppliesUsed: row.supplies_used ?? undefined,
    outcome: row.outcome ?? undefined,
    transactionId: row.transaction_id ?? undefined,
  }
}

export async function fetchProcedures(): Promise<MockProcedure[]> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('crm_procedures')
    .select('*')
    .eq('user_id', userId)
    .order('procedure_date', { ascending: false })

  if (error) throw error
  return (data ?? []).map(rowToProcedure)
}

export async function createProcedure(p: MockProcedure): Promise<MockProcedure> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('crm_procedures')
    .insert({
      user_id: userId,
      patient_id: p.patientId,
      procedure_date: p.date,
      procedure_type: p.type,
      description: p.description,
      amount_cents: p.amount !== undefined ? reaisToCents(p.amount) : null,
      supplies_used: p.suppliesUsed ?? null,
      outcome: p.outcome ?? null,
      transaction_id: p.transactionId ?? null,
    } as any)
    .select()
    .single()

  if (error) throw error
  return rowToProcedure(data)
}

// Cria um procedimento e, quando há valor, gera a receita vinculada no
// financeiro (finance_transactions) — registrando o gasto do cliente e
// alimentando o caixa e o LTV do paciente.
export async function createProcedureWithRevenue(
  procedure: MockProcedure,
  revenue: { paymentMethod: MockTransaction['paymentMethod']; categoryName: string; categoryColor: string } | null,
): Promise<{ procedure: MockProcedure; transaction: MockTransaction | null }> {
  let transaction: MockTransaction | null = null
  let transactionId: string | undefined

  if (revenue && procedure.amount !== undefined && procedure.amount > 0) {
    transaction = await createTransaction({
      id: `tmp-${procedure.patientId}`,   // ignorado no insert (id é gerado no banco)
      kind: 'income',
      amount: procedure.amount,
      description: procedure.description || `Procedimento — ${procedure.type}`,
      category: revenue.categoryName,
      categoryColor: revenue.categoryColor,
      paymentMethod: revenue.paymentMethod,
      status: 'paid',
      dueDate: procedure.date,
      paidAt: new Date().toISOString(),
      patientId: procedure.patientId,
      installments: 1,
    })
    transactionId = transaction.id
  }

  const proc = await createProcedure({ ...procedure, transactionId })
  return { procedure: proc, transaction }
}

export async function removeProcedure(id: string): Promise<void> {
  const { error } = await supabase.from('crm_procedures').delete().eq('id', id)
  if (error) throw error
}

// ============================================================================
// FINANCE CATEGORIES — categorias customizáveis de receita/despesa por usuário
// ============================================================================

function rowToCategory(row: any): FinanceCategory {
  return {
    id: row.id,
    bucket: row.bucket,
    name: row.name,
    color: row.color ?? undefined,
  }
}

export async function fetchFinanceCategories(): Promise<FinanceCategory[]> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('finance_categories')
    .select('*')
    .eq('user_id', userId)
    .is('archived_at', null)
    .order('created_at', { ascending: true })

  if (error) throw error
  return (data ?? []).map(rowToCategory)
}

export async function createFinanceCategory(
  cat: { bucket: FinanceCategory['bucket']; name: string; color?: string },
): Promise<FinanceCategory> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('finance_categories')
    .insert({
      user_id: userId,
      bucket: cat.bucket,
      name: cat.name,
      color: cat.color ?? null,
    } as any)
    .select()
    .single()

  if (error) throw error
  return rowToCategory(data)
}

export async function archiveFinanceCategory(id: string): Promise<void> {
  const { error } = await supabase
    .from('finance_categories')
    .update({ archived_at: new Date().toISOString() } as any)
    .eq('id', id)
  if (error) throw error
}

// ============================================================================
// PATIENT REPORT LINKS  (Record<patientId, reportId[]>)
// ============================================================================

export async function fetchReportLinks(): Promise<Record<string, string[]>> {
  const userId = await getUserId()
  const { data, error } = await supabase
    .from('patient_report_links')
    .select('patient_id, report_id')
    .eq('user_id', userId)

  if (error) throw error
  const map: Record<string, string[]> = {}
  ;(data ?? []).forEach((row: any) => {
    if (!map[row.patient_id]) map[row.patient_id] = []
    map[row.patient_id].push(row.report_id)
  })
  return map
}

export async function syncReportLinks(
  patientId: string,
  newReportIds: string[],
  reportsCatalog: MockReport[]
): Promise<void> {
  const userId = await getUserId()

  // Lê o estado atual
  const { data: current } = await supabase
    .from('patient_report_links')
    .select('id, report_id')
    .eq('user_id', userId)
    .eq('patient_id', patientId)

  const currentIds = new Set((current ?? []).map((r: any) => r.report_id))
  const desiredIds = new Set(newReportIds)

  // Adicionar os que estão em desired mas não em current
  const toAdd: any[] = []
  for (const reportId of desiredIds) {
    if (currentIds.has(reportId)) continue
    const meta = reportsCatalog.find(r => r.id === reportId)
    toAdd.push({
      user_id: userId,
      patient_id: patientId,
      report_type: meta?.type ?? 'patient_profile_mapping',
      report_id: reportId,
    })
  }

  // Remover os que estão em current mas não em desired
  const toRemove = (current ?? [])
    .filter((r: any) => !desiredIds.has(r.report_id))
    .map((r: any) => r.id)

  if (toAdd.length > 0) {
    const { error } = await supabase.from('patient_report_links').insert(toAdd as any)
    if (error) throw error
  }
  if (toRemove.length > 0) {
    const { error } = await supabase
      .from('patient_report_links')
      .delete()
      .in('id', toRemove)
    if (error) throw error
  }
}

/**
 * Vincula UM relatório (ex.: mapeamento de perfil) a um paciente, SEM remover os
 * demais vínculos existentes. Idempotente — não duplica se já houver o link.
 */
export async function linkReportToPatient(
  patientId: string,
  reportId: string,
  reportType: string = 'patient_profile_mapping'
): Promise<void> {
  const userId = await getUserId()
  const { data: existing } = await supabase
    .from('patient_report_links')
    .select('id')
    .eq('user_id', userId)
    .eq('patient_id', patientId)
    .eq('report_id', reportId)
    .limit(1)
  if (existing && existing.length > 0) return
  const { error } = await supabase.from('patient_report_links').insert({
    user_id: userId,
    patient_id: patientId,
    report_type: reportType,
    report_id: reportId,
  } as any)
  if (error) throw error
}

// ============================================================================
// REPORTS — catálogo unificado vindo de 4 tabelas de análise
// ============================================================================
// patient_profile_mappings + briefing_spin_analyses + performance_analyses
// + saved_analyses são consultadas em paralelo e mapeadas para MockReport[].
// ============================================================================

export async function fetchReports(): Promise<MockReport[]> {
  const userId = await getUserId()

  // Catálogo do CRM: apenas Mapeamento, SPIN e Protocolo.
  // Performance (venda realizada/perdida) e Secretária (report/closing) ficam de fora —
  // não devem aparecer como opção de vincular.
  const [mappings, saved] = await Promise.all([
    supabase
      .from('patient_profile_mappings')
      .select('id, patient_name, patient_age, disc_profile, disc_profile_secondary, confidence_score, created_at, mapping_data')
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    supabase
      .from('saved_analyses')
      .select('id, patient_name, analysis_type, created_at, analysis_data')
      .eq('user_id', userId)
      .in('analysis_type', ['briefing_spin', 'protocolo'])  // ← só os 2 tipos relevantes
      .order('created_at', { ascending: false }),
  ])

  const reports: MockReport[] = []

  // 1. Mapeamento de Perfil (DISC)
  for (const m of (mappings.data ?? [])) {
    const md: any = m.mapping_data ?? {}
    reports.push({
      id: m.id,
      type: 'patient_profile_mapping',
      patientNameInReport: m.patient_name,
      title: `Mapeamento DISC — ${m.patient_name}`,
      createdAt: m.created_at,
      summary: toStringSafe(md.resumo ?? md.summary ?? md.resumoExecutivo?.visaoGeral)
        || `Perfil ${m.disc_profile ?? '?'}${m.disc_profile_secondary ? ' / ' + m.disc_profile_secondary : ''}`,
      keyData: {
        'Perfil DISC': m.disc_profile ?? '—',
        ...(m.disc_profile_secondary ? { 'Secundário': m.disc_profile_secondary } : {}),
        ...(m.confidence_score != null ? { 'Confiança': `${m.confidence_score}%` } : {}),
        ...(m.patient_age != null ? { 'Idade': `${m.patient_age} anos` } : {}),
      },
    })
  }

  // 2. Saved analyses (SPIN + Protocolo)
  for (const sa of (saved.data ?? [])) {
    const ad: any = sa.analysis_data ?? {}
    const type: ReportType = sa.analysis_type === 'briefing_spin' ? 'briefing_spin' : 'protocol'

    // Summary: pega o texto certo conforme o tipo
    let summary = ''
    if (type === 'briefing_spin') {
      // Pode estar aninhado em resumoExecutivo.resumoExecutivo
      summary = toStringSafe(
        (ad.resumoExecutivo && typeof ad.resumoExecutivo === 'object'
          ? ad.resumoExecutivo.resumoExecutivo
          : ad.resumoExecutivo)
        ?? ad.summary
      )
    } else {
      // Protocolo
      summary = toStringSafe(ad.resumoParaSecretaria ?? ad.protocoloRecomendado ?? ad.observacoesClinicas)
    }
    if (!summary) summary = `Análise salva (${sa.analysis_type})`

    // KeyData
    const keyData: Record<string, string> = {}
    if (type === 'briefing_spin') {
      const perfil = ad.perfilComportamental
        ?? (ad.medos && typeof ad.medos === 'object' ? ad.medos.perfilIdentificado : null)
      if (perfil) keyData['Perfil'] = toStringSafe(perfil)
      if (ad.scoreGeral != null) keyData['Score SPIN'] = `${ad.scoreGeral}/10`
      if (ad.estagioAtual) keyData['Estágio'] = toStringSafe(ad.estagioAtual)
    } else {
      if (ad.protocoloRecomendado) keyData['Protocolo'] = toStringSafe(ad.protocoloRecomendado)
      if (ad.status) keyData['Status'] = toStringSafe(ad.status)
      if (ad.valorTotal) keyData['Valor'] = toStringSafe(ad.valorTotal)
    }

    reports.push({
      id: sa.id,
      type,
      patientNameInReport: sa.patient_name,
      title: `${type === 'briefing_spin' ? 'Briefing SPIN' : 'Protocolo'} — ${sa.patient_name}`,
      createdAt: sa.created_at,
      summary,
      keyData,
    })
  }

  return reports.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

// ============================================================================
// LEADS DE RELACIONAMENTO — pacientes do módulo Relacionamento ainda não importados
// ============================================================================
export async function fetchRelacionamentoLeads(): Promise<RelacionamentoLead[]> {
  const userId = await getUserId()

  // Busca pacientes ativos em Relacionamento
  const { data: relPatients, error } = await supabase
    .from('relacionamento_patients')
    .select('id, name, phone, birthday, notes, created_at')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })

  if (error) throw error

  // Filtra os que já foram importados
  const { data: imports } = await supabase
    .from('patient_imports_log')
    .select('source_id')
    .eq('user_id', userId)
    .eq('source', 'relacionamento')

  const importedIds = new Set((imports ?? []).map((i: any) => i.source_id))
  const candidates = (relPatients ?? []).filter((p: any) => !importedIds.has(p.id))

  // Conta important_dates por paciente
  const { data: dates } = await supabase
    .from('relacionamento_important_dates')
    .select('patient_id')
    .eq('user_id', userId)
    .in('patient_id', candidates.map((p: any) => p.id))

  const datesCount = new Map<string, number>()
  ;(dates ?? []).forEach((d: any) => {
    datesCount.set(d.patient_id, (datesCount.get(d.patient_id) ?? 0) + 1)
  })

  return candidates.map((p: any) => ({
    id: p.id,
    name: p.name,
    phone: p.phone ?? undefined,
    birthday: p.birthday ?? undefined,
    notes: p.notes ?? undefined,
    importantDatesCount: datesCount.get(p.id) ?? 0,
    lastInteraction: p.created_at?.slice(0, 10),
  }))
}

// ============================================================================
// LEADS EXTERNOS (Protocolo/Análises) — pacientes únicos das tabelas de relatório
// que ainda não têm ficha em `patients`
// ============================================================================
// Estratégia: agrega nomes únicos das 4 tabelas, calcula # relatórios e tipos,
// filtra os que já estão em `patients` por match exato de nome (case-insensitive).
// ============================================================================
export async function fetchProtocoloLeads(): Promise<ProtocoloLead[]> {
  const userId = await getUserId()

  const [mappings, spin, performance, saved, patients] = await Promise.all([
    supabase.from('patient_profile_mappings').select('patient_name, created_at, disc_profile').eq('user_id', userId),
    supabase.from('briefing_spin_analyses').select('patient_name, created_at').eq('user_id', userId),
    supabase.from('performance_analyses').select('patient_name, created_at, disc_profile').eq('user_id', userId),
    supabase.from('saved_analyses').select('patient_name, analysis_type, created_at').eq('user_id', userId),
    supabase.from('patients').select('name').eq('user_id', userId).is('archived_at', null),
  ])

  // Conjunto de nomes já no CRM (normalizado)
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim()
  const existingNames = new Set((patients.data ?? []).map((p: any) => norm(p.name)))

  type Bucket = {
    name: string
    reports: { date: string; type: string }[]
    discs: string[]
  }
  const map = new Map<string, Bucket>()

  function add(name: string | null, date: string, type: string, disc?: string | null) {
    if (!name) return
    const key = norm(name)
    if (!key) return
    if (existingNames.has(key)) return // já no CRM
    if (!map.has(key)) map.set(key, { name, reports: [], discs: [] })
    const b = map.get(key)!
    b.reports.push({ date: date ?? '', type })
    if (disc) b.discs.push(disc)
  }

  ;(mappings.data ?? []).forEach((r: any) => add(r.patient_name, r.created_at, 'Mapeamento', r.disc_profile))
  ;(spin.data ?? []).forEach((r: any) => add(r.patient_name, r.created_at, 'SPIN', null))
  ;(performance.data ?? []).forEach((r: any) => add(r.patient_name, r.created_at, 'Performance', r.disc_profile))
  ;(saved.data ?? []).forEach((r: any) => add(r.patient_name, r.created_at, r.analysis_type, null))

  // Filtra os que já foram importados (log)
  const { data: imports } = await supabase
    .from('patient_imports_log')
    .select('source_id')
    .eq('user_id', userId)
    .eq('source', 'protocol')
  const importedNames = new Set((imports ?? []).map((i: any) => i.source_id))

  return Array.from(map.entries())
    .filter(([key]) => !importedNames.has(key))
    .map(([key, b]) => {
      // Data do relatório mais recente
      const dates = b.reports.map(r => r.date).filter(Boolean).sort().reverse()
      const types = Array.from(new Set(b.reports.map(r => r.type)))
      return {
        id: key,
        name: b.name,
        phone: undefined,
        protocolName: types.join(' + ') || 'Sem categoria',
        protocolStartDate: dates[0]?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
        protocolStatus: 'ativo' as const,
        specialty: b.discs[0] ?? undefined,
      }
    })
}

// ============================================================================
// IMPORTAÇÃO ATÔMICA — usa a função SQL `import_lead_to_patient`
// ============================================================================
// Retorna o patient_id criado/existente. Idempotente (re-chamada com mesmo
// source_id devolve o mesmo paciente).
//
// Para protocol: vincula automaticamente os relatórios encontrados desse paciente.
// ============================================================================

export async function importLeadFromRelacionamento(lead: RelacionamentoLead): Promise<string> {
  const { data, error } = await supabase.rpc('import_lead_to_patient', {
    p_source: 'relacionamento',
    p_source_id: lead.id,
    p_name: lead.name,
    p_phone: lead.phone ?? null,
    p_birthday: lead.birthday ?? null,
    p_specialty: null,
    p_notes: lead.notes ?? null,
  })
  if (error) throw error
  return data as string
}

export async function importLeadFromProtocolo(
  lead: ProtocoloLead,
  reportsCatalog: MockReport[],
  autoLinkReports = true
): Promise<string> {
  const userId = await getUserId()

  // O `id` do lead externo é o nome normalizado. Usa um UUID derivado dele
  // (hash-like) para idempotência no patient_imports_log.
  // Simplificação: gera um UUID determinístico do nome.
  const sourceId = await deterministicUuid('protocol:' + lead.id)

  const { data: patientId, error } = await supabase.rpc('import_lead_to_patient', {
    p_source: 'protocol',
    p_source_id: sourceId,
    p_name: lead.name,
    p_phone: lead.phone ?? null,
    p_birthday: null,
    p_specialty: lead.specialty ?? null,
    p_notes: `Protocolo: ${lead.protocolName} (importado ${new Date().toLocaleDateString('pt-BR')})`,
  })
  if (error) throw error

  // Vincula automaticamente os relatórios do paciente
  if (autoLinkReports && patientId) {
    const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim()
    const matchingReports = reportsCatalog.filter(r => norm(r.patientNameInReport) === norm(lead.name))
    if (matchingReports.length > 0) {
      const rows = matchingReports.map(r => ({
        user_id: userId,
        patient_id: patientId,
        report_type: r.type,
        report_id: r.id,
      }))
      const { error: linkErr } = await supabase.from('patient_report_links').insert(rows)
      if (linkErr) console.warn('[importLeadFromProtocolo] auto-link falhou:', linkErr.message)
    }
  }

  return patientId as string
}

// ============================================================================
// REPORT FULL DATA — busca o payload completo de um relatório vinculado
// ============================================================================
// Lê da tabela correspondente ao `type` e adapta o JSONB armazenado para o
// formato que os Viewers do painel esperam. Robusto a chaves em PT/EN.
// ============================================================================

export interface ReportFullPayload {
  type: ReportType
  data: any
}

export async function fetchReportFullData(reportId: string, type: ReportType): Promise<ReportFullPayload | null> {
  switch (type) {
    case 'patient_profile_mapping': {
      const { data, error } = await supabase
        .from('patient_profile_mappings')
        .select('disc_profile, disc_profile_secondary, confidence_score, mapping_data, patient_name, patient_age')
        .eq('id', reportId)
        .maybeSingle()
      if (error || !data) return null
      return { type, data: adaptDISC(data) }
    }
    case 'briefing_spin': {
      const { data, error } = await supabase
        .from('briefing_spin_analyses')
        .select('patient_name, patient_age, main_complaint, analysis_result')
        .eq('id', reportId)
        .maybeSingle()
      if (error || !data) {
        // Pode estar em saved_analyses
        const { data: sa } = await supabase
          .from('saved_analyses')
          .select('patient_name, analysis_data')
          .eq('id', reportId)
          .maybeSingle()
        if (!sa) return null
        return { type, data: adaptSPIN(sa.analysis_data, sa.patient_name) }
      }
      return { type, data: adaptSPIN(data.analysis_result, data.patient_name) }
    }
    case 'performance_analysis': {
      const { data, error } = await supabase
        .from('performance_analyses')
        .select('patient_name, outcome, average_score, total_score, max_possible_score, disc_profile, full_analysis')
        .eq('id', reportId)
        .maybeSingle()
      if (error || !data) {
        const { data: sa } = await supabase
          .from('saved_analyses')
          .select('patient_name, analysis_type, analysis_data')
          .eq('id', reportId)
          .maybeSingle()
        if (!sa) return null
        return { type, data: adaptPerformance(sa.analysis_data, sa.patient_name) }
      }
      return {
        type,
        data: adaptPerformance(data.full_analysis, data.patient_name, {
          resultado: data.outcome,
          scoreMedio: data.average_score,
          perfilDISC: data.disc_profile,
        }),
      }
    }
    case 'protocol':
    case 'secretary_report': {
      const { data, error } = await supabase
        .from('saved_analyses')
        .select('patient_name, analysis_data')
        .eq('id', reportId)
        .maybeSingle()
      if (error || !data) return null
      return {
        type,
        data: type === 'protocol'
          ? adaptProtocol(data.analysis_data, data.patient_name)
          : adaptSecretary(data.analysis_data, data.patient_name),
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Adaptadores JSONB → estrutura esperada pelos Viewers
// Tentam várias chaves comuns (PT/EN) com fallback para vazio.
// ---------------------------------------------------------------------------

export function pick<T = any>(obj: any, ...keys: string[]): T | undefined {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k]
  }
  return undefined
}

export function asArray<T = any>(v: any): T[] {
  if (Array.isArray(v)) return v
  if (v === null || v === undefined) return []
  return [v]
}

// Converte QUALQUER valor para string segura para o React renderizar.
// Aceita string/number/boolean/objeto/array — nunca retorna objeto bruto.
export function toStringSafe(v: any, joinSep = ' · '): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (Array.isArray(v)) return v.map(x => toStringSafe(x, joinSep)).filter(Boolean).join(joinSep)
  if (typeof v === 'object') {
    // Procura chaves comuns de texto
    const text = v.text ?? v.texto ?? v.descricao ?? v.description
      ?? v.summary ?? v.resumo ?? v.value ?? v.label ?? v.title
    if (typeof text === 'string') return text
    // Senão, achata os valores das chaves em texto
    return Object.values(v)
      .filter(x => x !== null && x !== undefined)
      .map(x => toStringSafe(x, joinSep))
      .filter(Boolean)
      .join(joinSep)
  }
  return String(v)
}

// Garante array de strings: aceita string, array de strings, array de objetos, objeto único.
export function asArrayOfStrings(v: any): string[] {
  if (v === null || v === undefined) return []
  if (Array.isArray(v)) return v.map(x => toStringSafe(x)).filter(Boolean)
  if (typeof v === 'object') {
    // Se for objeto, converte cada entry em "chave: valor"
    return Object.entries(v)
      .filter(([, val]) => val !== null && val !== undefined)
      .map(([k, val]) => `${humanize(k)}: ${toStringSafe(val)}`)
  }
  const s = toStringSafe(v)
  return s ? [s] : []
}

// "errosObjecoes" → "Erros Objecoes"
export function humanize(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/^./, c => c.toUpperCase())
}

// Normaliza "INFLUENTE" / "ESTAVEL" → "Influente" / "Estável" para casar com os color maps
export function prettifyDiscLabel(s: string | null | undefined): string | null {
  if (!s) return null
  const map: Record<string, string> = {
    DOMINANTE: 'Dominante',
    INFLUENTE: 'Influente',
    ESTAVEL: 'Estável',
    ESTÁVEL: 'Estável',
    ANALITICO: 'Analítico',
    ANALÍTICO: 'Analítico',
    CONFORME: 'Analítico',
  }
  const upper = s.toUpperCase().normalize('NFD').replace(/\p{Diacritic}/gu, '')
  return map[upper] ?? (s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())
}

export function adaptDISC(row: any) {
  const md = row.mapping_data ?? {}
  const pc = md.perfilComportamental ?? {}
  const re = md.resumoExecutivo ?? {}
  const mo = md.medosEObjecoes ?? {}

  // Dimensões: a estrutura real é { dominancia, influencia, conformidade, estabilidade }
  const scores = pc.scores ?? pick(md, 'dimensions', 'dimensoes', 'discDimensions') ?? {}

  // Objeções: estrutura { tipo, objecao, prevencao, probabilidade, respostaSugerida }
  const objecoes = asArray(mo.objecoesProvaveis ?? pick(md, 'objecoes', 'objections')).map((o: any) =>
    typeof o === 'string'
      ? { titulo: o, descricao: '' }
      : {
          titulo: toStringSafe(o.objecao ?? o.titulo ?? o.title),
          descricao: toStringSafe(
            [o.respostaSugerida, o.prevencao].filter(Boolean).join(' · ')
              || o.descricao || o.description
          ),
        }
  )

  // Medos do paciente como "desafios" — somando aos pontosAtencao
  const medosAsList = asArray(mo.medosIdentificados).map((m: any) => {
    if (typeof m === 'string') return m
    const medo = toStringSafe(m.medo ?? m.fear ?? m.descricao)
    const baseadoEm = toStringSafe(m.baseadoEm ?? m.basedOn)
    return baseadoEm ? `${medo} (${baseadoEm})` : medo
  })

  // Estratégias = perguntas estratégicas (com passos = momento + objetivo)
  const estrategias = asArray(md.perguntasEstrategicas).map((p: any) => ({
    titulo: toStringSafe(p.pergunta ?? p.titulo ?? p.title) || '—',
    passos: [
      p.momento ? `Momento: ${toStringSafe(p.momento)}` : null,
      p.objetivo ? `Objetivo: ${toStringSafe(p.objetivo)}` : null,
      p.tipoSPIN ? `Tipo SPIN: ${toStringSafe(p.tipoSPIN)}` : null,
    ].filter(Boolean) as string[],
  }))

  // Oportunidades de tratamento como bloco extra de estratégias
  asArray(md.oportunidadesTratamento).forEach((op: any) => {
    estrategias.push({
      titulo: `${toStringSafe(op.protocolo) || 'Protocolo'} (${toStringSafe(op.valorEstimado) || 's/ valor'})`,
      passos: [
        op.motivacao ? `Motivação: ${toStringSafe(op.motivacao)}` : null,
        op.momentoAbordagem ? `Quando abordar: ${toStringSafe(op.momentoAbordagem)}` : null,
        op.prioridade ? `Prioridade: ${toStringSafe(op.prioridade)}` : null,
        ...asArrayOfStrings(op.problemasRelacionados).map(p => `• ${p}`),
      ].filter(Boolean) as string[],
    })
  })

  return {
    perfilDominante: prettifyDiscLabel(pc.perfilIdentificado ?? pick(md, 'perfilDominante', 'perfil_dominante') ?? row.disc_profile) ?? 'Não identificado',
    perfilSecundario: prettifyDiscLabel(pc.perfilSecundario ?? pick(md, 'perfilSecundario', 'perfil_secundario') ?? row.disc_profile_secondary),
    confidenceScore: row.confidence_score ?? pick(md, 'confidenceScore', 'confidence_score') ?? 0,
    estilo: toStringSafe(pc.estilo ?? pick(md, 'estilo', 'style', 'estiloComportamental')) || 'Relacional',
    dimensions: {
      D: Number(scores.dominancia ?? scores.D ?? scores.d ?? scores.dominante ?? 0),
      I: Number(scores.influencia ?? scores.I ?? scores.i ?? scores.influente ?? 0),
      S: Number(scores.estabilidade ?? scores.S ?? scores.s ?? scores.estavel ?? 0),
      C: Number(scores.conformidade ?? scores.C ?? scores.c ?? scores.analitico ?? scores.conforme ?? 0),
    },
    resumo: toStringSafe(re.visaoGeral ?? pc.descricao ?? pick(md, 'resumo', 'summary', 'descricao', 'description')),
    forcas: asArrayOfStrings(pc.caracteristicasObservadas ?? pick(md, 'forcas', 'forças', 'strengths', 'pontosFortes')),
    desafios: [
      ...asArrayOfStrings(re.pontosAtencao ?? pick(md, 'desafios', 'challenges', 'weaknesses')),
      ...medosAsList,
    ],
    estiloComunicacao: toStringSafe(pc.comoSeComunicar ?? pick(md, 'estiloComunicacao', 'estilo_comunicacao', 'communicationStyle')),
    motivadores: asArrayOfStrings(re.palavrasGatilho ?? pick(md, 'motivadores', 'motivators', 'drivers')),
    objecoes,
    estrategiasVenda: estrategias,
    alertas: asArrayOfStrings(re.errosFatais ?? pick(md, 'alertas', 'alerts', 'warnings')),
  }
}

export function adaptSPIN(ar: any, patientName?: string) {
  const a = ar ?? {}

  // Em saved_analyses (tipo briefing_spin), resumoExecutivo é um OBJETO aninhado:
  //   { influente, motivacao, nomeIdade, buscarDesejos, errosObjecoes,
  //     linhaExpressao, palavrasGatilho, resumoExecutivo, objetivoConsulta }
  const rawResumo = pick(a, 'resumoExecutivo', 'resumo_executivo', 'executiveSummary', 'summary')
  const resumoIsObject = typeof rawResumo === 'object' && rawResumo !== null && !Array.isArray(rawResumo)
  const reObj = resumoIsObject ? rawResumo : {}

  const resumoStr = resumoIsObject
    ? toStringSafe(reObj.resumoExecutivo ?? reObj.summary ?? reObj.overview)
    : toStringSafe(rawResumo)

  // Dor principal = linhaExpressao (sintomas) ou campos diretos
  const dorPrincipal = toStringSafe(
    pick(a, 'dorPrincipal', 'dor_principal', 'mainPain')
      ?? reObj.linhaExpressao
      ?? reObj.dorPrincipal
  ) || '—'

  // Desejo / sonho = buscarDesejos ou motivacao
  const desejoSonho = toStringSafe(
    pick(a, 'desejoSonho', 'desejo_sonho', 'dreamDesire')
      ?? reObj.buscarDesejos
      ?? reObj.motivacao
  ) || '—'

  // Medos: estrutura real é { medos: { medosIdentificados: [...], perfilIdentificado, estrategiaAbordagem } }
  const rawMedos = pick(a, 'medos', 'fears')
  let medosList: any[] = []
  if (Array.isArray(rawMedos)) {
    medosList = rawMedos
  } else if (rawMedos && typeof rawMedos === 'object') {
    // Estrutura conhecida do banco
    medosList = asArray(rawMedos.medosIdentificados ?? rawMedos.fears ?? [])
  }

  const medos = medosList.map((m: any) =>
    typeof m === 'string'
      ? { medo: m, intensidade: 'média' }
      : {
          medo: toStringSafe(m.medo ?? m.fear ?? m.descricao ?? m.description),
          intensidade: toStringSafe(m.intensidade ?? m.intensity) || 'média',
        }
  )

  // Perfil comportamental — pode estar em vários lugares
  const perfilStr = toStringSafe(
    pick(a, 'perfilComportamental', 'perfil_comportamental', 'behavioralProfile')
      ?? (rawMedos && typeof rawMedos === 'object' ? rawMedos.perfilIdentificado : null)
      ?? reObj.influente
  ) || '—'

  // Fases: estrutura real é { fases: [{ etapas: [...], numero, titulo, duracaoTotal }] }
  // Cada FASE tem várias ETAPAS. Vamos achatar pra renderizar bem.
  const fasesRaw = asArray(pick(a, 'fases', 'phases'))
  const fases = fasesRaw.map((f: any) => {
    const etapas = asArray(f.etapas ?? f.steps)

    // Insights = junção de objetivos + dicas das etapas
    const insights: string[] = []
    etapas.forEach((e: any) => {
      if (e.objetivo) insights.push(`${toStringSafe(e.titulo) || 'Etapa'}: ${toStringSafe(e.objetivo)}`)
      else if (e.dicaImportante) insights.push(toStringSafe(e.dicaImportante))
    })

    // Falas = script de cada etapa como fala do médico
    const falas = etapas
      .filter((e: any) => e.scriptExato || e.script)
      .map((e: any) => ({
        quem: 'médico' as const,
        texto: toStringSafe(e.scriptExato ?? e.script),
      }))

    // Recomendação = junta tomDeVoz + dicaImportante das etapas, separadas
    const recomendacaoParts = etapas
      .map((e: any) => {
        const tom = toStringSafe(e.tomDeVoz)
        const dica = toStringSafe(e.dicaImportante)
        return [tom && `Tom: ${tom}`, dica].filter(Boolean).join(' — ')
      })
      .filter(Boolean)

    // Tenta inferir um score (0 se não houver)
    const score = Number(f.score ?? 0)

    return {
      nome: toStringSafe(f.titulo ?? f.nome ?? f.name) || 'Situação',
      score,
      insights: insights.length > 0 ? insights : asArrayOfStrings(f.insights ?? f.notas),
      falas: falas.length > 0
        ? falas
        : asArray(f.falas ?? f.transcript ?? f.quotes).map((fa: any) => ({
            quem: (toStringSafe(fa.quem ?? fa.speaker) || 'paciente') as 'paciente' | 'médico',
            texto: toStringSafe(fa.texto ?? fa.text),
          })),
      recomendacao: recomendacaoParts.length > 0
        ? recomendacaoParts.join('\n\n')
        : toStringSafe(f.recomendacao ?? f.recommendation),
    }
  })

  return {
    scoreGeral: Number(pick(a, 'scoreGeral', 'score_geral', 'overallScore') ?? 0),
    estagioAtual: toStringSafe(pick(a, 'estagioAtual', 'estagio_atual', 'currentStage')) || 'Situação',
    urgencia: toStringSafe(pick(a, 'urgencia', 'urgency')) || 'Média',
    resumoExecutivo: resumoStr || (patientName ? `Briefing SPIN de ${patientName}` : 'Briefing SPIN'),
    dorPrincipal,
    desejoSonho,
    medos,
    perfilComportamental: perfilStr,
    fases,
  }
}

export function adaptPerformance(fa: any, patientName?: string, override?: { resultado?: string; scoreMedio?: number; perfilDISC?: string | null }) {
  const a = fa ?? {}

  // dominioPerda pode vir como objeto {momento, causa, impacto} OU outras estruturas
  const rawDominio = pick(a, 'dominioPerda', 'dominio_perda', 'lossDomain', 'dominoDaPerda')
  const dominioPerda = rawDominio && typeof rawDominio === 'object'
    ? {
        momento: toStringSafe(rawDominio.momento ?? rawDominio.moment ?? rawDominio.quando),
        causa: toStringSafe(rawDominio.causa ?? rawDominio.cause ?? rawDominio.descricao),
        impacto: toStringSafe(rawDominio.impacto ?? rawDominio.impact ?? rawDominio.consequencia),
      }
    : null

  return {
    resultado: toStringSafe(override?.resultado ?? pick(a, 'resultado', 'outcome')) || 'Em Negociação',
    scoreMedio: Number(override?.scoreMedio ?? pick(a, 'scoreMedio', 'score_medio', 'averageScore') ?? 0),
    ticketValor: Number(pick(a, 'ticketValor', 'ticket_valor', 'ticket') ?? 0),
    perfilDISC: toStringSafe(override?.perfilDISC ?? pick(a, 'perfilDISC', 'perfil_disc', 'discProfile')) || '—',
    resumoExecutivo: toStringSafe(pick(a, 'resumoExecutivo', 'resumo_executivo', 'executiveSummary'))
      || (patientName ? `Análise de performance de ${patientName}` : 'Análise de performance'),
    pontosFortes: asArrayOfStrings(pick(a, 'pontosFortes', 'pontos_fortes', 'strengths')),
    pontosMelhorar: asArrayOfStrings(pick(a, 'pontosMelhorar', 'pontos_melhorar', 'pointsToImprove', 'improvements')),
    dominioPerda,
    fases: asArray(pick(a, 'fases', 'phases', 'stages')).map((f: any) => ({
      nome: toStringSafe(f.nome ?? f.name ?? f.stage),
      score: Number(f.score ?? 0),
      duracaoSegundos: Number(f.duracaoSegundos ?? f.duracao_segundos ?? f.durationSeconds ?? 0),
      pontosBons: asArrayOfStrings(f.pontosBons ?? f.goodPoints ?? f.strengths),
      pontosFracos: asArrayOfStrings(f.pontosFracos ?? f.weakPoints ?? f.weaknesses),
    })),
    scriptCorrection: asArray(pick(a, 'scriptCorrection', 'correcaoScript', 'correcao_script')).map((s: any) =>
      typeof s === 'string'
        ? { trecho: s, sugestao: '' }
        : {
            trecho: toStringSafe(s.trecho ?? s.original ?? s.text),
            sugestao: toStringSafe(s.sugestao ?? s.suggestion ?? s.correcao),
          }
    ),
  }
}

export function adaptProtocol(ad: any, patientName?: string) {
  const a = ad ?? {}

  // Splita string longa em array por quebras de linha / bullets
  const splitText = (v: any): string[] => {
    if (!v) return []
    if (Array.isArray(v)) return v.filter(Boolean).map(String)
    const s = String(v).trim()
    if (!s) return []
    // Quebra por \n, • ou - no início de linha
    const parts = s.split(/\n+|(?:^|\s)[•\-]\s+/).map(p => p.trim()).filter(Boolean)
    return parts.length > 0 ? parts : [s]
  }

  // Normaliza status (aceita 'finalizado' → 'concluído')
  const rawStatus = String(pick(a, 'status') ?? 'ativo').toLowerCase()
  const status =
    rawStatus === 'finalizado' || rawStatus === 'concluido' || rawStatus === 'concluído'
      ? 'concluído'
      : rawStatus === 'pausado' ? 'pausado' : 'ativo'

  // Medicações: produtosRecomendados (string[] ou objects)
  const medicacoes = asArray(pick(a, 'produtosRecomendados', 'medicacoes', 'medications')).map((m: any) =>
    typeof m === 'string'
      ? { nome: m, posologia: '—', duracao: '—' }
      : { nome: m.nome ?? m.name ?? '', posologia: m.posologia ?? m.dosage ?? '—', duracao: m.duracao ?? m.duration ?? '—' }
  )

  // Cuidados: orientacoesProcedimento (string ou array) + procedimentosPlanejados como bônus
  const cuidados = [
    ...splitText(pick(a, 'orientacoesProcedimento', 'cuidados', 'care')),
    ...asArray(pick(a, 'procedimentosPlanejados')).map((p: any) =>
      typeof p === 'string' ? `Procedimento: ${p}` : `Procedimento: ${p?.nome ?? p?.name ?? '—'}`
    ),
  ]

  // Restrições: condicoesEspeciais (geralmente string)
  const restricoes = splitText(pick(a, 'condicoesEspeciais', 'restricoes', 'restrictions'))

  // Retornos: proximoRetorno (string com dias) ou retornos array
  const retornos: { quando: string; objetivo: string }[] = []
  const proximo = pick(a, 'proximoRetorno', 'nextReturn')
  if (proximo) {
    const dias = String(proximo).match(/\d+/)?.[0]
    if (dias) {
      const d = new Date()
      d.setDate(d.getDate() + parseInt(dias, 10))
      retornos.push({ quando: d.toISOString().slice(0, 10), objetivo: `Retorno em ${dias} dias` })
    } else {
      retornos.push({ quando: String(proximo), objetivo: 'Próximo retorno' })
    }
  }
  asArray(pick(a, 'retornos', 'returnVisits', 'followUps')).forEach((r: any) => {
    retornos.push(
      typeof r === 'string'
        ? { quando: r, objetivo: '' }
        : { quando: r.quando ?? r.when ?? r.date ?? '', objetivo: r.objetivo ?? r.objective ?? r.goal ?? '' }
    )
  })

  // Observações: junta observacoesClinicas + anotacoes + resumoParaSecretaria
  const observacoes = [
    pick(a, 'observacoesClinicas', 'observacoesMedico', 'observacoes_medico', 'doctorNotes', 'observacoes'),
    pick(a, 'anotacoes'),
    pick(a, 'resumoParaSecretaria') ? `Resumo: ${pick(a, 'resumoParaSecretaria')}` : null,
  ].filter(Boolean).join('\n\n')

  // Valor total (se houver) entra como linha extra na duração
  const valorTotal = pick(a, 'valorTotal', 'valor_total')
  const duracaoBase = pick(a, 'duracaoEstimada', 'duracao_estimada', 'estimatedDuration')
  const duracao = duracaoBase
    ?? (valorTotal ? `Valor estimado: ${valorTotal}` : '—')

  return {
    procedimento: pick(a, 'protocoloRecomendado', 'procedimento', 'procedure', 'titulo')
      ?? (patientName ? `Protocolo de ${patientName}` : 'Protocolo'),
    dataInicio: pick(a, 'dataConsulta', 'dataInicio', 'data_inicio', 'startDate')
      ?? new Date().toISOString().slice(0, 10),
    duracaoEstimada: duracao,
    status,
    medicacoes,
    cuidados,
    restricoes,
    retornos,
    sinaisAlerta: asArray(pick(a, 'sinaisAlerta', 'sinais_alerta', 'warningSigns', 'redFlags')),
    observacoesMedico: observacoes,
  }
}

export function adaptSecretary(ad: any, _patientName?: string) {
  const a = ad ?? {}
  return {
    origemContato: toStringSafe(pick(a, 'origemContato', 'origem_contato', 'contactSource')) || '—',
    motivoConsulta: toStringSafe(pick(a, 'motivoConsulta', 'motivo_consulta', 'consultationReason', 'queixaPrincipal')) || '—',
    expectativas: asArrayOfStrings(pick(a, 'expectativas', 'expectations', 'desejoSonho')),
    objecoesPrevistas: asArrayOfStrings(pick(a, 'objecoesPrevistas', 'objecoes_previstas', 'predictedObjections', 'objecoes')),
    perfilFinanceiro: toStringSafe(pick(a, 'perfilFinanceiro', 'perfil_financeiro', 'financialProfile')) || 'Moderado',
    npsAnterior: pick(a, 'npsAnterior', 'nps_anterior', 'previousNPS'),
    indicacoes: pick(a, 'indicacoes', 'referrals'),
    observacoes: toStringSafe(pick(a, 'observacoes', 'notes', 'resumoExecutivo', 'estrategiaFechamento')),
    pontosAtencao: asArrayOfStrings(pick(a, 'pontosAtencao', 'pontos_atencao', 'attentionPoints', 'alertas', 'dicasFinais')),
  }
}

// UUID v5 determinístico do nome — pra patient_imports_log ter source_id estável
async function deterministicUuid(input: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(input)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  // Monta no formato UUID 8-4-4-4-12
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}
