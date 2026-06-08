import { useEffect, useMemo, useState } from 'react'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import {
  DollarSign, TrendingUp, TrendingDown, Wallet, Plus, X, Search,
  ArrowUpRight, ArrowDownRight, Clock, CheckCircle2, AlertCircle,
  Bell, ChevronDown, ChevronLeft, ChevronRight, Pencil, Trash2, Stethoscope, Loader2,
} from 'lucide-react'
import { EditTransactionModal } from '../components/shared/EditTransactionModal'
import {
  MOCK_FINANCE_CATEGORIES,
  computeMonthlyTotals, computeLast12Months, computeCategoryBreakdown,
  type MockTransaction,
} from '../lib/mock-data/gestao'
import { todayLocalISO, toLocalISO } from '../lib/date-utils'
import {
  usePatientsStorage, useTransactionsStorage,
  useFinanceCategories, useCreateProcedure,
} from '../lib/supabase/gestao-storage'
import { useLiftOnClick } from '../hooks/useLiftOnClick'
import { useFinanceAlerts } from '../hooks/useFinanceAlerts'

const STATUS_META: Record<MockTransaction['status'], { label: string; color: string; icon: React.ComponentType<any> }> = {
  paid:      { label: 'Pago',     color: '#10B981', icon: CheckCircle2 },
  scheduled: { label: 'Agendado', color: '#F59E0B', icon: Clock },
  overdue:   { label: 'Atrasado', color: '#EF4444', icon: AlertCircle },
  canceled:  { label: 'Cancelado',color: '#6B7A7D', icon: X },
}

const METHOD_LABEL: Record<MockTransaction['paymentMethod'], string> = {
  cash: 'Dinheiro',
  pix: 'Pix',
  debit: 'Débito',
  credit: 'Crédito',
  boleto: 'Boleto',
  transfer: 'Transferência',
}

function KpiCard({ icon, label, value, delta, color, accent }: { icon: React.ReactNode; label: string; value: string; delta?: string; color: string; accent?: 'up' | 'down' }) {
  const { liftProps } = useLiftOnClick()
  return (
    <div {...liftProps} className="lift-target glass glass--strong p-5 cursor-pointer">
      <div className="flex items-start justify-between mb-3">
        <div className="w-10 h-10 rounded-[12px] flex items-center justify-center" style={{ background: `${color}1A`, color }}>
          {icon}
        </div>
        {delta && (
          <span className={`text-[11px] font-mono font-semibold flex items-center gap-0.5 ${accent === 'up' ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
            {accent === 'up' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {delta}
          </span>
        )}
      </div>
      <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">{label}</p>
      <p className="text-[24px] font-bold text-[#414749] mt-1 tabular-nums">{value}</p>
    </div>
  )
}

function TransactionRow({ tx, onEdit, onDelete }: {
  tx: MockTransaction
  onEdit?: (tx: MockTransaction) => void
  onDelete?: (tx: MockTransaction) => void
}) {
  const { liftProps } = useLiftOnClick()
  const StatusIcon = STATUS_META[tx.status].icon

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
    <div className="mb-2 flex items-stretch gap-2">
      {/* Card principal — com animação de lift */}
      <div {...liftProps} className="lift-target glass p-3.5 flex-1 min-w-0 flex items-center gap-3 cursor-pointer">
        <div
          className="w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0"
          style={{ background: `${tx.categoryColor}1A`, color: tx.categoryColor }}
        >
          {tx.kind === 'income' ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13.5px] font-semibold text-[#414749] truncate">{tx.description}</p>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <span className="text-[11px] font-mono text-[#6B7A7D]">{new Date(tx.dueDate + 'T12:00:00').toLocaleDateString('pt-BR')}</span>
            <span className="text-[11px] text-[#6B7A7D]">·</span>
            <span className="text-[11px] text-[#6B7A7D]">{tx.category}</span>
            <span className="text-[11px] text-[#6B7A7D]">·</span>
            <span className="text-[11px] text-[#6B7A7D]">{METHOD_LABEL[tx.paymentMethod]}</span>
            {tx.patientName && (
              <>
                <span className="text-[11px] text-[#6B7A7D]">·</span>
                <span className="text-[11px] text-[#22C55E] font-semibold truncate">{tx.patientName}</span>
              </>
            )}
            {badge && (
              <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                badge.type === 'entrada'
                  ? 'bg-[#8B5CF6]/10 text-[#8B5CF6]'
                  : 'bg-[#22C55E]/10 text-[#22C55E]'
              }`}>
                {badge.label}
              </span>
            )}
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className={`text-[15px] font-bold tabular-nums ${tx.kind === 'income' ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
            {tx.kind === 'income' ? '+' : '−'}R$ {tx.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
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
// Saúde do Caixa — gauge semicircular 0-100
// ============================================================================
function CashHealthGauge({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)))
  const color =
    clamped >= 80 ? '#10B981' :
    clamped >= 50 ? '#F59E0B' : '#EF4444'
  const label =
    clamped >= 80 ? 'Saudável' :
    clamped >= 50 ? 'Atenção' : 'Crítico'

  // semicírculo: 180° → 0°
  const angle = (clamped / 100) * 180
  const rad = (180 - angle) * (Math.PI / 180)
  const cx = 100, cy = 100, r = 80
  const x = cx + r * Math.cos(rad)
  const y = cy - r * Math.sin(rad)
  const largeArc = angle > 180 ? 1 : 0
  const arcPath = `M 20 100 A 80 80 0 ${largeArc} 1 ${x} ${y}`

  return (
    <div className="flex flex-col items-center justify-center">
      <svg viewBox="0 0 200 120" className="w-full max-w-[200px]">
        {/* fundo */}
        <path d="M 20 100 A 80 80 0 0 1 180 100" stroke="#DCFCE7" strokeWidth={14} fill="none" strokeLinecap="round" />
        {/* preenchimento */}
        <path d={arcPath} stroke={color} strokeWidth={14} fill="none" strokeLinecap="round" />
        {/* indicador */}
        <circle cx={x} cy={y} r={6} fill={color} stroke="white" strokeWidth={2} />
        {/* número central */}
        <text x={100} y={92} textAnchor="middle" className="font-bold" style={{ fontSize: 28, fill: color }}>
          {clamped}%
        </text>
      </svg>
      <span className="text-[11px] font-mono uppercase tracking-wider font-semibold -mt-2" style={{ color }}>
        {label}
      </span>
    </div>
  )
}

function computeCashHealth(args: {
  paidIncome: number
  paidExpense: number
  pendingIncome: number
  pendingExpense: number
  overdueCount: number
  margin: number
}): { score: number; reasons: { label: string; ok: boolean; detail: string }[] } {
  const { paidIncome, paidExpense, pendingExpense, overdueCount, margin } = args

  const balancePositive = paidIncome - paidExpense > 0 ? 1 : 0
  const noOverdues = overdueCount === 0 ? 1 : Math.max(0, 1 - overdueCount / 5)
  const marginHealth = Math.min(1, Math.max(0, margin / 25))
  // bônus: penaliza se despesa pendente é muito maior que receita realizada
  const commitments = paidIncome > 0
    ? Math.min(1, Math.max(0, 1 - (pendingExpense / paidIncome) * 0.5))
    : pendingExpense === 0 ? 1 : 0.3

  const score = (
    0.35 * balancePositive +
    0.30 * noOverdues +
    0.20 * marginHealth +
    0.15 * commitments
  ) * 100

  return {
    score,
    reasons: [
      {
        label: 'Saldo positivo',
        ok: balancePositive === 1,
        detail: balancePositive === 1 ? 'Receitas > despesas' : 'Receitas insuficientes',
      },
      {
        label: 'Sem vencidos',
        ok: overdueCount === 0,
        detail: overdueCount === 0 ? 'Nenhum atraso' : `${overdueCount} vencido${overdueCount > 1 ? 's' : ''}`,
      },
      {
        label: 'Margem saudável',
        ok: margin >= 20,
        detail: `${margin}% (meta ≥ 20%)`,
      },
      {
        label: 'Compromissos controlados',
        ok: commitments >= 0.7,
        detail: pendingExpense === 0 ? 'Sem despesas pendentes' : `R$ ${pendingExpense.toLocaleString('pt-BR')} a pagar`,
      },
    ],
  }
}

function FinanceAlertBanner({ transactions }: { transactions: MockTransaction[] }) {
  const { alerts, overdueCount, upcomingCount } = useFinanceAlerts(transactions)
  const [expanded, setExpanded] = useState(false)

  if (overdueCount === 0 && upcomingCount === 0) return null

  const isUrgent = overdueCount > 0

  return (
    <div className={`rounded-[14px] overflow-hidden mb-5 border ${
      isUrgent ? 'border-[#EF4444]/30 bg-[#EF4444]/5' : 'border-[#F59E0B]/30 bg-[#F59E0B]/5'
    }`}>
      <button
        type="button"
        onClick={() => setExpanded(e => !e)}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2.5">
          <Bell className="w-4 h-4 flex-shrink-0" style={{ color: isUrgent ? '#EF4444' : '#F59E0B' }} />
          <span className="text-[13px] font-semibold text-[#414749]">
            {overdueCount > 0 && (
              <span className="text-[#EF4444]">{overdueCount} lançamento{overdueCount > 1 ? 's' : ''} vencido{overdueCount > 1 ? 's' : ''}</span>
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
          {alerts.slice(0, 6).map((alert) => (
            <div key={alert.tx.id} className="flex items-center justify-between px-4 py-2.5 gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: alert.kind === 'overdue' ? '#EF4444' : '#F59E0B' }} />
                <p className="text-[12px] text-[#414749] truncate">{alert.tx.description}</p>
                {alert.tx.patientName && (
                  <span className="text-[11px] text-[#22C55E] font-semibold truncate flex-shrink-0">
                    {alert.tx.patientName}
                  </span>
                )}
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
          {alerts.length > 6 && (
            <p className="text-[11px] text-[#6B7A7D] text-center py-2.5">
              + {alerts.length - 6} mais
            </p>
          )}
        </div>
      )}
    </div>
  )
}

const QUICK_INSTALLMENTS = [1, 2, 3, 6, 12, 18]

function QuickAddModal({ onClose, onSave }: { onClose: () => void; onSave: (txs: MockTransaction[]) => void }) {
  const [patients] = usePatientsStorage()
  const [kind, setKind] = useState<'income' | 'expense'>('income')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState(MOCK_FINANCE_CATEGORIES.income[0].name)
  const [date, setDate] = useState(todayLocalISO())
  const [method, setMethod] = useState<MockTransaction['paymentMethod']>('pix')
  const [patientId, setPatientId] = useState('')

  // Parcelamento
  const [installments, setInstallments] = useState(1)
  const [hasEntrada, setHasEntrada] = useState(false)
  const [entradaAmount, setEntradaAmount] = useState('')
  const [entradaDate, setEntradaDate] = useState(todayLocalISO())
  const [firstInstallmentDate, setFirstInstallmentDate] = useState(() => {
    const d = new Date()
    d.setMonth(d.getMonth() + 1)
    return toLocalISO(d)
  })

  const { categories: customCategories, create: createCategory } = useFinanceCategories()

  // Nova categoria personalizada (criação inline)
  const [showNewCat, setShowNewCat] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatColor, setNewCatColor] = useState('#F59E0B')
  const [creatingCat, setCreatingCat] = useState(false)

  // Categorias do select = padrão + personalizadas do usuário (filtradas por tipo)
  const categories = useMemo(() => {
    const defaults = kind === 'income' ? MOCK_FINANCE_CATEGORIES.income : MOCK_FINANCE_CATEGORIES.expense
    const custom = customCategories
      .filter(c => (kind === 'income' ? c.bucket === 'income' : c.bucket !== 'income'))
      .map(c => ({ name: c.name, color: c.color || (kind === 'income' ? '#10B981' : '#F59E0B') }))
    const seen = new Set<string>()
    const list: { name: string; color: string }[] = []
    for (const c of [...defaults, ...custom]) {
      if (seen.has(c.name)) continue
      seen.add(c.name)
      list.push({ name: c.name, color: c.color })
    }
    return list
  }, [kind, customCategories])

  const selectedCategory = categories.find(c => c.name === category) || categories[0]
  const selectedPatient = patients.find(p => p.id === patientId)

  const handleCreateCategory = async () => {
    const name = newCatName.trim()
    if (!name) return
    setCreatingCat(true)
    try {
      await createCategory({ bucket: kind === 'income' ? 'income' : 'other', name, color: newCatColor })
      setCategory(name)
      setShowNewCat(false)
      setNewCatName('')
    } catch (e: any) {
      alert(`Erro ao criar categoria: ${e?.message || e}`)
    } finally {
      setCreatingCat(false)
    }
  }

  useEffect(() => {
    if (installments === 1) {
      setHasEntrada(false)
      setEntradaAmount('')
    }
  }, [installments])

  const previewItems = useMemo(() => {
    if (installments <= 1 || !amount) return []
    const total = parseFloat(amount) || 0
    if (total <= 0) return []
    const entVal = hasEntrada ? (parseFloat(entradaAmount) || 0) : 0
    const restante = total - entVal
    const perParcela = restante > 0 ? Math.round((restante / installments) * 100) / 100 : 0
    const lastParcela = restante > 0
      ? Math.round((restante - perParcela * (installments - 1)) * 100) / 100
      : 0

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
      items.push({
        label: `${installments}/${installments}`,
        amount: lastParcela,
        date: d.toISOString().slice(0, 10),
      })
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
        id: `t-${Date.now()}`,
        kind, amount: total, description: desc,
        category, categoryColor: selectedCategory.color,
        paymentMethod: method, status: 'paid',
        dueDate: date, paidAt: new Date().toISOString(),
        patientId: patientId || undefined,
        patientName: selectedPatient?.name,
        installments: 1,
      }])
      return
    }

    const entVal = hasEntrada ? (parseFloat(entradaAmount) || 0) : 0
    const restante = total - entVal
    const perParcela = restante > 0 ? Math.round((restante / installments) * 100) / 100 : 0
    const lastParcela = restante > 0
      ? Math.round((restante - perParcela * (installments - 1)) * 100) / 100
      : 0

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
        patientId: patientId || undefined,
        patientName: selectedPatient?.name,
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
        patientId: patientId || undefined,
        patientName: selectedPatient?.name,
        installments, installmentNumber: i + 1, parentId,
      })
    }

    onSave(txs)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-md glass glass--strong"
      >
      <div className="p-6 max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[18px] font-bold text-[#414749]">+ Lançar</h2>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        {/* Kind toggle */}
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
          {/* Valor */}
          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
              {installments > 1 ? 'Valor total (R$)' : 'Valor (R$)'}
            </span>
            <input
              type="number"
              step="0.01"
              required
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="0,00"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[20px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 tabular-nums"
              autoFocus
            />
          </label>

          {/* Categoria + Data */}
          <div className="grid grid-cols-2 gap-3">
            <div className="block">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Categoria</span>
                <button
                  type="button"
                  onClick={() => setShowNewCat(v => !v)}
                  className="text-[10px] font-semibold text-[#22C55E] hover:text-[#16A34A] transition-colors"
                >
                  {showNewCat ? 'Cancelar' : '+ Nova'}
                </button>
              </div>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              >
                {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                {installments > 1 ? 'Data ref.' : 'Data'}
              </span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              />
            </label>
          </div>

          {/* Criar categoria personalizada (saída ou entrada) */}
          {showNewCat && (
            <div className="bg-[#22C55E]/5 border border-[#22C55E]/20 rounded-[14px] p-3 flex items-end gap-2">
              <label className="flex-1 block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                  Nome da categoria {kind === 'income' ? '(entrada)' : '(saída)'}
                </span>
                <input
                  type="text"
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                  placeholder={kind === 'income' ? 'Ex: Teleconsulta' : 'Ex: Manutenção'}
                  className="mt-1 w-full px-3 py-2 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleCreateCategory() } }}
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Cor</span>
                <input
                  type="color"
                  value={newCatColor}
                  onChange={e => setNewCatColor(e.target.value)}
                  className="mt-1 w-10 h-[38px] p-0.5 bg-white/70 border border-white/50 rounded-[10px] cursor-pointer"
                />
              </label>
              <button
                type="button"
                onClick={handleCreateCategory}
                disabled={creatingCat || !newCatName.trim()}
                className="h-[38px] px-3 rounded-[10px] text-[12px] font-semibold text-white bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                {creatingCat ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                Criar
              </button>
            </div>
          )}

          {/* Descrição */}
          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Descrição</span>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Ex: Consulta cardiológica"
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
            />
          </label>

          {/* Paciente */}
          {kind === 'income' && (
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Paciente (opcional)</span>
              <select
                value={patientId}
                onChange={e => setPatientId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              >
                <option value="">— Sem vínculo —</option>
                {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}

          {/* Método */}
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Método</span>
            <div className="mt-1 grid grid-cols-3 gap-1.5">
              {(Object.keys(METHOD_LABEL) as Array<MockTransaction['paymentMethod']>).map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2 rounded-[10px] text-[12px] font-semibold transition-all ${
                    method === m ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'
                  }`}
                >
                  {METHOD_LABEL[m]}
                </button>
              ))}
            </div>
          </div>

          {/* ─── PARCELAMENTO ─── */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Parcelamento</span>
              {installments > 1 && (
                <span className="text-[10px] font-mono text-[#8B5CF6] font-bold">{installments}x</span>
              )}
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {QUICK_INSTALLMENTS.map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setInstallments(n)}
                  className={`px-3 py-1.5 rounded-[10px] text-[12px] font-semibold transition-all ${
                    installments === n
                      ? 'bg-[#8B5CF6] text-white shadow-sm'
                      : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'
                  }`}
                >
                  {n}x
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={36}
                value={installments}
                onChange={e => setInstallments(Math.max(1, Math.min(36, parseInt(e.target.value) || 1)))}
                className="w-14 px-2 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12px] text-center text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40 font-semibold"
                title="Personalizar"
              />
            </div>
          </div>

          {/* ─── ENTRADA + DATAS (só quando > 1x) ─── */}
          {installments > 1 && (
            <div className="bg-[#8B5CF6]/5 border border-[#8B5CF6]/20 rounded-[14px] p-4 space-y-3">

              {/* Checkbox entrada */}
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasEntrada}
                  onChange={e => setHasEntrada(e.target.checked)}
                  className="w-4 h-4 accent-[#8B5CF6]"
                />
                <span className="text-[13px] font-semibold text-[#414749]">Cobrar entrada?</span>
              </label>

              {/* Campos de entrada */}
              {hasEntrada && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Valor entrada (R$)</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={entradaAmount}
                      onChange={e => setEntradaAmount(e.target.value)}
                      placeholder="0,00"
                      className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[14px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40 tabular-nums"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Data da entrada</span>
                    <input
                      type="date"
                      value={entradaDate}
                      onChange={e => setEntradaDate(e.target.value)}
                      className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40"
                    />
                  </label>
                </div>
              )}

              {/* Data da 1ª parcela */}
              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Data da 1ª parcela</span>
                <input
                  type="date"
                  value={firstInstallmentDate}
                  onChange={e => setFirstInstallmentDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#8B5CF6]/40"
                />
              </label>

              {/* Preview dinâmico */}
              {previewItems.length > 0 && (
                <div className="bg-white/50 rounded-[10px] p-3 space-y-1.5">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">Resumo</p>
                  {previewItems.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-[12px]">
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
          <button
            type="submit"
            disabled={!!validationError}
            className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#22C55E] to-[#16A34A] shadow-md hover:shadow-lg transition-shadow disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {installments > 1
              ? `Salvar ${installments + (hasEntrada ? 1 : 0)} lançamentos`
              : 'Salvar lançamento'}
          </button>
        </div>
      </div>
      </form>
    </div>
  )
}

// ============================================================================
// Registrar Procedimento — gasto do cliente com procedimento (gera receita)
// ============================================================================
function ProcedureModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [patients] = usePatientsStorage()
  const createProcedure = useCreateProcedure()

  const [patientId, setPatientId] = useState('')
  const [type, setType] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(todayLocalISO())
  const [method, setMethod] = useState<MockTransaction['paymentMethod']>('pix')
  const [saving, setSaving] = useState(false)

  const total = parseFloat(amount) || 0
  const canSave = !!patientId && !!type.trim() && total > 0 && !saving

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setSaving(true)
    try {
      await createProcedure(
        {
          id: `proc-${Date.now()}`,
          patientId,
          date,
          type: type.trim(),
          description: description.trim() || type.trim(),
          amount: total,
        },
        { paymentMethod: method, categoryName: 'Procedimento', categoryColor: '#10B981' },
      )
      onSaved()
    } catch (err: any) {
      alert(`Erro ao registrar procedimento: ${err?.message || err}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-md glass glass--strong">
        <div className="p-6 max-h-[88vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[18px] font-bold text-[#414749] flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-[#10B981]" /> Registrar procedimento
            </h2>
            <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
              <X className="w-4 h-4 text-[#6B7A7D]" />
            </button>
          </div>
          <p className="text-[12px] text-[#6B7A7D] mb-5">
            Registra quanto o cliente gastou e gera uma receita vinculada no caixa.
          </p>

          <div className="space-y-4">
            {/* Paciente */}
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Paciente</span>
              <select
                value={patientId}
                onChange={e => setPatientId(e.target.value)}
                required
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              >
                <option value="">— Selecione o paciente —</option>
                {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>

            {/* Valor */}
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Valor gasto (R$)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0,00"
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[20px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 tabular-nums"
                autoFocus
              />
            </label>

            {/* Procedimento + Data */}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Procedimento</span>
                <input
                  type="text"
                  required
                  value={type}
                  onChange={e => setType(e.target.value)}
                  placeholder="Ex: Botox"
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Data</span>
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
                />
              </label>
            </div>

            {/* Descrição */}
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Descrição (opcional)</span>
              <input
                type="text"
                value={description}
                onChange={e => setDescription(e.target.value)}
                placeholder="Detalhes do procedimento"
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
              />
            </label>

            {/* Método */}
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Forma de pagamento</span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {(Object.keys(METHOD_LABEL) as Array<MockTransaction['paymentMethod']>).map(m => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMethod(m)}
                    className={`py-2 rounded-[10px] text-[12px] font-semibold transition-all ${
                      method === m ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'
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
            <button
              type="submit"
              disabled={!canSave}
              className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#10B981] to-[#059669] shadow-md hover:shadow-lg transition-shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Registrar procedimento
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}

export default function FinanceiroPage() {
  const [transactions, setTransactions] = useTransactionsStorage()
  const [showAdd, setShowAdd] = useState(false)
  const [showProcedure, setShowProcedure] = useState(false)
  const [editing, setEditing] = useState<MockTransaction | null>(null)
  const [filter, setFilter] = useState<'all' | 'income' | 'expense' | 'scheduled' | 'overdue'>('all')
  const [search, setSearch] = useState('')

  const handleEdit = (tx: MockTransaction) => setEditing(tx)
  const handleDelete = (tx: MockTransaction) => {
    if (window.confirm(`Excluir "${tx.description}"?\n\nEsta ação não pode ser desfeita.`)) {
      setTransactions(prev => prev.filter(t => t.id !== tx.id))
    }
  }
  const handleSaveEdit = (updated: MockTransaction) => {
    setTransactions(prev => prev.map(t => t.id === updated.id ? updated : t))
    setEditing(null)
  }

  // Mês de referência das métricas (formato YYYY-MM)
  const [monthRef, setMonthRef] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  })
  const [refYear, refMonth] = useMemo(() => {
    const [y, m] = monthRef.split('-').map(Number)
    return [y, m - 1]
  }, [monthRef])
  const monthLabel = useMemo(() => {
    const lbl = new Date(refYear, refMonth, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
    return lbl.charAt(0).toUpperCase() + lbl.slice(1)
  }, [refYear, refMonth])
  const shiftMonth = (delta: number) => {
    const d = new Date(refYear, refMonth + delta, 1)
    setMonthRef(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  const totals = useMemo(() => computeMonthlyTotals(transactions, refYear, refMonth), [transactions, refYear, refMonth])
  const last12 = useMemo(() => computeLast12Months(transactions), [transactions])
  const expenseByCat = useMemo(() => computeCategoryBreakdown(transactions, 'expense', refYear, refMonth), [transactions, refYear, refMonth])
  const upcoming = useMemo(() =>
    transactions
      .filter(t => t.status === 'scheduled' || t.status === 'overdue')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5),
    [transactions]
  )

  // Saldo Pendente: receitas e despesas agendadas/atrasadas
  const pending = useMemo(() => {
    const open = transactions.filter(t => t.status === 'scheduled' || t.status === 'overdue')
    const toReceive = open.filter(t => t.kind === 'income').reduce((s, t) => s + t.amount, 0)
    const toPay = open.filter(t => t.kind === 'expense').reduce((s, t) => s + t.amount, 0)
    const overdueCount = transactions.filter(t =>
      t.status === 'overdue' ||
      (t.status === 'scheduled' && t.dueDate < todayLocalISO())
    ).length
    return { toReceive, toPay, net: toReceive - toPay, overdueCount }
  }, [transactions])

  // Saúde do Caixa
  const health = useMemo(() => computeCashHealth({
    paidIncome: totals.income,
    paidExpense: totals.expense,
    pendingIncome: pending.toReceive,
    pendingExpense: pending.toPay,
    overdueCount: pending.overdueCount,
    margin: totals.margin,
  }), [totals, pending])

  const filtered = useMemo(() => {
    let list = transactions
    if (filter === 'income') list = list.filter(t => t.kind === 'income')
    else if (filter === 'expense') list = list.filter(t => t.kind === 'expense')
    else if (filter === 'scheduled') list = list.filter(t => t.status === 'scheduled')
    else if (filter === 'overdue') list = list.filter(t => t.status === 'overdue')
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter(t =>
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.patientName?.toLowerCase().includes(q)
      )
    }
    return [...list].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
  }, [transactions, filter, search])

  return (
    <div className="max-w-6xl mx-auto">
      <header className="mb-6 flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-[28px] font-bold text-[#414749]">Financeiro</h1>
          <p className="text-[14px] text-[#6B7A7D] mt-1">Visão geral · {monthLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Seletor de mês */}
          <div className="flex items-center bg-white/70 dark:bg-white/10 rounded-[12px] border border-white/50 dark:border-white/15 shadow-sm">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="px-2.5 py-2 hover:bg-white/60 dark:hover:bg-white/10 rounded-l-[12px] transition-colors"
              title="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4 text-[#6B7A7D]" />
            </button>
            <input
              type="month"
              value={monthRef}
              onChange={e => e.target.value && setMonthRef(e.target.value)}
              className="px-2 py-2 bg-transparent dark:bg-transparent text-[13px] font-semibold text-[#414749] focus:outline-none cursor-pointer tabular-nums [color-scheme:light] dark:[color-scheme:dark]"
            />
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="px-2.5 py-2 hover:bg-white/60 dark:hover:bg-white/10 rounded-r-[12px] transition-colors"
              title="Próximo mês"
            >
              <ChevronRight className="w-4 h-4 text-[#6B7A7D]" />
            </button>
          </div>
          <button
            onClick={() => setShowProcedure(true)}
            className="px-4 py-2.5 bg-white/70 border border-[#10B981]/30 text-[#059669] rounded-[12px] text-[13.5px] font-semibold flex items-center gap-2 shadow-sm hover:bg-white transition-colors"
          >
            <Stethoscope className="w-4 h-4" /> Procedimento
          </button>
          <button
            onClick={() => setShowAdd(true)}
            className="px-4 py-2.5 bg-gradient-to-br from-[#22C55E] to-[#16A34A] text-white rounded-[12px] text-[13.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
          >
            <Plus className="w-4 h-4" /> Lançar
          </button>
        </div>
      </header>

      <FinanceAlertBanner transactions={transactions} />

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <KpiCard icon={<TrendingUp className="w-5 h-5" />} label="Receita" value={`R$ ${totals.income.toLocaleString('pt-BR')}`} delta="12%" accent="up" color="#10B981" />
        <KpiCard icon={<TrendingDown className="w-5 h-5" />} label="Despesa" value={`R$ ${totals.expense.toLocaleString('pt-BR')}`} delta="4%" accent="down" color="#EF4444" />
        <KpiCard icon={<Wallet className="w-5 h-5" />} label="Saldo" value={`R$ ${totals.balance.toLocaleString('pt-BR')}`} delta="18%" accent="up" color="#22C55E" />
        <KpiCard icon={<DollarSign className="w-5 h-5" />} label="Margem" value={`${totals.margin}%`} delta="3pp" accent="up" color="#8B5CF6" />
      </div>

      {/* Saúde do Caixa + Saldo Pendente */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* Saúde do Caixa */}
        <div className="glass glass--strong p-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">Saúde do caixa</p>
          <CashHealthGauge score={health.score} />
          <div className="space-y-1.5 mt-4">
            {health.reasons.map(r => (
              <div key={r.label} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${r.ok ? 'bg-[#10B981]' : 'bg-[#EF4444]'}`} />
                  <span className="text-[11.5px] text-[#414749] truncate">{r.label}</span>
                </div>
                <span className="text-[10.5px] font-mono text-[#6B7A7D] truncate">{r.detail}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Saldo Pendente — detalhamento */}
        <div className="glass glass--strong p-5 lg:col-span-2 flex flex-col">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3">Saldo pendente</p>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-[#10B981]/5 border border-[#10B981]/20 rounded-[12px] p-3.5">
              <div className="flex items-center gap-2 mb-1.5">
                <ArrowUpRight className="w-3.5 h-3.5 text-[#10B981]" />
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">A receber</span>
              </div>
              <p className="text-[22px] font-bold text-[#10B981] tabular-nums">
                R$ {pending.toReceive.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div className="bg-[#EF4444]/5 border border-[#EF4444]/20 rounded-[12px] p-3.5">
              <div className="flex items-center gap-2 mb-1.5">
                <ArrowDownRight className="w-3.5 h-3.5 text-[#EF4444]" />
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">A pagar</span>
              </div>
              <p className="text-[22px] font-bold text-[#EF4444] tabular-nums">
                R$ {pending.toPay.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          <div className="bg-white/40 rounded-[12px] p-4 mt-auto">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Saldo líquido pendente</p>
                <p className="text-[11px] text-[#6B7A7D] mt-0.5">
                  {pending.net >= 0 ? 'Após receber tudo e pagar todos os compromissos' : 'Faltam recursos para cobrir os compromissos'}
                </p>
              </div>
              <p className={`text-[26px] font-bold tabular-nums ${pending.net >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                {pending.net >= 0 ? '+' : '−'}R$ {Math.abs(pending.net).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
            {pending.overdueCount > 0 && (
              <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-black/5">
                <AlertCircle className="w-3.5 h-3.5 text-[#EF4444]" />
                <span className="text-[11px] text-[#EF4444] font-semibold">
                  {pending.overdueCount} lançamento{pending.overdueCount > 1 ? 's' : ''} já vencido{pending.overdueCount > 1 ? 's' : ''}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="glass glass--strong p-5 lg:col-span-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3">Receita x Despesa · últimos 12 meses</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={last12} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DCFCE7" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7A7D' }} />
              <YAxis tick={{ fontSize: 11, fill: '#6B7A7D' }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.95)', border: '1px solid #DCFCE7', borderRadius: 12, fontSize: 12 }}
                formatter={(v: number) => `R$ ${v.toLocaleString('pt-BR')}`}
              />
              <Line type="monotone" dataKey="income" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3 }} name="Receita" />
              <Line type="monotone" dataKey="expense" stroke="#EF4444" strokeWidth={2.5} dot={{ r: 3 }} name="Despesa" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="glass glass--strong p-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3">Despesas por categoria · {monthLabel}</p>
          {expenseByCat.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={expenseByCat}
                  innerRadius={45}
                  outerRadius={75}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {expenseByCat.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ background: 'rgba(255,255,255,0.95)', border: '1px solid #DCFCE7', borderRadius: 12, fontSize: 12 }}
                  formatter={(v: number) => `R$ ${v.toLocaleString('pt-BR')}`}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} iconSize={8} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-[12px] text-[#6B7A7D] py-12 text-center">Sem despesas no período.</p>
          )}
        </div>
      </div>

      {/* Próximos vencimentos */}
      <div className="glass glass--strong p-5 mb-6">
        <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3">Próximos vencimentos</p>
        {upcoming.length === 0 ? (
          <p className="text-[12px] text-[#6B7A7D] italic">Nada a vencer.</p>
        ) : (
          <div className="space-y-2">
            {upcoming.map(t => <TransactionRow key={t.id} tx={t} onEdit={handleEdit} onDelete={handleDelete} />)}
          </div>
        )}
      </div>

      {/* Tabela de transações com filtros */}
      <div className="glass glass--strong p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <h2 className="text-[16px] font-bold text-[#414749]">Movimentações</h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#6B7A7D]" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar..."
                className="pl-8 pr-3 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 w-44"
              />
            </div>
            <select
              value={filter}
              onChange={e => setFilter(e.target.value as any)}
              className="px-3 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12px] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40"
            >
              <option value="all">Todos</option>
              <option value="income">Entradas</option>
              <option value="expense">Saídas</option>
              <option value="scheduled">Agendados</option>
              <option value="overdue">Atrasados</option>
            </select>
          </div>
        </div>

        <div>
          {filtered.length === 0 ? (
            <p className="text-[13px] text-[#6B7A7D] py-8 text-center">Nenhuma movimentação encontrada.</p>
          ) : (
            filtered.map(t => <TransactionRow key={t.id} tx={t} onEdit={handleEdit} onDelete={handleDelete} />)
          )}
        </div>
      </div>

      {showAdd && (
        <QuickAddModal
          onClose={() => setShowAdd(false)}
          onSave={(txs) => {
            setTransactions(prev => [...txs, ...prev])
            setShowAdd(false)
          }}
        />
      )}

      {editing && (
        <EditTransactionModal
          transaction={editing}
          onClose={() => setEditing(null)}
          onSave={handleSaveEdit}
        />
      )}

      {showProcedure && (
        <ProcedureModal
          onClose={() => setShowProcedure(false)}
          onSaved={() => setShowProcedure(false)}
        />
      )}
    </div>
  )
}
