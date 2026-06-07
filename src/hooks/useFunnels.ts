// ============================================================================
// useFunnels — hook React Query para os Funis de Origem
// ============================================================================
// Compartilha a mesma cache entre todos os componentes (select, badge,
// gerenciador e filtros). Expõe ações de CRUD que invalidam a query.
// ============================================================================

import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  loadFunnels,
  createFunnel,
  updateFunnel,
  deactivateFunnel,
  deleteFunnel,
  type Funnel,
} from '../lib/funnels-service'

const FUNNELS_KEY = ['funnels'] as const
const STALE_MS = 30_000

export function useFunnels() {
  const qc = useQueryClient()

  const { data = [], isLoading, error } = useQuery({
    queryKey: FUNNELS_KEY,
    queryFn: loadFunnels,
    staleTime: STALE_MS,
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: FUNNELS_KEY })

  // Apenas funis ativos — para selects de novos cadastros.
  const activeFunnels = useMemo(() => data.filter((f) => f.isActive), [data])

  // Lookup rápido id → funil (resolve badges, inclusive de funis inativos).
  const byId = useMemo(() => {
    const map = new Map<string, Funnel>()
    for (const f of data) map.set(f.id, f)
    return map
  }, [data])

  return {
    funnels: data,
    activeFunnels,
    byId,
    isLoading,
    error,
    async create(name: string, color?: string) {
      const f = await createFunnel(name, color)
      await invalidate()
      return f
    },
    async update(id: string, patch: { name?: string; color?: string | null; isActive?: boolean }) {
      await updateFunnel(id, patch)
      await invalidate()
    },
    async deactivate(id: string) {
      await deactivateFunnel(id)
      await invalidate()
    },
    async remove(id: string) {
      await deleteFunnel(id)
      await invalidate()
    },
  }
}
