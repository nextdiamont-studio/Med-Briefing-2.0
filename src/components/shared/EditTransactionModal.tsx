import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import { MOCK_FINANCE_CATEGORIES, type MockTransaction } from '../../lib/mock-data/gestao'
import { usePatientsStorage } from '../../lib/supabase/gestao-storage'
import { ModalPortal } from './ModalPortal'

const METHOD_LABEL: Record<MockTransaction['paymentMethod'], string> = {
  cash: 'Dinheiro', pix: 'Pix', debit: 'Débito', credit: 'Crédito', boleto: 'Boleto', transfer: 'Transferência',
}

const STATUS_LABEL: Record<MockTransaction['status'], string> = {
  paid: 'Pago', scheduled: 'Agendado', overdue: 'Atrasado', canceled: 'Cancelado',
}

export function EditTransactionModal({
  transaction,
  onClose,
  onSave,
  lockPatient = false,
}: {
  transaction: MockTransaction
  onClose: () => void
  onSave: (tx: MockTransaction) => void
  lockPatient?: boolean
}) {
  const [patients] = usePatientsStorage()
  const [kind, setKind] = useState<MockTransaction['kind']>(transaction.kind)
  const [amount, setAmount] = useState(transaction.amount.toString())
  const [description, setDescription] = useState(transaction.description)
  const [category, setCategory] = useState(transaction.category)
  const [date, setDate] = useState(transaction.dueDate)
  const [method, setMethod] = useState<MockTransaction['paymentMethod']>(transaction.paymentMethod)
  const [status, setStatus] = useState<MockTransaction['status']>(transaction.status)
  const [patientId, setPatientId] = useState(transaction.patientId || '')
  const [notes, setNotes] = useState(transaction.notes || '')

  const categories = kind === 'income' ? MOCK_FINANCE_CATEGORIES.income : MOCK_FINANCE_CATEGORIES.expense
  const selectedCategory = useMemo(
    () => categories.find(c => c.name === category) || categories[0],
    [categories, category]
  )
  const selectedPatient = patients.find(p => p.id === patientId)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      ...transaction,
      kind,
      amount: parseFloat(amount) || 0,
      description: description || (kind === 'income' ? 'Receita' : 'Despesa'),
      category,
      categoryColor: selectedCategory.color,
      paymentMethod: method,
      status,
      dueDate: date,
      paidAt: status === 'paid' ? (transaction.paidAt || new Date().toISOString()) : undefined,
      patientId: lockPatient ? transaction.patientId : (patientId || undefined),
      patientName: lockPatient ? transaction.patientName : selectedPatient?.name,
      notes: notes || undefined,
    })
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
                <h2 className="text-[18px] font-bold text-[#414749]">Editar lançamento</h2>
                {transaction.patientName && (
                  <p className="text-[12px] text-[#1AB4D7] font-semibold mt-0.5">{transaction.patientName}</p>
                )}
              </div>
              <button type="button" onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
                <X className="w-4 h-4 text-[#6B7A7D]" />
              </button>
            </div>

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
              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Valor (R$)</span>
                <input type="number" step="0.01" required value={amount}
                  onChange={e => setAmount(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[20px] font-bold text-[#414749] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40 tabular-nums" />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Categoria</span>
                  <select value={category} onChange={e => setCategory(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40">
                    {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Vencimento</span>
                  <input type="date" value={date} onChange={e => setDate(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40" />
                </label>
              </div>

              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Descrição</span>
                <input type="text" value={description} onChange={e => setDescription(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40" />
              </label>

              {!lockPatient && kind === 'income' && (
                <label className="block">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Paciente</span>
                  <select value={patientId} onChange={e => setPatientId(e.target.value)}
                    className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40">
                    <option value="">— Sem vínculo —</option>
                    {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </label>
              )}

              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Método</span>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(Object.keys(METHOD_LABEL) as Array<MockTransaction['paymentMethod']>).map(m => (
                    <button key={m} type="button" onClick={() => setMethod(m)}
                      className={`py-2 rounded-[10px] text-[12px] font-semibold transition-all ${method === m ? 'bg-[#1AB4D7] text-white shadow-sm' : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'}`}>
                      {METHOD_LABEL[m]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Status</span>
                <div className="mt-1 grid grid-cols-4 gap-1.5">
                  {(Object.keys(STATUS_LABEL) as Array<MockTransaction['status']>).map(s => (
                    <button key={s} type="button" onClick={() => setStatus(s)}
                      className={`py-2 rounded-[10px] text-[11.5px] font-semibold transition-all ${status === s ? 'bg-[#8B5CF6] text-white shadow-sm' : 'bg-white/50 text-[#6B7A7D] hover:bg-white/80'}`}>
                      {STATUS_LABEL[s]}
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">Observações</span>
                <textarea value={notes} onChange={e => setNotes(e.target.value)}
                  rows={2}
                  className="mt-1 w-full px-3 py-2.5 bg-white/70 border border-white/50 rounded-[12px] text-[13px] focus:outline-none focus:ring-2 focus:ring-[#1AB4D7]/40 resize-none" />
              </label>
            </div>

            <div className="flex gap-2 mt-6">
              <button type="button" onClick={onClose}
                className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors">
                Cancelar
              </button>
              <button type="submit"
                className="flex-1 py-2.5 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#1AB4D7] to-[#0D8FAD] shadow-md hover:shadow-lg transition-shadow">
                Salvar alterações
              </button>
            </div>
          </div>
        </form>
      </div>
    </ModalPortal>
  )
}
