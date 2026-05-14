import { Settings } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import RoleBadge from '../../components/admin/RoleBadge'

export default function AdminSettingsPage() {
  const { profile } = useAuth()

  return (
    <div className="max-w-[640px] mx-auto">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-full bg-[#E0F7FB] flex items-center justify-center">
          <Settings className="w-5 h-5 text-[#1AB4D7]" />
        </div>
        <div>
          <h1 className="text-[20px] font-bold text-[#414749]">Configurações</h1>
          <p className="text-[13px] text-[#6B7A7D] mt-0.5">
            Sua conta administrativa.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-[18px] border border-[#E0F7FB] p-5 space-y-3">
        <Row label="Nome" value={profile?.full_name || '—'} />
        <Row label="E-mail" value={profile?.email || '—'} />
        <Row
          label="Role"
          value={profile ? <RoleBadge role={profile.role} /> : '—'}
        />
        <Row
          label="Conta criada"
          value={
            profile?.created_at
              ? new Date(profile.created_at).toLocaleDateString('pt-BR')
              : '—'
          }
        />
      </div>

      <div className="mt-4 p-3.5 bg-[#FEF3C7] border-l-[3px] border-[#F59E0B] rounded-[12px]">
        <p className="text-[12.5px] text-[#92400E] leading-relaxed">
          Para alterar a sua própria senha, faça logout e use o fluxo de recuperação de senha
          padrão do Supabase. Por segurança, admins não podem se auto-resetar pelo painel.
        </p>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="text-[12.5px] font-medium text-[#6B7A7D]">{label}</div>
      <div className="text-[13.5px] text-[#414749] font-medium">{value}</div>
    </div>
  )
}
