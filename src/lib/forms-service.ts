import { supabase } from './supabase'
import type { Form, FormQuestion, FormBranding, FormResponse } from './types'

// ============================================================================
// Serviço de Formulários Públicos (tipo Typeform) → Briefing
// Lado autenticado: fala direto com o Supabase via RLS (auth.uid() = user_id).
// O canal público (paciente sem login) passa pelas Edge Functions, não por aqui.
// ============================================================================

const SLUG_RESERVED = new Set([
  'login', 'admin', 'api', 'f', 'app', 'dashboard', 'config', 'configuracoes',
  'pacientes', 'briefings', 'gravacoes', 'analises', 'financeiro', 'public',
])

/** Normaliza um texto para um slug válido (a-z, 0-9, hífen). */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove acentos (diacríticos combinantes)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** Valida o formato do slug (sem checar disponibilidade no banco). */
export function isValidSlug(slug: string): boolean {
  if (!slug || slug.length < 3 || slug.length > 60) return false
  if (SLUG_RESERVED.has(slug)) return false
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
}

/** Verifica se o slug está livre (true = disponível). Ignora o próprio form ao editar. */
export async function isSlugAvailable(slug: string, ignoreFormId?: string): Promise<boolean> {
  if (!isValidSlug(slug)) return false
  let query = supabase.from('forms').select('id').ilike('slug', slug)
  if (ignoreFormId) query = query.neq('id', ignoreFormId)
  const { data, error } = await query.limit(1)
  if (error) {
    console.warn('[forms-service] isSlugAvailable erro:', error.message)
    return false
  }
  return (data || []).length === 0
}

/** Lista os formulários do médico. */
export async function listForms(userId: string): Promise<Form[]> {
  const { data, error } = await supabase
    .from('forms')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data as Form[]) || []
}

/** Busca um formulário pelo ID (RLS garante que é do próprio médico). */
export async function getForm(formId: string): Promise<Form | null> {
  const { data, error } = await supabase.from('forms').select('*').eq('id', formId).single()
  if (error) {
    if (error.code === 'PGRST116') return null
    throw error
  }
  return data as Form
}

export interface FormInput {
  slug: string
  title: string
  description?: string | null
  branding: FormBranding
  schema: FormQuestion[]
  is_published: boolean
}

/** Cria um novo formulário para o médico. */
export async function createForm(userId: string, input: FormInput): Promise<Form> {
  const payload = { user_id: userId, ...input }
  const { data, error } = await supabase
    .from('forms')
    .insert(payload as never)
    .select('*')
    .single()
  if (error) throw error
  return data as Form
}

/** Atualiza um formulário existente. */
export async function updateForm(formId: string, input: Partial<FormInput>): Promise<Form> {
  const { data, error } = await supabase
    .from('forms')
    .update(input as never)
    .eq('id', formId)
    .select('*')
    .single()
  if (error) throw error
  return data as Form
}

/** Remove um formulário (cascateia as respostas). */
export async function deleteForm(formId: string): Promise<void> {
  const { error } = await supabase.from('forms').delete().eq('id', formId)
  if (error) throw error
}

/** Conta respostas por formulário (mapa formId → total). */
export async function countResponsesByForm(userId: string): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from('form_responses')
    .select('form_id')
    .eq('user_id', userId)
  if (error) {
    console.warn('[forms-service] countResponsesByForm erro:', error.message)
    return {}
  }
  const counts: Record<string, number> = {}
  for (const row of (data as { form_id: string }[]) || []) {
    counts[row.form_id] = (counts[row.form_id] || 0) + 1
  }
  return counts
}

/** Lista as respostas de um formulário. */
export async function listResponses(formId: string): Promise<FormResponse[]> {
  const { data, error } = await supabase
    .from('form_responses')
    .select('*')
    .eq('form_id', formId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data as FormResponse[]) || []
}

/** Remove uma resposta (ex.: limpar spam). */
export async function deleteResponse(responseId: string): Promise<void> {
  const { error } = await supabase.from('form_responses').delete().eq('id', responseId)
  if (error) throw error
}

/** URL pública do formulário (para o botão "Copiar link"). */
export function publicFormUrl(slug: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  return `${origin}/f/${slug}`
}

// ============================================================================
// Integração com o MAPEAMENTO DE PERFIL
// As respostas dos formulários não são tratadas dentro da aba Formulários:
// elas aparecem em "Mapeamento de Perfil", onde o médico gera a análise (DISC).
// ============================================================================

/** Resposta de formulário já com os dados do formulário de origem embutidos. */
export interface FormResponseWithForm extends FormResponse {
  form: { title: string; slug: string; schema: FormQuestion[] } | null
}

/** Lista TODAS as respostas recebidas pelo médico (de todos os seus formulários). */
export async function listAllResponses(userId: string): Promise<FormResponseWithForm[]> {
  const { data, error } = await supabase
    .from('form_responses')
    .select('*, form:forms(title, slug, schema)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data as FormResponseWithForm[]) || []
}

/** Converte as respostas (answers + schema) em texto legível para a IA de perfil. */
export function answersToText(
  form: { title?: string; schema: FormQuestion[] } | null,
  response: FormResponse
): string {
  const schema = form?.schema || []
  const lines: string[] = []
  if (form?.title) lines.push(`Formulário: ${form.title}`, '')
  for (const q of schema) {
    const a = response.answers?.[q.id]
    if (a == null || a === '' || (Array.isArray(a) && a.length === 0)) continue
    lines.push(`${q.label}: ${Array.isArray(a) ? a.join(', ') : a}`)
  }
  return lines.join('\n')
}

/** Extrai nome e idade do paciente a partir das respostas (via mapsTo). */
export function extractPatientInfo(
  form: { schema: FormQuestion[] } | null,
  response: FormResponse
): { name: string; age: number; ageKnown: boolean } {
  const schema = form?.schema || []
  let name = response.patient_name || ''
  let age = 0
  for (const q of schema) {
    const a = response.answers?.[q.id]
    if (q.mapsTo === 'patientName' && typeof a === 'string' && a.trim()) name = a.trim()
    if (q.mapsTo === 'patientAge') {
      const n = parseInt(String(a), 10)
      if (!Number.isNaN(n)) age = n
    }
  }
  return { name: name || 'Paciente', age: age > 0 ? age : 30, ageKnown: age > 0 }
}

/** Marca uma resposta como já transformada em mapeamento de perfil. */
export async function markResponseMapped(
  responseId: string,
  mappingId: string,
  currentMeta: Record<string, unknown> | null | undefined
): Promise<void> {
  const meta = { ...(currentMeta || {}), mappingId, mappedAt: new Date().toISOString() }
  const { error } = await supabase.from('form_responses').update({ meta } as never).eq('id', responseId)
  if (error) throw error
}

/** Extrai telefone, e-mail e queixa principal das respostas (para o CRM). */
export function extractCrmFields(
  form: { schema: FormQuestion[] } | null,
  response: FormResponse
): { phone: string | null; email: string | null; mainComplaint: string | null } {
  const schema = form?.schema || []
  let phone: string | null = null
  let email: string | null = null
  let mainComplaint: string | null = null
  for (const q of schema) {
    const a = response.answers?.[q.id]
    const val = a == null ? null : Array.isArray(a) ? a.join(', ') : String(a)
    if (!val) continue
    if (q.type === 'phone' && !phone) phone = val
    if (q.type === 'email' && !email) email = val
    if (q.mapsTo === 'mainComplaint' && !mainComplaint) mainComplaint = val
  }
  return { phone, email, mainComplaint }
}

/**
 * Cria (ou atualiza) o paciente no CRM a partir de um mapeamento de formulário.
 * Dedup leve: se já existe paciente do mesmo médico com o mesmo e-mail ou
 * telefone, atualiza o perfil/queixa em vez de duplicar.
 */
export async function upsertPatientFromMapping(
  userId: string,
  p: {
    name: string
    age: number
    phone: string | null
    email: string | null
    mainComplaint: string | null
    behavioralProfile: string | null
    sourceTitle: string
  }
): Promise<{ id: string; created: boolean }> {
  let existingId: string | null = null
  if (p.email) {
    const { data } = await supabase
      .from('patients').select('id').eq('user_id', userId).eq('email', p.email).limit(1).maybeSingle()
    existingId = (data as { id: string } | null)?.id ?? null
  }
  if (!existingId && p.phone) {
    const { data } = await supabase
      .from('patients').select('id').eq('user_id', userId).eq('phone', p.phone).limit(1).maybeSingle()
    existingId = (data as { id: string } | null)?.id ?? null
  }

  if (existingId) {
    const patch: Record<string, unknown> = {}
    if (p.behavioralProfile) patch.behavioral_profile = p.behavioralProfile
    if (p.mainComplaint) patch.main_complaint = p.mainComplaint
    if (Object.keys(patch).length) {
      const { error } = await supabase.from('patients').update(patch as never).eq('id', existingId)
      if (error) throw error
    }
    return { id: existingId, created: false }
  }

  const { data, error } = await supabase
    .from('patients')
    .insert({
      user_id: userId,
      name: p.name,
      age: p.age > 0 ? p.age : null,
      phone: p.phone,
      email: p.email,
      main_complaint: p.mainComplaint,
      behavioral_profile: p.behavioralProfile,
      notes: `Importado automaticamente do formulário: ${p.sourceTitle}`,
    } as never)
    .select('id')
    .single()
  if (error) throw error
  return { id: (data as { id: string }).id, created: true }
}
