// Relacionamento — tipos compartilhados

export type DateType = 'birthday' | 'return' | 'procedure_anniversary' | 'custom'

export type Urgency = 'overdue' | 'today' | 'soon' | 'upcoming' | 'far'

export type PatientStatus = 'active' | 'archived'

export interface ImportantDate {
  id: string
  type: DateType
  label: string
  date: string                // ISO 'YYYY-MM-DD'
  recurring: boolean          // anual
  alertDaysBefore: number     // 1 | 3 | 7 | 14 | 30
  procedureRelated?: string
  notes?: string
}

export interface Patient {
  id: string
  name: string
  avatar?: string
  phone?: string
  email?: string
  birthday?: string           // ISO 'YYYY-MM-DD'
  notes?: string
  createdAt: string           // ISO timestamp
  importantDates: ImportantDate[]
  status: PatientStatus
  funnelId?: string           // FK → funnels.id; undefined = sem origem informada
}

export interface AlertItem {
  patient: Patient
  date: ImportantDate
  daysUntil: number           // negativo se vencido
  nextOccurrence: Date
  urgency: Urgency
}
