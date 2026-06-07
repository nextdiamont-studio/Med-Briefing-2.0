import { Phone, Mail, Cake, Calendar, AlertTriangle, MoreVertical, Trash2 } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import type { Patient, AlertItem } from './types'
import { FunnelBadge } from '../funnels/FunnelBadge'
import {
  URGENCY_VISUAL,
  DATE_TYPE_META,
  formatDayCount,
  getInitials,
  calcAge,
  computeNextOccurrence,
  differenceInDays,
  getUrgency,
} from './utils'

interface PatientCardProps {
  patient: Patient
  onView: () => void
  onEdit: () => void
  onDelete: () => void
}

export function PatientCard({ patient, onView, onEdit, onDelete }: PatientCardProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const age = calcAge(patient.birthday)
  const initials = getInitials(patient.name)

  // Calcular alertas (próximas datas) deste paciente
  const today = new Date()
  const allDates: AlertItem[] = []

  if (patient.birthday) {
    const birthdayDate = {
      id: `${patient.id}-bd`,
      type: 'birthday' as const,
      label: 'Aniversário',
      date: patient.birthday,
      recurring: true,
      alertDaysBefore: 7,
    }
    const next = computeNextOccurrence(birthdayDate, today)
    allDates.push({
      patient,
      date: birthdayDate,
      daysUntil: differenceInDays(next, today),
      nextOccurrence: next,
      urgency: getUrgency(birthdayDate, today),
    })
  }

  patient.importantDates.forEach((d) => {
    const next = computeNextOccurrence(d, today)
    allDates.push({
      patient,
      date: d,
      daysUntil: differenceInDays(next, today),
      nextOccurrence: next,
      urgency: getUrgency(d, today),
    })
  })

  // Pegar até 2 datas mais urgentes
  const order = ['overdue', 'today', 'soon', 'upcoming', 'far'] as const
  const sorted = [...allDates].sort((a, b) => {
    const ua = order.indexOf(a.urgency)
    const ub = order.indexOf(b.urgency)
    if (ua !== ub) return ua - ub
    return Math.abs(a.daysUntil) - Math.abs(b.daysUntil)
  })
  const visibleDates = sorted.slice(0, 2)

  // Borda esquerda do card baseada na urgência mais alta
  const topUrgency = sorted[0]?.urgency
  const borderLeft =
    topUrgency === 'overdue' || topUrgency === 'today' || topUrgency === 'soon'
      ? URGENCY_VISUAL[topUrgency].border
      : 'transparent'

  // Fechar menu ao clicar fora
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    if (menuOpen) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [menuOpen])

  return (
    <div
      className="bg-white rounded-[14px] shadow-sm hover:shadow-md transition-shadow border-l-[3px] p-5 relative"
      style={{ borderLeftColor: borderLeft }}
    >
      {topUrgency === 'overdue' && (
        <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#DC2626] text-[10px] font-mono font-semibold uppercase tracking-wider">
          <AlertTriangle className="w-3 h-3" strokeWidth={2} />
          Vencido
        </span>
      )}

      {/* Header com avatar */}
      <div className="flex items-start gap-3 mb-4">
        <div className="w-12 h-12 rounded-full bg-[#22C55E] text-white flex items-center justify-center text-[14px] font-bold flex-shrink-0 overflow-hidden">
          {patient.avatar ? (
            <img src={patient.avatar} alt={patient.name} className="w-full h-full object-cover" />
          ) : (
            initials
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-[15px] font-bold text-[#414749] truncate leading-tight">
            {patient.name}
          </h3>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            {age !== null && (
              <p className="text-[12px] font-mono text-[#6B7A7D]">{age} anos</p>
            )}
            <FunnelBadge funnelId={patient.funnelId} />
          </div>
        </div>

        {/* Menu de ações */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={(e) => {
              e.stopPropagation()
              setMenuOpen(!menuOpen)
            }}
            className="p-1.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
            aria-label="Mais ações"
          >
            <MoreVertical className="w-4 h-4" strokeWidth={2} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 top-full mt-1 z-10 bg-white border border-[#DCFCE7] rounded-[14px] shadow-md py-1 min-w-[140px]">
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setMenuOpen(false)
                  onEdit()
                }}
                className="w-full px-3.5 py-2 text-left text-[12.5px] text-[#414749] hover:bg-[#F0FDF4] transition-colors"
              >
                Editar
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setMenuOpen(false)
                  onDelete()
                }}
                className="w-full px-3.5 py-2 text-left text-[12.5px] text-[#DC2626] hover:bg-[#FEE2E2] transition-colors flex items-center gap-2"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                Excluir
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Datas próximas */}
      {visibleDates.length > 0 && (
        <div className="space-y-1.5 mb-4">
          {visibleDates.map((item, idx) => {
            const visual = URGENCY_VISUAL[item.urgency]
            const meta = DATE_TYPE_META[item.date.type]
            const TypeIcon = meta.icon
            return (
              <div
                key={`${item.date.id}-${idx}`}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[14px]"
                style={{ background: visual.bg }}
              >
                <span className="flex items-center gap-1.5 min-w-0 flex-1">
                  <TypeIcon
                    className="w-3.5 h-3.5 flex-shrink-0"
                    strokeWidth={1.75}
                    style={{ color: visual.fg }}
                  />
                  <span
                    className="text-[12px] font-medium truncate"
                    style={{ color: visual.fg }}
                  >
                    {item.date.label}
                  </span>
                </span>
                <span
                  className="text-[11px] font-mono font-semibold flex-shrink-0"
                  style={{ color: visual.fg }}
                >
                  {formatDayCount(item.daysUntil)}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {/* Contato */}
      <div className="space-y-1 mb-4 text-[12px] text-[#6B7A7D]">
        {patient.phone && (
          <div className="flex items-center gap-2">
            <Phone className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
            <span className="truncate font-mono tabular-nums">{patient.phone}</span>
          </div>
        )}
        {patient.email && (
          <div className="flex items-center gap-2">
            <Mail className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
            <span className="truncate">{patient.email}</span>
          </div>
        )}
        {!patient.phone && !patient.email && patient.birthday && (
          <div className="flex items-center gap-2">
            <Cake className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
            <span className="text-[#6B7A7D]">Aniversário cadastrado</span>
          </div>
        )}
        {!patient.phone && !patient.email && !patient.birthday && (
          <div className="flex items-center gap-2 italic">
            <Calendar className="w-3.5 h-3.5 flex-shrink-0" strokeWidth={1.75} />
            <span>Sem datas cadastradas</span>
          </div>
        )}
      </div>

      {/* Botão principal */}
      <button
        onClick={onView}
        className="w-full inline-flex items-center justify-center px-4 py-2 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[12.5px]"
      >
        Ver detalhes
      </button>
    </div>
  )
}
