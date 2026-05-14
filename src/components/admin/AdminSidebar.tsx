import { NavLink } from 'react-router-dom'
import { Users, UserPlus, FileText, Settings, LogOut, Shield } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'

interface AdminSidebarProps {
  onCloseMobile?: () => void
}

const navItems = [
  { name: 'Usuários', href: '/admin/usuarios', icon: Users },
  { name: 'Criar Usuário', href: '/admin/usuarios/novo', icon: UserPlus },
  { name: 'Auditoria', href: '/admin/auditoria', icon: FileText },
  { name: 'Configurações', href: '/admin/configuracoes', icon: Settings },
]

export default function AdminSidebar({ onCloseMobile }: AdminSidebarProps) {
  const { profile, signOut, isSuperAdmin } = useAuth()

  const name = profile?.full_name || 'Admin'
  const initials = name
    .split(' ')
    .map((n) => n.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'A'

  const navClass = ({ isActive }: { isActive: boolean }) => {
    const base =
      'flex items-center gap-3 px-3.5 py-3 rounded-[12px] text-[14px] font-medium transition-all duration-200 mb-1'
    if (isActive) {
      return `${base} bg-[#1AB4D7] text-white font-semibold shadow-sm`
    }
    return `${base} text-[#D5DBDC] hover:bg-white/10 hover:text-white`
  }

  return (
    <aside className="w-[260px] bg-[#1F2937] border-r border-black/20 flex flex-col h-screen text-white">
      {/* Header com badge ADMIN */}
      <div className="px-4 pt-5 pb-4 border-b border-white/10">
        <div className="flex items-center gap-2 mb-2">
          <Shield className="w-4 h-4 text-[#1AB4D7]" strokeWidth={2} />
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-[#1AB4D7] font-bold">
            Admin Panel
          </span>
        </div>
        <img
          src="/logo-completo.png"
          alt="Med Briefing"
          className="object-contain h-10 w-auto brightness-0 invert"
        />
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            end={item.href === '/admin/usuarios'}
            onClick={onCloseMobile}
            className={navClass}
          >
            <item.icon className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} />
            <span className="truncate">{item.name}</span>
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#1AB4D7] flex items-center justify-center text-[13px] font-bold flex-shrink-0">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13.5px] font-semibold text-white truncate leading-tight">
              {name}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#9CA8AB] truncate mt-0.5">
              {isSuperAdmin ? 'super_admin' : 'admin'}
            </div>
          </div>
          <button
            onClick={signOut}
            className="p-2 text-[#9CA8AB] hover:text-white hover:bg-white/10 rounded-[12px] transition-colors flex-shrink-0"
            title="Sair"
            aria-label="Sair"
          >
            <LogOut className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  )
}
