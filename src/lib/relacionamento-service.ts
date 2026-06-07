// Relacionamento — service de persistência via Supabase
// Substitui o antigo storage.ts (localStorage). API similar mas async.

import { supabase } from './supabase'
import type {
  Patient,
  ImportantDate,
  DateType,
  PatientStatus,
} from '../components/relacionamento/types'

// ============================================================================
// Type mapping (DB row ↔ Patient/ImportantDate)
// ============================================================================

interface PatientRow {
  id: string
  user_id: string
  name: string
  avatar_url: string | null
  phone: string | null
  email: string | null
  birthday: string | null
  notes: string | null
  status: PatientStatus
  funnel_id: string | null
  created_at: string
  updated_at: string
}

interface ImportantDateRow {
  id: string
  patient_id: string
  user_id: string
  type: DateType
  label: string
  date: string
  recurring: boolean
  alert_days_before: number
  procedure_related: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

function rowToPatient(row: PatientRow, dates: ImportantDateRow[]): Patient {
  return {
    id: row.id,
    name: row.name,
    avatar: row.avatar_url || undefined,
    phone: row.phone || undefined,
    email: row.email || undefined,
    birthday: row.birthday || undefined,
    notes: row.notes || undefined,
    status: row.status,
    funnelId: row.funnel_id || undefined,
    createdAt: row.created_at,
    importantDates: dates.map(rowToImportantDate),
  }
}

function rowToImportantDate(row: ImportantDateRow): ImportantDate {
  return {
    id: row.id,
    type: row.type,
    label: row.label,
    date: row.date,
    recurring: row.recurring,
    alertDaysBefore: row.alert_days_before,
    procedureRelated: row.procedure_related || undefined,
    notes: row.notes || undefined,
  }
}

// ============================================================================
// API pública
// ============================================================================

/**
 * Carrega todos os pacientes do usuário (com suas datas importantes).
 * Retorna ordenado por created_at descendente.
 */
export async function loadPatients(userId: string): Promise<Patient[]> {
  // Buscar pacientes
  const { data: patientsData, error: pErr } = await supabase
    .from('relacionamento_patients')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (pErr) {
    console.error('[Relacionamento] Erro ao carregar pacientes:', pErr)
    throw new Error(pErr.message)
  }
  if (!patientsData || patientsData.length === 0) return []

  const patientsRows = patientsData as unknown as PatientRow[]
  const patientIds = patientsRows.map((p) => p.id)

  // Buscar todas as datas dos pacientes carregados
  const { data: datesData, error: dErr } = await supabase
    .from('relacionamento_important_dates')
    .select('*')
    .in('patient_id', patientIds)

  if (dErr) {
    console.error('[Relacionamento] Erro ao carregar datas:', dErr)
    throw new Error(dErr.message)
  }

  const datesRows = (datesData as unknown as ImportantDateRow[]) || []

  // Agrupar datas por patient_id
  const datesByPatient = new Map<string, ImportantDateRow[]>()
  for (const d of datesRows) {
    const arr = datesByPatient.get(d.patient_id) || []
    arr.push(d)
    datesByPatient.set(d.patient_id, arr)
  }

  return patientsRows.map((p) => rowToPatient(p, datesByPatient.get(p.id) || []))
}

/**
 * Cria ou atualiza paciente + todas as suas datas.
 * Estratégia: upsert do paciente, delete-then-insert das datas
 * (mais simples que diff e mantém consistência).
 */
export async function savePatient(patient: Patient, userId: string): Promise<Patient> {
  // 1) Upsert paciente
  const { error: pErr } = await supabase
    .from('relacionamento_patients')
    .upsert(
      {
        id: patient.id,
        user_id: userId,
        name: patient.name,
        avatar_url: patient.avatar || null,
        phone: patient.phone || null,
        email: patient.email || null,
        birthday: patient.birthday || null,
        notes: patient.notes || null,
        status: patient.status,
        funnel_id: patient.funnelId || null,
      } as any,
      { onConflict: 'id' }
    )

  if (pErr) {
    console.error('[Relacionamento] Erro ao salvar paciente:', pErr)
    throw new Error(pErr.message)
  }

  // 2) Apagar datas atuais e reinserir (evita lógica de diff)
  const { error: delErr } = await supabase
    .from('relacionamento_important_dates')
    .delete()
    .eq('patient_id', patient.id)

  if (delErr) {
    console.error('[Relacionamento] Erro ao limpar datas:', delErr)
    throw new Error(delErr.message)
  }

  // 3) Inserir as datas atuais
  if (patient.importantDates.length > 0) {
    const datesToInsert = patient.importantDates.map((d) => ({
      id: d.id,
      patient_id: patient.id,
      user_id: userId,
      type: d.type,
      label: d.label,
      date: d.date,
      recurring: d.recurring,
      alert_days_before: d.alertDaysBefore,
      procedure_related: d.procedureRelated || null,
      notes: d.notes || null,
    }))

    const { error: insErr } = await supabase
      .from('relacionamento_important_dates')
      .insert(datesToInsert as any)

    if (insErr) {
      console.error('[Relacionamento] Erro ao inserir datas:', insErr)
      throw new Error(insErr.message)
    }
  }

  return patient
}

/**
 * Deleta paciente. CASCADE remove suas datas e dismissed_alerts.
 */
export async function deletePatient(patientId: string): Promise<void> {
  const { error } = await supabase
    .from('relacionamento_patients')
    .delete()
    .eq('id', patientId)

  if (error) {
    console.error('[Relacionamento] Erro ao excluir paciente:', error)
    throw new Error(error.message)
  }
}

/**
 * Apaga TODOS os pacientes do usuário (botão "Limpar tudo").
 */
export async function clearAllPatients(userId: string): Promise<void> {
  const { error } = await supabase
    .from('relacionamento_patients')
    .delete()
    .eq('user_id', userId)

  if (error) {
    console.error('[Relacionamento] Erro ao limpar pacientes:', error)
    throw new Error(error.message)
  }
}

/**
 * Atualiza apenas o status (active/archived) — operação leve sem mexer nas datas.
 */
export async function updatePatientStatus(
  patientId: string,
  status: PatientStatus
): Promise<void> {
  const { error } = await supabase
    .from('relacionamento_patients')
    // @ts-expect-error - Supabase type inference (status é text)
    .update({ status })
    .eq('id', patientId)

  if (error) {
    console.error('[Relacionamento] Erro ao atualizar status:', error)
    throw new Error(error.message)
  }
}

// ============================================================================
// Dismissed alerts
// ============================================================================

/**
 * Marca um alerta como cumprido (suporta recurring via occurrence_date).
 */
export async function dismissAlert(
  userId: string,
  patientId: string,
  dateId: string,
  occurrenceDate: string
): Promise<void> {
  const { error } = await supabase
    .from('relacionamento_dismissed_alerts')
    .insert({
      user_id: userId,
      patient_id: patientId,
      date_id: dateId,
      occurrence_date: occurrenceDate,
    } as any)

  // 23505 = unique violation (já dismissado) — ignora silenciosamente
  if (error && (error as any).code !== '23505') {
    console.error('[Relacionamento] Erro ao marcar como cumprido:', error)
    throw new Error(error.message)
  }
}

/**
 * Carrega dismissed alerts do usuário como Set("dateId|occurrenceDate").
 */
export async function loadDismissedAlerts(userId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('relacionamento_dismissed_alerts')
    .select('date_id, occurrence_date')
    .eq('user_id', userId)

  if (error) {
    console.error('[Relacionamento] Erro ao carregar dismissed:', error)
    return new Set()
  }

  const rows = (data as unknown as { date_id: string; occurrence_date: string }[]) || []
  return new Set(rows.map((r) => `${r.date_id}|${r.occurrence_date}`))
}

/**
 * Insere lista de pacientes de uma vez (usado pelo botão "Carregar demo").
 */
export async function bulkInsertPatients(
  patients: Patient[],
  userId: string
): Promise<void> {
  if (patients.length === 0) return

  // 1) Inserir todos os pacientes
  const patientsRows = patients.map((p) => ({
    id: p.id,
    user_id: userId,
    name: p.name,
    avatar_url: p.avatar || null,
    phone: p.phone || null,
    email: p.email || null,
    birthday: p.birthday || null,
    notes: p.notes || null,
    status: p.status,
    funnel_id: p.funnelId || null,
  }))

  const { error: pErr } = await supabase
    .from('relacionamento_patients')
    .insert(patientsRows as any)

  if (pErr) {
    console.error('[Relacionamento] Erro no bulk insert pacientes:', pErr)
    throw new Error(pErr.message)
  }

  // 2) Inserir todas as datas
  const allDates = patients.flatMap((p) =>
    p.importantDates.map((d) => ({
      id: d.id,
      patient_id: p.id,
      user_id: userId,
      type: d.type,
      label: d.label,
      date: d.date,
      recurring: d.recurring,
      alert_days_before: d.alertDaysBefore,
      procedure_related: d.procedureRelated || null,
      notes: d.notes || null,
    }))
  )

  if (allDates.length > 0) {
    const { error: dErr } = await supabase
      .from('relacionamento_important_dates')
      .insert(allDates as any)

    if (dErr) {
      console.error('[Relacionamento] Erro no bulk insert datas:', dErr)
      throw new Error(dErr.message)
    }
  }
}
