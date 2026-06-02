import { useMemo, useState } from 'react'
import { useParams, useNavigate, NavLink, Outlet, useOutletContext, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, Phone, Mail, Cake, Calendar, Plus, FileText, Stethoscope, Heart,
  DollarSign, ClipboardList, UserSearch, Brain, TrendingUp, Activity,
  Link2, X, Search, Sparkles, Check, ChevronDown, ChevronUp, ArrowRight, SlidersHorizontal,
} from 'lucide-react'
import {
  REPORT_TYPE_META,
  type MockPatient, type MockTransaction, type MockReport, type ReportType, type MockProcedure,
} from '../lib/mock-data/gestao'
import {
  usePatientsStorage, useTransactionsStorage, useProceduresStorage,
  useReportLinksStorage, useReportsStorage,
} from '../lib/supabase/gestao-storage'
import { getReportFullData } from '../lib/mock-data/gestao-reports'
import { useReportFullData } from '../lib/supabase/gestao-storage'
import { useLiftOnClick } from '../hooks/useLiftOnClick'
import { ReportFullViewer } from '../components/painel-paciente/ReportViewers'
import {
  PreparePanelModal, decodeSections, encodeSections, type PanelSection,
} from '../components/painel-paciente/PreparePanelModal'
import { ModalPortal } from '../components/shared/ModalPortal'
import { useAuth } from '../hooks/useAuth'

const REPORT_ICON: Record<ReportType, React.ComponentType<any>> = {
  patient_profile_mapping: UserSearch,
  briefing_spin: Brain,
  performance_analysis: TrendingUp,
  protocol: ClipboardList,
  secretary_report: FileText,
}

const DISC_COLOR: Record<string, string> = {
  Dominante: '#EF4444',
  Influente: '#F59E0B',
  Estável: '#10B981',
  Analítico: '#3B82F6',
}

// ============================================================================
// Util: match de nome (mesma lógica do PacientesPage)
// ============================================================================
function normalize(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim()
}

function namesMatch(a: string, b: string): 'exact' | 'partial' | 'none' {
  const na = normalize(a)
  const nb = normalize(b)
  if (na === nb) return 'exact'
  const tokensA = na.split(/\s+/).filter(t => t.length > 2)
  const tokensB = nb.split(/\s+/).filter(t => t.length > 2)
  const shared = tokensA.filter(t => tokensB.includes(t))
  if (shared.length >= 2) return 'partial'
  if (shared.length === 1 && (tokensA.length === 1 || tokensB.length === 1)) return 'partial'
  return 'none'
}

// ============================================================================
// Tipos do contexto compartilhado entre painel e sub-páginas
// ============================================================================
export interface PainelContext {
  patient: MockPatient
  linkedReports: MockReport[]
  procedures: MockProcedure[]
  transactions: MockTransaction[]
  visibleSections: PanelSection[]
  onLinkReports: (ids: string[]) => void
  onUnlinkReport: (id: string) => void
  onAddProcedure: (p: MockProcedure) => void
  onRemoveProcedure: (id: string) => void
  onAddTransaction: (txs: MockTransaction[]) => void
  onRemoveTransaction: (id: string) => void
  onUpdateTransaction: (tx: MockTransaction) => void
}

export function usePainelContext() {
  return useOutletContext<PainelContext>()
}

// ============================================================================
// Modal: Vincular Relatório (reutilizado do PacientesPage)
// ============================================================================
function LinkReportModal({
  patient, alreadyLinkedIds, allReports, allowedTypes, onClose, onLink,
}: {
  patient: MockPatient
  alreadyLinkedIds: string[]
  allReports: MockReport[]
  allowedTypes: ReportType[]
  onClose: () => void
  onLink: (reportIds: string[]) => void
}) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState<'all' | ReportType>('all')

  const items = useMemo(() => {
    const available = allReports.filter(
      r => !alreadyLinkedIds.includes(r.id) && allowedTypes.includes(r.type)
    )
    const ranked = available.map(r => ({
      report: r,
      match: namesMatch(r.patientNameInReport, patient.name),
    }))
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
  }, [allReports, alreadyLinkedIds, allowedTypes, patient.name, filter, search])

  const suggestionCount = useMemo(() => items.filter(x => x.match !== 'none').length, [items])

  const toggle = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }

  return (
    <ModalPortal>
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
            {allowedTypes.map(t => (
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
            {selected.size === 0 ? 'Selecione um ou mais' : `${selected.size} selecionado${selected.size > 1 ? 's' : ''}`}
          </span>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
              Cancelar
            </button>
            <button
              onClick={() => selected.size > 0 && onLink(Array.from(selected))}
              disabled={selected.size === 0}
              className="px-4 py-2 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#22C55E] to-[#16A34A] shadow-md hover:shadow-lg transition-shadow disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Vincular {selected.size > 0 && `(${selected.size})`}
            </button>
          </div>
        </div>
      </div>
      </div>
    </ModalPortal>
  )
}

// ============================================================================
// PÁGINA PRINCIPAL — Painel do Paciente
// ============================================================================
export default function PainelPacientePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { can } = useAuth()

  // Tipos de relatório vinculáveis neste painel. No plano Start o SPIN não
  // existe, então é removido tanto da aba quanto do modal de vincular.
  const canSpin = can('paciente-spin')
  const allowedReportTypes = useMemo<ReportType[]>(
    () =>
      (['patient_profile_mapping', 'briefing_spin', 'protocol'] as ReportType[])
        .filter(t => t !== 'briefing_spin' || canSpin),
    [canSpin]
  )

  // Storage (localStorage) — futuro Supabase
  const [patients] = usePatientsStorage()
  const [reports] = useReportsStorage()
  const [reportLinks, setReportLinks] = useReportLinksStorage()
  const [procedures, setProcedures] = useProceduresStorage()
  const [transactions, setTransactions] = useTransactionsStorage()

  const patient = useMemo(() => patients.find(p => p.id === id), [patients, id])

  // Seções visíveis (lidas da query string ?show=)
  const visibleSections = useMemo(
    () => decodeSections(searchParams.get('show')),
    [searchParams]
  )

  const [showLink, setShowLink] = useState(false)
  const [showPrepare, setShowPrepare] = useState(false)

  // IMPORTANTE: todos os hooks DEVEM rodar mesmo quando `patient` ainda é undefined
  // (loading da query). Early return só DEPOIS de todos os hooks.
  const patientId = patient?.id ?? ''

  const linkedReportIds = useMemo(
    () => (patientId ? (reportLinks[patientId] || []) : []),
    [reportLinks, patientId]
  )
  const linkedReports = useMemo(
    () => linkedReportIds
      .map(rid => reports.find(r => r.id === rid))
      .filter((r): r is MockReport => !!r),
    [linkedReportIds, reports]
  )
  const patientProcedures = useMemo(
    () => (patientId ? procedures.filter(p => p.patientId === patientId) : []),
    [procedures, patientId]
  )
  const patientTransactions = useMemo(
    () => (patientId ? transactions.filter(t => t.patientId === patientId) : []),
    [transactions, patientId]
  )

  // Perfil DISC mais recente (do keyData)
  const lastDISC = useMemo(() => {
    const discs = linkedReports
      .filter(r => r.type === 'patient_profile_mapping')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (discs.length === 0) return null
    const profile = discs[0].keyData?.['Perfil DISC']
    if (!profile || profile === '—') return null
    return profile.charAt(0).toUpperCase() + profile.slice(1).toLowerCase()
  }, [linkedReports])

  // Contagens por tipo
  const countByType = useMemo(() => {
    const counts: Record<string, number> = {}
    linkedReports.forEach(r => {
      counts[r.type] = (counts[r.type] || 0) + 1
    })
    return counts
  }, [linkedReports])

  // Early return APÓS todos os hooks
  if (!patient) {
    return (
      <div className="max-w-4xl mx-auto">
        <div className="glass p-8 text-center">
          <p className="text-[14px] text-[#6B7A7D]">Paciente não encontrado.</p>
          <button
            onClick={() => navigate('/pacientes')}
            className="mt-4 px-4 py-2 bg-[#22C55E] text-white rounded-[12px] text-[13px] font-semibold"
          >
            Voltar para Pacientes
          </button>
        </div>
      </div>
    )
  }

  const initials = patient.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()

  const handleLinkReports = (reportIds: string[]) => {
    setReportLinks(prev => ({
      ...prev,
      [patient.id]: [...new Set([...(prev[patient.id] || []), ...reportIds])],
    }))
    setShowLink(false)
  }

  const handleUnlinkReport = (reportId: string) => {
    setReportLinks(prev => ({
      ...prev,
      [patient.id]: (prev[patient.id] || []).filter(rid => rid !== reportId),
    }))
  }

  const handleAddProcedure = (procedure: MockProcedure) => {
    setProcedures(prev => [procedure, ...prev])
  }

  const handleRemoveProcedure = (procedureId: string) => {
    setProcedures(prev => prev.filter(p => p.id !== procedureId))
  }

  const handleAddTransaction = (txs: MockTransaction[]) => {
    setTransactions(prev => [...txs, ...prev])
  }

  const handleUpdateTransaction = (tx: MockTransaction) => {
    setTransactions(prev => prev.map(t => t.id === tx.id ? tx : t))
  }

  const handleRemoveTransaction = (txId: string) => {
    setTransactions(prev => prev.filter(t => t.id !== txId))
  }

  const ctx: PainelContext = {
    patient,
    linkedReports,
    procedures: patientProcedures,
    transactions: patientTransactions,
    visibleSections,
    onLinkReports: handleLinkReports,
    onUnlinkReport: handleUnlinkReport,
    onAddProcedure: handleAddProcedure,
    onRemoveProcedure: handleRemoveProcedure,
    onAddTransaction: handleAddTransaction,
    onRemoveTransaction: handleRemoveTransaction,
    onUpdateTransaction: handleUpdateTransaction,
  }

  // Contagens para o modal de reconfiguração
  const sectionCounts = {
    mapeamento: linkedReports.filter(r => r.type === 'patient_profile_mapping').length,
    spin: linkedReports.filter(r => r.type === 'briefing_spin').length,
    protocolo: linkedReports.filter(r => r.type === 'protocol').length,
    procedimentos: patientProcedures.length,
    financeiro: patientTransactions.length,
  }

  // Helpers de visibilidade
  const isVisible = (section: PanelSection) => visibleSections.includes(section)

  return (
    <div className="max-w-7xl mx-auto">
      {/* Sticky header + tabs */}
      <div className="sticky top-0 z-30 glass glass--strong rounded-t-[24px] !rounded-b-none border-b border-white/40 px-5 sm:px-6 lg:px-8 shadow-sm">
        <div className="pt-5 pb-3">
          {/* Linha 1: voltar + ações */}
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => navigate('/pacientes')}
              className="flex items-center gap-2 text-[12.5px] font-semibold text-[#6B7A7D] hover:text-[#22C55E] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" /> Voltar para Pacientes
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPrepare(true)}
                className="px-3 py-2 bg-white/70 hover:bg-white text-[#16A34A] border border-[#22C55E]/30 rounded-[12px] text-[12.5px] font-semibold flex items-center gap-1.5 transition-colors"
                title="Escolher quais seções aparecem no painel"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Editar exportação
                <span className="text-[10px] font-mono bg-[#22C55E]/15 px-1.5 py-0.5 rounded-full">
                  {visibleSections.length}/5
                </span>
              </button>
              <button
                onClick={() => setShowLink(true)}
                className="px-3.5 py-2 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[12px] text-[12.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
              >
                <Link2 className="w-3.5 h-3.5" /> Vincular Relatório
              </button>
            </div>
          </div>

          {/* Linha 2: identidade do paciente + KPIs */}
          <div className="flex items-start gap-4 flex-wrap">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white flex items-center justify-center text-[20px] font-bold flex-shrink-0 shadow-md">
              {initials}
            </div>
            <div className="flex-1 min-w-[240px]">
              <h1 className="text-[22px] font-bold text-[#414749] leading-tight">{patient.name}</h1>
              <p className="text-[12.5px] text-[#6B7A7D] mt-0.5">
                {patient.age} anos · {patient.specialty} · paciente desde{' '}
                {new Date(patient.firstVisit).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}
              </p>
              <div className="flex items-center gap-3 mt-1.5 text-[11.5px] text-[#6B7A7D] flex-wrap">
                <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{patient.phone}</span>
                <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{patient.email}</span>
                <span className="flex items-center gap-1"><Cake className="w-3 h-3" />{new Date(patient.birthday).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</span>
              </div>
            </div>
            {/* KPIs */}
            <div className="flex gap-2 flex-wrap">
              {lastDISC && (
                <KPI label="DISC" value={lastDISC} color={DISC_COLOR[lastDISC] || '#22C55E'} />
              )}
              <KPI label="LTV" value={`R$ ${patient.ltv.toLocaleString('pt-BR')}`} color="#10B981" />
              <KPI label="Procedim." value={String(patientProcedures.length)} color="#22C55E" />
              <KPI label="Relatórios" value={String(linkedReports.length)} color="#8B5CF6" />
              <KPI label="Datas" value={String(patient.importantDatesCount)} color="#EC4899" />
            </div>
          </div>
        </div>

        {/* Tabs — filtradas pela seleção de exportação */}
        <nav className="flex gap-1 overflow-x-auto pb-2 -mx-1 px-1">
          <Tab to="" label="Visão Geral" exact />
          {isVisible('mapeamento') && (
            <Tab to="mapeamento" label="Mapeamento" count={countByType['patient_profile_mapping']} />
          )}
          {canSpin && isVisible('spin') && (
            <Tab to="spin" label="SPIN" count={countByType['briefing_spin']} />
          )}
          {isVisible('protocolo') && (
            <Tab to="plano-acompanhamento" label="Plano de Acompanhamento" count={countByType['protocol']} />
          )}
          {isVisible('procedimentos') && (
            <Tab to="procedimentos" label="Procedimentos" count={patientProcedures.length} />
          )}
          {isVisible('financeiro') && (
            <Tab to="financeiro" label="Financeiro" />
          )}
        </nav>
      </div>

      {/* Conteúdo (Outlet) — container glass com bordas arredondadas embaixo */}
      <div className="glass glass--subtle !rounded-t-none rounded-b-[24px] px-5 sm:px-6 lg:px-8 py-6 border-t-0">
        <Outlet context={ctx} />
      </div>

      {showLink && (
        <LinkReportModal
          patient={patient}
          alreadyLinkedIds={linkedReportIds}
          allReports={reports}
          allowedTypes={allowedReportTypes}
          onClose={() => setShowLink(false)}
          onLink={handleLinkReports}
        />
      )}

      {showPrepare && (
        <PreparePanelModal
          patientName={patient.name}
          initialSections={visibleSections}
          counts={sectionCounts}
          mode="edit"
          hiddenSections={canSpin ? [] : ['spin']}
          onClose={() => setShowPrepare(false)}
          onConfirm={(sections) => {
            setShowPrepare(false)
            setSearchParams({ show: encodeSections(sections) }, { replace: true })
          }}
        />
      )}
    </div>
  )
}

// ============================================================================
// Componentes pequenos
// ============================================================================
function KPI({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="glass !rounded-[12px] px-3 py-2 min-w-[80px]">
      <p className="text-[9px] font-mono uppercase tracking-wider text-[#6B7A7D]">{label}</p>
      <p className="text-[13px] font-bold mt-0.5 tabular-nums" style={{ color }}>{value}</p>
    </div>
  )
}

function Tab({ to, label, count, exact = false }: { to: string; label: string; count?: number; exact?: boolean }) {
  return (
    <NavLink
      to={to}
      end={exact}
      className={({ isActive }) =>
        `px-3.5 py-2 rounded-[10px] text-[12.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-all ${
          isActive
            ? 'bg-white text-[#22C55E] shadow-sm'
            : 'text-[#6B7A7D] hover:text-[#414749] hover:bg-white/60'
        }`
      }
    >
      {label}
      {count !== undefined && count > 0 && (
        <span className="text-[10px] font-mono bg-[#22C55E]/15 text-[#22C55E] px-1.5 py-0.5 rounded-full tabular-nums">
          {count}
        </span>
      )}
    </NavLink>
  )
}

// ============================================================================
// Card auxiliar usado pelas sub-páginas — exportado para reutilização
// ============================================================================
export function LinkedReportSection({
  report,
  onUnlink,
  defaultExpanded = false,
}: {
  report: MockReport
  onUnlink: () => void
  defaultExpanded?: boolean
}) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const meta = REPORT_TYPE_META[report.type]
  const Icon = REPORT_ICON[report.type]
  // Carrega o payload completo do banco SOB DEMANDA (só quando expande)
  const { data: full, isLoading, error } = useReportFullData(
    expanded ? report.id : null,
    expanded ? report.type : null,
  )

  return (
    <article className="glass glass--strong overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full p-4 flex items-start gap-3 hover:bg-white/40 transition-colors text-left"
      >
        <div
          className="w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0"
          style={{ background: `${meta.color}1A`, color: meta.color }}
        >
          <Icon className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: meta.color }}>
              {meta.label}
            </p>
            {defaultExpanded && (
              <span className="text-[9.5px] font-mono uppercase tracking-wider font-bold text-[#22C55E] bg-[#22C55E]/15 px-1.5 py-0.5 rounded-full">
                ATIVO
              </span>
            )}
          </div>
          <h3 className="text-[14px] font-bold text-[#414749] mt-0.5">{report.title}</h3>
          <p className="text-[11px] text-[#6B7A7D] mt-0.5 font-mono">
            {new Date(report.createdAt).toLocaleDateString('pt-BR')} ·{' '}
            {new Date(report.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </p>
          {!expanded && (
            <p className="text-[12px] text-[#414749] mt-1.5 line-clamp-2">{report.summary}</p>
          )}
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); onUnlink() }}
            className="p-1.5 hover:bg-white/80 rounded-[8px] text-[#6B7A7D] hover:text-[#EF4444] transition-colors"
            title="Desvincular"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          {expanded ? <ChevronUp className="w-4 h-4 text-[#6B7A7D]" /> : <ChevronDown className="w-4 h-4 text-[#6B7A7D]" />}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-5 pt-2 border-t border-white/40 bg-white/20">
          {isLoading ? (
            <div className="text-center py-8">
              <div className="inline-block w-6 h-6 border-2 border-[#22C55E]/30 border-t-[#22C55E] rounded-full animate-spin mb-2" />
              <p className="text-[12px] text-[#6B7A7D]">Carregando dados do relatório...</p>
            </div>
          ) : error ? (
            <p className="text-[12.5px] text-[#EF4444] italic p-4 text-center">
              Erro ao carregar: {(error as Error).message}
            </p>
          ) : full ? (
            <ReportFullViewer type={full.type} data={full.data} />
          ) : (
            <p className="text-[12.5px] text-[#6B7A7D] italic p-4 text-center">
              Dados completos deste relatório indisponíveis.
            </p>
          )}
        </div>
      )}
    </article>
  )
}

// Exportado para uso nas sub-páginas
export {
  ArrowRight, Plus, Stethoscope, Heart, DollarSign, ClipboardList, FileText,
  UserSearch, Brain, TrendingUp, Activity, Calendar,
}
export { useLiftOnClick }
