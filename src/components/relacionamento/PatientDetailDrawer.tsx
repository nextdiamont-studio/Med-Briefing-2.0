import { createPortal } from 'react-dom'
import {
  X,
  Phone,
  Mail,
  Cake,
  Edit2,
  Archive,
  ArchiveRestore,
  Trash2,
} from 'lucide-react'
import type { Patient } from './types'
import {
  DATE_TYPE_META,
  URGENCY_VISUAL,
  formatDayCount,
  formatDate,
  getInitials,
  calcAge,
  computeNextOccurrence,
  differenceInDays,
  getUrgency,
  toISODate,
} from './utils'

interface PatientDetailDrawerProps {
  patient: Patient | null
  onClose: () => void
  onEdit: () => void
  onToggleArchive: () => void
  onDelete: () => void
}

export function PatientDetailDrawer({
  patient,
  onClose,
  onEdit,
  onToggleArchive,
  onDelete,
}: PatientDetailDrawerProps) {
  if (!patient) return null

  const today = new Date()
  const age = calcAge(patient.birthday)
  const initials = getInitials(patient.name)
  const phoneRaw = patient.phone?.replace(/\D/g, '')

  // Construir lista de datas (incluindo aniversário)
  const allDates = [
    ...(patient.birthday
      ? [
          {
            id: 'bd',
            type: 'birthday' as const,
            label: 'Aniversário',
            date: patient.birthday,
            recurring: true,
            alertDaysBefore: 7,
          },
        ]
      : []),
    ...patient.importantDates,
  ]

  const datesWithMeta = allDates
    .map((d) => {
      const next = computeNextOccurrence(d, today)
      return {
        date: d,
        next,
        days: differenceInDays(next, today),
        urgency: getUrgency(d, today),
      }
    })
    .sort((a, b) => a.days - b.days)

  // Renderizado em portal direto no body — evita conflito com top bar e stacking contexts
  return createPortal(
    <div className="fixed inset-0 z-[100]">
      {/* Overlay */}
      <div
        className="absolute inset-0 bg-[#414749]/45 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />

      {/* Container do drawer — padding nos 3 lados (top/bottom/left), encosta à direita */}
      <div className="relative h-full flex items-stretch justify-end pl-3 py-3 sm:pl-5 sm:py-5 pointer-events-none">
        {/* Drawer flutuante com cantos esquerdos arredondados */}
        <div className="pointer-events-auto bg-white w-full max-w-md shadow-xl flex flex-col overflow-hidden rounded-l-[24px]">
        {/* Header */}
        <div className="p-5 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white flex-shrink-0">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur flex items-center justify-center text-[18px] font-bold overflow-hidden flex-shrink-0">
                {patient.avatar ? (
                  <img
                    src={patient.avatar}
                    alt={patient.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-[17px] font-bold truncate">{patient.name}</h2>
                <p className="text-[12px] opacity-90 mt-0.5">
                  {age !== null ? `${age} anos` : 'Idade não informada'}
                  {patient.status === 'archived' && ' · Arquivado'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/15 rounded-[14px] transition-colors"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded-[14px] transition-colors text-[12.5px] font-semibold backdrop-blur"
            >
              <Edit2 className="w-3.5 h-3.5" strokeWidth={2} />
              Editar
            </button>
            <button
              onClick={onToggleArchive}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/15 hover:bg-white/25 rounded-[14px] transition-colors text-[12.5px] font-semibold backdrop-blur"
            >
              {patient.status === 'archived' ? (
                <>
                  <ArchiveRestore className="w-3.5 h-3.5" strokeWidth={2} />
                  Reativar
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" strokeWidth={2} />
                  Arquivar
                </>
              )}
            </button>
            <button
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EF4444]/90 hover:bg-[#EF4444] rounded-[14px] transition-colors text-[12.5px] font-semibold ml-auto"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
              Excluir
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Contato */}
          <section className="space-y-2">
            <h3 className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B7A7D] mb-2">
              Contato
            </h3>
            {phoneRaw ? (
              <a
                href={`tel:${phoneRaw}`}
                className="flex items-center gap-2.5 p-3 bg-[#F0FDF4] hover:bg-[#DCFCE7] rounded-[14px] transition-colors"
              >
                <Phone
                  className="w-4 h-4 text-[#22C55E] flex-shrink-0"
                  strokeWidth={1.75}
                />
                <span className="text-[13.5px] font-mono text-[#414749] tabular-nums">
                  {patient.phone}
                </span>
              </a>
            ) : null}
            {patient.email ? (
              <a
                href={`mailto:${patient.email}`}
                className="flex items-center gap-2.5 p-3 bg-[#F0FDF4] hover:bg-[#DCFCE7] rounded-[14px] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#22C55E] flex-shrink-0" strokeWidth={1.75} />
                <span className="text-[13.5px] text-[#414749] truncate">{patient.email}</span>
              </a>
            ) : null}
            {patient.birthday ? (
              <div className="flex items-center gap-2.5 p-3 bg-[#F0FDF4] rounded-[14px]">
                <Cake className="w-4 h-4 text-[#EC4899] flex-shrink-0" strokeWidth={1.75} />
                <div className="flex-1 min-w-0">
                  <div className="text-[13.5px] font-mono text-[#414749] tabular-nums">
                    {formatDate(patient.birthday)}
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                    {age !== null ? `${age} anos` : 'Aniversário'}
                  </div>
                </div>
              </div>
            ) : null}
            {!phoneRaw && !patient.email && !patient.birthday && (
              <p className="text-[13px] text-[#6B7A7D] italic">
                Nenhum contato cadastrado.
              </p>
            )}
          </section>

          {/* Datas */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B7A7D]">
                Datas importantes
              </h3>
              <span className="text-[10px] font-mono text-[#6B7A7D]">
                {datesWithMeta.length}
              </span>
            </div>

            {datesWithMeta.length === 0 ? (
              <p className="text-[13px] text-[#6B7A7D] italic">
                Nenhuma data cadastrada.
              </p>
            ) : (
              <div className="space-y-2">
                {datesWithMeta.map((item, idx) => {
                  const visual = URGENCY_VISUAL[item.urgency]
                  const meta = DATE_TYPE_META[item.date.type]
                  const TypeIcon = meta.icon
                  return (
                    <div
                      key={`${item.date.id}-${idx}`}
                      className="rounded-[14px] border-l-[3px] p-3.5"
                      style={{
                        borderLeftColor: visual.border,
                        backgroundColor: visual.bg,
                      }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <TypeIcon
                              className="w-4 h-4 flex-shrink-0"
                              strokeWidth={1.75}
                              style={{ color: visual.fg }}
                            />
                            <span
                              className="text-[13.5px] font-bold"
                              style={{ color: visual.fg }}
                            >
                              {item.date.label}
                            </span>
                          </div>
                          <div
                            className="text-[11.5px] font-mono uppercase tracking-wider mb-1"
                            style={{ color: visual.fg }}
                          >
                            {formatDayCount(item.days)} ·{' '}
                            {formatDate(
                              item.date.recurring
                                ? toISODate(item.next)
                                : item.date.date
                            )}
                          </div>
                          {item.date.procedureRelated && (
                            <div className="text-[11.5px] text-[#414749] opacity-80">
                              Procedimento: {item.date.procedureRelated}
                            </div>
                          )}
                          {item.date.recurring && (
                            <div className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-1">
                              Recorrente · alerta {item.date.alertDaysBefore}d antes
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Observações */}
          {patient.notes && (
            <section>
              <h3 className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B7A7D] mb-2">
                Observações
              </h3>
              <div className="bg-[#F0FDF4] rounded-[14px] p-3.5 text-[13px] text-[#414749] whitespace-pre-wrap leading-relaxed">
                {patient.notes}
              </div>
            </section>
          )}

          {/* Metadados */}
          <section className="pt-3 border-t border-[#F0FDF4]">
            <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
              Cadastrado em {new Date(patient.createdAt).toLocaleDateString('pt-BR')}
            </p>
          </section>
        </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
