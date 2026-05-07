// Relacionamento — utilities

import { Cake, RotateCw, Award, Pin } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ImportantDate, Patient, Urgency, AlertItem, DateType } from './types'

const DAY_MS = 24 * 60 * 60 * 1000

export function startOfDay(d: Date): Date {
  const r = new Date(d)
  r.setHours(0, 0, 0, 0)
  return r
}

export function parseISODate(iso: string): Date {
  // ISO 'YYYY-MM-DD' parsed em local time (não UTC)
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function toISODate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Calcula a próxima ocorrência considerando recorrência anual.
 * Para datas não-recorrentes, retorna a data original (mesmo se vencida).
 */
export function computeNextOccurrence(date: ImportantDate, today = new Date()): Date {
  const original = parseISODate(date.date)
  const now = startOfDay(today)

  if (!date.recurring) {
    return original
  }

  // Recorrente anual: pega o aniversário do ano atual
  let next = new Date(now.getFullYear(), original.getMonth(), original.getDate())
  if (next < now) {
    // já passou esse ano — vai para o ano que vem
    next = new Date(now.getFullYear() + 1, original.getMonth(), original.getDate())
  }
  return next
}

export function differenceInDays(a: Date, b: Date): number {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / DAY_MS)
}

export function getUrgency(date: ImportantDate, today = new Date()): Urgency {
  const next = computeNextOccurrence(date, today)
  const days = differenceInDays(next, today)

  if (days < 0) return 'overdue'
  if (days === 0) return 'today'
  if (days <= date.alertDaysBefore) return 'soon'
  if (days <= 30) return 'upcoming'
  return 'far'
}

export function getDaysUntil(date: ImportantDate, today = new Date()): number {
  const next = computeNextOccurrence(date, today)
  return differenceInDays(next, today)
}

export interface UrgencyVisual {
  fg: string
  bg: string
  border: string
  label: string
}

export const URGENCY_VISUAL: Record<Urgency, UrgencyVisual> = {
  overdue:  { fg: '#DC2626', bg: '#FEE2E2', border: '#EF4444', label: 'Vencido' },
  today:    { fg: '#BE185D', bg: '#FCE7F3', border: '#EC4899', label: 'Hoje' },
  soon:     { fg: '#D97706', bg: '#FEF3C7', border: '#F59E0B', label: 'Próximo' },
  upcoming: { fg: '#0D8FAD', bg: '#E0F7FB', border: '#1AB4D7', label: 'Em breve' },
  far:      { fg: '#6B7A7D', bg: '#F0F8FA', border: '#E0F7FB', label: 'Distante' },
}

export const DATE_TYPE_META: Record<DateType, { label: string; icon: LucideIcon; defaultLabel: string }> = {
  birthday:               { label: 'Aniversário', icon: Cake, defaultLabel: 'Aniversário' },
  return:                 { label: 'Retorno', icon: RotateCw, defaultLabel: 'Próximo retorno' },
  procedure_anniversary:  { label: 'Aniversário de procedimento', icon: Award, defaultLabel: 'Aniversário do procedimento' },
  custom:                 { label: 'Personalizada', icon: Pin, defaultLabel: 'Data importante' },
}

/**
 * Lista todas as datas próximas (ordenadas por urgência) considerando todos os pacientes ativos.
 */
export function buildAlertList(patients: Patient[], today = new Date()): AlertItem[] {
  const items: AlertItem[] = []

  for (const patient of patients) {
    if (patient.status !== 'active') continue

    // Inclui aniversário do paciente se houver
    if (patient.birthday) {
      const birthdayItem: ImportantDate = {
        id: `${patient.id}-birthday`,
        type: 'birthday',
        label: 'Aniversário',
        date: patient.birthday,
        recurring: true,
        alertDaysBefore: 7,
      }
      const next = computeNextOccurrence(birthdayItem, today)
      const days = differenceInDays(next, today)
      items.push({
        patient,
        date: birthdayItem,
        daysUntil: days,
        nextOccurrence: next,
        urgency: getUrgency(birthdayItem, today),
      })
    }

    for (const d of patient.importantDates) {
      const next = computeNextOccurrence(d, today)
      const days = differenceInDays(next, today)
      items.push({
        patient,
        date: d,
        daysUntil: days,
        nextOccurrence: next,
        urgency: getUrgency(d, today),
      })
    }
  }

  // Ordenar: vencidos primeiro, depois proximidade
  const order: Urgency[] = ['overdue', 'today', 'soon', 'upcoming', 'far']
  return items.sort((a, b) => {
    const ua = order.indexOf(a.urgency)
    const ub = order.indexOf(b.urgency)
    if (ua !== ub) return ua - ub
    return Math.abs(a.daysUntil) - Math.abs(b.daysUntil)
  })
}

export function formatDayCount(days: number): string {
  if (days === 0) return 'hoje'
  if (days === 1) return 'amanhã'
  if (days === -1) return 'ontem'
  if (days > 0) return `em ${days} dias`
  return `há ${Math.abs(days)} dias`
}

export function formatDate(iso: string): string {
  const d = parseISODate(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function getInitials(name: string): string {
  return (
    name
      .split(' ')
      .map((p) => p.charAt(0))
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  )
}

export function calcAge(birthday?: string): number | null {
  if (!birthday) return null
  const bd = parseISODate(birthday)
  const now = new Date()
  let age = now.getFullYear() - bd.getFullYear()
  const m = now.getMonth() - bd.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < bd.getDate())) age--
  return age >= 0 && age < 150 ? age : null
}

/**
 * Gera UUID v4 compatível com colunas UUID do Postgres/Supabase.
 * Usa crypto.randomUUID() em browsers modernos (suportado em todos os
 * navegadores desde 2022). Fallback manual para contextos sem crypto.randomUUID.
 */
export function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback (RFC 4122 v4)
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function maskPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}
