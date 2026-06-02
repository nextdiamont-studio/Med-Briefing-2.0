import { Sparkles, Zap } from 'lucide-react'
import type { UserPlan } from '../../lib/types'

interface PlanBadgeProps {
  plan: UserPlan
}

// Badge visual do plano de acesso da conta.
export default function PlanBadge({ plan }: PlanBadgeProps) {
  if (plan === 'start') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold">
        <Zap className="w-3 h-3" strokeWidth={2} />
        Start
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-semibold">
      <Sparkles className="w-3 h-3" strokeWidth={2} />
      Completo
    </span>
  )
}
