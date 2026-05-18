import { useMemo, useState } from 'react'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import {
  DollarSign, TrendingUp, TrendingDown, Wallet, Plus, X, Search,
  ArrowUpRight, ArrowDownRight, Clock, CheckCircle2, AlertCircle,
} from 'lucide-react'
import {
  MOCK_FINANCE_CATEGORIES,
  computeMonthlyTotals, computeLast12Months, computeCategoryBreakdown,
  type MockTransaction,
} from '../lib/mock-data/gestao'
import {
  usePatientsStorage, useTransactionsStorage,
} from '../lib/supabase/gestao-storage'
import { useLiftOnClick } from '../hooks/useLiftOnClick'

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

function TransactionRow({ tx }: { tx: MockTransaction }) {
  const { liftProps } = useLiftOnClick()
  const StatusIcon = STATUS_META[tx.status].icon
  return (
    <div {...liftProps} className="lift-target glass p-3.5 mb-2 flex items-center gap-3 cursor-pointer">
      <div
        className="w-10 h-10 rounded-[10px] flex items-center justify-center flex-shrink-0"
        style={{ background: `${tx.categoryColor}1A`, color: tx.categoryColor }}
      >
        {tx.kind === 'income' ? <ArrowUpRight className="w-5 h-5" /> : <ArrowDownRight className="w-5 h-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[13.5px] font-semibold text-[#414749] truncate">{tx.description}</p>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span className="text-[11px] font-mono text-[#6B7A7D]">{new Date(tx.dueDate).toLocaleDateString('pt-BR')}</span>
          <span className="text-[11px] text-[#6B7A7D]">·</span>
          <span className="text-[11px] text-[#6B7A7D]">{tx.category}</span>
          <span className="text-[11px] text-[#6B7A7D]">·</span>
          <span className="text-[11px] text-[#6B7A7D]">{METHOD_LABEL[tx.paymentMethod]}</span>
          {tx.patientName && (
            <>
              <span className="text-[11px] text-[#6B7A7D]">·</span>
              <span className="text-[11px] text-[#1AB4D7] font-semibold truncate">{tx.patientName}</span>
            </>
          )}
        </div>
      </div>
      <div className="text-right flex-shrink-0">
        <p className={`text-[15px] font-bold tabular-nums ${tx.kind === 'income' ? 'text-[#10B981]' : 'text-[#EF4444]'}`}>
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

function QuickAddModal({ onClose, onSave }: { onClose: () => void; onSave: (tx: MockTransaction) => void }) {
  const [patients] = usePatientsStorage()
  const [kind, setKind] = useState<'income' | 'expense'>('income')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState(MOCK_FINANCE_CATEGORIES.income[0].name)
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [method, setMethod] = useState<MockTransaction['paymentMethod']>('pix')
  const [patientId, setPatientId] = useState('')

  const categories = kind === 'income' ? MOCK_FINANCE_CATEGORIES.income : MOCK_FINANCE_CATEGORIES.expense
  const selectedCategory = categories.find(c => c.name === category) || categories[0]
  const selectedPatient = patients.find(p => p.id === patientId)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const tx: MockTransaction = {
      id: `t-new-${Date.now()}`,
      kind,
      amount: parseFloat(amount) || 0,
      description: description || (kind === 'income' ? 'Receita' : 'Despesa'),
      category,
      categoryColor: selectedCategory.color,
      paymentMethod: method,
      status: 'paid',
      dueDate: date,
      paidAt: new Date().toISOString(),
      patientId: patientId || undefined,
      patientName: selectedPatient?.name,
    }
    onSave(tx)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-md glass glass--strong p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-[18px] font-bold text-[#414749]">+ Lançar</h2>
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
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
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
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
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
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
            />
          </label>

          {kind === 'income' && (
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Paciente (opcional)</span>
              <select
                value={patientId}
                onChange={e => setPatientId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
              >
                <option value="">— Sem vínculo —</option>
                {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}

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
  )
}

export default function FinanceiroPage() {
  const [transactions, setTransactions] = useTransactionsStorage()
  const [showAdd, setShowAdd] = useState(false)
  const [filter, setFilter] = useState<'all' | 'income' | 'expense' | 'scheduled' | 'overdue'>('all')
  const [search, setSearch] = useState('')

  // Mai/2026 como referência
  const refYear = 2026
  const refMonth = 4

  const totals = useMemo(() => computeMonthlyTotals(transactions, refYear, refMonth), [transactions])
  const last12 = useMemo(() => computeLast12Months(transactions), [transactions])
  const expenseByCat = useMemo(() => computeCategoryBreakdown(transactions, 'expense', refYear, refMonth), [transactions])
  const upcoming = useMemo(() =>
    transactions
      .filter(t => t.status === 'scheduled' || t.status === 'overdue')
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5),
    [transactions]
  )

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
          <p className="text-[14px] text-[#6B7A7D] mt-1">Visão geral · Maio de 2026</p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="px-4 py-2.5 bg-gradient-to-br from-[#1AB4D7] to-[#0D8FAD] text-white rounded-[12px] text-[13.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow"
        >
          <Plus className="w-4 h-4" /> Lançar
        </button>
      </header>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <KpiCard icon={<TrendingUp className="w-5 h-5" />} label="Receita" value={`R$ ${totals.income.toLocaleString('pt-BR')}`} delta="12%" accent="up" color="#10B981" />
        <KpiCard icon={<TrendingDown className="w-5 h-5" />} label="Despesa" value={`R$ ${totals.expense.toLocaleString('pt-BR')}`} delta="4%" accent="down" color="#EF4444" />
        <KpiCard icon={<Wallet className="w-5 h-5" />} label="Saldo" value={`R$ ${totals.balance.toLocaleString('pt-BR')}`} delta="18%" accent="up" color="#1AB4D7" />
        <KpiCard icon={<DollarSign className="w-5 h-5" />} label="Margem" value={`${totals.margin}%`} delta="3pp" accent="up" color="#8B5CF6" />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="glass glass--strong p-5 lg:col-span-2">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3">Receita x Despesa · últimos 12 meses</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={last12} margin={{ top: 5, right: 10, bottom: 0, left: -15 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E0F7FB" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7A7D' }} />
              <YAxis tick={{ fontSize: 11, fill: '#6B7A7D' }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: 'rgba(255,255,255,0.95)', border: '1px solid #E0F7FB', borderRadius: 12, fontSize: 12 }}
                formatter={(v: number) => `R$ ${v.toLocaleString('pt-BR')}`}
              />
              <Line type="monotone" dataKey="income" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3 }} name="Receita" />
              <Line type="monotone" dataKey="expense" stroke="#EF4444" strokeWidth={2.5} dot={{ r: 3 }} name="Despesa" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="glass glass--strong p-5">
          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3">Despesas por categoria</p>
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
                  {expenseByCat.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ background: 'rgba(255,255,255,0.95)', border: '1px solid #E0F7FB', borderRadius: 12, fontSize: 12 }}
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
            {upcoming.map(t => <TransactionRow key={t.id} tx={t} />)}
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
                className="pl-8 pr-3 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40 w-44"
              />
            </div>
            <select
              value={filter}
              onChange={e => setFilter(e.target.value as any)}
              className="px-3 py-1.5 bg-white/70 border border-white/50 rounded-[10px] text-[12px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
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
            filtered.map(t => <TransactionRow key={t.id} tx={t} />)
          )}
        </div>
      </div>

      {showAdd && (
        <QuickAddModal
          onClose={() => setShowAdd(false)}
          onSave={(tx) => {
            setTransactions(prev => [tx, ...prev])
            setShowAdd(false)
          }}
        />
      )}
    </div>
  )
}
