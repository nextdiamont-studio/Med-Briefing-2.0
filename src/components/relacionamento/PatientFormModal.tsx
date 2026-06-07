import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Plus, Trash2, Save, User, Calendar, FileText } from 'lucide-react'
import type { Patient, ImportantDate, DateType } from './types'
import { DATE_TYPE_META, makeId, maskPhone } from './utils'
import { FunnelSelect } from '../funnels/FunnelSelect'
import { FunnelManagerModal } from '../funnels/FunnelManagerModal'

interface PatientFormModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (patient: Patient) => void
  initialPatient?: Patient | null
}

const inputBase =
  'w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]'

const ALERT_OPTIONS = [
  { value: 1, label: '1 dia antes' },
  { value: 3, label: '3 dias antes' },
  { value: 7, label: '7 dias antes' },
  { value: 14, label: '14 dias antes' },
  { value: 30, label: '30 dias antes' },
]

export function PatientFormModal({ isOpen, onClose, onSave, initialPatient }: PatientFormModalProps) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [birthday, setBirthday] = useState('')
  const [notes, setNotes] = useState('')
  const [funnelId, setFunnelId] = useState<string | undefined>(undefined)
  const [importantDates, setImportantDates] = useState<ImportantDate[]>([])
  const [error, setError] = useState('')
  const [managerOpen, setManagerOpen] = useState(false)

  useEffect(() => {
    if (isOpen) {
      if (initialPatient) {
        setName(initialPatient.name)
        setPhone(initialPatient.phone || '')
        setEmail(initialPatient.email || '')
        setBirthday(initialPatient.birthday || '')
        setNotes(initialPatient.notes || '')
        setFunnelId(initialPatient.funnelId)
        setImportantDates(initialPatient.importantDates.map((d) => ({ ...d })))
      } else {
        setName('')
        setPhone('')
        setEmail('')
        setBirthday('')
        setNotes('')
        setFunnelId(undefined)
        setImportantDates([])
      }
      setError('')
    }
  }, [isOpen, initialPatient])

  const addDate = () => {
    setImportantDates((prev) => [
      ...prev,
      {
        id: makeId(),
        type: 'return',
        label: DATE_TYPE_META.return.defaultLabel,
        date: '',
        recurring: false,
        alertDaysBefore: 7,
      },
    ])
  }

  const updateDate = (id: string, patch: Partial<ImportantDate>) => {
    setImportantDates((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d
        const next = { ...d, ...patch }
        // Se mudou tipo, autoatualizar label se ainda estiver no default antigo
        if (patch.type && patch.type !== d.type) {
          const oldDefault = DATE_TYPE_META[d.type].defaultLabel
          if (d.label === oldDefault || d.label === '') {
            next.label = DATE_TYPE_META[patch.type].defaultLabel
          }
          if (patch.type === 'birthday' || patch.type === 'procedure_anniversary') {
            next.recurring = true
          }
        }
        return next
      })
    )
  }

  const removeDate = (id: string) => {
    setImportantDates((prev) => prev.filter((d) => d.id !== id))
  }

  const handleSave = () => {
    if (!name.trim()) {
      setError('Nome é obrigatório')
      return
    }

    // Validar datas (precisam ter data preenchida)
    const invalidDate = importantDates.find((d) => !d.date)
    if (invalidDate) {
      setError(`Preencha a data do item "${invalidDate.label || 'sem nome'}"`)
      return
    }

    const patient: Patient = {
      id: initialPatient?.id || makeId(),
      name: name.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      birthday: birthday || undefined,
      notes: notes.trim() || undefined,
      funnelId,
      importantDates,
      createdAt: initialPatient?.createdAt || new Date().toISOString(),
      status: initialPatient?.status || 'active',
    }

    onSave(patient)
    onClose()
  }

  if (!isOpen) return null

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[#414749]/45 backdrop-blur-sm">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-[#F0FDF4] flex-shrink-0">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">
              {initialPatient ? 'Editar Paciente' : 'Novo Paciente'}
            </h2>
            <p className="text-[12.5px] text-[#6B7A7D] mt-0.5">
              Cadastre informações e datas importantes
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && (
            <div className="p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] flex items-start gap-2.5">
              <span className="text-[#DC2626] text-[14px] flex-shrink-0">⚠</span>
              <p className="text-[13px] text-[#DC2626]">{error}</p>
            </div>
          )}

          {/* Bloco 1 — Informações pessoais */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-[4px] bg-[#DCFCE7] flex items-center justify-center">
                <User className="w-4 h-4 text-[#22C55E]" strokeWidth={1.75} />
              </div>
              <h3 className="text-[14px] font-bold text-[#414749]">Informações pessoais</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-medium text-[#414749] mb-1.5">
                  Nome completo *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#414749] mb-1.5">
                  Telefone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(maskPhone(e.target.value))}
                  placeholder="(00) 00000-0000"
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-[#414749] mb-1.5">
                  E-mail
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="paciente@email.com"
                  className={inputBase}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-medium text-[#414749] mb-1.5">
                  Aniversário
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className={inputBase}
                />
                <p className="text-[11px] text-[#6B7A7D] mt-1">
                  Será exibido automaticamente no painel de alertas (recorrente anual)
                </p>
              </div>

              <div className="sm:col-span-2">
                <FunnelSelect
                  value={funnelId}
                  onChange={setFunnelId}
                  onManage={() => setManagerOpen(true)}
                  className={inputBase}
                />
              </div>
            </div>
          </section>

          {/* Bloco 2 — Datas importantes */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-[4px] bg-[#FEF3C7] flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-[#F59E0B]" strokeWidth={1.75} />
                </div>
                <h3 className="text-[14px] font-bold text-[#414749]">Datas importantes</h3>
              </div>
              <button
                onClick={addDate}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#DCFCE7] hover:bg-[#B3E5F2] text-[#16A34A] rounded-[14px] transition-colors text-[12px] font-semibold"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                Adicionar data
              </button>
            </div>

            {importantDates.length === 0 ? (
              <div className="bg-[#F0FDF4] rounded-[14px] p-5 text-center text-[12.5px] text-[#6B7A7D]">
                Nenhuma data cadastrada. Clique em "Adicionar data" para começar.
              </div>
            ) : (
              <div className="space-y-3">
                {importantDates.map((d) => (
                  <div
                    key={d.id}
                    className="bg-[#F0FDF4] rounded-[14px] p-3.5 border border-[#DCFCE7]"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                      <div>
                        <label className="block text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                          Tipo
                        </label>
                        <select
                          value={d.type}
                          onChange={(e) =>
                            updateDate(d.id, { type: e.target.value as DateType })
                          }
                          className={inputBase}
                        >
                          {(Object.keys(DATE_TYPE_META) as DateType[]).map((t) => (
                            <option key={t} value={t}>
                              {DATE_TYPE_META[t].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                          Data
                        </label>
                        <input
                          type="date"
                          value={d.date}
                          onChange={(e) => updateDate(d.id, { date: e.target.value })}
                          className={inputBase}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                          Descrição
                        </label>
                        <input
                          type="text"
                          value={d.label}
                          onChange={(e) => updateDate(d.id, { label: e.target.value })}
                          placeholder={DATE_TYPE_META[d.type].defaultLabel}
                          className={inputBase}
                        />
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                          Alertar
                        </label>
                        <select
                          value={d.alertDaysBefore}
                          onChange={(e) =>
                            updateDate(d.id, { alertDaysBefore: Number(e.target.value) })
                          }
                          className={inputBase}
                        >
                          {ALERT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                          Procedimento (opcional)
                        </label>
                        <input
                          type="text"
                          value={d.procedureRelated || ''}
                          onChange={(e) =>
                            updateDate(d.id, { procedureRelated: e.target.value })
                          }
                          placeholder="Ex: Botox"
                          className={inputBase}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#DCFCE7]">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={d.recurring}
                          onChange={(e) => updateDate(d.id, { recurring: e.target.checked })}
                          className="rounded border-[#DCFCE7] text-[#22C55E] focus:ring-[#22C55E]"
                        />
                        <span className="text-[12.5px] text-[#414749]">Recorrente anual</span>
                      </label>
                      <button
                        onClick={() => removeDate(d.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[#DC2626] hover:bg-[#FEE2E2] rounded-[14px] transition-colors text-[11.5px] font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Bloco 3 — Observações */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-[4px] bg-[#EDE9FE] flex items-center justify-center">
                <FileText className="w-4 h-4 text-[#8B5CF6]" strokeWidth={1.75} />
              </div>
              <h3 className="text-[14px] font-bold text-[#414749]">Observações</h3>
            </div>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notas livres sobre o paciente, preferências, histórico..."
              rows={3}
              className={`${inputBase} resize-y min-h-[80px]`}
            />
          </section>
        </div>

        <div className="flex items-center justify-end gap-3 p-5 border-t border-[#F0FDF4] bg-[#F0FDF4] flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-white rounded-[14px] transition-colors font-semibold text-[13.5px]"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[13.5px]"
          >
            <Save className="w-4 h-4" strokeWidth={2} />
            {initialPatient ? 'Salvar alterações' : 'Cadastrar paciente'}
          </button>
        </div>
      </div>

      <FunnelManagerModal isOpen={managerOpen} onClose={() => setManagerOpen(false)} />
    </div>,
    document.body
  )
}
