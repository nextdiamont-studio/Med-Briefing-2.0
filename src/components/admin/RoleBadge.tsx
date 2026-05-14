import { Shield, ShieldCheck, User } from 'lucide-react'
import type { UserRole } from '../../lib/types'

interface RoleBadgeProps {
  role: UserRole
}

export default function RoleBadge({ role }: RoleBadgeProps) {
  if (role === 'super_admin') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#92400E] text-[11px] font-semibold">
        <ShieldCheck className="w-3 h-3" strokeWidth={2} />
        Super Admin
      </span>
    )
  }
  if (role === 'admin') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DBEAFE] text-[#1D4ED8] text-[11px] font-semibold">
        <Shield className="w-3 h-3" strokeWidth={2} />
        Admin
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F3F4F6] text-[#374151] text-[11px] font-semibold">
      <User className="w-3 h-3" strokeWidth={2} />
      Usuário
    </span>
  )
}
