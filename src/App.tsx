import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuth } from './hooks/useAuth'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ThemeProvider } from './contexts/ThemeContext'
import LoginPage from './pages/LoginPage'
import BriefingsPage from './pages/BriefingsPage'
import RecordingsPage from './pages/RecordingsPage'
import DashboardPage from './pages/DashboardPage'
import SettingsPage from './pages/SettingsPage'
import { PlanRoute } from './components/PlanRoute'

import ProfileMappingPage from './pages/ProfileMappingPage'
import ProtocolPage from './pages/ProtocolPage'
import RelacionamentoPage from './pages/RelacionamentoPage'
import PacientesPage from './pages/PacientesPage'
import FinanceiroPage from './pages/FinanceiroPage'
import PainelPacientePage from './pages/PainelPacientePage'
import {
  VisaoGeralPage,
  MapeamentoPage,
  SPINPage,
  ProtocoloPage as PainelProtocoloPage,
  ProcedimentosPage,
  PainelFinanceiroPage,
} from './pages/painel-paciente/PainelSubPages'
import { AnalysesPage } from './pages/AnalysesPage'
import SalvattoriIAPage from './pages/SalvattoriIAPage'
import CalendarioPage from './pages/CalendarioPage'
import FormulariosPage from './pages/FormulariosPage'
import FormBuilderPage from './pages/FormBuilderPage'
import PublicFormPage from './pages/public/PublicFormPage'
import Layout from './components/Layout'
import AdminLayout from './components/admin/AdminLayout'
import AdminRoute from './components/admin/AdminRoute'
import AdminUsersPage from './pages/admin/AdminUsersPage'
import AdminCreateUserPage from './pages/admin/AdminCreateUserPage'
import AdminUserDetailPage from './pages/admin/AdminUserDetailPage'
import AdminAuditPage from './pages/admin/AdminAuditPage'
import AdminSettingsPage from './pages/admin/AdminSettingsPage'
import './index.css'

const queryClient = new QueryClient()

function LoadingScreen() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-neutral-50 dark:bg-neutral-900">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
        <p className="text-neutral-600 dark:text-neutral-400">Carregando...</p>
      </div>
    </div>
  )
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, isAdmin, isImpersonating } = useAuth()

  if (isLoading) return <LoadingScreen />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  // admin não acessa área clínica — EXCETO quando está visualizando a conta de
  // um cliente (super_admin, read-only). Nesse caso entra para analisar os dados.
  if (isAdmin && !isImpersonating) return <Navigate to="/admin" replace />

  return <>{children}</>
}

// Redireciona para a home apropriada conforme o plano (Start → /pacientes,
// Full → /dashboard).
function HomeRedirect() {
  const { homeRoute } = useAuth()
  return <Navigate to={homeRoute} replace />
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter
            future={{
              v7_startTransition: true,
              v7_relativeSplatPath: true,
            }}
          >
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              {/* Formulário público — SEM login (igual /login). Paciente preenche aqui. */}
              <Route path="/f/:slug" element={<PublicFormPage />} />

              {/* Área administrativa — isolada */}
              <Route
                path="/admin"
                element={
                  <AdminRoute>
                    <AdminLayout />
                  </AdminRoute>
                }
              >
                <Route index element={<Navigate to="/admin/usuarios" replace />} />
                <Route path="usuarios" element={<AdminUsersPage />} />
                <Route path="usuarios/novo" element={<AdminCreateUserPage />} />
                <Route path="usuarios/:id" element={<AdminUserDetailPage />} />
                <Route path="auditoria" element={<AdminAuditPage />} />
                <Route path="configuracoes" element={<AdminSettingsPage />} />
              </Route>

              {/* Área clínica — usuários comuns */}
              <Route
                path="/"
                element={
                  <PrivateRoute>
                    <Layout />
                  </PrivateRoute>
                }
              >
                <Route index element={<HomeRedirect />} />
                <Route path="briefings" element={<PlanRoute feature="briefings"><BriefingsPage /></PlanRoute>} />
                <Route path="gravacoes" element={<PlanRoute feature="gravacoes"><RecordingsPage /></PlanRoute>} />
                <Route path="dashboard" element={<PlanRoute feature="dashboard"><DashboardPage /></PlanRoute>} />
                <Route path="analises" element={<PlanRoute feature="analises"><AnalysesPage /></PlanRoute>} />
                <Route path="mapeamento-perfil" element={<PlanRoute feature="mapeamento-perfil"><ProfileMappingPage /></PlanRoute>} />
                <Route path="salvattori" element={<PlanRoute feature="salvattori-ia"><SalvattoriIAPage /></PlanRoute>} />

                <Route path="formularios" element={<PlanRoute feature="formularios"><FormulariosPage /></PlanRoute>} />
                <Route path="formularios/novo" element={<PlanRoute feature="formularios"><FormBuilderPage /></PlanRoute>} />
                <Route path="formularios/:id" element={<PlanRoute feature="formularios"><FormBuilderPage /></PlanRoute>} />

                <Route path="plano-acompanhamento" element={<ProtocolPage />} />
                <Route path="protocolo" element={<Navigate to="/plano-acompanhamento" replace />} />
                <Route path="relacionamento" element={<RelacionamentoPage />} />
                <Route path="pacientes" element={<PacientesPage />} />
                <Route path="pacientes/:id" element={<PainelPacientePage />}>
                  <Route index element={<VisaoGeralPage />} />
                  <Route path="mapeamento" element={<MapeamentoPage />} />
                  <Route path="spin" element={<PlanRoute feature="paciente-spin"><SPINPage /></PlanRoute>} />
                  <Route path="plano-acompanhamento" element={<PainelProtocoloPage />} />
                  <Route path="protocolo" element={<Navigate to="../plano-acompanhamento" replace />} />
                  <Route path="procedimentos" element={<ProcedimentosPage />} />
                  <Route path="financeiro" element={<PainelFinanceiroPage />} />
                </Route>
                <Route path="financeiro" element={<FinanceiroPage />} />
                <Route path="calendario" element={<PlanRoute feature="calendario"><CalendarioPage /></PlanRoute>} />
                <Route path="configuracoes" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </BrowserRouter>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}

export default App
