import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search, Plus, Phone, Mail, Calendar, Heart, ClipboardList, DollarSign,
  X, Cake, Link2, FileText, UserSearch, Brain, TrendingUp, Sparkles, Stethoscope,
  Activity, Check, ExternalLink, ChevronDown, Download, UserPlus, ArrowRight, Trash2,
  Filter,
} from 'lucide-react'
import {
  REPORT_TYPE_META,
  type MockPatient, type MockTransaction, type MockReport, type ReportType, type MockProcedure,
  type RelacionamentoLead, type ProtocoloLead,
} from '../lib/mock-data/gestao'
import { useLiftOnClick } from '../hooks/useLiftOnClick'
import { PreparePanelModal, encodeSections, type PanelSection } from '../components/painel-paciente/PreparePanelModal'
import { FunnelSelect } from '../components/funnels/FunnelSelect'
import { FunnelManagerModal } from '../components/funnels/FunnelManagerModal'
import { FunnelBadge } from '../components/funnels/FunnelBadge'
import { useFunnels } from '../hooks/useFunnels'
import {
  usePatientsStorage, useTransactionsStorage, useProceduresStorage,
  useReportLinksStorage, useReportsStorage,
  useRelacionamentoLeadsStorage, useProtocoloLeadsStorage, useImportLead,
} from '../lib/supabase/gestao-storage'

type DrawerTab = 'visao360' | 'dados' | 'relacionamento' | 'protocolo' | 'financeiro'

const REPORT_ICON: Record<ReportType, React.ComponentType<any>> = {
  patient_profile_mapping: UserSearch,
  briefing_spin: Brain,
  performance_analysis: TrendingUp,
  protocol: ClipboardList,
  secretary_report: FileText,
}

// ----------------------------------------------------------------------------
// Util: normalizar nome para comparação fuzzy
// ----------------------------------------------------------------------------
function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
}

function namesMatch(a: string, b: string): 'exact' | 'partial' | 'none' {
  const na = normalize(a)
  const nb = normalize(b)
  if (na === nb) return 'exact'
  // partial = compartilham nome + sobrenome
  const tokensA = na.split(/\s+/).filter(t => t.length > 2)
  const tokensB = nb.split(/\s+/).filter(t => t.length > 2)
  const shared = tokensA.filter(t => tokensB.includes(t))
  if (shared.length >= 2) return 'partial'
  if (shared.length === 1 && (tokensA.length === 1 || tokensB.length === 1)) return 'partial'
  return 'none'
}

// ============================================================================
// Card do paciente na listagem
// ============================================================================
function PatientRow({ patient, onOpen, onDelete, reportCount, procedureCount }: {
  patient: MockPatient
  onOpen: () => void
  onDelete: () => void
  reportCount: number
  procedureCount: number
}) {
  const { liftProps } = useLiftOnClick()
  const [confirming, setConfirming] = useState(false)
  const initials = patient.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()

  const handleDeleteClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (confirming) {
      onDelete()
      setConfirming(false)
    } else {
      setConfirming(true)
      // Auto-cancela após 3s se não confirmar
      setTimeout(() => setConfirming(false), 3000)
    }
  }
  // Captura na fase pointer/mouseDOWN porque o lift dispara em mouseDOWN
  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation()
    e.preventDefault()
  }

  return (
    <div className="relative group mb-3">
      {/* Botão de exclusão — POSIÇÃO ABSOLUTA fora do clickable do card */}
      <div
        className={`absolute top-2 right-2 z-20 transition-opacity ${
          confirming ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
        }`}
        onPointerDown={stop}
        onMouseDown={stop}
        onTouchStart={stop}
        onClick={stop}
      >
        {confirming ? (
          <div className="flex items-center gap-1 glass glass--strong p-1 rounded-[10px] shadow-lg">
            <button
              type="button"
              onPointerDown={stop}
              onMouseDown={stop}
              onClick={(e) => { stop(e); onDelete(); setConfirming(false) }}
              className="px-2 py-1 bg-[#EF4444] text-white rounded-[8px] text-[10.5px] font-mono uppercase tracking-wider font-bold hover:bg-[#DC2626] transition-colors flex items-center gap-1"
              title="Confirmar exclusão"
            >
              <Trash2 className="w-3 h-3" /> Apagar
            </button>
            <button
              type="button"
              onPointerDown={stop}
              onMouseDown={stop}
              onClick={(e) => { stop(e); setConfirming(false) }}
              className="px-2 py-1 text-[#6B7A7D] hover:bg-white/60 rounded-[8px] text-[10.5px] font-mono uppercase tracking-wider font-semibold"
              title="Cancelar"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onPointerDown={stop}
            onMouseDown={stop}
            onClick={(e) => {
              stop(e)
              setConfirming(true)
              setTimeout(() => setConfirming(false), 3500)
            }}
            className="p-1.5 bg-white/80 backdrop-blur-sm text-[#6B7A7D] hover:text-[#EF4444] hover:bg-white rounded-[10px] shadow-md transition-colors"
            title="Apagar paciente"
            aria-label="Apagar paciente"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <article
        {...liftProps}
        onClick={onOpen}
        className="lift-target glass glass--strong p-4 cursor-pointer"
        role="button"
        tabIndex={0}
      >
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white flex items-center justify-center text-[14px] font-bold flex-shrink-0 shadow-sm">
            {initials}
          </div>
          <div className="flex-1 min-w-0 pr-8">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[15px] font-semibold text-[#414749] truncate">{patient.name}</h3>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] bg-white/50 px-2 py-0.5 rounded-full">
                {patient.specialty}
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1 text-[12px] text-[#6B7A7D] flex-wrap">
              <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{patient.phone}</span>
              <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />Última: {new Date(patient.lastVisit).toLocaleDateString('pt-BR')}</span>
            </div>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <FunnelBadge funnelId={patient.funnelId} />
              <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#10B981] bg-[#10B981]/10 px-2 py-0.5 rounded-full">
                <DollarSign className="w-3 h-3" /> R$ {patient.ltv.toLocaleString('pt-BR')} LTV
              </span>
              {reportCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#8B5CF6] bg-[#8B5CF6]/10 px-2 py-0.5 rounded-full">
                  <FileText className="w-3 h-3" /> {reportCount} relatório{reportCount > 1 ? 's' : ''}
                </span>
              )}
              {procedureCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded-full">
                  <Stethoscope className="w-3 h-3" /> {procedureCount} procedimento{procedureCount > 1 ? 's' : ''}
                </span>
              )}
              {patient.importantDatesCount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#EC4899] bg-[#EC4899]/10 px-2 py-0.5 rounded-full">
                  <Heart className="w-3 h-3" /> {patient.importantDatesCount} datas
                </span>
              )}
              {patient.pendingAmount > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#EF4444] bg-[#EF4444]/10 px-2 py-0.5 rounded-full">
                  Pendente: R$ {patient.pendingAmount}
                </span>
              )}
            </div>
          </div>
          <span className="text-[#22C55E] text-[18px] flex-shrink-0 self-center">→</span>
        </div>
      </article>
    </div>
  )
}

// ============================================================================
// Card de relatório vinculado (na Visão 360)
// ============================================================================
function LinkedReportCard({ report, onUnlink }: { report: MockReport; onUnlink: () => void }) {
  const { liftProps } = useLiftOnClick()
  const meta = REPORT_TYPE_META[report.type]
  const Icon = REPORT_ICON[report.type]
  const keyEntries = Object.entries(report.keyData)

  return (
    <article {...liftProps} className="lift-target glass p-4 cursor-pointer mb-3">
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-[12px] flex items-center justify-center flex-shrink-0"
          style={{ background: `${meta.color}1A`, color: meta.color }}
        >
          <Icon className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: meta.color }}>
                {meta.label}
              </p>
              <h4 className="text-[13.5px] font-semibold text-[#414749] truncate mt-0.5">{report.title}</h4>
              <p className="text-[11px] text-[#6B7A7D] mt-0.5 font-mono">
                {new Date(report.createdAt).toLocaleDateString('pt-BR')} ·{' '}
                {new Date(report.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); onUnlink() }}
              className="p-1 hover:bg-white/80 rounded-[8px] text-[#6B7A7D] hover:text-[#EF4444] transition-colors flex-shrink-0"
              title="Desvincular"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <p className="text-[12.5px] text-[#414749] mt-2 leading-relaxed">{report.summary}</p>

          {keyEntries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {keyEntries.map(([k, v]) => (
                <span
                  key={k}
                  className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-white/60 text-[#414749] border border-white/50"
                >
                  <span className="text-[#6B7A7D] uppercase tracking-wider">{k}:</span>{' '}
                  <strong>{v}</strong>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

// ============================================================================
// Modal: Vincular Relatório
// ============================================================================
function LinkReportModal({
  patient, alreadyLinkedIds, allReports, onClose, onLink,
}: {
  patient: MockPatient
  alreadyLinkedIds: string[]
  allReports: MockReport[]
  onClose: () => void
  onLink: (reportIds: string[]) => void
}) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState<'all' | ReportType>('all')

  // Computa sugestões + lista filtrada
  const items = useMemo(() => {
    const available = allReports.filter(r => !alreadyLinkedIds.includes(r.id))
    const ranked = available.map(r => ({
      report: r,
      match: namesMatch(r.patientNameInReport, patient.name),
    }))
    // Ordena: exact > partial > none, dentro de cada grupo por data desc
    ranked.sort((a, b) => {
      const order = { exact: 0, partial: 1, none: 2 }
      if (order[a.match] !== order[b.match]) return order[a.match] - order[b.match]
      return b.report.createdAt.localeCompare(a.report.createdAt)
    })

    let filtered = ranked
    if (filter !== 'all') filtered = filtered.filter(x => x.report.type === filter)
    const q = search.trim().toLowerCase()
    if (q) {
      filtered = filtered.filter(x =>
        x.report.title.toLowerCase().includes(q) ||
        x.report.patientNameInReport.toLowerCase().includes(q) ||
        x.report.summary.toLowerCase().includes(q)
      )
    }
    return filtered
  }, [allReports, alreadyLinkedIds, patient.name, filter, search])

  const suggestionCount = useMemo(
    () => items.filter(x => x.match !== 'none').length,
    [items]
  )

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleLink = () => {
    if (selected.size === 0) return
    onLink(Array.from(selected))
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[85vh] glass glass--strong flex flex-col">
        <div className="px-6 pt-5 pb-4 border-b border-white/30 flex items-start justify-between">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Vincular Relatórios</h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">
              Anexar à ficha de <strong>{patient.name}</strong>
              {suggestionCount > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 text-[#10B981] font-semibold">
                  <Sparkles className="w-3 h-3" /> {suggestionCount} sugest{suggestionCount > 1 ? 'ões' : 'ão'}
                </span>
              )}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        <div className="px-6 py-3 flex items-center gap-2 border-b border-white/30">
          <div className="flex-1 relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6B7A7D]" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por título, nome no relatório..."
              className="w-full pl-8 pr-3 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
            />
          </div>
          <select
            value={filter}
            onChange={e => setFilter(e.target.value as any)}
            className="px-3 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
          >
            <option value="all">Todos tipos</option>
            {(['patient_profile_mapping', 'briefing_spin', 'protocol'] as ReportType[]).map(t => (
              <option key={t} value={t}>{REPORT_TYPE_META[t].label}</option>
            ))}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <p className="text-[13px] text-[#6B7A7D] py-12 text-center italic">
              Nenhum relatório disponível para vincular.
            </p>
          ) : (
            <ul className="space-y-2">
              {items.map(({ report, match }) => {
                const meta = REPORT_TYPE_META[report.type]
                const Icon = REPORT_ICON[report.type]
                const isSelected = selected.has(report.id)
                return (
                  <li key={report.id}>
                    <button
                      type="button"
                      onClick={() => toggle(report.id)}
                      className={`w-full text-left glass p-3 flex items-start gap-3 transition-all ${
                        isSelected ? 'ring-2 ring-[#22C55E]' : 'hover:bg-white/70'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-[6px] flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                          isSelected ? 'bg-[#22C55E] text-white' : 'bg-white/60 border border-[#6B7A7D]/30'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                      </div>
                      <div
                        className="w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0"
                        style={{ background: `${meta.color}1A`, color: meta.color }}
                      >
                        <Icon className="w-4 h-4" strokeWidth={1.75} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: meta.color }}>
                            {meta.label}
                          </p>
                          {match === 'exact' && (
                            <span className="text-[9.5px] font-mono uppercase tracking-wider font-bold text-[#10B981] bg-[#10B981]/15 px-1.5 py-0.5 rounded-full">
                              ✦ Match exato
                            </span>
                          )}
                          {match === 'partial' && (
                            <span className="text-[9.5px] font-mono uppercase tracking-wider font-bold text-[#F59E0B] bg-[#F59E0B]/15 px-1.5 py-0.5 rounded-full">
                              ≈ Sugerido
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] font-semibold text-[#414749] truncate mt-0.5">{report.title}</p>
                        <p className="text-[11px] text-[#6B7A7D] mt-0.5">
                          Registrado como: <span className="font-semibold text-[#414749]">{report.patientNameInReport}</span> ·{' '}
                          {new Date(report.createdAt).toLocaleDateString('pt-BR')}
                        </p>
                        <p className="text-[11.5px] text-[#414749] mt-1 line-clamp-2">{report.summary}</p>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/30 flex items-center justify-between gap-3">
          <span className="text-[12px] text-[#6B7A7D]">
            {selected.size === 0 ? 'Selecione um ou mais relatórios' : `${selected.size} selecionado${selected.size > 1 ? 's' : ''}`}
          </span>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
              Cancelar
            </button>
            <button
              onClick={handleLink}
              disabled={selected.size === 0}
              className="px-4 py-2 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#22C55E] to-[#16A34A] shadow-md hover:shadow-lg transition-shadow disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Vincular {selected.size > 0 && `(${selected.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// Card de procedimento na timeline
// ============================================================================
function ProcedureCard({ procedure, onRemove }: { procedure: MockProcedure; onRemove: () => void }) {
  const { liftProps } = useLiftOnClick()
  return (
    <article {...liftProps} className="lift-target glass p-3.5 mb-2.5 cursor-pointer">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-[10px] bg-[#22C55E]/15 text-[#16A34A] flex items-center justify-center flex-shrink-0">
          <Activity className="w-4 h-4" strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-[13.5px] font-semibold text-[#414749]">{procedure.type}</h4>
                <span className="text-[10.5px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                  {new Date(procedure.date).toLocaleDateString('pt-BR')}
                </span>
              </div>
              <p className="text-[12px] text-[#414749] mt-1 leading-relaxed">{procedure.description}</p>
            </div>
            <button
              onClick={(e) => { e.stopPropagation(); onRemove() }}
              className="p-1 hover:bg-white/80 rounded-[8px] text-[#6B7A7D] hover:text-[#EF4444] transition-colors flex-shrink-0"
              title="Remover"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {procedure.amount !== undefined && (
              <span className="text-[11px] font-mono font-semibold text-[#10B981] bg-[#10B981]/10 px-2 py-0.5 rounded-full">
                R$ {procedure.amount.toLocaleString('pt-BR')}
              </span>
            )}
            {procedure.suppliesUsed?.map((s, i) => (
              <span key={i} className="text-[10.5px] font-mono text-[#3B82F6] bg-[#3B82F6]/10 px-2 py-0.5 rounded-full">
                {s.name} ×{s.quantity}
              </span>
            ))}
            {procedure.outcome && (
              <span className="text-[10.5px] text-[#6B7A7D] italic">· {procedure.outcome}</span>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

// ============================================================================
// Modal: Adicionar Procedimento
// ============================================================================
function AddProcedureModal({ patient, onClose, onSave }: {
  patient: MockPatient
  onClose: () => void
  onSave: (p: MockProcedure) => void
}) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [type, setType] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [outcome, setOutcome] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      id: `pr-new-${Date.now()}`,
      patientId: patient.id,
      date,
      type: type || 'Procedimento',
      description: description || 'Sem descrição',
      amount: amount ? parseFloat(amount) : undefined,
      outcome: outcome || undefined,
    })
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-md glass glass--strong p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Adicionar procedimento</h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">{patient.name}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Data</span>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Valor (R$)</span>
              <input
                type="number"
                step="0.01"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0,00"
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Tipo de procedimento</span>
            <input
              type="text"
              required
              value={type}
              onChange={e => setType(e.target.value)}
              placeholder="Ex: Consulta, Botox, Cateterismo..."
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Descrição</span>
            <textarea
              required
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="O que foi feito, observações relevantes..."
              rows={3}
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 resize-none"
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Resultado / observação (opcional)</span>
            <input
              type="text"
              value={outcome}
              onChange={e => setOutcome(e.target.value)}
              placeholder="Ex: Sem intercorrências"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
            />
          </label>
        </div>

        <div className="flex gap-2 mt-6">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
            Cancelar
          </button>
          <button type="submit" className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#22C55E] to-[#16A34A] shadow-md hover:shadow-lg transition-shadow">
            Salvar procedimento
          </button>
        </div>
      </form>
    </div>
  )
}

// ============================================================================
// Drawer do paciente — Visão 360 + outras abas
// ============================================================================
function PatientDrawer({
  patient, transactions, linkedReports, procedures, availableReports,
  onClose, onLinkReports, onUnlinkReport, onAddProcedure, onRemoveProcedure,
}: {
  patient: MockPatient
  transactions: MockTransaction[]
  linkedReports: MockReport[]
  procedures: MockProcedure[]
  availableReports: MockReport[]
  onClose: () => void
  onLinkReports: (ids: string[]) => void
  onUnlinkReport: (id: string) => void
  onAddProcedure: (p: MockProcedure) => void
  onRemoveProcedure: (id: string) => void
}) {
  const navigate = useNavigate()
  const [tab, setTab] = useState<DrawerTab>('visao360')
  const [showLink, setShowLink] = useState(false)
  const [showAddProc, setShowAddProc] = useState(false)
  const [showPrepare, setShowPrepare] = useState(false)

  // Contagens por seção para o modal de preparação
  const sectionCounts = {
    mapeamento: linkedReports.filter(r => r.type === 'patient_profile_mapping').length,
    spin: linkedReports.filter(r => r.type === 'briefing_spin').length,
    protocolo: linkedReports.filter(r => r.type === 'protocol').length,
    procedimentos: procedures.length,
    financeiro: transactions.filter(t => t.patientId === patient.id).length,
  }

  const openPainel = (sections: PanelSection[]) => {
    navigate(`/pacientes/${patient.id}?show=${encodeSections(sections)}`)
  }

  const initials = patient.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()
  const patientTx = transactions.filter(t => t.patientId === patient.id).sort((a, b) => b.dueDate.localeCompare(a.dueDate))
  const sortedProcedures = [...procedures].sort((a, b) => b.date.localeCompare(a.date))
  const sortedReports = [...linkedReports].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const totalProceduresValue = procedures.reduce((sum, p) => sum + (p.amount || 0), 0)

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/30 backdrop-blur-sm" onClick={onClose} />
      <aside className="relative w-full max-w-[580px] h-full glass glass--strong !rounded-none overflow-y-auto">
        <div className="sticky top-0 z-10 px-6 pt-6 pb-4 bg-[var(--lg-bg-strong)] backdrop-blur-xl border-b border-white/30">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white flex items-center justify-center text-[18px] font-bold flex-shrink-0 shadow-md">
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-[18px] font-bold text-[#414749] truncate">{patient.name}</h2>
                <p className="text-[12px] text-[#6B7A7D]">{patient.age} anos · {patient.specialty}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowPrepare(true)}
                className="px-2.5 py-1.5 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[10px] text-[11.5px] font-semibold flex items-center gap-1.5 shadow-sm hover:shadow-md transition-shadow"
                title="Abrir painel completo"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Painel
              </button>
              <button onClick={onClose} className="p-2 hover:bg-white/60 rounded-[12px] transition-colors">
                <X className="w-5 h-5 text-[#6B7A7D]" />
              </button>
            </div>
          </div>

          <button
            onClick={() => navigate(`/pacientes/${patient.id}`)}
            className="w-full mb-3 px-3 py-2 bg-white/50 hover:bg-white/80 border border-[#22C55E]/30 text-[#16A34A] rounded-[10px] text-[12px] font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Abrir painel completo →
          </button>

          <div className="flex gap-1 p-1 bg-white/40 rounded-[12px] overflow-x-auto">
            {([
              { id: 'visao360',       label: 'Visão 360' },
              { id: 'dados',          label: 'Dados' },
              { id: 'relacionamento', label: 'Relac.' },
              { id: 'protocolo',      label: 'Plano' },
              { id: 'financeiro',     label: 'Financeiro' },
            ] as { id: DrawerTab; label: string }[]).map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex-1 min-w-fit px-3 py-2 rounded-[10px] text-[12px] font-semibold transition-all whitespace-nowrap ${
                  tab === t.id ? 'bg-white text-[#22C55E] shadow-sm' : 'text-[#6B7A7D] hover:text-[#414749]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-6 py-5">
          {tab === 'visao360' && (
            <div className="space-y-6">
              {/* KPIs do overview */}
              <div className="grid grid-cols-4 gap-2">
                <Mini label="Relatórios" value={String(sortedReports.length)} color="#8B5CF6" />
                <Mini label="Procedimentos" value={String(procedures.length)} color="#22C55E" />
                <Mini label="LTV" value={`R$ ${patient.ltv.toLocaleString('pt-BR')}`} color="#10B981" />
                <Mini label="Total proc." value={`R$ ${totalProceduresValue.toLocaleString('pt-BR')}`} color="#F59E0B" />
              </div>

              {/* Relatórios Vinculados */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#8B5CF6]" />
                    <h3 className="text-[13px] font-bold text-[#414749]">Relatórios Vinculados</h3>
                    <span className="text-[10px] font-mono text-[#6B7A7D]">{sortedReports.length}</span>
                  </div>
                  <button
                    onClick={() => setShowLink(true)}
                    className="text-[11px] font-semibold text-[#22C55E] hover:text-[#16A34A] flex items-center gap-1 px-2 py-1 rounded-[8px] hover:bg-white/60 transition-colors"
                  >
                    <Link2 className="w-3 h-3" /> Vincular
                  </button>
                </div>
                {sortedReports.length === 0 ? (
                  <button
                    onClick={() => setShowLink(true)}
                    className="w-full glass p-5 text-center border-2 border-dashed border-white/60 hover:bg-white/50 transition-colors"
                  >
                    <FileText className="w-7 h-7 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
                    <p className="text-[12.5px] text-[#6B7A7D]">Nenhum relatório vinculado ainda.</p>
                    <p className="text-[11px] text-[#22C55E] font-semibold mt-1">+ Vincular relatórios</p>
                  </button>
                ) : (
                  <div>
                    {sortedReports.map(r => (
                      <LinkedReportCard
                        key={r.id}
                        report={r}
                        onUnlink={() => onUnlinkReport(r.id)}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Histórico de Procedimentos */}
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Stethoscope className="w-4 h-4 text-[#22C55E]" />
                    <h3 className="text-[13px] font-bold text-[#414749]">Histórico de Procedimentos</h3>
                    <span className="text-[10px] font-mono text-[#6B7A7D]">{procedures.length}</span>
                  </div>
                  <button
                    onClick={() => setShowAddProc(true)}
                    className="text-[11px] font-semibold text-[#22C55E] hover:text-[#16A34A] flex items-center gap-1 px-2 py-1 rounded-[8px] hover:bg-white/60 transition-colors"
                  >
                    <Plus className="w-3 h-3" /> Adicionar
                  </button>
                </div>
                {sortedProcedures.length === 0 ? (
                  <button
                    onClick={() => setShowAddProc(true)}
                    className="w-full glass p-5 text-center border-2 border-dashed border-white/60 hover:bg-white/50 transition-colors"
                  >
                    <Stethoscope className="w-7 h-7 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
                    <p className="text-[12.5px] text-[#6B7A7D]">Sem procedimentos registrados.</p>
                    <p className="text-[11px] text-[#22C55E] font-semibold mt-1">+ Adicionar procedimento</p>
                  </button>
                ) : (
                  <div>
                    {sortedProcedures.map(p => (
                      <ProcedureCard
                        key={p.id}
                        procedure={p}
                        onRemove={() => onRemoveProcedure(p.id)}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'dados' && (
            <div className="space-y-4">
              <DataField icon={<Phone className="w-4 h-4" />} label="Telefone" value={patient.phone} />
              <DataField icon={<Mail className="w-4 h-4" />} label="E-mail" value={patient.email} />
              <DataField icon={<Cake className="w-4 h-4" />} label="Aniversário" value={new Date(patient.birthday).toLocaleDateString('pt-BR')} />
              <DataField icon={<Calendar className="w-4 h-4" />} label="Primeira consulta" value={new Date(patient.firstVisit).toLocaleDateString('pt-BR')} />
              <DataField icon={<Calendar className="w-4 h-4" />} label="Última visita" value={new Date(patient.lastVisit).toLocaleDateString('pt-BR')} />
              <div className="pt-3 border-t border-white/40">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Observações</p>
                <p className="text-[13px] text-[#414749] leading-relaxed">{patient.notes}</p>
              </div>
            </div>
          )}

          {tab === 'relacionamento' && (
            <div className="text-center py-12">
              <Heart className="w-10 h-10 text-[#EC4899] mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-[14px] font-semibold text-[#414749]">{patient.importantDatesCount} datas importantes</p>
              <p className="text-[12px] text-[#6B7A7D] mt-1">Visualização completa em <strong>Relacionamento</strong></p>
            </div>
          )}

          {tab === 'protocolo' && (
            <div className="text-center py-12">
              <ClipboardList className="w-10 h-10 text-[#8B5CF6] mx-auto mb-3" strokeWidth={1.5} />
              <p className="text-[14px] font-semibold text-[#414749]">
                {patient.hasProtocol ? 'Plano de acompanhamento ativo' : 'Sem plano de acompanhamento'}
              </p>
              <p className="text-[12px] text-[#6B7A7D] mt-1">Gerenciar em <strong>Plano de Acompanhamento</strong></p>
            </div>
          )}

          {tab === 'financeiro' && (
            <div>
              <div className="grid grid-cols-3 gap-3 mb-5">
                <KpiTile label="LTV" value={`R$ ${patient.ltv.toLocaleString('pt-BR')}`} color="#10B981" />
                <KpiTile label="Pagamentos" value={String(patient.paymentsCount)} color="#22C55E" />
                <KpiTile label="Pendente" value={`R$ ${patient.pendingAmount}`} color={patient.pendingAmount > 0 ? '#EF4444' : '#6B7A7D'} />
              </div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Histórico</p>
              <div className="space-y-2">
                {patientTx.length === 0 ? (
                  <p className="text-[12px] text-[#6B7A7D] italic">Sem lançamentos.</p>
                ) : (
                  patientTx.map(t => (
                    <div key={t.id} className="glass p-3 flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-semibold text-[#414749] truncate">{t.description}</p>
                        <p className="text-[11px] text-[#6B7A7D]">{new Date(t.dueDate).toLocaleDateString('pt-BR')} · {t.category}</p>
                      </div>
                      <div className={`text-[14px] font-bold tabular-nums ${t.kind === 'income' ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
                        {t.kind === 'income' ? '+' : '−'}R$ {t.amount.toLocaleString('pt-BR')}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {showLink && (
        <LinkReportModal
          patient={patient}
          alreadyLinkedIds={linkedReports.map(r => r.id)}
          allReports={availableReports}
          onClose={() => setShowLink(false)}
          onLink={(ids) => { onLinkReports(ids); setShowLink(false) }}
        />
      )}

      {showAddProc && (
        <AddProcedureModal
          patient={patient}
          onClose={() => setShowAddProc(false)}
          onSave={(p) => { onAddProcedure(p); setShowAddProc(false) }}
        />
      )}

      {showPrepare && (
        <PreparePanelModal
          patientName={patient.name}
          counts={sectionCounts}
          mode="open"
          onClose={() => setShowPrepare(false)}
          onConfirm={(sections) => { setShowPrepare(false); openPainel(sections) }}
        />
      )}
    </div>
  )
}

// ============================================================================
// Componentes pequenos
// ============================================================================
function DataField({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-[10px] bg-[#22C55E]/10 text-[#22C55E] flex items-center justify-center flex-shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">{label}</p>
        <p className="text-[13.5px] font-semibold text-[#414749] truncate">{value}</p>
      </div>
    </div>
  )
}

function KpiTile({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="glass p-3 text-center">
      <p className="text-[9px] font-mono uppercase tracking-wider text-[#6B7A7D]">{label}</p>
      <p className="text-[15px] font-bold mt-1 tabular-nums" style={{ color }}>{value}</p>
    </div>
  )
}

function Mini({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="glass !rounded-[10px] p-2 text-center">
      <p className="text-[9px] font-mono uppercase tracking-wider text-[#6B7A7D]">{label}</p>
      <p className="text-[12px] font-bold mt-0.5 tabular-nums" style={{ color }}>{value}</p>
    </div>
  )
}

// ============================================================================
// Página principal
// ============================================================================
export default function PacientesPage() {
  // Persistência local (localStorage) — substituível por Supabase
  const [patients, setPatients] = usePatientsStorage()
  const [transactions] = useTransactionsStorage()
  const [reportLinks, setReportLinks] = useReportLinksStorage()
  const [procedures, setProcedures] = useProceduresStorage()
  const [reports] = useReportsStorage()

  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<MockPatient | null>(null)
  const [funnelFilter, setFunnelFilter] = useState<string>('all')
  const [funnelManagerOpen, setFunnelManagerOpen] = useState(false)
  const { activeFunnels } = useFunnels()

  // Estados dos modais de cadastro/importação
  const [showNew, setShowNew] = useState(false)
  const [showImport, setShowImport] = useState<null | 'relacionamento' | 'protocolo'>(null)

  // Leads reais do banco (não importados ainda)
  const relacionamentoLeadsFromDb = useRelacionamentoLeadsStorage()
  const protocoloLeadsFromDb = useProtocoloLeadsStorage()
  const { importRelacionamento, importProtocolo } = useImportLead()

  const filtered = useMemo(() => {
    let list = patients
    if (funnelFilter !== 'all') {
      list = funnelFilter === 'none'
        ? list.filter(p => !p.funnelId)
        : list.filter(p => p.funnelId === funnelFilter)
    }
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.phone.includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.specialty.toLowerCase().includes(q)
    )
  }, [patients, search, funnelFilter])

  const getLinkedReports = (patientId: string): MockReport[] => {
    const ids = reportLinks[patientId] || []
    return ids.map(id => reports.find(r => r.id === id)).filter((r): r is MockReport => !!r)
  }

  const getProcedures = (patientId: string): MockProcedure[] =>
    procedures.filter(p => p.patientId === patientId)

  const handleLinkReports = (patientId: string, reportIds: string[]) => {
    setReportLinks(prev => ({
      ...prev,
      [patientId]: [...new Set([...(prev[patientId] || []), ...reportIds])],
    }))
  }

  const handleUnlinkReport = (patientId: string, reportId: string) => {
    setReportLinks(prev => ({
      ...prev,
      [patientId]: (prev[patientId] || []).filter(id => id !== reportId),
    }))
  }

  const handleAddProcedure = (procedure: MockProcedure) => {
    setProcedures(prev => [procedure, ...prev])
  }

  const handleRemoveProcedure = (id: string) => {
    setProcedures(prev => prev.filter(p => p.id !== id))
  }

  // Apaga (arquiva) um paciente — soft delete via archived_at no Supabase
  const handleDeletePatient = (id: string) => {
    setPatients(prev => prev.filter(p => p.id !== id))
    // Fecha drawer se estava aberto neste paciente
    if (selected?.id === id) setSelected(null)
  }

  // Adiciona um novo paciente (cadastro manual)
  const handleCreatePatient = (data: Omit<MockPatient, 'id' | 'ltv' | 'paymentsCount' | 'pendingAmount' | 'hasProtocol' | 'importantDatesCount'>) => {
    const newPatient: MockPatient = {
      ...data,
      id: `p-new-${Date.now()}`,
      ltv: 0,
      paymentsCount: 0,
      pendingAmount: 0,
      hasProtocol: false,
      importantDatesCount: 0,
    }
    setPatients(prev => [newPatient, ...prev])
    setShowNew(false)
  }

  // Importa um lead de Relacionamento (via RPC import_lead_to_patient — atômico no banco)
  const handleImportRelacionamento = async (lead: RelacionamentoLead, _mode: 'new' | { mergeWith: string }) => {
    try {
      await importRelacionamento(lead)
    } catch (err) {
      console.error('[import:relacionamento] falhou:', err)
      alert(`Falha ao importar ${lead.name}: ${(err as Error).message}`)
    }
  }

  // Importa um lead de Protocolo (via RPC + auto-vincula relatórios encontrados)
  const handleImportProtocolo = async (lead: ProtocoloLead, _mode: 'new' | { mergeWith: string }) => {
    try {
      await importProtocolo(lead)
    } catch (err) {
      console.error('[import:protocolo] falhou:', err)
      alert(`Falha ao importar ${lead.name}: ${(err as Error).message}`)
    }
  }

  // Leads disponíveis (vêm do banco já filtrados pelos import_log)
  const availableRelacionamentoLeads = relacionamentoLeadsFromDb
  const availableProtocoloLeads = protocoloLeadsFromDb

  return (
    <div className="max-w-6xl mx-auto">
      <header className="mb-6">
        <h1 className="text-[28px] font-bold text-[#414749]">Pacientes</h1>
        <p className="text-[14px] text-[#6B7A7D] mt-1">
          Cadastro central · {patients.length} ativos · Cada ficha consolida relatórios e procedimentos
        </p>
      </header>

      <div className="glass glass--strong p-4 mb-6 flex items-center gap-3">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nome, telefone, e-mail, especialidade..."
            className="w-full pl-10 pr-4 py-2.5 bg-white/60 border border-white/50 rounded-[12px] text-[13.5px] text-[#414749] placeholder-[#6B7A7D] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
          />
        </div>
        <select
          value={funnelFilter}
          onChange={e => setFunnelFilter(e.target.value)}
          title="Filtrar por funil de origem"
          className="px-3 py-2.5 bg-white/60 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
        >
          <option value="all">Todos os funis</option>
          {activeFunnels.map(f => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
          <option value="none">Sem funil</option>
        </select>
        <button
          onClick={() => setFunnelManagerOpen(true)}
          title="Gerenciar funis de origem"
          className="inline-flex items-center gap-1.5 px-3 py-2.5 bg-white/60 border border-white/50 hover:border-[#22C55E] hover:bg-[#F0FDF4] text-[#6B7A7D] hover:text-[#16A34A] rounded-[12px] transition-colors font-medium text-[13px] flex-shrink-0"
        >
          <Filter className="w-3.5 h-3.5" strokeWidth={1.75} />
          Funis
        </button>
        <AddPatientDropdown
          relacionamentoCount={availableRelacionamentoLeads.length}
          protocoloCount={availableProtocoloLeads.length}
          onNew={() => setShowNew(true)}
          onImportRelacionamento={() => setShowImport('relacionamento')}
          onImportProtocolo={() => setShowImport('protocolo')}
        />
      </div>

      <FunnelManagerModal isOpen={funnelManagerOpen} onClose={() => setFunnelManagerOpen(false)} />

      <div>
        {filtered.length === 0 ? (
          patients.length === 0 ? (
            <EmptyStateNoPatients
              onNew={() => setShowNew(true)}
              onImportRelacionamento={() => setShowImport('relacionamento')}
              onImportProtocolo={() => setShowImport('protocolo')}
              relacionamentoCount={availableRelacionamentoLeads.length}
              protocoloCount={availableProtocoloLeads.length}
            />
          ) : (
            <div className="glass p-8 text-center">
              <Search className="w-10 h-10 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
              <p className="text-[14px] font-semibold text-[#414749]">Nenhum paciente encontrado</p>
              <p className="text-[12px] text-[#6B7A7D] mt-1">Tente ajustar os filtros ou busque outro termo.</p>
            </div>
          )
        ) : (
          filtered.map(p => (
            <PatientRow
              key={p.id}
              patient={p}
              onOpen={() => setSelected(p)}
              onDelete={() => handleDeletePatient(p.id)}
              reportCount={(reportLinks[p.id] || []).length}
              procedureCount={getProcedures(p.id).length}
            />
          ))
        )}
      </div>



      {selected && (
        <PatientDrawer
          patient={selected}
          transactions={transactions}
          linkedReports={getLinkedReports(selected.id)}
          procedures={getProcedures(selected.id)}
          availableReports={reports}
          onClose={() => setSelected(null)}
          onLinkReports={(ids) => handleLinkReports(selected.id, ids)}
          onUnlinkReport={(id) => handleUnlinkReport(selected.id, id)}
          onAddProcedure={handleAddProcedure}
          onRemoveProcedure={handleRemoveProcedure}
        />
      )}

      {showNew && (
        <NewPatientModal
          onClose={() => setShowNew(false)}
          onSave={handleCreatePatient}
        />
      )}

      {showImport === 'relacionamento' && (
        <ImportRelacionamentoModal
          leads={availableRelacionamentoLeads}
          existingPatients={patients}
          onClose={() => setShowImport(null)}
          onImport={handleImportRelacionamento}
        />
      )}

      {showImport === 'protocolo' && (
        <ImportProtocoloModal
          leads={availableProtocoloLeads}
          existingPatients={patients}
          onClose={() => setShowImport(null)}
          onImport={handleImportProtocolo}
        />
      )}
    </div>
  )
}

// ============================================================================
// AddPatientDropdown — botão "+ Adicionar" com 3 opções
// ============================================================================
function AddPatientDropdown({
  relacionamentoCount, protocoloCount,
  onNew, onImportRelacionamento, onImportProtocolo,
}: {
  relacionamentoCount: number
  protocoloCount: number
  onNew: () => void
  onImportRelacionamento: () => void
  onImportProtocolo: () => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(v => !v)}
        className="px-4 py-2.5 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[12px] text-[13.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
      >
        <Plus className="w-4 h-4" /> Adicionar <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 glass glass--strong rounded-[14px] overflow-hidden z-50 shadow-xl">
          <button
            onClick={() => { setOpen(false); onNew() }}
            className="w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-white/60 transition-colors"
          >
            <div className="w-8 h-8 rounded-[10px] bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center flex-shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#414749]">Cadastrar manualmente</p>
              <p className="text-[11px] text-[#6B7A7D] mt-0.5">Preencher os dados de um paciente novo</p>
            </div>
          </button>

          <div className="h-px bg-white/40" />

          <button
            onClick={() => { setOpen(false); onImportRelacionamento() }}
            className="w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-white/60 transition-colors"
          >
            <div className="w-8 h-8 rounded-[10px] bg-[#EC4899]/15 text-[#EC4899] flex items-center justify-center flex-shrink-0">
              <Heart className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[#414749]">Importar de Relacionamento</p>
                {relacionamentoCount > 0 && (
                  <span className="text-[10px] font-mono font-bold text-[#EC4899] bg-[#EC4899]/15 px-1.5 py-0.5 rounded-full">
                    {relacionamentoCount}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#6B7A7D] mt-0.5">Trazer leads do módulo Relacionamento</p>
            </div>
          </button>

          <div className="h-px bg-white/40" />

          <button
            onClick={() => { setOpen(false); onImportProtocolo() }}
            className="w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-white/60 transition-colors"
          >
            <div className="w-8 h-8 rounded-[10px] bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center flex-shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-semibold text-[#414749]">Importar de Protocolo</p>
                {protocoloCount > 0 && (
                  <span className="text-[10px] font-mono font-bold text-[#F59E0B] bg-[#F59E0B]/15 px-1.5 py-0.5 rounded-full">
                    {protocoloCount}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#6B7A7D] mt-0.5">Trazer pacientes com protocolos ativos</p>
            </div>
          </button>
        </div>
      )}
    </div>
  )
}

// ============================================================================
// NewPatientModal — formulário de cadastro manual
// ============================================================================
function NewPatientModal({ onClose, onSave }: {
  onClose: () => void
  onSave: (p: Omit<MockPatient, 'id' | 'ltv' | 'paymentsCount' | 'pendingAmount' | 'hasProtocol' | 'importantDatesCount'>) => void
}) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [birthday, setBirthday] = useState('')
  const [notes, setNotes] = useState('')
  const [funnelId, setFunnelId] = useState<string | undefined>(undefined)
  const [funnelManagerOpen, setFunnelManagerOpen] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const age = birthday ? new Date().getFullYear() - new Date(birthday).getFullYear() : 0
    const today = new Date().toISOString().slice(0, 10)
    onSave({
      name: name.trim(),
      phone: phone.trim() || '—',
      email: email.trim() || '—',
      birthday: birthday || '1980-01-01',
      age,
      specialty: 'A definir',
      firstVisit: today,
      lastVisit: today,
      notes: notes.trim(),
      funnelId,
    })
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-lg max-h-[90vh] overflow-hidden glass glass--strong flex flex-col">
        <div className="flex items-center justify-between p-6 pb-4 flex-shrink-0">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Cadastrar novo paciente</h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">Preencha os dados básicos. Pode complementar depois.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-2 space-y-4">
          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Nome completo *</span>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ex: Maria Silva Oliveira"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13.5px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              autoFocus
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Telefone</span>
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="(11) 98765-4321"
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              />
            </label>
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Aniversário</span>
              <input
                type="date"
                value={birthday}
                onChange={e => setBirthday(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">E-mail</span>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="paciente@email.com"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
            />
          </label>

          <FunnelSelect
            value={funnelId}
            onChange={setFunnelId}
            onManage={() => setFunnelManagerOpen(true)}
            className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
          />

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Observações iniciais</span>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Histórico, anotações, motivo da consulta..."
              rows={3}
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 resize-none"
            />
          </label>
        </div>

        <div className="flex gap-2 p-6 pt-4 flex-shrink-0 border-t border-white/30">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
            Cancelar
          </button>
          <button type="submit" disabled={!name.trim()} className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#22C55E] to-[#16A34A] shadow-md hover:shadow-lg transition-shadow disabled:opacity-40 disabled:cursor-not-allowed">
            Cadastrar paciente
          </button>
        </div>
      </form>

      <FunnelManagerModal isOpen={funnelManagerOpen} onClose={() => setFunnelManagerOpen(false)} />
    </div>
  )
}

// ============================================================================
// Util compartilhado: match fuzzy de nome para detecção de duplicidade
// ============================================================================
function normalizeName(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
}
function nameSimilarity(a: string, b: string): 'exact' | 'partial' | 'none' {
  const na = normalizeName(a)
  const nb = normalizeName(b)
  if (na === nb) return 'exact'
  const ta = na.split(/\s+/).filter(t => t.length > 2)
  const tb = nb.split(/\s+/).filter(t => t.length > 2)
  const shared = ta.filter(t => tb.includes(t))
  if (shared.length >= 2) return 'partial'
  return 'none'
}

// ============================================================================
// ImportRelacionamentoModal
// ============================================================================
function ImportRelacionamentoModal({ leads, existingPatients, onClose, onImport }: {
  leads: RelacionamentoLead[]
  existingPatients: MockPatient[]
  onClose: () => void
  onImport: (lead: RelacionamentoLead, mode: 'new' | { mergeWith: string }) => void
}) {
  return (
    <ImportModalShell
      title="Importar de Relacionamento"
      subtitle={`${leads.length} leads disponíveis no módulo Relacionamento`}
      accentColor="#EC4899"
      onClose={onClose}
      emptyMessage="Nenhum lead novo no módulo Relacionamento."
    >
      {leads.map(lead => {
        // Detecta possível duplicata
        const match = existingPatients.find(p => nameSimilarity(p.name, lead.name) !== 'none')
        return (
          <li key={lead.id} className="glass p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[10px] bg-[#EC4899]/15 text-[#EC4899] flex items-center justify-center flex-shrink-0">
                <Heart className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-[14px] font-semibold text-[#414749]">{lead.name}</h4>
                  {match && (
                    <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#F59E0B] bg-[#F59E0B]/15 px-1.5 py-0.5 rounded-full">
                      ≈ similar: {match.name.split(' ').slice(0, 2).join(' ')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1 flex-wrap text-[11.5px] text-[#6B7A7D]">
                  {lead.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{lead.phone}</span>}
                  {lead.birthday && <span className="flex items-center gap-1"><Cake className="w-3 h-3" />{new Date(lead.birthday).toLocaleDateString('pt-BR')}</span>}
                  {lead.importantDatesCount > 0 && (
                    <span className="text-[#EC4899] font-semibold">
                      {lead.importantDatesCount} {lead.importantDatesCount === 1 ? 'data' : 'datas'} importantes
                    </span>
                  )}
                </div>
                {lead.notes && <p className="text-[12px] text-[#414749] mt-2 leading-relaxed">{lead.notes}</p>}
                <div className="flex flex-wrap gap-2 mt-3">
                  {match ? (
                    <>
                      <button
                        onClick={() => onImport(lead, { mergeWith: match.id })}
                        className="px-3 py-1.5 text-[11.5px] font-semibold bg-[#F59E0B] text-white rounded-[8px] flex items-center gap-1.5 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <ArrowRight className="w-3 h-3" /> Complementar ficha existente
                      </button>
                      <button
                        onClick={() => onImport(lead, 'new')}
                        className="px-3 py-1.5 text-[11.5px] font-semibold bg-white/60 text-[#414749] border border-white/50 rounded-[8px] flex items-center gap-1.5 hover:bg-white/80"
                      >
                        <UserPlus className="w-3 h-3" /> Criar mesmo assim
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => onImport(lead, 'new')}
                      className="px-3 py-1.5 text-[11.5px] font-semibold bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[8px] flex items-center gap-1.5 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <Download className="w-3 h-3" /> Importar como novo
                    </button>
                  )}
                </div>
              </div>
            </div>
          </li>
        )
      })}
    </ImportModalShell>
  )
}

// ============================================================================
// ImportProtocoloModal
// ============================================================================
function ImportProtocoloModal({ leads, existingPatients, onClose, onImport }: {
  leads: ProtocoloLead[]
  existingPatients: MockPatient[]
  onClose: () => void
  onImport: (lead: ProtocoloLead, mode: 'new' | { mergeWith: string }) => void
}) {
  return (
    <ImportModalShell
      title="Importar de Protocolo"
      subtitle={`${leads.length} pacientes com protocolo disponíveis para importar`}
      accentColor="#F59E0B"
      onClose={onClose}
      emptyMessage="Nenhum paciente novo no módulo Protocolo."
    >
      {leads.map(lead => {
        const match = existingPatients.find(p => nameSimilarity(p.name, lead.name) !== 'none')
        const STATUS_COLOR: Record<string, string> = { ativo: '#10B981', concluído: '#6B7A7D', pausado: '#F59E0B' }
        return (
          <li key={lead.id} className="glass p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[10px] bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center flex-shrink-0">
                <ClipboardList className="w-5 h-5" strokeWidth={1.75} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-[14px] font-semibold text-[#414749]">{lead.name}</h4>
                  <span
                    className="text-[10px] font-mono uppercase tracking-wider font-bold px-1.5 py-0.5 rounded-full"
                    style={{ color: STATUS_COLOR[lead.protocolStatus], background: `${STATUS_COLOR[lead.protocolStatus]}1A` }}
                  >
                    {lead.protocolStatus}
                  </span>
                  {match && (
                    <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[#F59E0B] bg-[#F59E0B]/15 px-1.5 py-0.5 rounded-full">
                      ≈ similar: {match.name.split(' ').slice(0, 2).join(' ')}
                    </span>
                  )}
                </div>
                <p className="text-[12.5px] text-[#414749] mt-1 font-semibold">{lead.protocolName}</p>
                <div className="flex items-center gap-3 mt-1 flex-wrap text-[11.5px] text-[#6B7A7D]">
                  {lead.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{lead.phone}</span>}
                  <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />Início: {new Date(lead.protocolStartDate).toLocaleDateString('pt-BR')}</span>
                  {lead.specialty && <span className="text-[#16A34A]">{lead.specialty}</span>}
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  {match ? (
                    <>
                      <button
                        onClick={() => onImport(lead, { mergeWith: match.id })}
                        className="px-3 py-1.5 text-[11.5px] font-semibold bg-[#F59E0B] text-white rounded-[8px] flex items-center gap-1.5 shadow-sm hover:shadow-md transition-shadow"
                      >
                        <ArrowRight className="w-3 h-3" /> Complementar ficha existente
                      </button>
                      <button
                        onClick={() => onImport(lead, 'new')}
                        className="px-3 py-1.5 text-[11.5px] font-semibold bg-white/60 text-[#414749] border border-white/50 rounded-[8px] flex items-center gap-1.5 hover:bg-white/80"
                      >
                        <UserPlus className="w-3 h-3" /> Criar mesmo assim
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => onImport(lead, 'new')}
                      className="px-3 py-1.5 text-[11.5px] font-semibold bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[8px] flex items-center gap-1.5 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <Download className="w-3 h-3" /> Importar como novo
                    </button>
                  )}
                </div>
              </div>
            </div>
          </li>
        )
      })}
    </ImportModalShell>
  )
}

// ============================================================================
// ImportModalShell — wrapper visual compartilhado
// ============================================================================
function ImportModalShell({
  title, subtitle, accentColor, onClose, emptyMessage, children,
}: {
  title: string
  subtitle: string
  accentColor: string
  onClose: () => void
  emptyMessage: string
  children: React.ReactNode
}) {
  const isEmpty = Array.isArray(children) ? children.length === 0 : !children

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-2xl max-h-[85vh] glass glass--strong flex flex-col">
        <div className="px-6 pt-5 pb-4 border-b border-white/30 flex items-start justify-between" style={{ borderTopColor: accentColor, borderTopWidth: 3 }}>
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">{title}</h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">{subtitle}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {isEmpty ? (
            <p className="text-[13px] text-[#6B7A7D] py-12 text-center italic">{emptyMessage}</p>
          ) : (
            <ul className="space-y-2.5">{children}</ul>
          )}
        </div>

        <div className="px-6 py-3 border-t border-white/30 flex items-center justify-between gap-3">
          <p className="text-[11px] text-[#6B7A7D] italic">
            Pacientes "similares" oferecem opção de complementar ficha existente.
          </p>
          <button onClick={onClose} className="px-4 py-1.5 rounded-[10px] text-[12.5px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}

// ============================================================================
// EmptyStateNoPatients — primeira visita, sem nenhum paciente
// ============================================================================
function EmptyStateNoPatients({
  onNew, onImportRelacionamento, onImportProtocolo, relacionamentoCount, protocoloCount,
}: {
  onNew: () => void
  onImportRelacionamento: () => void
  onImportProtocolo: () => void
  relacionamentoCount: number
  protocoloCount: number
}) {
  return (
    <div className="glass glass--strong p-10 text-center">
      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#22C55E]/20 to-[#22C55E]/5 text-[#16A34A] flex items-center justify-center mx-auto mb-4">
        <UserPlus className="w-8 h-8" strokeWidth={1.5} />
      </div>
      <h2 className="text-[18px] font-bold text-[#414749]">Comece seu CRM</h2>
      <p className="text-[13px] text-[#6B7A7D] mt-1 max-w-md mx-auto">
        Cadastre seus primeiros pacientes ou importe de outros módulos. Tudo é salvo localmente no seu navegador.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
        <button
          onClick={onNew}
          className="px-4 py-2.5 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[12px] text-[13.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
        >
          <UserPlus className="w-4 h-4" /> Cadastrar primeiro paciente
        </button>
        {relacionamentoCount > 0 && (
          <button
            onClick={onImportRelacionamento}
            className="px-3.5 py-2.5 bg-white/70 hover:bg-white border border-[#EC4899]/30 text-[#EC4899] rounded-[12px] text-[12.5px] font-semibold flex items-center gap-2"
          >
            <Heart className="w-3.5 h-3.5" /> Importar {relacionamentoCount} de Relacionamento
          </button>
        )}
        {protocoloCount > 0 && (
          <button
            onClick={onImportProtocolo}
            className="px-3.5 py-2.5 bg-white/70 hover:bg-white border border-[#F59E0B]/30 text-[#F59E0B] rounded-[12px] text-[12.5px] font-semibold flex items-center gap-2"
          >
            <ClipboardList className="w-3.5 h-3.5" /> Importar {protocoloCount} de Protocolo
          </button>
        )}
      </div>
      <p className="text-[11px] text-[#6B7A7D] italic mt-6">
        💾 Persistência local · ainda sem conexão com Supabase
      </p>
    </div>
  )
}

