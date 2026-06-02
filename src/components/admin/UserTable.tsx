import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MoreVertical, Eye, Edit3, KeyRound, ShieldOff, ShieldCheck } from 'lucide-react'
import type { Profile } from '../../lib/types'
import StatusBadge from './StatusBadge'
import RoleBadge from './RoleBadge'
import PlanBadge from './PlanBadge'

interface UserTableProps {
  users: Profile[]
  onResetPassword: (user: Profile) => void
  onToggleActive: (user: Profile) => void
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    })
  } catch {
    return '—'
  }
}

function userInitials(name: string): string {
  return (
    name
      .split(' ')
      .map((n) => n.charAt(0))
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U'
  )
}

export default function UserTable({ users, onResetPassword, onToggleActive }: UserTableProps) {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState<string | null>(null)

  return (
    <div className="bg-white rounded-[18px] border border-[#DCFCE7] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-[#F0FDF4] border-b border-[#DCFCE7]">
            <tr>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                Usuário
              </th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                Especialidade
              </th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                Role
              </th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                Plano
              </th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                Status
              </th>
              <th className="px-4 py-3 text-left text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                Criado em
              </th>
              <th className="px-4 py-3 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCFCE7]">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-[#F7FFF9] transition-colors">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#22C55E] text-white flex items-center justify-center text-[11.5px] font-bold flex-shrink-0 overflow-hidden">
                      {u.avatar_url ? (
                        <img
                          src={u.avatar_url}
                          alt={u.full_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        userInitials(u.full_name)
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-[#414749] truncate">
                        {u.full_name}
                      </div>
                      <div className="text-[12px] text-[#6B7A7D] truncate">{u.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-[13px] text-[#414749]">{u.specialty || '—'}</td>
                <td className="px-4 py-3">
                  <RoleBadge role={u.role} />
                </td>
                <td className="px-4 py-3">
                  <PlanBadge plan={u.plan} />
                </td>
                <td className="px-4 py-3">
                  <StatusBadge active={u.is_active} />
                </td>
                <td className="px-4 py-3 text-[12.5px] text-[#6B7A7D] font-mono">
                  {formatDate(u.created_at)}
                </td>
                <td className="px-4 py-3 relative">
                  <button
                    onClick={() => setMenuOpen(menuOpen === u.id ? null : u.id)}
                    className="p-1.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[10px] transition-colors"
                    aria-label="Ações"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                  {menuOpen === u.id && (
                    <>
                      <div
                        className="fixed inset-0 z-10"
                        onClick={() => setMenuOpen(null)}
                      />
                      <div className="absolute right-3 top-10 z-20 bg-white border border-[#DCFCE7] rounded-[14px] shadow-lg min-w-[200px] py-1 overflow-hidden">
                        <button
                          onClick={() => {
                            setMenuOpen(null)
                            navigate(`/admin/usuarios/${u.id}`)
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#414749] hover:bg-[#F0FDF4] transition-colors text-left"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Ver detalhes
                        </button>
                        <button
                          onClick={() => {
                            setMenuOpen(null)
                            navigate(`/admin/usuarios/${u.id}`)
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#414749] hover:bg-[#F0FDF4] transition-colors text-left"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar perfil
                        </button>
                        <button
                          onClick={() => {
                            setMenuOpen(null)
                            onResetPassword(u)
                          }}
                          className="w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#414749] hover:bg-[#F0FDF4] transition-colors text-left"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Resetar senha
                        </button>
                        <div className="border-t border-[#DCFCE7] my-1" />
                        <button
                          onClick={() => {
                            setMenuOpen(null)
                            onToggleActive(u)
                          }}
                          className={
                            u.is_active
                              ? 'w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors text-left'
                              : 'w-full flex items-center gap-2.5 px-3.5 py-2 text-[13px] text-[#15803D] hover:bg-[#DCFCE7] transition-colors text-left'
                          }
                        >
                          {u.is_active ? (
                            <>
                              <ShieldOff className="w-3.5 h-3.5" />
                              Desativar conta
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Ativar conta
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {users.length === 0 && (
        <div className="text-center py-12 px-4">
          <p className="text-[14px] font-semibold text-[#414749]">Nenhum usuário encontrado</p>
          <p className="text-[12.5px] text-[#6B7A7D] mt-1">
            Ajuste os filtros ou crie o primeiro usuário.
          </p>
        </div>
      )}
    </div>
  )
}
