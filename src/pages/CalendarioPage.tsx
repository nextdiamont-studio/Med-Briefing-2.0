import { useEffect, useMemo, useRef, useState } from 'react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import {
  Calendar as CalendarIcon,
  Plus,
  Clock,
  Edit,
  Trash2,
  MessageCircle,
  Link2,
  CheckCircle2,
  AlertTriangle,
  X,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import {
  CalendarView,
  EventModal,
  type EventFormData,
  type LinkedPatient,
} from '../components/calendar'
import {
  type CalendarEvent,
  getConnectionStatus,
  listEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  buildGoogleAuthUrl,
  disconnectGoogle,
  DEFAULT_WHATSAPP_TEMPLATE,
} from '../lib/google-calendar-service'
import { whatsappHref, applyTemplate, onlyDigits } from '../lib/whatsapp'
import { toLocalISO, formatDateBR } from '../lib/date-utils'
import { fetchPatients } from '../lib/supabase/gestao-service'

/**
 * Calendário — integração com Google Calendar + fast link de WhatsApp.
 * Enquanto o Google não estiver conectado (ou as Edge Functions/migrations não
 * aplicadas), a tela mostra DADOS DE EXEMPLO para pré-visualização.
 */
export default function CalendarioPage() {
  const { effectiveUserId } = useAuth()

  const [selectedDate, setSelectedDate] = useState<Date>(new Date())
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [demo, setDemo] = useState(false)
  const [loading, setLoading] = useState(true)
  const [connected, setConnected] = useState(false)
  const [accountEmail, setAccountEmail] = useState<string | null>(null)
  const [patients, setPatients] = useState<LinkedPatient[]>([])
  const [error, setError] = useState('')
  const [feedback, setFeedback] = useState('')

  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState<CalendarEvent | null>(null)

  const monthKey = format(selectedDate, 'yyyy-MM')
  const lastLoadedMonth = useRef<string>('')

  // Feedback vindo do callback OAuth (?connected=1 / ?google_error=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('connected') === '1') setFeedback('Google Calendar conectado com sucesso!')
    const gErr = params.get('google_error')
    if (gErr) setError(`Falha ao conectar com o Google (${gErr}).`)
    if (params.get('connected') || gErr) {
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  // Pacientes do cadastro (Gestão) — para vincular consultas e resolver o WhatsApp.
  useEffect(() => {
    fetchPatients()
      .then((list) =>
        setPatients(
          list.map((p) => ({
            id: p.id,
            name: p.name,
            phone: p.phone && p.phone !== '—' ? p.phone : null,
            email: p.email && p.email !== '—' ? p.email : null,
          }))
        )
      )
      .catch((e) => console.error('[Calendario] erro ao carregar pacientes:', e))
    // effectiveUserId reavalia em troca de visualização (super_admin)
  }, [effectiveUserId])

  // Status de conexão
  const refreshStatus = async () => {
    const s = await getConnectionStatus()
    setConnected(s.connected)
    setAccountEmail(s.accountEmail)
  }
  useEffect(() => {
    refreshStatus()
  }, [])

  // Carrega eventos quando muda o mês
  const loadMonth = async (anchor: Date) => {
    setLoading(true)
    try {
      const { events: evs, demo: isDemo } = await listEvents(anchor)
      setEvents(evs)
      setDemo(isDemo)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    if (lastLoadedMonth.current === monthKey) return
    lastLoadedMonth.current = monthKey
    loadMonth(selectedDate)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthKey])

  // ── Índices de paciente: por id (vínculo explícito) e por e-mail (fallback) ──
  const patientById = useMemo(() => {
    const map = new Map<string, LinkedPatient>()
    patients.forEach((p) => map.set(p.id, p))
    return map
  }, [patients])
  const patientByEmail = useMemo(() => {
    const map = new Map<string, LinkedPatient>()
    patients.forEach((p) => {
      if (p.email) map.set(p.email.trim().toLowerCase(), p)
    })
    return map
  }, [patients])

  const entriesCount = useMemo(() => {
    const map: Record<string, number> = {}
    events.forEach((e) => {
      map[e.dateISO] = (map[e.dateISO] || 0) + 1
    })
    return map
  }, [events])

  const selectedKey = toLocalISO(selectedDate)
  const eventsOfDay = useMemo(
    () =>
      events
        .filter((e) => e.dateISO === selectedKey)
        .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '')),
    [events, selectedKey]
  )

  // ── CRUD ────────────────────────────────────────────────────────────────────
  const abrirCriar = () => {
    setEditing(null)
    setShowModal(true)
  }
  const abrirEditar = (e: CalendarEvent) => {
    setEditing(e)
    setShowModal(true)
  }

  const salvar = async (form: EventFormData) => {
    const attendees = form.attendeeEmail ? [form.attendeeEmail] : []
    if (demo || !connected) {
      // Preview: muta o estado local (não chama o Google)
      const novo: CalendarEvent = {
        id: editing?.id ?? `local-${Date.now()}`,
        title: form.title,
        dateISO: form.date,
        startISO: form.time ? `${form.date}T${form.time}:00` : null,
        time: form.time,
        description: form.description,
        location: null,
        attendees: form.attendeeEmail ? [{ email: form.attendeeEmail }] : [],
        patientId: form.patientId,
        source: 'demo',
      }
      setEvents((prev) =>
        editing ? prev.map((e) => (e.id === editing.id ? novo : e)) : [...prev, novo]
      )
      return
    }
    try {
      if (editing) {
        await updateEvent(editing.id, { ...form, attendees })
      } else {
        await createEvent({ ...form, attendees })
      }
      await loadMonth(selectedDate)
    } catch {
      setError('Não foi possível salvar o evento no Google Calendar.')
    }
  }

  const excluir = async (e: CalendarEvent) => {
    if (!window.confirm(`Excluir o evento "${e.title}"?`)) return
    if (demo || !connected) {
      setEvents((prev) => prev.filter((ev) => ev.id !== e.id))
      return
    }
    try {
      await deleteEvent(e.id)
      await loadMonth(selectedDate)
    } catch {
      setError('Não foi possível excluir o evento no Google Calendar.')
    }
  }

  // ── Conexão ──────────────────────────────────────────────────────────────────
  const conectar = async () => {
    const url = await buildGoogleAuthUrl()
    if (!url) {
      setError(
        'Conexão indisponível: configure VITE_GOOGLE_CLIENT_ID no .env e faça login antes de conectar.'
      )
      return
    }
    window.location.href = url
  }
  const desconectar = async () => {
    if (!window.confirm('Desconectar sua conta do Google Calendar?')) return
    try {
      await disconnectGoogle()
      await refreshStatus()
      await loadMonth(selectedDate)
      setFeedback('Google Calendar desconectado.')
    } catch {
      setError('Não foi possível desconectar agora.')
    }
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#22C55E] to-[#16A34A] flex items-center justify-center text-white flex-shrink-0 drop-shadow">
          <CalendarIcon className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-[#414749]">Calendário</h2>
          <p className="text-sm text-[#6B7A7D]">
            Sua agenda do Google + atalho de WhatsApp por paciente
          </p>
        </div>
      </div>

      {/* Faixa de status / conexão */}
      {connected ? (
        <div className="flex items-center justify-between gap-3 bg-[#DCFCE7] border border-[#DCFCE7] rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2 text-sm text-[#16A34A] min-w-0">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">
              Conectado{accountEmail ? `: ${accountEmail}` : ' ao Google Calendar'}
            </span>
          </div>
          <button
            onClick={desconectar}
            className="text-xs font-medium text-[#6B7A7D] hover:text-[#414749] underline flex-shrink-0"
          >
            Desconectar
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#DCFCE7] rounded-xl px-4 py-3">
          <div className="flex items-center gap-2 text-sm text-[#414749]">
            <Link2 className="w-4 h-4 text-[#22C55E] flex-shrink-0" />
            <span>Conecte seu Google Calendar para ver sua agenda real aqui.</span>
          </div>
          <button
            onClick={conectar}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-semibold transition-colors flex-shrink-0"
          >
            <Link2 className="w-4 h-4" /> Conectar Google
          </button>
        </div>
      )}

      {demo && (
        <div className="flex items-center gap-2 bg-[#FEF3C7] rounded-xl px-4 py-2 text-sm text-[#D97706]">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>Pré-visualização com dados de exemplo (não é sua agenda real).</span>
        </div>
      )}

      {feedback && (
        <div className="text-sm text-[#16A34A] bg-[#DCFCE7] rounded-xl px-4 py-2.5">{feedback}</div>
      )}
      {error && (
        <div className="text-sm text-[#EF4444] bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Calendário */}
        <div className="lg:col-span-2">
          <CalendarView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            entriesCount={entriesCount}
          />
        </div>

        {/* Painel do dia */}
        <div className="bg-white border border-[#DCFCE7] rounded-2xl shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-[#414749] capitalize">
              {format(selectedDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
            </h3>
            <button
              onClick={abrirCriar}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-semibold transition-colors flex-shrink-0"
            >
              <Plus className="w-4 h-4" /> Evento
            </button>
          </div>

          {loading ? (
            <p className="text-sm text-[#9CA3AF] py-6 text-center">Carregando agenda…</p>
          ) : eventsOfDay.length === 0 ? (
            <p className="text-sm text-[#9CA3AF] py-6 text-center">Nenhum evento neste dia.</p>
          ) : (
            <div className="space-y-2">
              {eventsOfDay.map((e) => (
                <EventCard
                  key={e.id}
                  event={e}
                  patient={resolvePatient(e, patientById, patientByEmail)}
                  onEdit={() => abrirEditar(e)}
                  onDelete={() => excluir(e)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <EventModal
        show={showModal}
        evento={editing}
        data={selectedKey}
        patients={patients}
        onClose={() => setShowModal(false)}
        onSave={salvar}
      />
    </div>
  )
}

// ── Resolução paciente: por vínculo explícito (patientId) e, senão, por e-mail ──
function resolvePatient(
  event: CalendarEvent,
  byId: Map<string, LinkedPatient>,
  byEmail: Map<string, LinkedPatient>
): LinkedPatient | null {
  if (event.patientId) {
    const p = byId.get(event.patientId)
    if (p) return p
  }
  for (const a of event.attendees) {
    if (a.email) {
      const p = byEmail.get(a.email.trim().toLowerCase())
      if (p) return p
    }
  }
  return null
}

// ── Card de evento + fast link de WhatsApp ─────────────────────────────────────
function EventCard({
  event,
  patient,
  onEdit,
  onDelete,
}: {
  event: CalendarEvent
  patient: LinkedPatient | null
  onEdit: () => void
  onDelete: () => void
}) {
  const [composing, setComposing] = useState(false)
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState('')

  const nome = (patient?.name ?? event.attendees[0]?.displayName ?? 'paciente').split(' ')[0]
  const defaultMessage = applyTemplate(DEFAULT_WHATSAPP_TEMPLATE, {
    nome,
    data: formatDateBR(event.dateISO),
    hora: event.time ? ` às ${event.time}` : '',
  })

  // Abre o popup já preenchendo telefone (do paciente, se casou) e a mensagem padrão.
  const abrirComposer = () => {
    setPhone(patient?.phone ?? '')
    setMessage(defaultMessage)
    setComposing(true)
  }

  const href = whatsappHref(phone, message)
  const temTelefone = !!onlyDigits(phone)

  return (
    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-[#F0FDF4]">
      <div className="flex items-center gap-1 text-xs text-[#22C55E] font-medium min-w-[48px] pt-0.5">
        <Clock className="w-3 h-3" /> {event.time ?? 'dia'}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm text-[#414749] truncate">{event.title}</p>
        {event.description && (
          <p className="text-xs text-[#6B7A7D] truncate">{event.description}</p>
        )}
        {patient ? (
          <p className="text-[11px] text-[#16A34A] mt-0.5">Paciente: {patient.name}</p>
        ) : event.attendees[0]?.email ? (
          <p className="text-[11px] text-[#9CA3AF] mt-0.5 truncate">{event.attendees[0].email}</p>
        ) : null}

        {/* Fast link — abre o popup de composição */}
        <div className="mt-1.5">
          <button
            onClick={abrirComposer}
            className={
              patient?.phone
                ? 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-[11px] font-semibold transition-colors'
                : 'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#DCFCE7] text-[#6B7A7D] hover:bg-white text-[11px] font-medium transition-colors'
            }
          >
            <MessageCircle className="w-3.5 h-3.5" />
            {patient?.phone ? 'WhatsApp' : 'Definir telefone'}
          </button>
        </div>
      </div>

      <div className="flex gap-0.5 flex-shrink-0">
        <button
          onClick={onEdit}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#6B7A7D] hover:bg-white transition-colors"
          title="Editar"
        >
          <Edit className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onDelete}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#EF4444] hover:bg-white transition-colors"
          title="Excluir"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Popup de composição: telefone + mensagem editável */}
      {composing && (
        <div
          className="fixed inset-0 z-50 bg-[#414749]/45 flex items-center justify-center p-4"
          onClick={() => setComposing(false)}
        >
          <div
            className="w-full max-w-sm bg-white border border-[#DCFCE7] rounded-2xl shadow-xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-[#414749]">Enviar WhatsApp</h3>
              <button
                onClick={() => setComposing(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6B7A7D] hover:bg-[#F0FDF4] transition-colors"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-[#6B7A7D] mb-3 truncate">{event.title}</p>

            <label className="block text-[13px] font-medium text-[#414749] mb-1">Telefone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ex.: (11) 99888-1010"
              autoFocus={!patient?.phone}
              className="w-full px-4 py-2.5 rounded-xl border border-[#DCFCE7] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 focus:border-[#22C55E] text-[14px] text-[#414749] placeholder:text-[#9CA3AF] bg-white"
            />
            <p className="text-[11px] text-[#9CA3AF] mt-1">
              {temTelefone ? 'Pode incluir DDD/DDI — os símbolos são ignorados.' : 'Informe ao menos os dígitos com DDD.'}
            </p>

            <label className="block text-[13px] font-medium text-[#414749] mb-1 mt-3">Mensagem</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              className="w-full px-4 py-2.5 rounded-xl border border-[#DCFCE7] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 focus:border-[#22C55E] text-[14px] text-[#414749] placeholder:text-[#9CA3AF] bg-white resize-none"
            />

            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => setComposing(false)}
                className="px-4 py-2 rounded-xl text-[#6B7A7D] text-sm font-medium hover:bg-[#F0FDF4] transition-colors"
              >
                Cancelar
              </button>
              {href && temTelefone ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setComposing(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> Abrir no WhatsApp
                </a>
              ) : (
                <button
                  disabled
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#22C55E]/40 text-white text-sm font-semibold cursor-not-allowed"
                >
                  <MessageCircle className="w-4 h-4" /> Abrir no WhatsApp
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
