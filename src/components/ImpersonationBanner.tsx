import { useNavigate } from 'react-router-dom'
import { Eye, LogOut } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'

/**
 * Faixa fixa exibida enquanto o super_admin visualiza a conta de um cliente.
 * Deixa explícito que o acesso é SOMENTE LEITURA e oferece saída imediata.
 */
export function ImpersonationBanner() {
  const navigate = useNavigate()
  const { isImpersonating, impersonatedProfile, stopImpersonation } = useAuth()

  if (!isImpersonating || !impersonatedProfile) return null

  const handleExit = () => {
    stopImpersonation()
    navigate('/admin/usuarios')
  }

  return (
    <div className="sticky top-0 z-[60] bg-[#B45309] text-white px-4 py-2 flex items-center justify-between gap-3 shadow-md">
      <div className="flex items-center gap-2 min-w-0">
        <Eye className="w-4 h-4 flex-shrink-0" strokeWidth={2} />
        <span className="text-[12.5px] leading-tight truncate">
          Modo visualização <span className="font-semibold">(somente leitura)</span> — conta de{' '}
          <strong>{impersonatedProfile.full_name}</strong>
          <span className="hidden sm:inline text-white/80"> · {impersonatedProfile.email}</span>
        </span>
      </div>
      <button
        onClick={handleExit}
        className="flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-[12px] font-semibold transition-colors"
      >
        <LogOut className="w-3.5 h-3.5" />
        Sair da visualização
      </button>
    </div>
  )
}
