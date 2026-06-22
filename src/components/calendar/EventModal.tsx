import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { formatDateBR } from '../../lib/date-utils'
import type { CalendarEvent } from '../../lib/google-calendar-service'
import { PatientSelect, type LinkedPatient } from './PatientSelect'

export interface EventFormData {
  title: string
  date: string // YYYY-MM-DD
  time: string | null // HH:mm
  description: string | null
  attendeeEmail: string | null
  patientId: string | null
}

interface EventModalProps {
  show: boolean
  /** Evento em edição; null = criação. */
  evento: CalendarEvent | null
  /** Dia selecionado (YYYY-MM-DD) — pré-preenche a data num evento novo. */
  data: string
  /** Pacientes do cadastro (Gestão) para vincular a consulta. */
  patients: LinkedPatient[]
  onClose: () => void
  onSave: (form: EventFormData) => void
}

/**
 * Modal de criar/editar evento. Estilo Med-Briefing (sem daisyUI).
 * O overlay usa bg-[#414749]/45 (já tem override .dark no index.css).
 */
export function EventModal({ show, evento, data, patients, onClose, onSave }: EventModalProps) {
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [description, setDescription] = useState('')
  const [attendeeEmail, setAttendeeEmail] = useState('')
  const [patientId, setPatientId] = useState<string | null>(null)

  useEffect(() => {
    if (evento) {
      setTitle(evento.title)
      setTime(evento.time ?? '')
      setDescription(evento.description ?? '')
      setAttendeeEmail(evento.attendees[0]?.email ?? '')
      setPatientId(evento.patientId ?? null)
    } else {
      setTitle('')
      setTime('')
      setDescription('')
      setAttendeeEmail('')
      setPatientId(null)
    }
  }, [evento, show])

  if (!show) return null

  // Ao escolher o paciente: vincula, herda o e-mail e sugere o título.
  const handleSelectPatient = (p: LinkedPatient | null) => {
    setPatientId(p?.id ?? null)
    if (p) {
      if (p.email) setAttendeeEmail(p.email)
      if (!title.trim()) setTitle(`Consulta — ${p.name}`)
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    onSave({
      title: title.trim(),
      date: data,
      time: time || null,
      description: description.trim() || null,
      attendeeEmail: attendeeEmail.trim() || null,
      patientId,
    })
    onClose()
  }

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl border border-[#DCFCE7] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 focus:border-[#22C55E] text-[14px] text-[#414749] placeholder:text-[#9CA3AF] bg-white'

  return (
    <div
      className="fixed inset-0 z-50 bg-[#414749]/45 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white border border-[#DCFCE7] rounded-2xl shadow-xl p-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-[#414749]">
            {evento ? 'Editar consulta' : 'Nova consulta'}
          </h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#6B7A7D] hover:bg-[#F0FDF4] transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#6B7A7D] mb-3">
          {formatDateBR(data, { weekday: 'long', day: '2-digit', month: 'long' })}
        </p>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-[13px] font-medium text-[#414749] mb-1">Paciente</label>
            <PatientSelect patients={patients} value={patientId} onSelect={handleSelectPatient} />
            <p className="text-[11px] text-[#9CA3AF] mt-1">
              Vincula a consulta ao cadastro — habilita o WhatsApp certo do paciente.
            </p>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#414749] mb-1">Título *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
              placeholder="Ex.: Consulta — Maria Silva"
            />
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#414749] mb-1">Hora</label>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={`${inputClass} w-40`}
            />
            <p className="text-[11px] text-[#9CA3AF] mt-1">Vazio = evento de dia inteiro.</p>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#414749] mb-1">
              E-mail do convidado
            </label>
            <input
              type="email"
              value={attendeeEmail}
              onChange={(e) => setAttendeeEmail(e.target.value)}
              className={inputClass}
              placeholder="paciente@email.com"
            />
            <p className="text-[11px] text-[#9CA3AF] mt-1">
              Preenchido pelo paciente; ajuste se quiser convidar outro e-mail.
            </p>
          </div>

          <div>
            <label className="block text-[13px] font-medium text-[#414749] mb-1">Descrição</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[#6B7A7D] text-sm font-medium hover:bg-[#F0FDF4] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-semibold transition-colors"
            >
              {evento ? 'Salvar' : 'Criar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
