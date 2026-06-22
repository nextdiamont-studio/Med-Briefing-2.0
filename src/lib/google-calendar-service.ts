// ============================================================================
// google-calendar-service — camada de acesso à integração com Google Calendar
// ----------------------------------------------------------------------------
// • getConnectionStatus(): lê a view segura `my_integration_status` (sem tokens).
// • buildGoogleAuthUrl(): monta a URL de consentimento OAuth (client_id público).
// • listEvents()/create/update/delete: proxy via Edge Function `google-calendar`.
//
// PREVIEW: enquanto o Google não estiver conectado (ou as Edge Functions/migrations
// ainda não estiverem aplicadas), as funções caem em DADOS DE EXEMPLO (demo) para
// a interface ser visualizável. Nada aqui aplica migration nem faz deploy.
// ============================================================================

import { startOfMonth, endOfMonth, addDays } from 'date-fns'
import { supabase } from './supabase'
import { toLocalISO, parseLocalDate } from './date-utils'

const SCOPE = 'https://www.googleapis.com/auth/calendar.events'

/** Template padrão da mensagem do fast link. Variáveis: {{nome}} {{data}} {{hora}}. */
export const DEFAULT_WHATSAPP_TEMPLATE =
  'Olá {{nome}}! Tudo bem? Aqui é da clínica, passando para confirmar nosso horário no dia {{data}}{{hora}}. Posso confirmar com você?'

export interface CalendarAttendee {
  email?: string
  displayName?: string
  responseStatus?: string
}

/** Evento já normalizado para a UI (independente do formato cru do Google). */
export interface CalendarEvent {
  id: string
  title: string
  dateISO: string // 'YYYY-MM-DD' no fuso local
  startISO: string | null // ISO completo quando tem horário
  time: string | null // 'HH:mm' (null = dia inteiro)
  description: string | null
  location: string | null
  attendees: CalendarAttendee[]
  /** Paciente vinculado (extendedProperties.private.patientId no Google). */
  patientId: string | null
  source: 'google' | 'demo'
}

export interface ConnectionStatus {
  connected: boolean
  accountEmail: string | null
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

interface RawGoogleEvent {
  id: string
  summary?: string
  description?: string
  location?: string
  start?: { dateTime?: string; date?: string }
  attendees?: Array<{ email?: string; displayName?: string; responseStatus?: string }>
  extendedProperties?: { private?: Record<string, string> }
}

function normalizeGoogleEvent(raw: RawGoogleEvent): CalendarEvent {
  const hasTime = !!raw.start?.dateTime
  const d = hasTime ? new Date(raw.start!.dateTime!) : parseLocalDate(raw.start?.date ?? toLocalISO(new Date()))
  return {
    id: raw.id,
    title: raw.summary?.trim() || '(sem título)',
    dateISO: toLocalISO(d),
    startISO: raw.start?.dateTime ?? null,
    time: hasTime ? hhmm(d) : null,
    description: raw.description ?? null,
    location: raw.location ?? null,
    attendees: (raw.attendees ?? []).map((a) => ({
      email: a.email,
      displayName: a.displayName,
      responseStatus: a.responseStatus,
    })),
    patientId: raw.extendedProperties?.private?.patientId ?? null,
    source: 'google',
  }
}

// ── Conexão ────────────────────────────────────────────────────────────────────

export async function getConnectionStatus(): Promise<ConnectionStatus> {
  try {
    const { data, error } = await supabase
      .from('my_integration_status')
      .select('account_email, status')
      .eq('provider', 'google')
      .maybeSingle()
    if (error) throw error
    const row = data as { account_email: string | null; status: string } | null
    return {
      connected: !!row && row.status === 'connected',
      accountEmail: row?.account_email ?? null,
    }
  } catch {
    // View ainda não existe (migration não aplicada) ou sem sessão → trata como desconectado.
    return { connected: false, accountEmail: null }
  }
}

/** Monta a URL de consentimento. `state` = access_token do Supabase (callback identifica o usuário). */
export async function buildGoogleAuthUrl(): Promise<string | null> {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  if (!clientId) return null
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) return null
  const redirectUri =
    (import.meta.env.VITE_GOOGLE_REDIRECT_URI as string | undefined) ??
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/google-oauth-callback`
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPE,
    state: token,
  })
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
}

export async function disconnectGoogle(): Promise<void> {
  await supabase.functions.invoke('google-disconnect', { body: {} })
}

// ── Eventos ────────────────────────────────────────────────────────────────────

/**
 * Lista eventos do mês âncora (com folga de 7 dias para cada lado).
 * Retorna { events, demo }. demo=true quando caiu no fallback de exemplo.
 */
export async function listEvents(monthAnchor: Date): Promise<{ events: CalendarEvent[]; demo: boolean }> {
  const timeMin = addDays(startOfMonth(monthAnchor), -7).toISOString()
  const timeMax = addDays(endOfMonth(monthAnchor), 7).toISOString()
  try {
    const { data, error } = await supabase.functions.invoke('google-calendar', {
      body: { action: 'list', timeMin, timeMax },
    })
    if (error) throw error
    if (!data || (data as { error?: string }).error) throw new Error('not_connected')
    const items = ((data as { items?: RawGoogleEvent[] }).items ?? []).map(normalizeGoogleEvent)
    return { events: items, demo: false }
  } catch {
    return { events: demoEvents(), demo: true }
  }
}

export interface EventInput {
  title: string
  date: string // YYYY-MM-DD
  time: string | null // HH:mm
  description?: string | null
  attendees?: string[]
  patientId?: string | null
}

export async function createEvent(input: EventInput): Promise<void> {
  const body = toGooglePayload('create', input)
  const { data, error } = await supabase.functions.invoke('google-calendar', { body })
  if (error || (data as { error?: string })?.error) throw new Error('create_failed')
}

export async function updateEvent(eventId: string, input: EventInput): Promise<void> {
  const body = { ...toGooglePayload('update', input), eventId }
  const { data, error } = await supabase.functions.invoke('google-calendar', { body })
  if (error || (data as { error?: string })?.error) throw new Error('update_failed')
}

export async function deleteEvent(eventId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('google-calendar', {
    body: { action: 'delete', eventId },
  })
  if (error || (data as { error?: string })?.error) throw new Error('delete_failed')
}

function toGooglePayload(action: 'create' | 'update', input: EventInput) {
  if (!input.time) {
    // Evento de dia inteiro
    return {
      action,
      title: input.title,
      allDay: true,
      date: input.date,
      description: input.description ?? null,
      attendees: input.attendees ?? [],
      patientId: input.patientId ?? null,
    }
  }
  const start = `${input.date}T${input.time}:00`
  // Duração padrão de 1h
  const [h, m] = input.time.split(':').map(Number)
  const endDate = new Date(`${input.date}T${input.time}:00`)
  endDate.setHours(h + 1, m)
  const end = `${input.date}T${hhmm(endDate)}:00`
  return {
    action,
    title: input.title,
    start,
    end,
    description: input.description ?? null,
    attendees: input.attendees ?? [],
    patientId: input.patientId ?? null,
  }
}

// ── Dados de exemplo (preview) ───────────────────────────────────────────────

function demoEvents(): CalendarEvent[] {
  const base = new Date()
  const at = (offsetDays: number, h: number, min = 0): { dateISO: string; startISO: string; time: string } => {
    const d = new Date(base)
    d.setDate(d.getDate() + offsetDays)
    d.setHours(h, min, 0, 0)
    return { dateISO: toLocalISO(d), startISO: d.toISOString(), time: hhmm(d) }
  }
  const e1 = at(0, 9, 30)
  const e2 = at(0, 14, 0)
  const e3 = at(1, 11, 0)
  const e4 = at(3, 16, 30)
  return [
    {
      id: 'demo-1',
      title: 'Consulta — Ana Martins',
      ...e1,
      description: 'Retorno pós-procedimento',
      location: 'Consultório 2',
      attendees: [{ email: 'ana.martins@email.com', displayName: 'Ana Martins' }],
      patientId: null,
      source: 'demo',
    },
    {
      id: 'demo-2',
      title: 'Avaliação — João Pereira',
      ...e2,
      description: 'Primeira avaliação (lead do Instagram)',
      location: null,
      attendees: [{ email: 'joao.pereira@email.com', displayName: 'João Pereira' }],
      patientId: null,
      source: 'demo',
    },
    {
      id: 'demo-3',
      title: 'Procedimento — Carla Souza',
      ...e3,
      description: null,
      location: 'Sala de procedimentos',
      attendees: [{ email: 'carla.souza@email.com', displayName: 'Carla Souza' }],
      patientId: null,
      source: 'demo',
    },
    {
      id: 'demo-4',
      title: 'Follow-up — Marcos Lima',
      ...e4,
      description: 'Confirmar interesse no protocolo',
      location: null,
      attendees: [{ email: 'marcos.lima@email.com', displayName: 'Marcos Lima' }],
      patientId: null,
      source: 'demo',
    },
  ]
}
