// ============================================================================
// GESTÃO STORAGE — LOCAL (DEPRECATED em 2026-05-18)
// ============================================================================
// ⚠️ ESTE ARQUIVO NÃO ESTÁ MAIS EM USO.
//
// O CRM agora persiste no Supabase via `src/lib/supabase/gestao-storage.ts`,
// que expõe os MESMOS hooks com a MESMA assinatura `[data, setter]`.
//
// Este arquivo permanece como FALLBACK caso seja necessário voltar pro modo
// offline temporariamente. Para reativar:
//   1. Em PacientesPage.tsx, FinanceiroPage.tsx e PainelPacientePage.tsx,
//      troque o import de `../lib/supabase/gestao-storage` para
//      `../lib/local-storage/gestao-storage`.
//   2. Nenhuma outra mudança necessária.
//
// Convenção de chaves localStorage (mantida intacta para preservar dados antigos):
//   med-briefing-gestao:patients
//   med-briefing-gestao:transactions
//   med-briefing-gestao:procedures
//   med-briefing-gestao:report-links
//   med-briefing-gestao:reports
// ============================================================================

import { useCallback, useEffect, useState } from 'react'
import type {
  MockPatient, MockTransaction, MockProcedure, MockReport,
} from '../mock-data/gestao'

const PREFIX = 'med-briefing-gestao:'

// ----------------------------------------------------------------------------
// Hook genérico — sincroniza state com localStorage
// ----------------------------------------------------------------------------
export function useLocalStorageState<T>(
  key: string,
  defaultValue: T
): [T, (value: T | ((prev: T) => T)) => void] {
  const fullKey = PREFIX + key

  // Lazy init — lê do storage só uma vez
  const [state, setState] = useState<T>(() => {
    if (typeof window === 'undefined') return defaultValue
    try {
      const raw = window.localStorage.getItem(fullKey)
      if (raw === null) return defaultValue
      return JSON.parse(raw) as T
    } catch (err) {
      console.warn(`[gestao-storage] Falha ao ler ${fullKey}:`, err)
      return defaultValue
    }
  })

  // Persiste em toda mudança
  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(fullKey, JSON.stringify(state))
    } catch (err) {
      console.warn(`[gestao-storage] Falha ao gravar ${fullKey}:`, err)
    }
  }, [fullKey, state])

  // Sincroniza entre abas (storage event)
  useEffect(() => {
    if (typeof window === 'undefined') return
    const handler = (e: StorageEvent) => {
      if (e.key !== fullKey || e.newValue === null) return
      try {
        setState(JSON.parse(e.newValue) as T)
      } catch {
        /* ignora */
      }
    }
    window.addEventListener('storage', handler)
    return () => window.removeEventListener('storage', handler)
  }, [fullKey])

  return [state, setState]
}

// ----------------------------------------------------------------------------
// Hooks específicos do CRM
// ----------------------------------------------------------------------------
export const usePatientsStorage = () =>
  useLocalStorageState<MockPatient[]>('patients', [])

export const useTransactionsStorage = () =>
  useLocalStorageState<MockTransaction[]>('transactions', [])

export const useProceduresStorage = () =>
  useLocalStorageState<MockProcedure[]>('procedures', [])

export const useReportLinksStorage = () =>
  useLocalStorageState<Record<string, string[]>>('report-links', {})

export const useReportsStorage = () =>
  useLocalStorageState<MockReport[]>('reports', [])

// ----------------------------------------------------------------------------
// Reset — limpa TODOS os dados do CRM (usar com confirmação)
// ----------------------------------------------------------------------------
export function clearGestaoStorage() {
  if (typeof window === 'undefined') return
  const keys = [
    'patients', 'transactions', 'procedures',
    'report-links', 'reports',
  ]
  keys.forEach(k => window.localStorage.removeItem(PREFIX + k))
}

// ----------------------------------------------------------------------------
// Estatísticas do storage — para mostrar no UI de configurações/reset
// ----------------------------------------------------------------------------
export function getStorageStats() {
  if (typeof window === 'undefined') return null
  const read = <T,>(k: string, fallback: T): T => {
    try {
      const raw = window.localStorage.getItem(PREFIX + k)
      return raw ? JSON.parse(raw) : fallback
    } catch { return fallback }
  }
  return {
    patients: (read<MockPatient[]>('patients', [])).length,
    transactions: (read<MockTransaction[]>('transactions', [])).length,
    procedures: (read<MockProcedure[]>('procedures', [])).length,
    reports: (read<MockReport[]>('reports', [])).length,
  }
}
