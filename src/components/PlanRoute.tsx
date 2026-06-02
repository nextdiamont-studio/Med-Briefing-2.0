import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import type { Feature } from '../lib/plan-access'

// Protege uma rota por PLANO. Se o plano do usuário não tem acesso à feature,
// redireciona para a home do próprio plano (Start → /pacientes). Usado em
// conjunto com PrivateRoute (que já garante autenticação).
export function PlanRoute({
  feature,
  children,
}: {
  feature: Feature
  children: React.ReactNode
}) {
  const { can, homeRoute } = useAuth()
  if (!can(feature)) return <Navigate to={homeRoute} replace />
  return <>{children}</>
}
