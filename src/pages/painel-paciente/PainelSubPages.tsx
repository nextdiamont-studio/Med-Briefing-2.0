// ============================================================================
// SUB-PÁGINAS do Painel do Paciente
// Cada sub-rota /pacientes/:id/* renderiza um destes componentes via Outlet.
// ============================================================================

import { useState, useMemo, useEffect } from 'react'
import {
  ArrowRight, Plus, X, FileText, Stethoscope, Activity, Calendar,
  ArrowUpRight, ArrowDownRight, Clock, CheckCircle2, AlertCircle, Heart,
  TrendingUp, DollarSign, ClipboardList, UserSearch, Brain,
  Bell, ChevronDown, Pencil, Trash2,
} from 'lucide-react'
import { useFinanceAlerts } from '../../hooks/useFinanceAlerts'
import { EditTransactionModal } from '../../components/shared/EditTransactionModal'
import { Link } from 'react-router-dom'
import { usePainelContext, LinkedReportSection } from '../PainelPacientePage'
import {
  REPORT_TYPE_META, MOCK_FINANCE_CATEGORIES,
  type MockProcedure, type MockTransaction, type ReportType,
} from '../../lib/mock-data/gestao'
import { useLiftOnClick } from '../../hooks/useLiftOnClick'
import { ModalPortal } from '../../components/shared/ModalPortal'
import { useAuth } from '../../hooks/useAuth'

const REPORT_ICON: Record<ReportType, React.ComponentType<any>> = {
  patient_profile_mapping: UserSearch,
  briefing_spin: Brain,
  performance_analysis: TrendingUp,
  protocol: ClipboardList,
  secretary_report: FileText,
}

// ============================================================================
// 1. VISÃO GERAL
// ============================================================================
// Tipos de relatório visíveis nas listagens (Performance e Secretária ficam ocultos no painel)
const VISIBLE_REPORT_TYPES: ReportType[] = ['patient_profile_mapping', 'briefing_spin', 'protocol']

// Mapeia tipo de relatório → seção de exportação
const TYPE_TO_SECTION: Record<string, string> = {
  patient_profile_mapping: 'mapeamento',
  briefing_spin: 'spin',
  protocol: 'plano-acompanhamento',
}

export function VisaoGeralPage() {
  const { patient, linkedReports, procedures, transactions, visibleSections } = usePainelContext()
  const { can } = useAuth()
  const canSpin = can('paciente-spin')

  // Filtra relatórios:
  // 1. apenas tipos suportados no painel (sem performance/secretária)
  // 2. apenas tipos cuja seção está habilitada pelo usuário
  // 3. no plano Start, SPIN não aparece
  const visibleReports = linkedReports.filter(r => {
    if (!VISIBLE_REPORT_TYPES.includes(r.type)) return false
    if (r.type === 'briefing_spin' && !canSpin) return false
    const section = TYPE_TO_SECTION[r.type]
    return visibleSections.includes(section as any)
  })

  const showProcedures = visibleSections.includes('procedimentos' as any)
  const showFinanceiro = visibleSections.includes('financeiro' as any)

  // Timeline unificada cronológica
  type TimelineEvent = {
    date: string
    kind: 'report' | 'procedure' | 'payment'
    title: string
    detail: string
    color: string
    icon: React.ComponentType<any>
  }
  const events: TimelineEvent[] = [
    ...visibleReports.map(r => ({
      date: r.createdAt.slice(0, 10),
      kind: 'report' as const,
      title: r.title,
      detail: REPORT_TYPE_META[r.type].label,
      color: REPORT_TYPE_META[r.type].color,
      icon: REPORT_ICON[r.type],
    })),
    ...(showProcedures ? procedures : []).map(p => ({
      date: p.date,
      kind: 'procedure' as const,
      title: p.type,
      detail: `${p.description}${p.amount ? ` · R$ ${p.amount.toLocaleString('pt-BR')}` : ''}`,
      color: '#22C55E',
      icon: Activity,
    })),
    ...(showFinanceiro ? transactions.filter(t => t.status === 'paid') : []).map(t => ({
      date: t.dueDate,
      kind: 'payment' as const,
      title: t.description,
      detail: `${t.category} · R$ ${t.amount.toLocaleString('pt-BR')}`,
      color: t.kind === 'income' ? '#10B981' : '#EF4444',
      icon: t.kind === 'income' ? ArrowUpRight : ArrowDownRight,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  const totalProceduresValue = procedures.reduce((sum, p) => sum + (p.amount || 0), 0)

  return (
    <div className="space-y-6">
      {/* Timeline unificada */}
      <section>
        <h2 className="text-[16px] font-bold text-[#414749] mb-3 flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#22C55E]" />
          Últimos acontecimentos
        </h2>
        {events.length === 0 ? (
          <div className="glass p-6 text-center">
            <p className="text-[13px] text-[#6B7A7D]">Sem eventos registrados.</p>
          </div>
        ) : (
          <div className="glass glass--strong p-5">
            <ol className="relative border-l-2 border-[#DCFCE7] ml-3 space-y-4">
              {events.slice(0, 10).map((e, i) => (
                <li key={i} className="ml-5">
                  <span
                    className="absolute -left-[11px] w-5 h-5 rounded-full flex items-center justify-center"
                    style={{ background: e.color, boxShadow: `0 0 0 4px var(--lg-bg-strong)` }}
                  >
                    <e.icon className="w-2.5 h-2.5 text-white" strokeWidth={3} />
                  </span>
                  <div>
                    <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                      {new Date(e.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                    <p className="text-[13.5px] font-semibold text-[#414749] mt-0.5">{e.title}</p>
                    <p className="text-[12px] text-[#6B7A7D] mt-0.5">{e.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {/* Atalhos para abas com conteúdo */}
      <section>
        <h2 className="text-[16px] font-bold text-[#414749] mb-3 flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#8B5CF6]" />
          Relatórios vinculados
          <span className="text-[11px] font-mono text-[#6B7A7D] font-normal">{visibleReports.length}</span>
        </h2>
        {visibleReports.length === 0 ? (
          <div className="glass p-5 text-center">
            <p className="text-[13px] text-[#6B7A7D]">Nenhum relatório vinculado ainda.</p>
            <p className="text-[11px] text-[#6B7A7D] mt-1">Use o botão "Vincular Relatório" no topo da página.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleReports.slice(0, 6).map(r => {
              const meta = REPORT_TYPE_META[r.type]
              const Icon = REPORT_ICON[r.type]
              const tabRoute: string = ({
                patient_profile_mapping: 'mapeamento',
                briefing_spin: 'spin',
                protocol: 'plano-acompanhamento',
              } as Record<string, string>)[r.type] || ''
              return (
                <Link
                  key={r.id}
                  to={tabRoute}
                  className="glass p-4 hover:bg-white/70 transition-colors flex items-start gap-3"
                >
                  <div
                    className="w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0"
                    style={{ background: `${meta.color}1A`, color: meta.color }}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-mono uppercase tracking-wider" style={{ color: meta.color }}>
                      {meta.label}
                    </p>
                    <p className="text-[13px] font-semibold text-[#414749] truncate mt-0.5">{r.title}</p>
                    <p className="text-[11px] text-[#6B7A7D] mt-0.5">
                      {new Date(r.createdAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#22C55E] flex-shrink-0 mt-2" />
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Resumo financeiro — só se a seção financeiro estiver visível */}
      {showFinanceiro && (
        <section>
          <h2 className="text-[16px] font-bold text-[#414749] mb-3 flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#10B981]" />
            Resumo financeiro
          </h2>
          <div className="glass glass--strong p-5 grid grid-cols-2 md:grid-cols-4 gap-3">
            <Mini label="LTV" value={`R$ ${patient.ltv.toLocaleString('pt-BR')}`} color="#10B981" />
            <Mini label="Pagamentos" value={String(patient.paymentsCount)} color="#22C55E" />
            <Mini label="Procedim. Total" value={`R$ ${totalProceduresValue.toLocaleString('pt-BR')}`} color="#F59E0B" />
            <Mini label="Pendente" value={`R$ ${patient.pendingAmount}`} color={patient.pendingAmount > 0 ? '#EF4444' : '#6B7A7D'} />
          </div>
        </section>
      )}

      {/* Observações do paciente */}
      <section>
        <h2 className="text-[16px] font-bold text-[#414749] mb-3 flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#6B7A7D]" />
          Observações gerais
        </h2>
        <div className="glass p-5">
          <p className="text-[13px] text-[#414749] leading-relaxed">{patient.notes}</p>
        </div>
      </section>
    </div>
  )
}

// ============================================================================
// 2. MAPEAMENTO
// ============================================================================
export function MapeamentoPage() {
  return <ReportTypeListPage type="patient_profile_mapping" emptyLabel="Nenhum mapeamento DISC vinculado." />
}

// ============================================================================
// 3. SPIN
// ============================================================================
export function SPINPage() {
  return <ReportTypeListPage type="briefing_spin" emptyLabel="Nenhum briefing SPIN vinculado." />
}

// ============================================================================
// 4. PROTOCOLO
// ============================================================================
export function ProtocoloPage() {
  return <ReportTypeListPage type="protocol" emptyLabel="Nenhum protocolo vinculado." />
}

// ============================================================================
// Wrapper genérico: lista relatórios de um tipo, com o mais recente expandido
// ============================================================================
function ReportTypeListPage({ type, emptyLabel }: { type: ReportType; emptyLabel: string }) {
  const { linkedReports, onUnlinkReport } = usePainelContext()
  const reports = linkedReports
    .filter(r => r.type === type)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const meta = REPORT_TYPE_META[type]
  const Icon = REPORT_ICON[type]

  if (reports.length === 0) {
    return (
      <div className="glass p-10 text-center">
        <div
          className="w-14 h-14 rounded-[14px] flex items-center justify-center mx-auto mb-3"
          style={{ background: `${meta.color}1A`, color: meta.color }}
        >
          <Icon className="w-7 h-7" strokeWidth={1.5} />
        </div>
        <p className="text-[14px] font-semibold text-[#414749]">{emptyLabel}</p>
        <p className="text-[12px] text-[#6B7A7D] mt-1">
          Use o botão "Vincular Relatório" no topo da página para adicionar.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-[16px] font-bold text-[#414749]">
          {meta.label} <span className="text-[11px] font-mono text-[#6B7A7D] font-normal">({reports.length})</span>
        </h2>
      </div>
      {reports.map((r, i) => (
        <LinkedReportSection
          key={r.id}
          report={r}
          onUnlink={() => onUnlinkReport(r.id)}
          defaultExpanded={i === 0}
        />
      ))}
    </div>
  )
}

// ============================================================================
// 7. PROCEDIMENTOS
// ============================================================================
export function ProcedimentosPage() {
  const { patient, procedures, onAddProcedure, onRemoveProcedure } = usePainelContext()
  const [showAdd, setShowAdd] = useState(false)
  const [filterType, setFilterType] = useState('')

  const sorted = [...procedures].sort((a, b) => b.date.localeCompare(a.date))
  const filtered = filterType
    ? sorted.filter(p => p.type.toLowerCase().includes(filterType.toLowerCase()))
    : sorted

  const totalValue = procedures.reduce((sum, p) => sum + (p.amount || 0), 0)
  const avgTicket = procedures.length > 0 ? Math.round(totalValue / procedures.length) : 0

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-3 gap-3">
        <Mini label="Total de procedimentos" value={String(procedures.length)} color="#22C55E" />
        <Mini label="Total cobrado" value={`R$ ${totalValue.toLocaleString('pt-BR')}`} color="#10B981" />
        <Mini label="Ticket médio" value={`R$ ${avgTicket.toLocaleString('pt-BR')}`} color="#F59E0B" />
      </div>

      {/* Toolbar */}
      <div className="glass glass--strong p-3 flex items-center gap-3 flex-wrap">
        <input
          type="text"
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          placeholder="Filtrar por tipo de procedimento..."
          className="flex-1 min-w-[200px] px-3 py-2 bg-white/70 border border-white/50 rounded-[10px] text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
        />
        <button
          onClick={() => setShowAdd(true)}
          className="px-3.5 py-2 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[12px] text-[12.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
        >
          <Plus className="w-3.5 h-3.5" /> Adicionar
        </button>
      </div>

      {/* Timeline */}
      {filtered.length === 0 ? (
        <div className="glass p-8 text-center">
          <Stethoscope className="w-10 h-10 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-[13px] text-[#6B7A7D]">Nenhum procedimento encontrado.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(p => <ProcedureCard key={p.id} procedure={p} onRemove={() => onRemoveProcedure(p.id)} />)}
        </div>
      )}

      {showAdd && (
        <AddProcedureModal
          patientId={patient.id}
          patientName={patient.name}
          onClose={() => setShowAdd(false)}
          onSave={(p) => { onAddProcedure(p); setShowAdd(false) }}
        />
      )}
    </div>
  )
}

function ProcedureCard({ procedure, onRemove }: { procedure: MockProcedure; onRemove: () => void }) {
  const { liftProps } = useLiftOnClick()
  return (
    <article {...liftProps} className="lift-target glass glass--strong p-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[12px] bg-[#22C55E]/15 text-[#16A34A] flex items-center justify-center flex-shrink-0">
          <Activity className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <h4 className="text-[14px] font-semibold text-[#414749]">{procedure.type}</h4>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-0.5">
                {new Date(procedure.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
              </p>
            </div>
            <button
              onClick={onRemove}
              className="p-1 hover:bg-white/80 rounded-[8px] text-[#6B7A7D] hover:text-[#EF4444] transition-colors flex-shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[12.5px] text-[#414749] mt-2 leading-relaxed">{procedure.description}</p>
          <div className="flex items-center gap-2 mt-2.5 flex-wrap">
            {procedure.amount !== undefined && (
              <span className="text-[11.5px] font-mono font-semibold text-[#10B981] bg-[#10B981]/10 px-2 py-0.5 rounded-full">
                R$ {procedure.amount.toLocaleString('pt-BR')}
              </span>
            )}
            {procedure.suppliesUsed?.map((s, i) => (
              <span key={i} className="text-[11px] font-mono text-[#3B82F6] bg-[#3B82F6]/10 px-2 py-0.5 rounded-full">
                {s.name} ×{s.quantity}
              </span>
            ))}
          </div>
          {procedure.outcome && (
            <p className="text-[11.5px] text-[#6B7A7D] italic mt-2">{procedure.outcome}</p>
          )}
        </div>
      </div>
    </article>
  )
}

function AddProcedureModal({ patientId, patientName, onClose, onSave }: {
  patientId: string
  patientName: string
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
      patientId,
      date,
      type: type || 'Procedimento',
      description: description || 'Sem descrição',
      amount: amount ? parseFloat(amount) : undefined,
      outcome: outcome || undefined,
    })
  }

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-md glass glass--strong p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Adicionar procedimento</h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">{patientName}</p>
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
    </ModalPortal>
  )
}

// ============================================================================
// 7. FINANCEIRO
// ============================================================================
export function PainelFinanceiroPage() {
  const { patient, transactions, onAddTransaction, onRemoveTransaction, onUpdateTransaction } = usePainelContext()
  const [showAdd, setShowAdd] = useState(false)
  const [editing, setEditing] = useState<MockTransaction | null>(null)

  const handleEdit = (tx: MockTransaction) => setEditing(tx)
  const handleDelete = (tx: MockTransaction) => {
    if (window.confirm(`Excluir "${tx.description}"?\n\nEsta ação não pode ser desfeita.`)) {
      onRemoveTransaction(tx.id)
    }
  }
  const handleSaveEdit = (updated: MockTransaction) => {
    onUpdateTransaction(updated)
    setEditing(null)
  }

  // `transactions` já vem filtrado por paciente pelo PainelPacientePage
  // e sincronizado em tempo real com o storage global (/financeiro vê o mesmo).
  const totalIncome = transactions.filter(t => t.kind === 'income' && t.status === 'paid').reduce((s, t) => s + t.amount, 0)
  const pending = transactions.filter(t => t.status === 'scheduled' || t.status === 'overdue').reduce((s, t) => s + t.amount, 0)
  const totalExpense = transactions.filter(t => t.kind === 'expense' && t.status === 'paid').reduce((s, t) => s + t.amount, 0)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Mini label="Total recebido" value={`R$ ${totalIncome.toLocaleString('pt-BR')}`} color="#10B981" />
        <Mini label="# Pagamentos" value={String(transactions.filter(t => t.status === 'paid').length)} color="#22C55E" />
        <Mini label="Despesas" value={`R$ ${totalExpense.toLocaleString('pt-BR')}`} color="#EF4444" />
        <Mini label="Pendente" value={`R$ ${pending.toLocaleString('pt-BR')}`} color={pending > 0 ? '#F59E0B' : '#6B7A7D'} />
      </div>

      <div className="glass glass--strong p-3 flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-[14px] font-bold text-[#414749]">
          Movimentações deste paciente
          <span className="ml-2 text-[10.5px] font-mono uppercase tracking-wider text-[#10B981] bg-[#10B981]/10 px-1.5 py-0.5 rounded-full">
            sincronizado
          </span>
        </h2>
        <button
          onClick={() => setShowAdd(true)}
          className="px-3.5 py-2 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[12px] text-[12.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
        >
          <Plus className="w-3.5 h-3.5" /> Lançar movimento
        </button>
      </div>

      <PainelFinanceAlertBanner transactions={transactions} />

      {transactions.length === 0 ? (
        <div className="glass p-8 text-center">
          <DollarSign className="w-10 h-10 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
          <p className="text-[13px] text-[#6B7A7D]">Sem movimentações financeiras.</p>
          <p className="text-[11px] text-[#6B7A7D] mt-1">
            Lançamentos feitos aqui aparecem automaticamente em <strong>/financeiro</strong>.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {[...transactions]
            .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
            .map(t => <TransactionRow key={t.id} tx={t} onEdit={handleEdit} onDelete={handleDelete} />)}
        </div>
      )}

      {showAdd && (
        <QuickAddTransactionModal
          patientId={patient.id}
          patientName={patient.name}
          onClose={() => setShowAdd(false)}
          onSave={(txs) => { onAddTransaction(txs); setShowAdd(false) }}
        />
      )}

      {editing && (
        <EditTransactionModal
          transaction={editing}
          onClose={() => setEditing(null)}
          onSave={handleSaveEdit}
          lockPatient
        />
      )}
    </div>
  )
}

// ============================================================================
// Modal: Lançar movimento vinculado ao paciente (com parcelamento)
// ============================================================================
const PAINEL_QUICK_INSTALLMENTS = [1, 2, 3, 6, 12, 18]

const PAINEL_METHOD_LABEL: Record<MockTransaction['paymentMethod'], string> = {
  cash: 'Dinheiro', pix: 'Pix', debit: 'Débito', credit: 'Crédito', boleto: 'Boleto', transfer: 'Transferência',
}

function QuickAddTransactionModal({ patientId, patientName, onClose, onSave }: {
  patientId: string
  patientName: string
  onClose: () => void
  onSave: (txs: MockTransaction[]) => void
}) {
  const [kind, setKind] = useState<'income' | 'expense'>('income')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState(MOCK_FINANCE_CATEGORIES.income[0].name)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [method, setMethod] = useState<MockTransaction['paymentMethod']>('pix')

  // Parcelamento
  const [installments, setInstallments] = useState(1)
  const [hasEntrada, setHasEntrada] = useState(false)
  const [entradaAmount, setEntradaAmount] = useState('')
  const [entradaDate, setEntradaDate] = useState(new Date().toISOString().slice(0, 10))
  const [firstInstallmentDate, setFirstInstallmentDate] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() + 1)
    return d.toISOString().slice(0, 10)
  })

  const categories = kind === 'income' ? MOCK_FINANCE_CATEGORIES.income : MOCK_FINANCE_CATEGORIES.expense
  const selectedCategory = categories.find(c => c.name === category) || categories[0]

  useEffect(() => {
    if (installments === 1) { setHasEntrada(false); setEntradaAmount('') }
  }, [installments])

  const previewItems = useMemo(() => {
    if (installments <= 1 || !amount) return []
    const total = parseFloat(amount) || 0
    if (total <= 0) return []
    const entVal = hasEntrada ? (parseFloat(entradaAmount) || 0) : 0
    const restante = total - entVal
    const perParcela = restante > 0 ? Math.round((restante / installments) * 100) / 100 : 0
    const lastParcela = restante > 0 ? Math.round((restante - perParcela * (installments - 1)) * 100) / 100 : 0

    const items: { label: string; amount: number; date: string }[] = []
    if (hasEntrada && entVal > 0 && entradaDate) {
      items.push({ label: 'Entrada', amount: entVal, date: entradaDate })
    }
    const maxShow = 3
    for (let i = 0; i < Math.min(installments, maxShow); i++) {
      const d = new Date(`${firstInstallmentDate}T12:00:00`)
      d.setMonth(d.getMonth() + i)
      items.push({
        label: `${i + 1}/${installments}`,
        amount: i === installments - 1 ? lastParcela : perParcela,
        date: d.toISOString().slice(0, 10),
      })
    }
    if (installments > maxShow) {
      const d = new Date(`${firstInstallmentDate}T12:00:00`)
      d.setMonth(d.getMonth() + installments - 1)
      items.push({ label: `${installments}/${installments}`, amount: lastParcela, date: d.toISOString().slice(0, 10) })
    }
    return items
  }, [installments, amount, hasEntrada, entradaAmount, entradaDate, firstInstallmentDate])

  const validationError = useMemo(() => {
    const total = parseFloat(amount) || 0
    if (!amount || total <= 0) return null
    if (installments < 1 || installments > 36) return 'Parcelas: entre 1 e 36'
    if (installments > 1 && hasEntrada) {
      const ent = parseFloat(entradaAmount) || 0
      if (ent <= 0) return 'Informe o valor da entrada'
      if (ent >= total) return 'Entrada deve ser menor que o valor total'
    }
    return null
  }, [installments, amount, hasEntrada, entradaAmount])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (validationError) return
    const total = parseFloat(amount) || 0
    const desc = description || (kind === 'income' ? 'Receita' : 'Despesa')

    if (installments === 1) {
      onSave([{
        id: `t-painel-${Date.now()}`,
        kind, amount: total, description: desc,
        category, categoryColor: selectedCategory.color,
        paymentMethod: method, status: 'paid',
        dueDate: date, paidAt: new Date().toISOString(),
        patientId, patientName, installments: 1,
      }])
      return
    }

    const entVal = hasEntrada ? (parseFloat(entradaAmount) || 0) : 0
    const restante = total - entVal
    const perParcela = restante > 0 ? Math.round((restante / installments) * 100) / 100 : 0
    const lastParcela = restante > 0 ? Math.round((restante - perParcela * (installments - 1)) * 100) / 100 : 0

    const ts = Date.now()
    const parentId = crypto.randomUUID()
    const txs: MockTransaction[] = []

    if (hasEntrada && entVal > 0) {
      txs.push({
        id: `${parentId}-entrada`,
        kind, amount: entVal,
        description: `${desc} — Entrada`,
        category, categoryColor: selectedCategory.color,
        paymentMethod: method, status: 'scheduled',
        dueDate: entradaDate,
        patientId, patientName,
        installments, parentId, isEntrada: true,
      })
    }

    for (let i = 0; i < installments; i++) {
      const d = new Date(`${firstInstallmentDate}T12:00:00`)
      d.setMonth(d.getMonth() + i)
      txs.push({
        id: `${parentId}-p${i + 1}-${ts + i}`,
        kind,
        amount: i === installments - 1 ? lastParcela : perParcela,
        description: `${desc} — Parcela ${i + 1}/${installments}`,
        category, categoryColor: selectedCategory.color,
        paymentMethod: method, status: 'scheduled',
        dueDate: d.toISOString().slice(0, 10),
        patientId, patientName,
        installments, installmentNumber: i + 1, parentId,
      })
    }

    onSave(txs)
  }

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-md glass glass--strong"
      >
      <div className="p-6 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Lançar movimento</h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">{patientName}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        {/* Kind toggle */}
        <div className="flex gap-1 p-1 bg-white/40 rounded-[12px] mb-5">
          <button type="button"
            onClick={() => { setKind('income'); setCategory(MOCK_FINANCE_CATEGORIES.income[0].name) }}
            className={`flex-1 py-2 rounded-[10px] text-[13px] font-semibold transition-all ${kind === 'income' ? 'bg-[#10B981] text-white shadow-sm' : 'text-[#6B7A7D]'}`}
          >Entrada</button>
          <button type="button"
            onClick={() => { setKind('expense'); setCategory(MOCK_FINANCE_CATEGORIES.expense[0].name) }}
            className={`flex-1 py-2 rounded-[10px] text-[13px] font-semibold transition-all ${kind === 'expense' ? 'bg-[#EF4444] text-white shadow-sm' : 'text-[#6B7A7D]'}`}
          >Saída</button>
        </div>

        <div className="space-y-4">
          {/* Valor */}
          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
              {installments > 1 ? 'Valor total (R$)' : 'Valor (R$)'}
            </span>
            <input type="number" step="0.01" required value={amount}
              onChange={e => setAmount(e.target.value)} placeholder="0,00"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[20px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 tabular-nums"
              autoFocus
            />
          </label>

          {/* Categoria + Data */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Categoria</span>
              <select value={category} onChange={e => setCategory(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40">
                {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                {installments > 1 ? 'Data ref.' : 'Data'}
              </span>
              <input type="date" value={date} onChange={e => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40" />
            </label>
          </div>

          {/* Descrição */}
          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Descrição</span>
            <input type="text" value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Ex: Consulta cardiológica"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40" />
          </label>

          {/* Método */}
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Método</span>
            <div className="mt-1 grid grid-cols-3 gap-1.5">
              {(Object.keys(PAINEL_METHOD_LABEL) as Array<MockTransaction['paymentMethod']>).map(m => (
                <button key={m} type="button" onClick={() => setMethod(m)}
                  className={`py-2 rounded-[10px] text-[12px] font-semibold transition-all ${method === m ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'}`}>
                  {PAINEL_METHOD_LABEL[m]}
                </button>
              ))}
            </div>
          </div>

          {/* ─── PARCELAMENTO ─── */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Parcelamento</span>
              {installments > 1 && <span className="text-[10px] font-mono text-[#8B5CF6] font-bold">{installments}x</span>}
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {PAINEL_QUICK_INSTALLMENTS.map(n => (
                <button key={n} type="button" onClick={() => setInstallments(n)}
                  className={`px-3 py-1.5 rounded-[10px] text-[12px] font-semibold transition-all ${
                    installments === n ? 'bg-[#8B5CF6] text-white shadow-sm' : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'
                  }`}>
                  {n}x
                </button>
              ))}
              <input type="number" min={1} max={36} value={installments}
                onChange={e => setInstallments(Math.max(1, Math.min(36, parseInt(e.target.value) || 1)))}
                className="w-14 px-2 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12px] text-center text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40 font-semibold"
                title="Personalizar" />
            </div>
          </div>

          {/* ─── ENTRADA + DATAS (só quando > 1x) ─── */}
          {installments > 1 && (
            <div className="bg-[#8B5CF6]/5 border border-[#8B5CF6]/20 rounded-[14px] p-4 space-y-3">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input type="checkbox" checked={hasEntrada} onChange={e => setHasEntrada(e.target.checked)}
                  className="w-4 h-4 accent-[#8B5CF6]" />
                <span className="text-[13px] font-semibold text-[#414749]">Cobrar entrada?</span>
              </label>

              {hasEntrada && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Valor entrada (R$)</span>
                    <input type="number" step="0.01" min="0.01" value={entradaAmount}
                      onChange={e => setEntradaAmount(e.target.value)} placeholder="0,00"
                      className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[14px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40 tabular-nums" />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Data da entrada</span>
                    <input type="date" value={entradaDate} onChange={e => setEntradaDate(e.target.value)}
                      className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40" />
                  </label>
                </div>
              )}

              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Data da 1ª parcela</span>
                <input type="date" value={firstInstallmentDate} onChange={e => setFirstInstallmentDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40" />
              </label>

              {previewItems.length > 0 && (
                <div className="bg-white/50 rounded-[10px] p-3 space-y-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Resumo</p>
                  {previewItems.map((item) => (
                    <div key={item.label} className="flex items-center justify-between text-[12px]">
                      <span className={`font-semibold ${item.label === 'Entrada' ? 'text-[#8B5CF6]' : 'text-[#414749]'}`}>
                        {item.label === 'Entrada' ? '↓ Entrada' : `· Parcela ${item.label}`}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="text-[#6B7A7D] font-mono text-[11px]">
                          {item.date ? new Date(`${item.date}T12:00:00`).toLocaleDateString('pt-BR') : '—'}
                        </span>
                        <span className="font-bold text-[#414749] tabular-nums">
                          R$ {item.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  ))}
                  {installments > 3 && (
                    <p className="text-[11px] text-[#6B7A7D] text-center pt-1">
                      + {installments - 3} parcela{installments - 3 !== 1 ? 's' : ''} intermediária{installments - 3 !== 1 ? 's' : ''}
                    </p>
                  )}
                </div>
              )}

              {validationError && (
                <p className="text-[12px] text-[#EF4444] font-semibold">{validationError}</p>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-2 mt-6">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
            Cancelar
          </button>
          <button type="submit" disabled={!!validationError}
            className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#22C55E] to-[#16A34A] shadow-md hover:shadow-lg transition-shadow disabled:opacity-50 disabled:cursor-not-allowed">
            {installments > 1
              ? `Salvar ${installments + (hasEntrada ? 1 : 0)} lançamentos`
              : 'Salvar lançamento'}
          </button>
        </div>
      </div>
      </form>
      </div>
    </ModalPortal>
  )
}

const TX_STATUS_META: Record<MockTransaction['status'], { label: string; color: string; icon: React.ComponentType<any> }> = {
  paid:      { label: 'Pago',      color: '#10B981', icon: CheckCircle2 },
  scheduled: { label: 'Agendado',  color: '#F59E0B', icon: Clock },
  overdue:   { label: 'Atrasado',  color: '#EF4444', icon: AlertCircle },
  canceled:  { label: 'Cancelado', color: '#6B7A7D', icon: X },
}

function TransactionRow({ tx, onEdit, onDelete }: {
  tx: MockTransaction
  onEdit?: (tx: MockTransaction) => void
  onDelete?: (tx: MockTransaction) => void
}) {
  const { liftProps } = useLiftOnClick()
  const StatusIcon = TX_STATUS_META[tx.status].icon

  const badge: { type: 'entrada' | 'parcela'; label: string } | null = (() => {
    if (tx.isEntrada) return { type: 'entrada', label: 'Entrada' }
    if (tx.installmentNumber && tx.installments && tx.installments > 1) {
      return { type: 'parcela', label: `${tx.installmentNumber}/${tx.installments}` }
    }
    const m = tx.description.match(/—\s*Parcela\s+(\d+)\/(\d+)$/)
    if (m) return { type: 'parcela', label: `${m[1]}/${m[2]}` }
    if (/—\s*Entrada$/.test(tx.description)) return { type: 'entrada', label: 'Entrada' }
    return null
  })()

  return (
    <div className="flex items-stretch gap-2">
      {/* Card principal — com animação de lift */}
      <div {...liftProps} className="lift-target glass p-3.5 flex-1 min-w-0 flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0"
          style={{ background: `${tx.categoryColor}1A`, color: tx.categoryColor }}
        >
          {tx.kind === 'income' ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-semibold text-[#414749] truncate">{tx.description}</p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-[11px] text-[#6B7A7D]">
              {new Date(tx.dueDate + 'T12:00:00').toLocaleDateString('pt-BR')} · {tx.category}
            </span>
            {badge && (
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                badge.type === 'entrada' ? 'bg-[#8B5CF6]/10 text-[#8B5CF6]' : 'bg-[#22C55E]/10 text-[#22C55E]'
              }`}>
                {badge.label}
              </span>
            )}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className={`text-[14px] font-bold tabular-nums ${tx.kind === 'income' ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
            {tx.kind === 'income' ? '+' : '−'}R$ {tx.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </p>
          <span
            className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold mt-0.5"
            style={{ color: TX_STATUS_META[tx.status].color }}
          >
            <StatusIcon className="w-3 h-3" />
            {TX_STATUS_META[tx.status].label}
          </span>
        </div>
      </div>

      {/* Card de ações — estático, sem animação */}
      {(onEdit || onDelete) && (
        <div className="glass flex items-center gap-0.5 px-1.5 flex-shrink-0">
          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(tx)}
              className="p-2 hover:bg-white/70 rounded-[8px] transition-colors"
              title="Editar"
            >
              <Pencil className="w-3.5 h-3.5 text-[#6B7A7D]" />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(tx)}
              className="p-2 hover:bg-[#EF4444]/10 rounded-[8px] transition-colors group"
              title="Excluir"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#6B7A7D] group-hover:text-[#EF4444]" />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Banner de alertas financeiros (vencidos e próximos 7 dias)
// ============================================================================
function PainelFinanceAlertBanner({ transactions }: { transactions: MockTransaction[] }) {
  const { alerts, overdueCount, upcomingCount } = useFinanceAlerts(transactions)
  const [expanded, setExpanded] = useState(false)

  if (overdueCount === 0 && upcomingCount === 0) return null
  const isUrgent = overdueCount > 0

  return (
    <div className={`rounded-[14px] overflow-hidden border ${
      isUrgent ? 'border-[#EF4444]/30 bg-[#EF4444]/5' : 'border-[#F59E0B]/30 bg-[#F59E0B]/5'
    }`}>
      <button type="button" onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center justify-between px-4 py-3 text-left">
        <div className="flex items-center gap-2.5">
          <Bell className="w-4 h-4 flex-shrink-0" style={{ color: isUrgent ? '#EF4444' : '#F59E0B' }} />
          <span className="text-[13px] font-semibold text-[#414749]">
            {overdueCount > 0 && (
              <span className="text-[#EF4444]">{overdueCount} vencido{overdueCount > 1 ? 's' : ''}</span>
            )}
            {overdueCount > 0 && upcomingCount > 0 && <span className="text-[#6B7A7D]"> · </span>}
            {upcomingCount > 0 && (
              <span className="text-[#F59E0B]">{upcomingCount} venc{upcomingCount > 1 ? 'em' : 'e'} em 30 dias</span>
            )}
          </span>
        </div>
        <ChevronDown className={`w-4 h-4 text-[#6B7A7D] transition-transform flex-shrink-0 ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {expanded && (
        <div className="border-t border-black/5 divide-y divide-black/5">
          {alerts.slice(0, 5).map((alert) => (
            <div key={alert.tx.id} className="flex items-center justify-between px-4 py-2.5 gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: alert.kind === 'overdue' ? '#EF4444' : '#F59E0B' }} />
                <p className="text-[12px] text-[#414749] truncate">{alert.tx.description}</p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className={`text-[11px] font-mono font-semibold tabular-nums ${
                  alert.kind === 'overdue' ? 'text-[#EF4444]' : 'text-[#F59E0B]'
                }`}>
                  {alert.kind === 'overdue'
                    ? `${Math.abs(alert.daysUntil)}d atrasado`
                    : alert.daysUntil === 0 ? 'hoje' : `em ${alert.daysUntil}d`}
                </span>
                <span className="text-[12px] font-bold text-[#414749] tabular-nums">
                  R$ {alert.tx.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          ))}
          {alerts.length > 5 && (
            <p className="text-[11px] text-[#6B7A7D] text-center py-2">+ {alerts.length - 5} mais</p>
          )}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// Utilitário
// ============================================================================
function Mini({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="glass !rounded-[12px] p-3 text-center">
      <p className="text-[9.5px] font-mono uppercase tracking-wider text-[#6B7A7D]">{label}</p>
      <p className="text-[16px] font-bold mt-0.5 tabular-nums" style={{ color }}>{value}</p>
    </div>
  )
}
