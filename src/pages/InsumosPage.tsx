import { useMemo, useState } from 'react'
import {
  Package, Search, Plus, AlertTriangle, CheckCircle2, ArrowDown, ArrowUp,
  X, TrendingDown,
} from 'lucide-react'
import {
  MOCK_SUPPLIES, MOCK_SUPPLY_MOVEMENTS, MOCK_PATIENTS,
  type MockSupply, type MockSupplyMovement,
} from '../lib/mock-data/gestao'
import { useLiftOnClick } from '../hooks/useLiftOnClick'

function StockBadge({ supply }: { supply: MockSupply }) {
  const isLow = supply.currentStock <= supply.minStock
  const isCritical = supply.currentStock <= supply.minStock * 0.5
  if (isCritical) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider font-bold text-[#EF4444] bg-[#EF4444]/10 px-2 py-0.5 rounded-full">
        <AlertTriangle className="w-3 h-3" /> Crítico
      </span>
    )
  }
  if (isLow) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider font-bold text-[#F59E0B] bg-[#F59E0B]/10 px-2 py-0.5 rounded-full">
        <TrendingDown className="w-3 h-3" /> Baixo
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-mono uppercase tracking-wider font-bold text-[#10B981] bg-[#10B981]/10 px-2 py-0.5 rounded-full">
      <CheckCircle2 className="w-3 h-3" /> Ok
    </span>
  )
}

function SupplyCard({ supply, onMove }: { supply: MockSupply; onMove: (kind: 'in' | 'out') => void }) {
  const { liftProps } = useLiftOnClick()
  return (
    <article {...liftProps} className="lift-target glass glass--strong p-4 mb-3">
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-[12px] bg-gradient-to-br from-[#1AB4D7]/20 to-[#1AB4D7]/5 text-[#0D8FAD] flex items-center justify-center flex-shrink-0">
          <Package className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h3 className="text-[14.5px] font-semibold text-[#414749] truncate">{supply.name}</h3>
            <StockBadge supply={supply} />
          </div>
          <div className="text-[11.5px] text-[#6B7A7D]">
            <span className="font-mono">{supply.brand}</span> · <span>{supply.category}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-3">
            <Mini label="Estoque" value={`${supply.currentStock} ${supply.unit}`} color="#414749" />
            <Mini label="Mínimo" value={`${supply.minStock} ${supply.unit}`} color="#6B7A7D" />
            <Mini label="Custo médio" value={`R$ ${supply.avgCost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} color="#10B981" />
          </div>
          <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
            <span className="text-[10.5px] text-[#6B7A7D] font-mono">
              Última: {new Date(supply.lastEntry).toLocaleDateString('pt-BR')} · {supply.defaultSupplier}
            </span>
            <div className="flex gap-1.5">
              <button
                onClick={(e) => { e.stopPropagation(); onMove('in') }}
                className="px-2.5 py-1 bg-[#10B981]/10 text-[#10B981] rounded-[8px] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#10B981]/20 transition-colors"
              >
                <ArrowDown className="w-3 h-3" /> Entrada
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onMove('out') }}
                className="px-2.5 py-1 bg-[#EF4444]/10 text-[#EF4444] rounded-[8px] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#EF4444]/20 transition-colors"
              >
                <ArrowUp className="w-3 h-3" /> Saída
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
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

function MoveModal({ supply, kind, onClose, onSave }: {
  supply: MockSupply
  kind: 'in' | 'out'
  onClose: () => void
  onSave: (m: MockSupplyMovement) => void
}) {
  const [qty, setQty] = useState('1')
  const [cost, setCost] = useState(supply.avgCost.toString())
  const [supplier, setSupplier] = useState(supply.defaultSupplier)
  const [patientId, setPatientId] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const patient = MOCK_PATIENTS.find(p => p.id === patientId)
    onSave({
      id: `m-new-${Date.now()}`,
      supplyId: supply.id,
      supplyName: supply.name,
      kind,
      quantity: parseFloat(qty) || 0,
      unitCost: kind === 'in' ? parseFloat(cost) || undefined : undefined,
      supplier: kind === 'in' ? supplier : undefined,
      patientName: kind === 'out' ? patient?.name : undefined,
      occurredAt: new Date().toISOString(),
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <form onSubmit={handleSubmit} className="relative w-full max-w-md glass glass--strong p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">
              {kind === 'in' ? 'Entrada de estoque' : 'Saída de estoque'}
            </h2>
            <p className="text-[12px] text-[#6B7A7D] mt-0.5">{supply.name}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
            <X className="w-4 h-4 text-[#6B7A7D]" />
          </button>
        </div>

        <div className="space-y-4">
          <label className="block">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Quantidade ({supply.unit})</span>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={qty}
              onChange={e => setQty(e.target.value)}
              className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[20px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40 tabular-nums"
              autoFocus
            />
          </label>

          {kind === 'in' && (
            <>
              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Custo unitário (R$)</span>
                <input
                  type="number"
                  step="0.01"
                  value={cost}
                  onChange={e => setCost(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40 tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Fornecedor</span>
                <input
                  type="text"
                  value={supplier}
                  onChange={e => setSupplier(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
                />
              </label>
              <p className="text-[11px] text-[#6B7A7D] italic">
                💡 Esta entrada também gera uma despesa de <strong>R$ {(parseFloat(qty) * parseFloat(cost) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong> em Financeiro → Insumos.
              </p>
            </>
          )}

          {kind === 'out' && (
            <label className="block">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Paciente (opcional)</span>
              <select
                value={patientId}
                onChange={e => setPatientId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
              >
                <option value="">— Sem vínculo —</option>
                {MOCK_PATIENTS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          )}
        </div>

        <div className="flex gap-2 mt-6">
          <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
            Cancelar
          </button>
          <button
            type="submit"
            className={`flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white shadow-md hover:shadow-lg transition-shadow ${
              kind === 'in' ? 'bg-gradient-to-br from-[#10B981] to-[#059669]' : 'bg-gradient-to-br from-[#EF4444] to-[#DC2626]'
            }`}
          >
            Confirmar {kind === 'in' ? 'entrada' : 'saída'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function InsumosPage() {
  const [supplies, setSupplies] = useState(MOCK_SUPPLIES)
  const [movements, setMovements] = useState(MOCK_SUPPLY_MOVEMENTS)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'low' | 'ok'>('all')
  const [moveTarget, setMoveTarget] = useState<{ supply: MockSupply; kind: 'in' | 'out' } | null>(null)

  const lowCount = useMemo(() => supplies.filter(s => s.currentStock <= s.minStock).length, [supplies])

  const filtered = useMemo(() => {
    let list = supplies
    if (filter === 'low') list = list.filter(s => s.currentStock <= s.minStock)
    else if (filter === 'ok') list = list.filter(s => s.currentStock > s.minStock)
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      )
    }
    return list
  }, [supplies, filter, search])

  const recentMovements = useMemo(
    () => [...movements].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, 6),
    [movements]
  )

  const handleMove = (m: MockSupplyMovement) => {
    // Atualiza estoque
    setSupplies(prev => prev.map(s => {
      if (s.id !== m.supplyId) return s
      const delta = m.kind === 'in' ? m.quantity : -m.quantity
      return { ...s, currentStock: Math.max(0, s.currentStock + delta) }
    }))
    setMovements(prev => [m, ...prev])
    setMoveTarget(null)
  }

  return (
    <div className="max-w-6xl mx-auto">
      <header className="mb-6 flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-[28px] font-bold text-[#414749]">Insumos & Estoque</h1>
          <p className="text-[14px] text-[#6B7A7D] mt-1">
            {supplies.length} itens · {lowCount > 0 ? <span className="text-[#F59E0B] font-semibold">{lowCount} com estoque baixo</span> : <span>tudo em dia</span>}
          </p>
        </div>
        <button className="px-4 py-2.5 bg-gradient-to-br from-[#1AB4D7] to-[#0D8FAD] text-white rounded-[12px] text-[13.5px] font-semibold flex items-center gap-2 shadow-md hover:shadow-lg transition-shadow">
          <Plus className="w-4 h-4" /> Cadastrar Insumo
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="lg:col-span-2">
          <div className="glass glass--strong p-3 mb-4 flex items-center gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por nome, marca, categoria..."
                className="w-full pl-10 pr-4 py-2 bg-white/70 border border-white/50 rounded-[10px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
              />
            </div>
            <select
              value={filter}
              onChange={e => setFilter(e.target.value as any)}
              className="px-3 py-2 bg-white/70 border border-white/50 rounded-[10px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40"
            >
              <option value="all">Todos</option>
              <option value="low">Estoque baixo</option>
              <option value="ok">Em dia</option>
            </select>
          </div>

          {filtered.length === 0 ? (
            <div className="glass p-8 text-center">
              <p className="text-[14px] text-[#6B7A7D]">Nenhum insumo encontrado.</p>
            </div>
          ) : (
            filtered.map(s => (
              <SupplyCard key={s.id} supply={s} onMove={(kind) => setMoveTarget({ supply: s, kind })} />
            ))
          )}
        </div>

        <aside>
          <div className="glass glass--strong p-5 sticky top-6">
            <h2 className="text-[14px] font-bold text-[#414749] mb-3">Movimentações recentes</h2>
            {recentMovements.length === 0 ? (
              <p className="text-[12px] text-[#6B7A7D] italic">Sem movimentações.</p>
            ) : (
              <ul className="space-y-2">
                {recentMovements.map(m => (
                  <li key={m.id} className="flex items-start gap-2 pb-2 border-b border-white/40 last:border-0">
                    <div
                      className={`w-7 h-7 rounded-[8px] flex items-center justify-center flex-shrink-0 ${
                        m.kind === 'in' ? 'bg-[#10B981]/15 text-[#10B981]' : 'bg-[#EF4444]/15 text-[#EF4444]'
                      }`}
                    >
                      {m.kind === 'in' ? <ArrowDown className="w-3.5 h-3.5" /> : <ArrowUp className="w-3.5 h-3.5" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-semibold text-[#414749] truncate">{m.supplyName}</p>
                      <p className="text-[10.5px] text-[#6B7A7D]">
                        {m.kind === 'in' ? `+${m.quantity}` : `−${m.quantity}`} ·{' '}
                        {new Date(m.occurredAt).toLocaleDateString('pt-BR')}
                        {m.patientName && ` · ${m.patientName}`}
                        {m.supplier && ` · ${m.supplier}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {moveTarget && (
        <MoveModal
          supply={moveTarget.supply}
          kind={moveTarget.kind}
          onClose={() => setMoveTarget(null)}
          onSave={handleMove}
        />
      )}
    </div>
  )
}
