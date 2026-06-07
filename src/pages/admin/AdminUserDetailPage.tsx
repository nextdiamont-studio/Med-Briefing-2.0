import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  AlertCircle,
  KeyRound,
  Shield,
  ShieldOff,
  Check,
  Eye,
} from 'lucide-react'
import { adminService } from '../../lib/admin-service'
import { useAuth } from '../../hooks/useAuth'
import { homeRouteFor } from '../../lib/plan-access'
import type { AdminAuditLog, Profile, UserRole, UserPlan } from '../../lib/types'
import StatusBadge from '../../components/admin/StatusBadge'
import RoleBadge from '../../components/admin/RoleBadge'
import PlanBadge from '../../components/admin/PlanBadge'
import ResetPasswordModal from '../../components/admin/ResetPasswordModal'
import ConfirmDialog from '../../components/admin/ConfirmDialog'

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isSuperAdmin, startImpersonation } = useAuth()

  const [user, setUser] = useState<Profile | null>(null)
  const [audit, setAudit] = useState<AdminAuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedOk, setSavedOk] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [toggleOpen, setToggleOpen] = useState(false)
  const [toggleLoading, setToggleLoading] = useState(false)

  // form state
  const [fullName, setFullName] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [clinicName, setClinicName] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<UserRole>('user')
  const [plan, setPlan] = useState<UserPlan>('full')

  const load = async () => {
    if (!id) return
    setLoading(true)
    setError('')
    try {
      const u = await adminService.getUser(id)
      if (!u) {
        setError('Usuário não encontrado.')
        return
      }
      setUser(u)
      setFullName(u.full_name)
      setSpecialty(u.specialty || '')
      setClinicName(u.clinic_name || '')
      setPhone(u.phone || '')
      setRole(u.role)
      setPlan(u.plan)
      const a = await adminService.listAudit({ target_user_id: id, limit: 20 })
      setAudit(a)
    } catch (e) {
      setError((e as Error).message || 'Erro ao carregar usuário.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const saveProfile = async () => {
    if (!user) return
    setSaving(true)
    setSavedOk(false)
    setError('')
    try {
      await adminService.updateUser({
        user_id: user.id,
        full_name: fullName,
        specialty,
        clinic_name: clinicName || null,
        phone: phone || null,
      })
      setSavedOk(true)
      await load()
      setTimeout(() => setSavedOk(false), 2500)
    } catch (e) {
      setError((e as Error).message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  const saveRole = async () => {
    if (!user || !isSuperAdmin) return
    setSaving(true)
    setError('')
    try {
      await adminService.setRole(user.id, role)
      await load()
    } catch (e) {
      setError((e as Error).message || 'Erro ao alterar role.')
    } finally {
      setSaving(false)
    }
  }

  const savePlan = async () => {
    if (!user || !isSuperAdmin) return
    setSaving(true)
    setError('')
    try {
      await adminService.setPlan(user.id, plan)
      await load()
    } catch (e) {
      setError((e as Error).message || 'Erro ao alterar plano.')
    } finally {
      setSaving(false)
    }
  }

  const handleViewAccount = async () => {
    if (!user) return
    // Auditoria best-effort — não impede a visualização se falhar.
    try {
      await adminService.logAccountAccess(user.id)
    } catch {
      // segue mesmo sem log
    }
    startImpersonation(user)
    navigate(homeRouteFor(user.plan))
  }

  const handleToggle = async () => {
    if (!user) return
    setToggleLoading(true)
    try {
      await adminService.setActive(user.id, !user.is_active)
      setToggleOpen(false)
      await load()
    } catch (e) {
      setError((e as Error).message || 'Erro ao alterar status.')
    } finally {
      setToggleLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="text-center py-12 text-[13px] text-[#6B7A7D]">
        Carregando usuário…
      </div>
    )
  }
  if (!user) {
    return (
      <div className="max-w-[640px] mx-auto">
        <div className="bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[10px] p-3 text-[13px] text-[#B91C1C]">
          {error || 'Usuário não encontrado.'}
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-[920px] mx-auto">
      <button
        onClick={() => navigate('/admin/usuarios')}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6B7A7D] hover:text-[#414749] mb-4 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Voltar para Usuários
      </button>

      {/* Header do user */}
      <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-5 mb-4 flex items-center gap-4 flex-wrap">
        <div className="w-16 h-16 rounded-full bg-[#22C55E] text-white flex items-center justify-center text-[20px] font-bold flex-shrink-0">
          {user.full_name
            .split(' ')
            .map((n) => n.charAt(0))
            .slice(0, 2)
            .join('')
            .toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-[20px] font-bold text-[#414749] truncate">{user.full_name}</h1>
          <p className="text-[13px] text-[#6B7A7D] truncate">{user.email}</p>
          <div className="flex items-center gap-2 mt-2">
            <RoleBadge role={user.role} />
            <PlanBadge plan={user.plan} />
            <StatusBadge active={user.is_active} />
          </div>
        </div>
      </div>

      {isSuperAdmin && user.role === 'user' && (
        <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-5 mb-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <h2 className="text-[14px] font-bold text-[#414749] flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#B45309]" />
              Visualizar conta
            </h2>
            <p className="text-[12.5px] text-[#6B7A7D] mt-1 leading-relaxed">
              Entre na conta deste cliente em modo <strong>somente leitura</strong> para analisar
              os dados. Nenhuma alteração é possível e o acesso fica registrado na auditoria.
            </p>
          </div>
          <button
            onClick={handleViewAccount}
            className="flex-shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#B45309] text-white text-[13.5px] font-semibold hover:bg-[#92400E] transition-colors shadow-sm"
          >
            <Eye className="w-4 h-4" />
            Visualizar conta
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[10px] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" />
          <p className="text-[13px] text-[#B91C1C]">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card: Perfil */}
        <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-5">
          <h2 className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 font-semibold">
            Perfil
          </h2>
          <div className="space-y-3">
            <FormField label="Nome completo">
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Especialidade">
              <input
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Clínica">
              <input
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Telefone">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>
          <button
            onClick={saveProfile}
            disabled={saving}
            className="mt-4 w-full px-4 py-2.5 rounded-[12px] bg-[#22C55E] text-white text-[13.5px] font-semibold hover:bg-[#1399BB] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {savedOk && <Check className="w-4 h-4" />}
            {saving ? 'Salvando…' : savedOk ? 'Salvo' : 'Salvar alterações'}
          </button>
        </div>

        {/* Card: Segurança + Status */}
        <div className="space-y-4">
          <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-5">
            <h2 className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 font-semibold">
              Segurança
            </h2>
            <p className="text-[13px] text-[#414749]">
              Última troca de senha:{' '}
              <span className="font-mono text-[#6B7A7D]">
                {user.last_password_reset_at
                  ? new Date(user.last_password_reset_at).toLocaleString('pt-BR')
                  : 'nunca'}
              </span>
            </p>
            <button
              onClick={() => setResetOpen(true)}
              className="mt-3 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] border-[1.5px] border-[#22C55E] text-[#22C55E] text-[13.5px] font-semibold hover:bg-[#F0FDF4] transition-colors"
            >
              <KeyRound className="w-4 h-4" />
              Resetar Senha
            </button>
          </div>

          <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-5">
            <h2 className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 font-semibold">
              Status da conta
            </h2>
            <p className="text-[12.5px] text-[#6B7A7D] mb-3 leading-relaxed">
              Desativar impede o login mas preserva todos os dados clínicos. Pode ser reativada a
              qualquer momento. <strong className="text-[#414749]">Contas não podem ser excluídas</strong> por política de retenção.
            </p>
            <button
              onClick={() => setToggleOpen(true)}
              className={
                user.is_active
                  ? 'w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#EF4444] text-white text-[13.5px] font-semibold hover:bg-[#DC2626] transition-colors'
                  : 'w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#22C55E] text-white text-[13.5px] font-semibold hover:bg-[#15803D] transition-colors'
              }
            >
              {user.is_active ? (
                <>
                  <ShieldOff className="w-4 h-4" />
                  Desativar conta
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  Ativar conta
                </>
              )}
            </button>
          </div>

          {isSuperAdmin && (
            <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-5">
              <h2 className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 font-semibold">
                Permissões (super_admin)
              </h2>
              <FormField label="Role">
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className={inputClass}
                >
                  <option value="user">user</option>
                  <option value="admin">admin</option>
                  <option value="super_admin">super_admin</option>
                </select>
              </FormField>
              <button
                onClick={saveRole}
                disabled={saving || role === user.role}
                className="mt-3 w-full px-4 py-2.5 rounded-[12px] bg-[#1F2937] text-white text-[13.5px] font-semibold hover:bg-[#0F172A] transition-colors disabled:opacity-50"
              >
                {saving ? 'Aplicando…' : 'Aplicar role'}
              </button>
            </div>
          )}

          {isSuperAdmin && (
            <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-5">
              <h2 className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 font-semibold">
                Plano de acesso (super_admin)
              </h2>
              <FormField label="Plano">
                <select
                  value={plan}
                  onChange={(e) => setPlan(e.target.value as UserPlan)}
                  className={inputClass}
                >
                  <option value="full">Med Briefing Completo</option>
                  <option value="start">Med Briefing Start</option>
                </select>
              </FormField>
              <p className="text-[11.5px] text-[#6B7A7D] mt-2 leading-relaxed">
                Start: gestão + mapeamento de perfil. Completo: todos os recursos clínicos.
              </p>
              <button
                onClick={savePlan}
                disabled={saving || plan === user.plan}
                className="mt-3 w-full px-4 py-2.5 rounded-[12px] bg-[#22C55E] text-white text-[13.5px] font-semibold hover:bg-[#16A34A] transition-colors disabled:opacity-50"
              >
                {saving ? 'Aplicando…' : 'Aplicar plano'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Histórico */}
      <div className="mt-4 bg-white rounded-[18px] border border-[#DCFCE7] p-5">
        <h2 className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 font-semibold">
          Histórico recente
        </h2>
        {audit.length === 0 ? (
          <p className="text-[13px] text-[#6B7A7D]">Sem eventos registrados.</p>
        ) : (
          <ul className="divide-y divide-[#DCFCE7]">
            {audit.map((a) => (
              <li key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-[#414749]">
                    {labelForAction(a.action)}
                  </div>
                  <div className="text-[11.5px] text-[#6B7A7D] truncate">
                    por {a.actor_email}
                  </div>
                </div>
                <div className="text-[11px] font-mono text-[#6B7A7D] flex-shrink-0">
                  {new Date(a.created_at).toLocaleString('pt-BR')}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ResetPasswordModal
        open={resetOpen}
        userId={user.id}
        userName={user.full_name}
        onClose={() => setResetOpen(false)}
        onSuccess={load}
      />

      <ConfirmDialog
        open={toggleOpen}
        title={user.is_active ? 'Desativar conta' : 'Ativar conta'}
        message={
          user.is_active
            ? `Desativar a conta de ${user.full_name}? O usuário perderá o acesso imediatamente.`
            : `Reativar a conta de ${user.full_name}?`
        }
        confirmLabel={user.is_active ? 'Desativar' : 'Ativar'}
        danger={user.is_active}
        loading={toggleLoading}
        onConfirm={handleToggle}
        onCancel={() => setToggleOpen(false)}
      />
    </div>
  )
}

const inputClass =
  'w-full px-3.5 py-2.5 rounded-[12px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] outline-none focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]'

function FormField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[12.5px] font-medium text-[#414749] block mb-1.5">{label}</label>
      {children}
    </div>
  )
}

function labelForAction(action: string): string {
  switch (action) {
    case 'create_user': return 'Conta criada'
    case 'update_profile': return 'Perfil atualizado'
    case 'reset_password': return 'Senha resetada'
    case 'deactivate_user': return 'Conta desativada'
    case 'activate_user': return 'Conta ativada'
    case 'promote_to_admin': return 'Promovido a admin'
    case 'demote_from_admin': return 'Rebaixado de admin'
    case 'change_plan': return 'Plano alterado'
    case 'impersonate_account': return 'Conta visualizada (read-only)'
    default: return action
  }
}
