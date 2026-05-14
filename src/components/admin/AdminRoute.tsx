import { Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

interface AdminRouteProps {
  children: React.ReactNode
  requireSuperAdmin?: boolean
}

export default function AdminRoute({ children, requireSuperAdmin = false }: AdminRouteProps) {
  const { isAuthenticated, isLoading, profile, isAdmin, isSuperAdmin } = useAuth()

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#F0F8FA]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#1AB4D7] mx-auto mb-3" />
          <p className="text-[13px] text-[#6B7A7D]">Verificando permissões…</p>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!profile || profile.is_active === false) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/dashboard" replace />
  if (requireSuperAdmin && !isSuperAdmin) return <Navigate to="/admin" replace />

  return <>{children}</>
}
