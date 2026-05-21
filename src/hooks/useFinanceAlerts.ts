import { useMemo } from 'react'
import type { MockTransaction } from '../lib/mock-data/gestao'

export interface FinanceAlert {
  tx: MockTransaction
  kind: 'overdue' | 'upcoming'
  daysUntil: number
}

function diffDays(a: string, b: string): number {
  return Math.floor(
    (new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) /
    (1000 * 60 * 60 * 24)
  )
}

export function useFinanceAlerts(transactions: MockTransaction[], upcomingWindowDays = 30) {
  return useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    const inFuture = new Date(Date.now() + upcomingWindowDays * 864e5).toISOString().slice(0, 10)

    const alerts: FinanceAlert[] = []

    for (const tx of transactions) {
      // Ignora pagos e cancelados — mas considera scheduled e overdue
      if (tx.status === 'paid' || tx.status === 'canceled' || !tx.dueDate) continue

      const isPastDue = tx.dueDate < today
      const isWithinWindow = tx.dueDate >= today && tx.dueDate <= inFuture

      if (tx.status === 'overdue' || isPastDue) {
        alerts.push({ tx, kind: 'overdue', daysUntil: diffDays(today, tx.dueDate) })
      } else if (isWithinWindow) {
        alerts.push({ tx, kind: 'upcoming', daysUntil: diffDays(today, tx.dueDate) })
      }
    }

    alerts.sort((a, b) => a.daysUntil - b.daysUntil)

    return {
      alerts,
      overdueCount: alerts.filter(a => a.kind === 'overdue').length,
      upcomingCount: alerts.filter(a => a.kind === 'upcoming').length,
    }
  }, [transactions, upcomingWindowDays])
}
