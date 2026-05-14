import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { adminService } from '../../lib/admin-service'
import type { AdminAuditLog } from '../../lib/types'

function labelForAction(action: string): string {
  switch (action) {
    case 'create_user': return 'Criou conta'
    case 'update_profile': return 'Atualizou perfil'
    case 'reset_password': return 'Resetou senha'
    case 'deactivate_user': return 'Desativou conta'
    case 'activate_user': return 'Ativou conta'
    case 'promote_to_admin': return 'Promoveu a admin'
    case 'demote_from_admin': return 'Rebaixou de admin'
    default: return action
  }
}

const actionColors: Record<string, string> = {
  create_user: '#22C55E',
  update_profile: '#1AB4D7',
  reset_password: '#F59E0B',
  deactivate_user: '#EF4444',
  activate_user: '#22C55E',
  promote_to_admin: '#8B5CF6',
  demote_from_admin: '#6B7280',
}

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AdminAuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    (async () => {
      setLoading(true)
      try {
        setLogs(await adminService.listAudit({ limit: 200 }))
      } catch (e) {
        setError((e as Error).message || 'Erro ao carregar auditoria.')
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  return (
    <div className="max-w-[920px] mx-auto">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-full bg-[#E0F7FB] flex items-center justify-center">
          <FileText className="w-5 h-5 text-[#1AB4D7]" />
        </div>
        <div>
          <h1 className="text-[20px] font-bold text-[#414749]">Auditoria</h1>
          <p className="text-[13px] text-[#6B7A7D] mt-0.5">
            Histórico cronológico de todas as ações administrativas.
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[10px] text-[13px] text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className="bg-white rounded-[18px] border border-[#E0F7FB] overflow-hidden">
        {loading ? (
          <div className="text-center py-12 text-[13px] text-[#6B7A7D]">Carregando…</div>
        ) : logs.length === 0 ? (
          <div className="text-center py-12 text-[13px] text-[#6B7A7D]">
            Nenhum evento registrado ainda.
          </div>
        ) : (
          <ul className="divide-y divide-[#E0F7FB]">
            {logs.map((l) => (
              <li key={l.id} className="px-4 py-3 hover:bg-[#FAFEFF] transition-colors">
                <div className="flex items-start gap-3">
                  <span
                    className="mt-1.5 w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: actionColors[l.action] || '#6B7280' }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 flex-wrap">
                      <div className="text-[13.5px] font-semibold text-[#414749]">
                        {labelForAction(l.action)}
                      </div>
                      <div className="text-[11px] font-mono text-[#6B7A7D]">
                        {new Date(l.created_at).toLocaleString('pt-BR')}
                      </div>
                    </div>
                    <div className="text-[12.5px] text-[#6B7A7D] mt-0.5">
                      <span className="font-medium text-[#414749]">{l.actor_email}</span>
                      {l.target_email && (
                        <>
                          {' '}→{' '}
                          <span className="font-medium text-[#414749]">{l.target_email}</span>
                        </>
                      )}
                    </div>
                    {l.ip_address && (
                      <div className="text-[10.5px] font-mono text-[#6B7A7D] mt-0.5">
                        IP {l.ip_address}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
