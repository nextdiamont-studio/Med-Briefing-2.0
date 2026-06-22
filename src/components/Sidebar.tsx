import { NavLink, useNavigate } from 'react-router-dom'
import {
  Mic,
  Settings,
  X,
  Brain,
  BarChart2,

  ClipboardList,
  UserSearch,
  Heart,
  Bell,
  LogOut,
  Users,
  DollarSign,
  FileText,
  Sparkles,
  Calendar,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { loadPatients } from '../lib/relacionamento-service'
import {
  buildAlertList,
  URGENCY_VISUAL,
  DATE_TYPE_META,
  formatDayCount,
} from './relacionamento/utils'
import type { Patient } from './relacionamento/types'
import { useTransactionsStorage } from '../lib/supabase/gestao-storage'
import { useFinanceAlerts } from '../hooks/useFinanceAlerts'
import { AlertCircle, Clock } from 'lucide-react'
import type { Feature } from '../lib/plan-access'

type NavItem = { name: string; href: string; icon: typeof Mic; feature: Feature }

// Seção CLÍNICA — consultório, atendimento e análise
const clinicNavigation: NavItem[] = [
  { name: 'Dashboard', href: '/dashboard', icon: BarChart2, feature: 'dashboard' },
  { name: 'Mapeamento de Perfil', href: '/mapeamento-perfil', icon: UserSearch, feature: 'mapeamento-perfil' },
  { name: 'Análises', href: '/analises', icon: Brain, feature: 'analises' },
  { name: 'Gravações', href: '/gravacoes', icon: Mic, feature: 'gravacoes' },
  { name: 'Salvattore IA', href: '/salvattori', icon: Sparkles, feature: 'salvattori-ia' },

]

// Seção GESTÃO — CRM, financeiro, relacionamento, plano de acompanhamento
const managementNavigation: NavItem[] = [
  { name: 'Pacientes (CRM)', href: '/pacientes', icon: Users, feature: 'pacientes' },
  { name: 'Relacionamento', href: '/relacionamento', icon: Heart, feature: 'relacionamento' },
  { name: 'Plano de Acompanhamento', href: '/plano-acompanhamento', icon: ClipboardList, feature: 'plano-acompanhamento' },
  { name: 'Formulários', href: '/formularios', icon: FileText, feature: 'formularios' },
  { name: 'Calendário', href: '/calendario', icon: Calendar, feature: 'calendario' },
  { name: 'Financeiro', href: '/financeiro', icon: DollarSign, feature: 'financeiro' },
]

interface SidebarProps {
  onCloseMobile?: () => void
}

export default function Sidebar({ onCloseMobile }: SidebarProps) {
  const { user, effectiveUserId, signOut, can } = useAuth()
  const navigate = useNavigate()
  const [userName, setUserName] = useState<string>('Usuário')
  const [userSpecialty, setUserSpecialty] = useState<string>('Médico')
  const [userAvatar, setUserAvatar] = useState<string | null>(null)
  const [notifOpen, setNotifOpen] = useState(false)
  const [patients, setPatients] = useState<Patient[]>([])
  const notifRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (user) {
      loadUserProfile()
    }
  }, [user])

  // Carregar pacientes do Supabase + Realtime subscription
  useEffect(() => {
    if (!effectiveUserId) return

    let cancelled = false

    const refresh = async () => {
      try {
        const data = await loadPatients(effectiveUserId)
        if (!cancelled) setPatients(data)
      } catch (err) {
        console.error('[Sidebar] Erro ao carregar pacientes:', err)
      }
    }

    refresh()

    // Realtime: re-carrega quando alguma alteração acontece
    const channel = supabase
      .channel('relacionamento-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'relacionamento_patients',
          filter: `user_id=eq.${effectiveUserId}`,
        },
        () => refresh()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'relacionamento_important_dates',
          filter: `user_id=eq.${effectiveUserId}`,
        },
        () => refresh()
      )
      .subscribe()

    // Re-sincronizar a cada minuto para atualizar urgências (ex: vencer datas)
    const interval = setInterval(refresh, 60000)

    return () => {
      cancelled = true
      supabase.removeChannel(channel)
      clearInterval(interval)
    }
  }, [effectiveUserId])

  // Re-carregar quando o popover é aberto
  useEffect(() => {
    if (notifOpen && effectiveUserId) {
      loadPatients(effectiveUserId)
        .then(setPatients)
        .catch((err) => console.error('[Sidebar] Erro ao recarregar:', err))
    }
  }, [notifOpen, effectiveUserId])

  // Construir lista de alertas — só os relevantes (overdue/today/soon)
  const alerts = useMemo(() => {
    const all = buildAlertList(patients)
    return all.filter(
      (a) =>
        a.urgency === 'overdue' ||
        a.urgency === 'today' ||
        a.urgency === 'soon'
    )
  }, [patients])

  // Alertas financeiros — vencidos + vencendo em 30 dias
  const [transactions] = useTransactionsStorage()
  const { alerts: financeAlerts } = useFinanceAlerts(transactions)

  const alertCount = alerts.length + financeAlerts.length

  // Filtro do popover: tudo, relacionamento ou financeiro
  const [notifTab, setNotifTab] = useState<'all' | 'relacionamento' | 'financeiro'>('all')

  // Detecta mobile (< 1024px) ou PWA (display-mode: standalone)
  const [isMobileOrPWA, setIsMobileOrPWA] = useState(false)

  useEffect(() => {
    const check = () => {
      const isMobile = window.matchMedia('(max-width: 1023px)').matches
      const isPWA =
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as any).standalone === true
      setIsMobileOrPWA(isMobile || isPWA)
    }
    check()
    window.addEventListener('resize', check)
    return () => window.removeEventListener('resize', check)
  }, [])

  const handleFinanceAlertClick = () => {
    setNotifOpen(false)
    if (onCloseMobile) onCloseMobile()
    navigate('/financeiro')
  }

  const showRelacionamento = notifTab === 'all' || notifTab === 'relacionamento'
  const showFinanceiro = notifTab === 'all' || notifTab === 'financeiro'

  // Fechar popover de notificações ao clicar fora
  useEffect(() => {
    if (!notifOpen) return
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [notifOpen])

  const loadUserProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, avatar_url, specialty')
        .eq('id', user?.id)
        .single()

      if (error) throw error
      if (data) {
        setUserName((data as any).full_name || 'Usuário')
        setUserAvatar((data as any).avatar_url)
        if ((data as any).specialty) setUserSpecialty((data as any).specialty)
      }
    } catch (error) {
      console.error('Erro ao carregar perfil:', error)
    }
  }

  const initials = userName
    .split(' ')
    .map(n => n.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'U'

  const navItemClass = ({ isActive }: { isActive: boolean }) => {
    const base =
      'flex items-center gap-3 px-3.5 py-3 rounded-[14px] text-[14px] font-medium transition-all duration-200 mb-1'
    if (isActive) {
      return `${base} bg-[#DCFCE7] text-[#22C55E] font-semibold border-l-[3px] border-[#22C55E] pl-[11px]`
    }
    return `${base} text-[#6B7A7D] hover:bg-[#22C55E]/[0.08] hover:text-[#414749]`
  }

  const buttonItemClass =
    'flex items-center gap-3 px-3.5 py-3 rounded-[14px] text-[14px] font-medium transition-all duration-200 mb-1 w-full text-left text-[#6B7A7D] hover:bg-[#22C55E]/[0.08] hover:text-[#414749]'

  const handleAlertClick = () => {
    setNotifOpen(false)
    if (onCloseMobile) onCloseMobile()
    navigate('/relacionamento')
  }

  return (
    <aside className="w-[260px] glass glass--subtle glass--tint border-0 border-r border-[#DCFCE7]/40 flex flex-col h-screen !rounded-none">
      {/* Logo */}
      <div className="relative px-4 pt-5 pb-4 flex items-center justify-between border-b border-[#DCFCE7]/50">
        <div className="flex items-center min-w-0 overflow-hidden">
          <img
            src="/logo-med-briefing.png"
            alt="Med Briefing"
            className="hidden dark:block object-contain h-12 w-auto max-w-full"
          />
          <img
            src="/logo-med-briefing-light.png"
            alt="Med Briefing"
            className="dark:hidden object-contain h-12 w-auto max-w-full mix-blend-multiply"
          />
        </div>
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-white/60 dark:hover:bg-white/10 rounded-[14px] transition-colors flex-shrink-0"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navegação principal — duas seções */}
      <nav className="flex-1 px-3 py-3 overflow-y-auto">
        <h3 className="px-3.5 pt-2 pb-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B7A7D]">
          Clínica
        </h3>
        {(isMobileOrPWA
          ? clinicNavigation.filter(i => i.href === '/dashboard' || i.href === '/gravacoes')
          : clinicNavigation
        ).filter(i => can(i.feature)).map((item) => (
          <NavLink
            key={item.name}
            to={item.href}
            onClick={onCloseMobile}
            className={navItemClass}
          >
            <item.icon className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} />
            <span className="truncate">{item.name}</span>
          </NavLink>
        ))}

        {!isMobileOrPWA && (
          <>
            <div className="my-3 mx-3.5 h-px bg-[#DCFCE7]/60" />

            <h3 className="px-3.5 pt-1 pb-2 text-[10px] font-mono uppercase tracking-[0.14em] text-[#6B7A7D]">
              Gestão
            </h3>
            {managementNavigation.filter(i => can(i.feature)).map((item) => (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={onCloseMobile}
                className={navItemClass}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} />
                <span className="truncate">{item.name}</span>
                {item.name === 'Relacionamento' && alerts.length > 0 && (
                  <span className="ml-auto min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#EF4444] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums leading-none">
                    {alerts.length > 9 ? '9+' : alerts.length}
                  </span>
                )}
                {item.name === 'Financeiro' && financeAlerts.length > 0 && (
                  <span className="ml-auto min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#EF4444] text-white text-[10px] font-mono font-bold flex items-center justify-center tabular-nums leading-none">
                    {financeAlerts.length > 9 ? '9+' : financeAlerts.length}
                  </span>
                )}
              </NavLink>
            ))}
          </>
        )}
      </nav>

      {/* Configurações + Notificações — apenas desktop */}
      {!isMobileOrPWA && (
      <div className="px-3 py-3 border-t border-[#DCFCE7]">
        <NavLink
          to="/configuracoes"
          onClick={onCloseMobile}
          className={navItemClass}
        >
          <Settings className="w-5 h-5 flex-shrink-0" strokeWidth={1.75} />
          <span className="truncate">Configurações</span>
        </NavLink>

        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            className={
              notifOpen
                ? `${buttonItemClass} bg-[#DCFCE7] !text-[#22C55E] font-semibold`
                : buttonItemClass
            }
            aria-haspopup="dialog"
            aria-expanded={notifOpen}
          >
            <span className="relative flex-shrink-0">
              <Bell className="w-5 h-5" strokeWidth={1.75} />
              {alertCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#EF4444] text-white text-[9px] font-mono font-bold flex items-center justify-center tabular-nums leading-none">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </span>
            <span className="truncate flex-1">Notificações</span>
            {alertCount > 0 && (
              <span className="text-[10px] font-mono font-bold text-[#EF4444]">
                {alertCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute left-0 right-0 bottom-full mb-2 bg-white border border-[#DCFCE7] rounded-[14px] shadow-md z-20 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#F0FDF4] flex items-center justify-between">
                <h4 className="text-[13.5px] font-bold text-[#414749]">Notificações</h4>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                  {alertCount} {alertCount === 1 ? 'nova' : 'novas'}
                </span>
              </div>

              {/* Abas de filtro */}
              {(alerts.length > 0 || financeAlerts.length > 0) && (
                <div className="flex gap-1 p-1.5 bg-[#F0FDF4] border-b border-[#F0FDF4]">
                  <button
                    type="button"
                    onClick={() => setNotifTab('all')}
                    className={`flex-1 py-1.5 rounded-[8px] text-[10.5px] font-mono uppercase tracking-wider font-semibold transition-colors ${
                      notifTab === 'all'
                        ? 'bg-white text-[#414749] shadow-sm'
                        : 'text-[#6B7A7D] hover:bg-white/60 dark:hover:bg-white/10'
                    }`}
                  >
                    Tudo · {alertCount}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifTab('relacionamento')}
                    className={`flex-1 py-1.5 rounded-[8px] text-[10.5px] font-mono uppercase tracking-wider font-semibold transition-colors ${
                      notifTab === 'relacionamento'
                        ? 'bg-white text-[#414749] shadow-sm'
                        : 'text-[#6B7A7D] hover:bg-white/60 dark:hover:bg-white/10'
                    }`}
                  >
                    Relac · {alerts.length}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifTab('financeiro')}
                    className={`flex-1 py-1.5 rounded-[8px] text-[10.5px] font-mono uppercase tracking-wider font-semibold transition-colors ${
                      notifTab === 'financeiro'
                        ? 'bg-white text-[#414749] shadow-sm'
                        : 'text-[#6B7A7D] hover:bg-white/60 dark:hover:bg-white/10'
                    }`}
                  >
                    Finan · {financeAlerts.length}
                  </button>
                </div>
              )}

              {alerts.length === 0 && financeAlerts.length === 0 ? (
                <div className="text-center py-6 px-4">
                  <Bell className="w-7 h-7 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-[12.5px] text-[#6B7A7D]">Nenhuma notificação</p>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-1">
                    Tudo em dia
                  </p>
                </div>
              ) : (notifTab === 'relacionamento' && alerts.length === 0) ? (
                <div className="text-center py-6 px-4">
                  <Bell className="w-7 h-7 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-[12.5px] text-[#6B7A7D]">Sem alertas de relacionamento</p>
                </div>
              ) : (notifTab === 'financeiro' && financeAlerts.length === 0) ? (
                <div className="text-center py-6 px-4">
                  <Bell className="w-7 h-7 text-[#6B7A7D] mx-auto mb-2" strokeWidth={1.5} />
                  <p className="text-[12.5px] text-[#6B7A7D]">Sem alertas financeiros</p>
                </div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto">
                  {/* ─── RELACIONAMENTO ─── */}
                  {showRelacionamento && alerts.length > 0 && (
                    <>
                      {notifTab === 'all' && (
                        <div className="px-4 py-1.5 bg-[#F0FDF4] border-b border-[#F0FDF4]">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                            Relacionamento · {alerts.length}
                          </p>
                        </div>
                      )}
                      <div className="divide-y divide-[#F0FDF4]">
                        {alerts.slice(0, 6).map((alert, idx) => {
                          const visual = URGENCY_VISUAL[alert.urgency]
                          const meta = DATE_TYPE_META[alert.date.type]
                          const TypeIcon = meta.icon
                          return (
                            <button
                              key={`${alert.patient.id}-${alert.date.id}-${idx}`}
                              onClick={handleAlertClick}
                              className="w-full px-3.5 py-2.5 flex items-start gap-2.5 border-l-[3px] hover:bg-[#F0FDF4] transition-colors text-left"
                              style={{ borderLeftColor: visual.border }}
                            >
                              <div
                                className="w-7 h-7 rounded-[4px] flex items-center justify-center flex-shrink-0"
                                style={{ background: visual.bg }}
                              >
                                <TypeIcon
                                  className="w-3.5 h-3.5"
                                  strokeWidth={1.75}
                                  style={{ color: visual.fg }}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[12.5px] font-semibold text-[#414749] truncate">
                                  {alert.patient.name}
                                </p>
                                <p className="text-[11px] text-[#6B7A7D] truncate">
                                  {alert.date.label}
                                </p>
                                <p
                                  className="text-[10px] font-mono uppercase tracking-wider mt-0.5"
                                  style={{ color: visual.fg }}
                                >
                                  {formatDayCount(alert.daysUntil)}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </>
                  )}

                  {/* ─── FINANCEIRO ─── */}
                  {showFinanceiro && financeAlerts.length > 0 && (
                    <>
                      {notifTab === 'all' && (
                        <div className="px-4 py-1.5 bg-[#F0FDF4] border-y border-[#F0FDF4]">
                          <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] font-semibold">
                            Financeiro · {financeAlerts.length}
                          </p>
                        </div>
                      )}
                      <div className="divide-y divide-[#F0FDF4]">
                        {financeAlerts.slice(0, 6).map((fa) => {
                          const isOverdue = fa.kind === 'overdue'
                          const border = isOverdue ? '#EF4444' : '#F59E0B'
                          const Icon = isOverdue ? AlertCircle : Clock
                          const dayLabel = isOverdue
                            ? `${Math.abs(fa.daysUntil)}d atrasado`
                            : fa.daysUntil === 0 ? 'hoje' : `em ${fa.daysUntil}d`
                          return (
                            <button
                              key={fa.tx.id}
                              onClick={handleFinanceAlertClick}
                              className="w-full px-3.5 py-2.5 flex items-start gap-2.5 border-l-[3px] hover:bg-[#F0FDF4] transition-colors text-left"
                              style={{ borderLeftColor: border }}
                            >
                              <div
                                className={`w-7 h-7 rounded-[4px] flex items-center justify-center flex-shrink-0 ${
                                  isOverdue
                                    ? 'bg-red-100 dark:bg-red-900/20'
                                    : 'bg-amber-100 dark:bg-amber-900/20'
                                }`}
                              >
                                <Icon
                                  className={`w-3.5 h-3.5 ${isOverdue ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}
                                  strokeWidth={1.75}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[12.5px] font-semibold text-[#414749] truncate">
                                  {fa.tx.description}
                                </p>
                                <p className="text-[11px] text-[#6B7A7D] truncate">
                                  {fa.tx.patientName ?? fa.tx.category} · R$ {fa.tx.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </p>
                                <p className={`text-[10px] font-mono uppercase tracking-wider mt-0.5 ${isOverdue ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
                                  {dayLabel}
                                </p>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </>
                  )}

                  {/* Footer — links contextuais (segue a aba ativa) */}
                  <div className="border-t border-[#F0FDF4] flex">
                    {showRelacionamento && alerts.length > 0 && (
                      <button
                        onClick={handleAlertClick}
                        className="flex-1 px-3 py-2.5 text-[10px] font-mono uppercase tracking-wider text-[#22C55E] hover:bg-[#F0FDF4] transition-colors font-semibold"
                      >
                        Ver Relacionamento →
                      </button>
                    )}
                    {showFinanceiro && financeAlerts.length > 0 && (
                      <button
                        onClick={handleFinanceAlertClick}
                        className={`flex-1 px-3 py-2.5 text-[10px] font-mono uppercase tracking-wider text-[#22C55E] hover:bg-[#F0FDF4] transition-colors font-semibold ${showRelacionamento && alerts.length > 0 ? 'border-l border-[#F0FDF4]' : ''}`}
                      >
                        Ver Financeiro →
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Footer com perfil do usuário */}
      <div className="p-4 border-t border-[#DCFCE7]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#22C55E] text-white flex items-center justify-center text-[13px] font-bold flex-shrink-0 overflow-hidden">
            {userAvatar ? (
              <img src={userAvatar} alt={userName} className="w-full h-full object-cover" />
            ) : (
              initials
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13.5px] font-semibold text-[#414749] truncate leading-tight">
              {userName}
            </div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] truncate mt-0.5">
              {userSpecialty}
            </div>
          </div>
          <button
            onClick={signOut}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-white rounded-[14px] transition-colors flex-shrink-0"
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
