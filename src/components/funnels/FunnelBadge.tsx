// ============================================================================
// FunnelBadge — exibe o funil de origem de um cliente como um chip colorido.
// ============================================================================
// Resolve o funnelId via useFunnels (cache compartilhada). Não renderiza nada
// se o cliente não tiver funil ou se o funil não existir mais.
// ============================================================================

import { Filter } from 'lucide-react'
import { useFunnels } from '../../hooks/useFunnels'

interface FunnelBadgeProps {
  funnelId?: string | null
  className?: string
}

export function FunnelBadge({ funnelId, className = '' }: FunnelBadgeProps) {
  const { byId } = useFunnels()
  if (!funnelId) return null
  const funnel = byId.get(funnelId)
  if (!funnel) return null

  const color = funnel.color || '#64748B'

  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full ${className}`}
      style={{ color, background: `${color}1A` }}
      title={`Funil de origem: ${funnel.name}`}
    >
      <Filter className="w-3 h-3" strokeWidth={2} />
      {funnel.name}
      {!funnel.isActive && <span className="opacity-60">(inativo)</span>}
    </span>
  )
}
