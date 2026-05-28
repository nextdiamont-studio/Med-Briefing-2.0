import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Plus, Users, ShieldCheck, ShieldOff } from 'lucide-react'
import { adminService } from '../../lib/admin-service'
import type { Profile } from '../../lib/types'
import UserTable from '../../components/admin/UserTable'
import ResetPasswordModal from '../../components/admin/ResetPasswordModal'
import ConfirmDialog from '../../components/admin/ConfirmDialog'

type StatusFilter = 'all' | 'active' | 'inactive'

export default function AdminUsersPage() {
  const navigate = useNavigate()
  const [users, setUsers] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [resetTarget, setResetTarget] = useState<Profile | null>(null)
  const [toggleTarget, setToggleTarget] = useState<Profile | null>(null)
  const [toggleLoading, setToggleLoading] = useState(false)

  const fetchUsers = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await adminService.listUsers({ search, status })
      setUsers(data)
    } catch (e) {
      setError((e as Error).message || 'Erro ao carregar usuários.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const t = setTimeout(fetchUsers, search ? 300 : 0)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, status])

  const totalActive = users.filter((u) => u.is_active).length
  const totalInactive = users.length - totalActive

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return
    setToggleLoading(true)
    try {
      await adminService.setActive(toggleTarget.id, !toggleTarget.is_active)
      setToggleTarget(null)
      await fetchUsers()
    } catch (e) {
      setError((e as Error).message || 'Erro ao alterar status.')
    } finally {
      setToggleLoading(false)
    }
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex items-start justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-bold text-[#414749]">Gestão de Usuários</h1>
          <p className="text-[13.5px] text-[#6B7A7D] mt-1">
            Crie, edite, ative ou desative contas de médicos da plataforma.
          </p>
        </div>
        <button
          onClick={() => navigate('/admin/usuarios/novo')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#22C55E] text-white text-[13.5px] font-semibold hover:bg-[#1399BB] transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Novo Usuário
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <StatsCard label="Total" value={users.length} icon={<Users className="w-4 h-4" />} />
        <StatsCard
          label="Ativos"
          value={totalActive}
          icon={<ShieldCheck className="w-4 h-4 text-[#22C55E]" />}
        />
        <StatsCard
          label="Desativados"
          value={totalInactive}
          icon={<ShieldOff className="w-4 h-4 text-[#EF4444]" />}
        />
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-[14px] border border-[#DCFCE7] px-4 py-3 mb-4 flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou e-mail…"
            className="w-full pl-9 pr-3 py-2 rounded-[10px] border border-[#DCFCE7] bg-white text-[13.5px] text-[#414749] outline-none focus:border-[#22C55E]"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['all', 'active', 'inactive'] as StatusFilter[]).map((s) => (
            <button
              key={s}
              onClick={() => setStatus(s)}
              className={
                status === s
                  ? 'px-3 py-1.5 rounded-[10px] bg-[#22C55E] text-white text-[12px] font-semibold'
                  : 'px-3 py-1.5 rounded-[10px] text-[#6B7A7D] hover:bg-[#F0FDF4] text-[12px] font-medium'
              }
            >
              {s === 'all' ? 'Todos' : s === 'active' ? 'Ativos' : 'Desativados'}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[10px] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-[18px] border border-[#DCFCE7] py-12 text-center text-[13px] text-[#6B7A7D]">
          Carregando usuários…
        </div>
      ) : (
        <UserTable
          users={users}
          onResetPassword={setResetTarget}
          onToggleActive={setToggleTarget}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          open
          userId={resetTarget.id}
          userName={resetTarget.full_name}
          onClose={() => setResetTarget(null)}
        />
      )}

      <ConfirmDialog
        open={!!toggleTarget}
        title={toggleTarget?.is_active ? 'Desativar conta' : 'Ativar conta'}
        message={
          toggleTarget?.is_active
            ? `Desativar a conta de ${toggleTarget?.full_name}? O usuário perderá o acesso imediatamente, mas os dados clínicos permanecem preservados.`
            : `Reativar a conta de ${toggleTarget?.full_name}? O usuário poderá fazer login novamente.`
        }
        confirmLabel={toggleTarget?.is_active ? 'Desativar' : 'Ativar'}
        danger={!!toggleTarget?.is_active}
        loading={toggleLoading}
        onConfirm={handleConfirmToggle}
        onCancel={() => setToggleTarget(null)}
      />
    </div>
  )
}

function StatsCard({
  label,
  value,
  icon,
}: {
  label: string
  value: number
  icon: React.ReactNode
}) {
  return (
    <div className="bg-white rounded-[14px] border border-[#DCFCE7] px-4 py-3 flex items-center gap-3">
      <div className="w-10 h-10 rounded-full bg-[#F0FDF4] flex items-center justify-center text-[#22C55E] flex-shrink-0">
        {icon}
      </div>
      <div>
        <div className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
          {label}
        </div>
        <div className="text-[22px] font-bold text-[#414749] leading-none mt-0.5">{value}</div>
      </div>
    </div>
  )
}
