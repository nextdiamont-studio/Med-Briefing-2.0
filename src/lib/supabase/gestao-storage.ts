// ============================================================================
// gestao-storage (Supabase) — hooks com a MESMA assinatura dos hooks locais
// ============================================================================
// Exporta `usePatientsStorage`, `useTransactionsStorage`, etc. com a assinatura
// [data, setter] para que as páginas troquem apenas o import.
//
// `setter` aceita tanto valor direto quanto updater (prev => next), detecta
// adicionados/removidos/modificados e dispara mutations no Supabase.
//
// Otimização: cache via React Query (staleTime 5s) para refletir mudanças
// vindas de outras telas/abas.
// ============================================================================

import { useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  fetchPatients, createPatient, updatePatient, archivePatient,
  fetchTransactions, createTransactionsBulk, removeTransaction, updateTransaction,
  fetchProcedures, createProcedure, removeProcedure, createProcedureWithRevenue,
  fetchFinanceCategories, createFinanceCategory, archiveFinanceCategory,
  fetchReportLinks, syncReportLinks,
  fetchReports, fetchReportFullData,
  fetchRelacionamentoLeads, fetchProtocoloLeads,
  importLeadFromRelacionamento, importLeadFromProtocolo,
} from './gestao-service'
import type {
  MockPatient, MockTransaction, MockProcedure, MockReport,
  RelacionamentoLead, ProtocoloLead, ReportType, FinanceCategory,
} from '../mock-data/gestao'

type Setter<T> = (value: T | ((prev: T) => T)) => void

const STALE_MS = 5_000
const REFETCH_MS = 30_000

// ============================================================================
// PATIENTS
// ============================================================================
export function usePatientsStorage(): [MockPatient[], Setter<MockPatient[]>] {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['gestao', 'patients'],
    queryFn: fetchPatients,
    staleTime: STALE_MS,
    refetchInterval: REFETCH_MS,
  })

  const setter: Setter<MockPatient[]> = useCallback((value) => {
    const next = typeof value === 'function'
      ? (value as (prev: MockPatient[]) => MockPatient[])(data)
      : value

    // Detecta diff
    const added = next.filter(n => !data.find(p => p.id === n.id))
    const removed = data.filter(p => !next.find(n => n.id === p.id))
    const updated = next.filter(n => {
      const old = data.find(p => p.id === n.id)
      return old && JSON.stringify(old) !== JSON.stringify(n)
    })

    // Atualização otimista
    qc.setQueryData(['gestao', 'patients'], next)

    Promise.all([
      ...added.map(p => createPatient(p)),
      ...removed.map(p => archivePatient(p.id)),
      ...updated.map(p => updatePatient(p)),
    ])
      .catch(err => console.error('[storage:patients] sync error', err))
      .finally(() => qc.invalidateQueries({ queryKey: ['gestao', 'patients'] }))
  }, [data, qc])

  return [data, setter]
}

// ============================================================================
// TRANSACTIONS
// ============================================================================
export function useTransactionsStorage(): [MockTransaction[], Setter<MockTransaction[]>] {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['gestao', 'transactions'],
    queryFn: fetchTransactions,
    staleTime: STALE_MS,
    refetchInterval: REFETCH_MS,
    retry: 1,
  })

  // Setter pessimista: NÃO atualiza cache local antes do banco confirmar.
  // - INSERT/DELETE no Supabase primeiro
  // - Só depois invalida a query (refetch traz dados reais do banco)
  // - Em caso de erro, alerta visível e mantém cache antigo
  const setter: Setter<MockTransaction[]> = useCallback((value) => {
    const next = typeof value === 'function'
      ? (value as (prev: MockTransaction[]) => MockTransaction[])(data)
      : value

    const added = next.filter(n => !data.find(t => t.id === n.id))
    const removed = data.filter(t => !next.find(n => n.id === t.id))
    const updated = next.filter(n => {
      const old = data.find(t => t.id === n.id)
      return old && JSON.stringify(old) !== JSON.stringify(n)
    })

    if (added.length === 0 && removed.length === 0 && updated.length === 0) return

    const work: Promise<unknown>[] = []
    if (added.length > 0) work.push(createTransactionsBulk(added))
    for (const r of removed) work.push(removeTransaction(r.id))
    for (const u of updated) work.push(updateTransaction(u))

    Promise.all(work)
      .then(() => qc.invalidateQueries({ queryKey: ['gestao', 'transactions'] }))
      .catch(err => {
        console.error('[storage:transactions] sync error', err)
        const msg = err?.message || err?.error_description || 'Erro desconhecido ao salvar no banco'
        const code = err?.code ? ` (${err.code})` : ''
        if (typeof window !== 'undefined') {
          window.alert(`Falha ao salvar movimentação financeira${code}:\n\n${msg}`)
        }
        // garante que a UI mostre o estado real do banco (sem o que falhou)
        qc.invalidateQueries({ queryKey: ['gestao', 'transactions'] })
      })
  }, [data, qc])

  return [data, setter]
}

// ============================================================================
// PROCEDURES
// ============================================================================
export function useProceduresStorage(): [MockProcedure[], Setter<MockProcedure[]>] {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['gestao', 'procedures'],
    queryFn: fetchProcedures,
    staleTime: STALE_MS,
    refetchInterval: REFETCH_MS,
  })

  const setter: Setter<MockProcedure[]> = useCallback((value) => {
    const next = typeof value === 'function'
      ? (value as (prev: MockProcedure[]) => MockProcedure[])(data)
      : value

    const added = next.filter(n => !data.find(p => p.id === n.id))
    const removed = data.filter(p => !next.find(n => n.id === p.id))

    qc.setQueryData(['gestao', 'procedures'], next)

    Promise.all([
      ...added.map(p => createProcedure(p)),
      ...removed.map(p => removeProcedure(p.id)),
    ])
      .catch(err => console.error('[storage:procedures] sync error', err))
      .finally(() => qc.invalidateQueries({ queryKey: ['gestao', 'procedures'] }))
  }, [data, qc])

  return [data, setter]
}

// ============================================================================
// FINANCE CATEGORIES — categorias customizáveis (receita/despesa)
// ============================================================================
export function useFinanceCategories() {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['gestao', 'finance-categories'],
    queryFn: fetchFinanceCategories,
    staleTime: STALE_MS,
    refetchInterval: REFETCH_MS,
  })

  const create = useCallback(
    async (cat: { bucket: FinanceCategory['bucket']; name: string; color?: string }) => {
      const created = await createFinanceCategory(cat)
      qc.invalidateQueries({ queryKey: ['gestao', 'finance-categories'] })
      return created
    },
    [qc],
  )

  const archive = useCallback(
    async (id: string) => {
      await archiveFinanceCategory(id)
      qc.invalidateQueries({ queryKey: ['gestao', 'finance-categories'] })
    },
    [qc],
  )

  return { categories: data as FinanceCategory[], create, archive }
}

// ============================================================================
// CREATE PROCEDURE (+ receita vinculada opcional)
// ============================================================================
export function useCreateProcedure() {
  const qc = useQueryClient()
  return useCallback(
    async (
      procedure: MockProcedure,
      revenue: { paymentMethod: MockTransaction['paymentMethod']; categoryName: string; categoryColor: string } | null,
    ) => {
      const res = await createProcedureWithRevenue(procedure, revenue)
      qc.invalidateQueries({ queryKey: ['gestao', 'procedures'] })
      qc.invalidateQueries({ queryKey: ['gestao', 'transactions'] })
      qc.invalidateQueries({ queryKey: ['gestao', 'patients'] })
      return res
    },
    [qc],
  )
}

// ============================================================================
// REPORT LINKS — Record<patientId, reportId[]>
// ============================================================================
export function useReportLinksStorage(): [Record<string, string[]>, Setter<Record<string, string[]>>] {
  const qc = useQueryClient()
  const { data = {} } = useQuery({
    queryKey: ['gestao', 'report-links'],
    queryFn: fetchReportLinks,
    staleTime: STALE_MS,
    refetchInterval: REFETCH_MS,
  })

  // Para report-links precisamos do catálogo de relatórios pra saber o `type`
  const [reports] = useReportsStorage()

  const setter: Setter<Record<string, string[]>> = useCallback((value) => {
    const next = typeof value === 'function'
      ? (value as (prev: Record<string, string[]>) => Record<string, string[]>)(data)
      : value

    qc.setQueryData(['gestao', 'report-links'], next)

    // Para cada paciente, sincronizar os links com o que mudou
    const allKeys = new Set([...Object.keys(data), ...Object.keys(next)])
    const promises: Promise<void>[] = []
    allKeys.forEach(patientId => {
      const currentList = data[patientId] ?? []
      const nextList = next[patientId] ?? []
      if (JSON.stringify(currentList) !== JSON.stringify(nextList)) {
        promises.push(syncReportLinks(patientId, nextList, reports))
      }
    })

    Promise.all(promises)
      .catch(err => console.error('[storage:report-links] sync error', err))
      .finally(() => qc.invalidateQueries({ queryKey: ['gestao', 'report-links'] }))
  }, [data, qc, reports])

  return [data, setter]
}

// ============================================================================
// REPORTS — somente leitura (catálogo)
// ============================================================================
export function useReportsStorage(): [MockReport[], Setter<MockReport[]>] {
  const { data = [] } = useQuery({
    queryKey: ['gestao', 'reports'],
    queryFn: fetchReports,
    staleTime: 60_000,  // catálogo muda menos
  })

  // Não permite edição — relatórios vêm de outros módulos da app
  const noop: Setter<MockReport[]> = () => {
    console.warn('[storage:reports] catálogo de relatórios é somente leitura')
  }

  return [data, noop]
}

// ============================================================================
// REPORT FULL DATA — payload completo de um relatório vinculado (lazy)
// ============================================================================
// Usado pelo painel quando um card de relatório é expandido. Carrega sob
// demanda e cacheia por 5 min.
// ============================================================================
export function useReportFullData(reportId: string | null, type: ReportType | null) {
  return useQuery({
    queryKey: ['gestao', 'report-full', reportId, type],
    queryFn: () => (reportId && type) ? fetchReportFullData(reportId, type) : null,
    enabled: !!reportId && !!type,
    staleTime: 5 * 60_000,
  })
}

// ============================================================================
// LEADS de Relacionamento e Protocolo (somente leitura — vêm do banco)
// ============================================================================
export function useRelacionamentoLeadsStorage(): RelacionamentoLead[] {
  const { data = [] } = useQuery({
    queryKey: ['gestao', 'leads', 'relacionamento'],
    queryFn: fetchRelacionamentoLeads,
    staleTime: STALE_MS,
  })
  return data
}

export function useProtocoloLeadsStorage(): ProtocoloLead[] {
  const { data = [] } = useQuery({
    queryKey: ['gestao', 'leads', 'protocolo'],
    queryFn: fetchProtocoloLeads,
    staleTime: STALE_MS,
  })
  return data
}

// ============================================================================
// IMPORTAÇÃO — encapsula RPC + invalida caches
// ============================================================================
export function useImportLead() {
  const qc = useQueryClient()
  const [reports] = useReportsStorage()

  return {
    async importRelacionamento(lead: RelacionamentoLead): Promise<string> {
      const patientId = await importLeadFromRelacionamento(lead)
      qc.invalidateQueries({ queryKey: ['gestao', 'patients'] })
      qc.invalidateQueries({ queryKey: ['gestao', 'leads', 'relacionamento'] })
      return patientId
    },
    async importProtocolo(lead: ProtocoloLead): Promise<string> {
      const patientId = await importLeadFromProtocolo(lead, reports, true)
      qc.invalidateQueries({ queryKey: ['gestao', 'patients'] })
      qc.invalidateQueries({ queryKey: ['gestao', 'leads', 'protocolo'] })
      qc.invalidateQueries({ queryKey: ['gestao', 'report-links'] })
      return patientId
    },
  }
}

// ============================================================================
// STATS / RESET — compatibilidade com a antiga API local
// ============================================================================
export function getStorageStats() {
  // No modo Supabase, stats vêm da query cache. Para simplicidade, retorna 0s
  // (o front que ainda usa essa função pode ser refatorado depois).
  return { patients: 0, transactions: 0, procedures: 0, reports: 0 }
}

export function clearGestaoStorage() {
  console.warn('[storage] clearGestaoStorage não é suportado no modo Supabase. ' +
    'Para limpar dados, use o painel do Supabase ou implemente uma função de admin.')
}
