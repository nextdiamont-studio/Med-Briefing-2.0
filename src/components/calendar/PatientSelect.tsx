import { useMemo, useRef, useState, useEffect } from 'react'
import { Search, X, User } from 'lucide-react'

/** Forma mínima de paciente usada pelo calendário (adaptada de MockPatient). */
export interface LinkedPatient {
  id: string
  name: string
  phone?: string | null
  email?: string | null
}

interface PatientSelectProps {
  patients: LinkedPatient[]
  /** patientId selecionado (ou null). */
  value: string | null
  onSelect: (patient: LinkedPatient | null) => void
}

/** Seletor de paciente com busca por nome/e-mail. Estilo Med-Briefing. */
export function PatientSelect({ patients, value, onSelect }: PatientSelectProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const selected = useMemo(() => patients.find((p) => p.id === value) ?? null, [patients, value])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = q
      ? patients.filter(
          (p) =>
            p.name.toLowerCase().includes(q) || (p.email ?? '').toLowerCase().includes(q)
        )
      : patients
    return base.slice(0, 8)
  }, [patients, query])

  // Fecha ao clicar fora
  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl border border-[#DCFCE7] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 focus:border-[#22C55E] text-[14px] text-[#414749] placeholder:text-[#9CA3AF] bg-white'

  if (selected) {
    return (
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border border-[#DCFCE7] bg-[#F0FDF4]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[#22C55E] text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
            {selected.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-[14px] text-[#414749] font-medium truncate">{selected.name}</p>
            {(selected.phone || selected.email) && (
              <p className="text-[11px] text-[#6B7A7D] truncate">
                {selected.phone || selected.email}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="w-7 h-7 flex items-center justify-center rounded-lg text-[#6B7A7D] hover:bg-white transition-colors flex-shrink-0"
          aria-label="Remover paciente"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="relative" ref={ref}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9CA3AF]" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar paciente por nome ou e-mail…"
          className={`${inputClass} pl-9`}
        />
      </div>

      {open && (
        <div className="absolute left-0 right-0 z-10 mt-1 max-h-56 overflow-y-auto rounded-xl bg-white border border-[#DCFCE7] shadow-lg p-1">
          {matches.length === 0 ? (
            <p className="px-3 py-3 text-[12px] text-[#9CA3AF]">
              {patients.length === 0 ? 'Nenhum paciente cadastrado.' : 'Nenhum paciente encontrado.'}
            </p>
          ) : (
            matches.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => {
                  onSelect(p)
                  setOpen(false)
                  setQuery('')
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-[#F0FDF4] transition-colors"
              >
                <span className="w-7 h-7 rounded-lg bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center flex-shrink-0">
                  <User className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] text-[#414749] truncate">{p.name}</p>
                  {(p.phone || p.email) && (
                    <p className="text-[11px] text-[#9CA3AF] truncate">{p.phone || p.email}</p>
                  )}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
