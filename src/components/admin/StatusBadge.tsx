interface StatusBadgeProps {
  active: boolean
}

export default function StatusBadge({ active }: StatusBadgeProps) {
  if (active) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-semibold">
        <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
        Ativo
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-[11px] font-semibold">
      <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" />
      Desativado
    </span>
  )
}
