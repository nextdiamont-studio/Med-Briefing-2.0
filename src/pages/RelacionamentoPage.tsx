import { useState, useMemo, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Search, Users, Cake, Calendar, AlertTriangle, Heart, Trash2, Loader2, Filter } from 'lucide-react'
import type { Patient, PatientStatus } from '../components/relacionamento/types'
import {
  loadPatients,
  savePatient,
  deletePatient,
  clearAllPatients,
  updatePatientStatus,
} from '../lib/relacionamento-service'
import {
  buildAlertList,
  computeNextOccurrence,
  parseISODate,
} from '../components/relacionamento/utils'
import { PatientCard } from '../components/relacionamento/PatientCard'
import { AlertsPanel } from '../components/relacionamento/AlertsPanel'
import { PatientFormModal } from '../components/relacionamento/PatientFormModal'
import { PatientDetailDrawer } from '../components/relacionamento/PatientDetailDrawer'
import { FunnelManagerModal } from '../components/funnels/FunnelManagerModal'
import { useFunnels } from '../hooks/useFunnels'
import { useAuth } from '../hooks/useAuth'

type StatusFilter = 'all' | PatientStatus
type SortMode = 'next-date' | 'name' | 'recent'

const inputBase =
  'w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]'

export default function RelacionamentoPage() {
  const { user, effectiveUserId } = useAuth()
  const { activeFunnels } = useFunnels()
  const [patients, setPatients] = useState<Patient[]>([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active')
  const [sortMode, setSortMode] = useState<SortMode>('next-date')
  const [funnelFilter, setFunnelFilter] = useState<string>('all')
  const [funnelManagerOpen, setFunnelManagerOpen] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null)
  const [viewingPatient, setViewingPatient] = useState<Patient | null>(null)
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState<Patient | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Carregar pacientes do Supabase no mount
  useEffect(() => {
    if (!effectiveUserId) return
    let cancelled = false

    const load = async () => {
      try {
        setIsLoading(true)
        setError(null)
        const data = await loadPatients(effectiveUserId)
        if (!cancelled) setPatients(data)
      } catch (err: any) {
        if (!cancelled) setError(err.message || 'Erro ao carregar pacientes')
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    load()

    return () => {
      cancelled = true
    }
  }, [effectiveUserId])

  // Stats
  const stats = useMemo(() => {
    const today = new Date()
    const activePatients = patients.filter((p) => p.status === 'active')
    const totalActive = activePatients.length

    // Aniversários este mês
    const thisMonth = today.getMonth()
    const birthdaysThisMonth = activePatients.filter((p) => {
      if (!p.birthday) return false
      return parseISODate(p.birthday).getMonth() === thisMonth
    }).length

    // Retornos próximos (7 dias)
    let returnsNext7 = 0
    let overdue = 0
    activePatients.forEach((p) => {
      p.importantDates.forEach((d) => {
        const next = computeNextOccurrence(d, today)
        const diffDays = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
        if (diffDays >= 0 && diffDays <= 7) returnsNext7++
        if (diffDays < 0 && !d.recurring) overdue++
      })
    })

    return { totalActive, birthdaysThisMonth, returnsNext7, overdue }
  }, [patients])

  // Lista de alertas (filtra dismissed)
  const alerts = useMemo(() => {
    const all = buildAlertList(patients)
    return all.filter((a) => !dismissedAlerts.has(`${a.patient.id}|${a.date.id}`))
  }, [patients, dismissedAlerts])

  // Lista filtrada de pacientes
  const filteredPatients = useMemo(() => {
    let list = patients
    if (statusFilter !== 'all') {
      list = list.filter((p) => p.status === statusFilter)
    }
    if (funnelFilter !== 'all') {
      list = funnelFilter === 'none'
        ? list.filter((p) => !p.funnelId)
        : list.filter((p) => p.funnelId === funnelFilter)
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.phone?.includes(q) ||
          p.email?.toLowerCase().includes(q)
      )
    }
    // Ordenação
    const today = new Date()
    if (sortMode === 'name') {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name))
    } else if (sortMode === 'recent') {
      list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    } else {
      // next-date: pacientes com data mais próxima primeiro
      list = [...list].sort((a, b) => {
        const minA = nearestDateDays(a, today)
        const minB = nearestDateDays(b, today)
        return minA - minB
      })
    }
    return list
  }, [patients, search, statusFilter, sortMode, funnelFilter])

  function nearestDateDays(p: Patient, today: Date): number {
    const all = [
      ...(p.birthday
        ? [
            {
              id: 'bd',
              type: 'birthday' as const,
              label: '',
              date: p.birthday,
              recurring: true,
              alertDaysBefore: 7,
            },
          ]
        : []),
      ...p.importantDates,
    ]
    if (all.length === 0) return Number.MAX_SAFE_INTEGER
    const days = all.map((d) => {
      const next = computeNextOccurrence(d, today)
      return Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    })
    // Pacientes com datas vencidas/próximas vêm primeiro (valores absolutos baixos)
    return Math.min(...days.map((v) => (v < 0 ? Math.abs(v) - 0.5 : v)))
  }

  // Ações (todas async com Supabase)
  const handleSavePatient = async (patient: Patient) => {
    if (!user?.id) return
    try {
      setIsSaving(true)
      setError(null)
      await savePatient(patient, user.id)
      // Recarregar lista para refletir estado real do banco
      const fresh = await loadPatients(user.id)
      setPatients(fresh)
      if (viewingPatient?.id === patient.id) {
        const updated = fresh.find((p) => p.id === patient.id)
        if (updated) setViewingPatient(updated)
      }
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar paciente')
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (patient: Patient) => {
    if (!user?.id) return
    try {
      setIsSaving(true)
      setError(null)
      await deletePatient(patient.id)
      setPatients((prev) => prev.filter((p) => p.id !== patient.id))
      setViewingPatient(null)
      setConfirmDelete(null)
    } catch (err: any) {
      setError(err.message || 'Erro ao excluir paciente')
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggleArchive = async (patient: Patient) => {
    if (!user?.id) return
    const newStatus: PatientStatus = patient.status === 'active' ? 'archived' : 'active'
    try {
      setIsSaving(true)
      setError(null)
      await updatePatientStatus(patient.id, newStatus)
      const updated: Patient = { ...patient, status: newStatus }
      setPatients((prev) => prev.map((p) => (p.id === patient.id ? updated : p)))
      setViewingPatient(updated)
    } catch (err: any) {
      setError(err.message || 'Erro ao atualizar status')
    } finally {
      setIsSaving(false)
    }
  }

  // Dismiss apenas em memória (não persiste — futuro: usar dismissed_alerts do banco)
  const handleDismissAlert = (patientId: string, dateId: string) => {
    setDismissedAlerts((prev) => {
      const next = new Set(prev)
      next.add(`${patientId}|${dateId}`)
      return next
    })
  }

  const handleClearAll = async () => {
    if (!user?.id) return
    try {
      setIsSaving(true)
      setError(null)
      await clearAllPatients(user.id)
      setPatients([])
      setDismissedAlerts(new Set())
      setConfirmClear(false)
    } catch (err: any) {
      setError(err.message || 'Erro ao limpar pacientes')
    } finally {
      setIsSaving(false)
    }
  }

  // Loading inicial — bloqueia render da página
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-[#22C55E] animate-spin mx-auto mb-3" strokeWidth={1.75} />
          <p className="text-[13.5px] text-[#6B7A7D]">Carregando relacionamentos...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Erro global */}
      {error && (
        <div className="p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
          <p className="text-[13px] text-[#DC2626] flex-1">{error}</p>
          <button
            onClick={() => setError(null)}
            className="text-[#DC2626] text-[12px] font-semibold hover:underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-bold text-[#414749] tracking-tight leading-tight">
            Relacionamento
          </h1>
          <p className="text-[15px] text-[#6B7A7D] mt-1">
            Mantenha conexão com seus pacientes através de datas importantes
            {isSaving && (
              <span className="ml-2 inline-flex items-center gap-1 text-[12px] text-[#22C55E]">
                <Loader2 className="w-3 h-3 animate-spin" />
                Salvando...
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => setFunnelManagerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#F0FDF4] text-[#6B7A7D] hover:text-[#16A34A] rounded-[14px] transition-colors font-medium text-[12.5px]"
            title="Gerenciar funis de origem"
          >
            <Filter className="w-3.5 h-3.5" strokeWidth={1.75} />
            Funis
          </button>
          {patients.length > 0 && (
            <button
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#DCFCE7] hover:border-[#EF4444] hover:bg-[#FEE2E2] hover:text-[#DC2626] text-[#6B7A7D] rounded-[14px] transition-colors font-medium text-[12.5px]"
              title="Limpar todos os pacientes"
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              Limpar
            </button>
          )}
          <button
            onClick={() => {
              setEditingPatient(null)
              setFormOpen(true)
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[14px]"
          >
            <Plus className="w-4 h-4" strokeWidth={2} />
            Novo Paciente
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatsCard
          label="Total de Pacientes"
          value={stats.totalActive}
          icon={<Users className="w-[22px] h-[22px]" strokeWidth={1.75} />}
          iconColor="text-[#22C55E]"
          iconBg="bg-[#DCFCE7]"
        />
        <StatsCard
          label="Aniversários este mês"
          value={stats.birthdaysThisMonth}
          icon={<Cake className="w-[22px] h-[22px]" strokeWidth={1.75} />}
          iconColor="text-[#EC4899]"
          iconBg="bg-[#FCE7F3]"
        />
        <StatsCard
          label="Retornos próximos (7d)"
          value={stats.returnsNext7}
          icon={<Calendar className="w-[22px] h-[22px]" strokeWidth={1.75} />}
          iconColor="text-[#F59E0B]"
          iconBg="bg-[#FEF3C7]"
        />
        <StatsCard
          label="Datas vencidas"
          value={stats.overdue}
          icon={<AlertTriangle className="w-[22px] h-[22px]" strokeWidth={1.75} />}
          iconColor="text-[#EF4444]"
          iconBg="bg-[#FEE2E2]"
        />
      </div>

      {/* Painel de alertas */}
      <AlertsPanel alerts={alerts} onDismiss={handleDismissAlert} />

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" strokeWidth={1.75} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar paciente, telefone ou e-mail..."
            className={`${inputBase} pl-10`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className={`${inputBase} sm:w-[160px]`}
        >
          <option value="all">Todos</option>
          <option value="active">Ativos</option>
          <option value="archived">Arquivados</option>
        </select>
        <select
          value={funnelFilter}
          onChange={(e) => setFunnelFilter(e.target.value)}
          className={`${inputBase} sm:w-[170px]`}
          title="Filtrar por funil de origem"
        >
          <option value="all">Todos os funis</option>
          {activeFunnels.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
          <option value="none">Sem funil</option>
        </select>
        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as SortMode)}
          className={`${inputBase} sm:w-[180px]`}
        >
          <option value="next-date">Por próxima data</option>
          <option value="name">Por nome</option>
          <option value="recent">Mais recentes</option>
        </select>
      </div>

      {/* Lista de pacientes */}
      {filteredPatients.length === 0 ? (
        <div className="bg-white rounded-[14px] shadow-sm p-12 text-center">
          <div className="w-16 h-16 rounded-[14px] bg-[#DCFCE7] flex items-center justify-center mx-auto mb-4">
            <Heart className="w-8 h-8 text-[#22C55E]" strokeWidth={1.75} />
          </div>
          <h3 className="text-[18px] font-bold text-[#414749] mb-1">
            {patients.length === 0
              ? 'Nenhum paciente cadastrado'
              : 'Nenhum paciente encontrado'}
          </h3>
          <p className="text-[13.5px] text-[#6B7A7D] mb-5 max-w-md mx-auto">
            {patients.length === 0
              ? 'Comece adicionando seu primeiro paciente para manter o relacionamento ativo após a consulta.'
              : 'Ajuste os filtros para encontrar o que procura.'}
          </p>
          {patients.length === 0 && (
            <button
              onClick={() => {
                setEditingPatient(null)
                setFormOpen(true)
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[14px]"
            >
              <Plus className="w-4 h-4" strokeWidth={2} />
              Adicionar Primeiro Paciente
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPatients.map((patient) => (
            <PatientCard
              key={patient.id}
              patient={patient}
              onView={() => setViewingPatient(patient)}
              onEdit={() => {
                setEditingPatient(patient)
                setFormOpen(true)
              }}
              onDelete={() => setConfirmDelete(patient)}
            />
          ))}
        </div>
      )}

      {/* Modal de form */}
      <PatientFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditingPatient(null)
        }}
        onSave={handleSavePatient}
        initialPatient={editingPatient}
      />

      {/* Gerenciador de funis */}
      <FunnelManagerModal
        isOpen={funnelManagerOpen}
        onClose={() => setFunnelManagerOpen(false)}
      />

      {/* Drawer de detalhes */}
      <PatientDetailDrawer
        patient={viewingPatient}
        onClose={() => setViewingPatient(null)}
        onEdit={() => {
          if (viewingPatient) {
            setEditingPatient(viewingPatient)
            setViewingPatient(null)
            setFormOpen(true)
          }
        }}
        onToggleArchive={() => viewingPatient && handleToggleArchive(viewingPatient)}
        onDelete={() => viewingPatient && setConfirmDelete(viewingPatient)}
      />

      {/* Confirmação de exclusão (renderizada via Portal pra cobrir top bar) */}
      {confirmDelete &&
        createPortal(
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#414749]/45 backdrop-blur-sm">
            <div className="bg-white rounded-[24px] shadow-xl max-w-md w-full p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-[14px] bg-[#FEE2E2] flex items-center justify-center">
                  <AlertTriangle className="w-6 h-6 text-[#EF4444]" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#414749]">Excluir paciente?</h3>
                  <p className="text-[12.5px] text-[#6B7A7D]">
                    Esta ação não pode ser desfeita
                  </p>
                </div>
              </div>
              <p className="text-[13.5px] text-[#414749] mb-5">
                Você está prestes a excluir <strong>{confirmDelete.name}</strong> e todas as suas
                datas importantes.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setConfirmDelete(null)}
                  className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors font-semibold text-[13.5px]"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => handleDelete(confirmDelete)}
                  className="px-4 py-2.5 bg-[#EF4444] hover:bg-[#DC2626] text-white rounded-[14px] transition-colors font-semibold text-[13.5px]"
                >
                  Excluir paciente
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Confirmação de limpar tudo */}
      {confirmClear &&
        createPortal(
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#414749]/45 backdrop-blur-sm">
            <div className="bg-white rounded-[24px] shadow-xl max-w-md w-full p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-[14px] bg-[#FEE2E2] flex items-center justify-center">
                  <Trash2 className="w-6 h-6 text-[#EF4444]" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold text-[#414749]">Limpar todos os dados?</h3>
                  <p className="text-[12.5px] text-[#6B7A7D]">
                    Remove todos os pacientes do navegador
                  </p>
                </div>
              </div>
              <p className="text-[13.5px] text-[#414749] mb-5">
                Você está prestes a remover <strong>{patients.length} paciente(s)</strong> deste navegador.
                Os dados estão apenas no <span className="font-mono text-[#16A34A]">localStorage</span> — não há cópia em servidor.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setConfirmClear(false)}
                  className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors font-semibold text-[13.5px]"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleClearAll}
                  className="px-4 py-2.5 bg-[#EF4444] hover:bg-[#DC2626] text-white rounded-[14px] transition-colors font-semibold text-[13.5px]"
                >
                  Limpar tudo
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}

interface StatsCardProps {
  label: string
  value: number
  icon: React.ReactNode
  iconColor: string
  iconBg: string
}

function StatsCard({ label, value, icon, iconColor, iconBg }: StatsCardProps) {
  return (
    <div className="kpi-card flex flex-col gap-3">
      <div
        className={`w-11 h-11 rounded-[4px] ${iconBg} flex items-center justify-center flex-shrink-0`}
      >
        <div className={iconColor}>{icon}</div>
      </div>
      <div>
        <p className="text-[28px] font-bold text-[#414749] tabular-nums leading-none tracking-tight">
          {value}
        </p>
        <p className="text-[12.5px] font-medium text-[#6B7A7D] mt-1.5">{label}</p>
      </div>
    </div>
  )
}
