// ============================================================================
// GESTÃO — Tipos, metadados e helpers (dados ZERADOS para uso real)
// ============================================================================
// Este arquivo agora contém APENAS:
//   - Definições de tipos (interfaces)
//   - Metadados estáticos (categorias financeiras, tipos de relatório)
//   - Helpers de agregação (KPIs, breakdown por categoria)
//
// Todos os ARRAYS de dados de teste estão zerados. A persistência real
// é feita via `src/lib/local-storage/gestao-storage.ts` (localStorage hoje,
// trocável por Supabase depois).
// ============================================================================

import { yearMonthFromISO } from '../date-utils'

// ----------------------------------------------------------------------------
// PACIENTE
// ----------------------------------------------------------------------------
export interface MockPatient {
  id: string
  name: string
  avatar?: string
  phone: string
  email: string
  birthday: string         // ISO YYYY-MM-DD
  age: number
  specialty: string
  firstVisit: string
  lastVisit: string
  ltv: number              // em reais
  paymentsCount: number
  pendingAmount: number
  hasProtocol: boolean
  importantDatesCount: number
  notes: string
  funnelId?: string         // FK → funnels.id; undefined = sem origem informada
}

// ----------------------------------------------------------------------------
// TRANSAÇÃO FINANCEIRA
// ----------------------------------------------------------------------------
export interface MockTransaction {
  id: string
  kind: 'income' | 'expense'
  amount: number           // em reais
  description: string
  category: string
  categoryColor: string
  paymentMethod: 'cash' | 'pix' | 'debit' | 'credit' | 'boleto' | 'transfer'
  status: 'paid' | 'scheduled' | 'overdue' | 'canceled'
  dueDate: string          // ISO YYYY-MM-DD
  paidAt?: string          // ISO
  patientId?: string
  patientName?: string
  installments?: number
  recurring?: boolean
  notes?: string
  parentId?: string
  installmentNumber?: number
  isEntrada?: boolean
}

// ----------------------------------------------------------------------------
// INSUMO (módulo removido da nav, tipos mantidos)
// ----------------------------------------------------------------------------
export interface MockSupply {
  id: string
  name: string
  brand: string
  unit: string
  currentStock: number
  minStock: number
  avgCost: number
  defaultSupplier: string
  lastEntry: string
  category: string
}

export interface MockSupplyMovement {
  id: string
  supplyId: string
  supplyName: string
  kind: 'in' | 'out'
  quantity: number
  unitCost?: number
  supplier?: string
  patientName?: string
  occurredAt: string
}

// ----------------------------------------------------------------------------
// LEADS EXTERNOS (Relacionamento + Protocolo)
// ----------------------------------------------------------------------------
export interface RelacionamentoLead {
  id: string
  name: string
  phone?: string
  birthday?: string
  notes?: string
  importantDatesCount: number
  lastInteraction?: string
}

export interface ProtocoloLead {
  id: string
  name: string
  phone?: string
  protocolName: string
  protocolStartDate: string
  protocolStatus: 'ativo' | 'concluído' | 'pausado'
  specialty?: string
}

// ----------------------------------------------------------------------------
// RELATÓRIO
// ----------------------------------------------------------------------------
export type ReportType =
  | 'patient_profile_mapping'
  | 'briefing_spin'
  | 'performance_analysis'
  | 'protocol'
  | 'secretary_report'

export interface MockReport {
  id: string
  type: ReportType
  patientNameInReport: string
  title: string
  createdAt: string
  summary: string
  keyData: Record<string, string>
}

// ----------------------------------------------------------------------------
// PROCEDIMENTO
// ----------------------------------------------------------------------------
export interface MockProcedure {
  id: string
  patientId: string
  date: string
  type: string
  description: string
  amount?: number
  suppliesUsed?: { name: string; quantity: number }[]
  outcome?: string
  transactionId?: string   // FK → finance_transactions.id (receita gerada pelo procedimento)
}

// ----------------------------------------------------------------------------
// CATEGORIA FINANCEIRA (customizável por usuário — tabela finance_categories)
// ----------------------------------------------------------------------------
export interface FinanceCategory {
  id: string
  bucket: 'income' | 'fixed' | 'supply' | 'equipment' | 'tax' | 'other'
  name: string
  color?: string
}

// ============================================================================
// METADADOS ESTÁTICOS — categorias e tipos visuais
// ============================================================================

export const MOCK_FINANCE_CATEGORIES = {
  income: [
    { name: 'Consulta',     color: '#22C55E' },
    { name: 'Procedimento', color: '#10B981' },
    { name: 'Retorno',      color: '#06B6D4' },
    { name: 'Pacote',       color: '#8B5CF6' },
  ],
  expense: [
    { name: 'Aluguel',       color: '#F59E0B', bucket: 'fixed' },
    { name: 'Salários',      color: '#EF4444', bucket: 'fixed' },
    { name: 'Insumos',       color: '#3B82F6', bucket: 'supply' },
    { name: 'Internet',      color: '#A855F7', bucket: 'fixed' },
    { name: 'Luz',           color: '#EAB308', bucket: 'fixed' },
    { name: 'Água',          color: '#0EA5E9', bucket: 'fixed' },
    { name: 'Software',      color: '#EC4899', bucket: 'fixed' },
    { name: 'Equipamento',   color: '#14B8A6', bucket: 'equipment' },
    { name: 'Impostos',      color: '#64748B', bucket: 'tax' },
    { name: 'Marketing',     color: '#F97316', bucket: 'other' },
  ],
}

export const REPORT_TYPE_META: Record<ReportType, { label: string; color: string; icon: string }> = {
  patient_profile_mapping: { label: 'Mapeamento de Perfil',     color: '#8B5CF6', icon: 'UserSearch' },
  briefing_spin:           { label: 'Briefing SPIN',            color: '#22C55E', icon: 'Brain' },
  performance_analysis:    { label: 'Análise de Performance',   color: '#10B981', icon: 'TrendingUp' },
  protocol:                { label: 'Protocolo',                color: '#F59E0B', icon: 'ClipboardList' },
  secretary_report:        { label: 'Relatório da Secretária',  color: '#EC4899', icon: 'FileText' },
}

// ============================================================================
// DADOS DE TESTE — TODOS ZERADOS
// ============================================================================
// Estes arrays são fallbacks vazios. Os dados reais vivem em localStorage
// (via hooks em `src/lib/local-storage/gestao-storage.ts`).
// ============================================================================

export const MOCK_PATIENTS: MockPatient[] = []
export const MOCK_TRANSACTIONS: MockTransaction[] = []
export const MOCK_SUPPLIES: MockSupply[] = []
export const MOCK_SUPPLY_MOVEMENTS: MockSupplyMovement[] = []
export const MOCK_RELACIONAMENTO_LEADS: RelacionamentoLead[] = []
export const MOCK_PROTOCOLO_LEADS: ProtocoloLead[] = []
export const MOCK_REPORTS: MockReport[] = []
export const MOCK_PROCEDURES: MockProcedure[] = []
export const MOCK_REPORT_LINKS: Record<string, string[]> = {}

// ============================================================================
// HELPERS DE AGREGAÇÃO — usados em KPIs e gráficos
// ============================================================================

export function computeMonthlyTotals(transactions: MockTransaction[], year: number, month: number) {
  const filtered = transactions.filter((t) => {
    // Parse à prova de fuso (ver date-utils): `new Date('YYYY-MM-DD')` é lido
    // como UTC e, em BRT (UTC-3), jogaria o dia 1º para o mês anterior.
    const [y, m0] = yearMonthFromISO(t.dueDate)
    return y === year && m0 === month && t.status === 'paid'
  })
  const income = filtered.filter(t => t.kind === 'income').reduce((sum, t) => sum + t.amount, 0)
  const expense = filtered.filter(t => t.kind === 'expense').reduce((sum, t) => sum + t.amount, 0)
  return {
    income,
    expense,
    balance: income - expense,
    margin: income > 0 ? Math.round(((income - expense) / income) * 100) : 0,
  }
}

export function computeLast12Months(transactions: MockTransaction[]) {
  // Referência: hoje
  const ref = new Date()
  const months: { label: string; income: number; expense: number }[] = []
  for (let i = 11; i >= 0; i--) {
    const d = new Date(ref.getFullYear(), ref.getMonth() - i, 1)
    const label = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')
    const totals = computeMonthlyTotals(transactions, d.getFullYear(), d.getMonth())
    months.push({
      label,
      income: totals.income,
      expense: totals.expense,
    })
  }
  return months
}

export function computeCategoryBreakdown(transactions: MockTransaction[], kind: 'income' | 'expense', year: number, month: number) {
  const filtered = transactions.filter((t) => {
    // Mesmo parse à prova de fuso de computeMonthlyTotals.
    const [y, m0] = yearMonthFromISO(t.dueDate)
    return y === year && m0 === month && t.status === 'paid' && t.kind === kind
  })
  const map = new Map<string, { value: number; color: string }>()
  filtered.forEach((t) => {
    const cur = map.get(t.category) || { value: 0, color: t.categoryColor }
    cur.value += t.amount
    map.set(t.category, cur)
  })
  return Array.from(map.entries()).map(([name, data]) => ({ name, value: data.value, color: data.color }))
}

export function computePatientLTV(patientId: string, transactions: MockTransaction[]) {
  return transactions
    .filter(t => t.patientId === patientId && t.kind === 'income' && t.status === 'paid')
    .reduce((sum, t) => sum + t.amount, 0)
}
