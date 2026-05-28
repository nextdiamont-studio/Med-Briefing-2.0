import { Phone, CheckCircle2, ChevronDown, ChevronUp, Bell } from 'lucide-react'
import { useState } from 'react'
import type { AlertItem } from './types'
import { URGENCY_VISUAL, DATE_TYPE_META, formatDayCount, formatDate } from './utils'

interface AlertsPanelProps {
  alerts: AlertItem[]
  onDismiss: (patientId: string, dateId: string) => void
}

const VISIBLE_DEFAULT = 5

export function AlertsPanel({ alerts, onDismiss }: AlertsPanelProps) {
  const [expanded, setExpanded] = useState(false)

  // Filtrar apenas alertas relevantes (overdue/today/soon/upcoming-com-alert)
  const relevant = alerts.filter((a) => {
    if (a.urgency === 'overdue' || a.urgency === 'today' || a.urgency === 'soon') return true
    if (a.urgency === 'upcoming' && a.daysUntil <= a.date.alertDaysBefore) return true
    return false
  })

  if (relevant.length === 0) {
    return (
      <div className="bg-white rounded-[14px] shadow-sm p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-[14px] bg-[#DCFCE7] flex items-center justify-center flex-shrink-0">
          <CheckCircle2 className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
        </div>
        <div>
          <p className="text-[14px] font-semibold text-[#414749]">Nenhum alerta no momento</p>
          <p className="text-[12px] text-[#6B7A7D]">Todas as datas próximas estão sob controle.</p>
        </div>
      </div>
    )
  }

  const visible = expanded ? relevant : relevant.slice(0, VISIBLE_DEFAULT)
  const hasMore = relevant.length > VISIBLE_DEFAULT

  return (
    <div className="bg-white rounded-[14px] shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b border-[#F0FDF4] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[4px] bg-[#FEF3C7] flex items-center justify-center">
            <Bell className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
          </div>
          <h3 className="text-[14px] font-bold text-[#414749]">Próximas datas</h3>
        </div>
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
          {relevant.length} alerta{relevant.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="divide-y divide-[#F0FDF4]">
        {visible.map((alert, idx) => {
          const visual = URGENCY_VISUAL[alert.urgency]
          const meta = DATE_TYPE_META[alert.date.type]
          const TypeIcon = meta.icon
          const phone = alert.patient.phone?.replace(/\D/g, '')

          return (
            <div
              key={`${alert.patient.id}-${alert.date.id}-${idx}`}
              className="px-5 py-3 flex items-center gap-3 border-l-[3px] hover:bg-[#F7FFF9] transition-colors"
              style={{ borderLeftColor: visual.border }}
            >
              <div
                className="w-9 h-9 rounded-[4px] flex items-center justify-center flex-shrink-0"
                style={{ background: visual.bg }}
              >
                <TypeIcon className="w-4 h-4" strokeWidth={1.75} style={{ color: visual.fg }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[13.5px] font-semibold text-[#414749] truncate">
                  {alert.patient.name} <span className="font-normal text-[#6B7A7D]">— {alert.date.label}</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className="text-[11px] font-mono font-semibold uppercase tracking-wider"
                    style={{ color: visual.fg }}
                  >
                    {formatDayCount(alert.daysUntil)}
                  </span>
                  <span className="text-[11px] font-mono text-[#6B7A7D]">·</span>
                  <span className="text-[11px] font-mono text-[#6B7A7D]">
                    {formatDate(alert.date.recurring ? alert.nextOccurrence.toISOString().slice(0, 10) : alert.date.date)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {phone && (
                  <a
                    href={`tel:${phone}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#DCFCE7] hover:bg-[#B3E5F2] text-[#16A34A] rounded-[14px] transition-colors text-[11.5px] font-semibold"
                    title="Ligar"
                  >
                    <Phone className="w-3 h-3" strokeWidth={2} />
                    Ligar
                  </a>
                )}
                <button
                  onClick={() => onDismiss(alert.patient.id, alert.date.id)}
                  className="p-1.5 text-[#22C55E] hover:bg-[#DCFCE7] rounded-[14px] transition-colors"
                  title="Marcar como cumprido"
                  aria-label="Marcar como cumprido"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      {hasMore && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full px-5 py-2.5 text-[12px] font-mono uppercase tracking-wider text-[#22C55E] hover:bg-[#F0FDF4] transition-colors border-t border-[#F0FDF4] flex items-center justify-center gap-1.5"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={2} />
              Ver menos
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
              Ver todas ({relevant.length})
            </>
          )}
        </button>
      )}
    </div>
  )
}
