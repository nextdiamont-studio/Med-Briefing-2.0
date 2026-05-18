// ============================================================================
// SUB-PÁGINAS do Painel do Paciente
// Cada sub-rota /pacientes/:id/* renderiza um destes componentes via Outlet.
// ============================================================================

import { useState, useMemo } from 'react'
import {
  ArrowRight, Plus, X, FileText, Stethoscope, Activity, Calendar,
  ArrowUpRight, ArrowDownRight, Clock, CheckCircle2, AlertCircle, Heart,
  TrendingUp, DollarSign, ClipboardList, UserSearch, Brain,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePainelContext, LinkedReportSection } from '../PainelPacientePage'
import {
  REPORT_TYPE_META, MOCK_FINANCE_CATEGORIES,
  type MockProcedure, type MockTransaction, type ReportType,
} from '../../lib/mock-data/gestao'
import { useLiftOnClick } from '../../hooks/useLiftOnClick'
import { ModalPortal } from '../../components/shared/ModalPortal'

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
  protocol: 'protocolo',
}

export function VisaoGeralPage() {
  const { patient, linkedReports, procedures, transactions, visibleSections } = usePainelContext()

  // Filtra relatórios:
  // 1. apenas tipos suportados no painel (sem performance/secretária)
  // 2. apenas tipos cuja seção está habilitada pelo usuário
  const visibleReports = linkedReports.filter(r => {
    if (!VISIBLE_REPORT_TYPES.includes(r.type)) return false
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
      color: '#1AB4D7',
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
          <Activity className="w-4 h-4 text-[#1AB4D7]" />
          Últimos acontecimentos
        </h2>
        {events.length === 0 ? (
          <div className="glass p-6 text-center">
            <p className="text-[13px] text-[#6B7A7D]">Sem eventos registrados.</p>
          </div>
        ) : (
          <div className="glass glass--strong p-5">
            <ol className="relative border-l-2 border-[#E0F7FB] ml-3 space-y-4">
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
                protocol: 'protocolo',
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
                  <ArrowRight className="w-4 h-4 text-[#1AB4D7] flex-shrink-0 mt-2" />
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
            <Mini label="Pagamentos" value={String(patient.paymentsCount)} color="#1AB4D7" />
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
        <Mini label="Total de procedimentos" value={String(procedures.length)} color="#1AB4D7" />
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
          className="flex-1 min-w-[200px] px-3 py-2 bg-white/70 border border-white/50 rounded-[10px] text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
        />
        <button
          onClick={() => setShowAdd(true)}
          className="px-3.5 py-2 bg-gradient-to-br from-[#1AB4D7] to-[#0D8FAD] text-white rounded-[12px] text-[12.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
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
        <div className="w-10 h-10 rounded-[12px] bg-[#1AB4D7]/15 text-[#0D8FAD] flex items-center justify-center flex-shrink-0">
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
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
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
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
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
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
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
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40 resize-none"
            />
          </label>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Resultado / observação (opcional)</span>
            <input
              type="text"
              value={outcome}
              onChange={e => setOutcome(e.target.value)}
              placeholder="Ex: Sem intercorrências"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
            />
          </label>
        </div>

        <div className="flex gap-2 mt-6">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
            Cancelar
          </button>
          <button type="submit" className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#1AB4D7] to-[#0D8FAD] shadow-md hover:shadow-lg transition-shadow">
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
  const { patient, transactions, onAddTransaction } = usePainelContext()
  const [showAdd, setShowAdd] = useState(false)

  // `transactions` já vem filtrado por paciente pelo PainelPacientePage
  // e sincronizado em tempo real com o storage global (/financeiro vê o mesmo).
  const totalIncome = transactions.filter(t => t.kind === 'income' && t.status === 'paid').reduce((s, t) => s + t.amount, 0)
  const pending = transactions.filter(t => t.status === 'scheduled' || t.status === 'overdue').reduce((s, t) => s + t.amount, 0)
  const totalExpense = transactions.filter(t => t.kind === 'expense' && t.status === 'paid').reduce((s, t) => s + t.amount, 0)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Mini label="Total recebido" value={`R$ ${totalIncome.toLocaleString('pt-BR')}`} color="#10B981" />
        <Mini label="# Pagamentos" value={String(transactions.filter(t => t.status === 'paid').length)} color="#1AB4D7" />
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
          className="px-3.5 py-2 bg-gradient-to-br from-[#1AB4D7] to-[#0D8FAD] text-white rounded-[12px] text-[12.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
        >
          <Plus className="w-3.5 h-3.5" /> Lançar movimento
        </button>
      </div>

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
          {transactions
            .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
            .map(t => <TransactionRow key={t.id} tx={t} />)}
        </div>
      )}

      {showAdd && (
        <QuickAddTransactionModal
          patientId={patient.id}
          patientName={patient.name}
          onClose={() => setShowAdd(false)}
          onSave={(tx) => { onAddTransaction(tx); setShowAdd(false) }}
        />
      )}
    </div>
  )
}

// ============================================================================
// Modal: Lançar movimento vinculado ao paciente
// ============================================================================
function QuickAddTransactionModal({ patientId, patientName, onClose, onSave }: {
  patientId: string
  patientName: string
  onClose: () => void
  onSave: (tx: MockTransaction) => void
}) {
  const [kind, setKind] = useState<'income' | 'expense'>('income')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState(MOCK_FINANCE_CATEGORIES.income[0].name)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [method, setMethod] = useState<MockTransaction['paymentMethod']>('pix')

  const categories = kind === 'income' ? MOCK_FINANCE_CATEGORIES.income : MOCK_FINANCE_CATEGORIES.expense
  const selectedCategory = categories.find(c => c.name === category) || categories[0]

  const METHOD_LABEL: Record<MockTransaction['paymentMethod'], string> = {
    cash: 'Dinheiro', pix: 'Pix', debit: 'Débito', credit: 'Crédito', boleto: 'Boleto', transfer: 'Transferência',
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      id: `t-painel-${Date.now()}`,
      kind,
      amount: parseFloat(amount) || 0,
      description: description || (kind === 'income' ? 'Receita' : 'Despesa'),
      category,
      categoryColor: selectedCategory.color,
      paymentMethod: method,
      status: 'paid',
      dueDate: date,
      paidAt: new Date().toISOString(),
      patientId,
      patientName,
    })
  }

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-md glass glass--strong p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Lançar movimento</h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">{patientName}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        <div className="flex gap-1 p-1 bg-white/40 rounded-[12px] mb-5">
          <button
            type="button"
            onClick={() => { setKind('income'); setCategory(MOCK_FINANCE_CATEGORIES.income[0].name) }}
            className={`flex-1 py-2 rounded-[10px] text-[13px] font-semibold transition-all ${
              kind === 'income' ? 'bg-[#10B981] text-white shadow-sm' : 'text-[#6B7A7D]'
            }`}
          >
            Entrada
          </button>
          <button
            type="button"
            onClick={() => { setKind('expense'); setCategory(MOCK_FINANCE_CATEGORIES.expense[0].name) }}
            className={`flex-1 py-2 rounded-[10px] text-[13px] font-semibold transition-all ${
              kind === 'expense' ? 'bg-[#EF4444] text-white shadow-sm' : 'text-[#6B7A7D]'
            }`}
          >
            Saída
          </button>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Valor (R$)</span>
            <input
              type="number"
              step="0.01"
              required
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="0,00"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[20px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40 tabular-nums"
              autoFocus
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Categoria</span>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
              >
                {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Data</span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Descrição</span>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Ex: Consulta cardiológica"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
            />
          </label>

          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Método</span>
            <div className="mt-1 grid grid-cols-3 gap-1.5">
              {(Object.keys(METHOD_LABEL) as Array<MockTransaction['paymentMethod']>).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2 rounded-[10px] text-[12px] font-semibold transition-all ${
                    method === m ? 'bg-[#1AB4D7] text-white shadow-sm' : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'
                  }`}
                >
                  {METHOD_LABEL[m]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2 mt-6">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
            Cancelar
          </button>
          <button type="submit" className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#1AB4D7] to-[#0D8FAD] shadow-md hover:shadow-lg transition-shadow">
            Salvar lançamento
          </button>
        </div>
      </form>
      </div>
    </ModalPortal>
  )
}

function TransactionRow({ tx }: { tx: MockTransaction }) {
  const { liftProps } = useLiftOnClick()
  const STATUS_META: Record<MockTransaction['status'], { label: string; color: string; icon: React.ComponentType<any> }> = {
    paid:      { label: 'Pago',     color: '#10B981', icon: CheckCircle2 },
    scheduled: { label: 'Agendado', color: '#F59E0B', icon: Clock },
    overdue:   { label: 'Atrasado', color: '#EF4444', icon: AlertCircle },
    canceled:  { label: 'Cancelado',color: '#6B7A7D', icon: X },
  }
  const StatusIcon = STATUS_META[tx.status].icon

  return (
    <div {...liftProps} className="lift-target glass p-3.5 flex items-center gap-3">
      <div
        className="w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0"
        style={{ background: `${tx.categoryColor}1A`, color: tx.categoryColor }}
      >
        {tx.kind === 'income' ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-[#414749] truncate">{tx.description}</p>
        <p className="text-[11px] text-[#6B7A7D]">
          {new Date(tx.dueDate).toLocaleDateString('pt-BR')} · {tx.category}
        </p>
      </div>
      <div className="text-right flex-shrink-0">
        <p className={`text-[14px] font-bold tabular-nums ${tx.kind === 'income' ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
          {tx.kind === 'income' ? '+' : '−'}R$ {tx.amount.toLocaleString('pt-BR')}
        </p>
        <span
          className="inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider font-semibold mt-0.5"
          style={{ color: STATUS_META[tx.status].color }}
        >
          <StatusIcon className="w-3 h-3" />
          {STATUS_META[tx.status].label}
        </span>
      </div>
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
