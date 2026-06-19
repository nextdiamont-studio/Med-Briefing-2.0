import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../lib/store'
import { canAccess, homeRouteFor, type Feature } from '../lib/plan-access'
import type { Profile, UserPlan } from '../lib/types'

export function useAuth() {
  const {
    user,
    profile,
    isLoading,
    impersonatedProfile,
    setUser,
    setProfile,
    setIsLoading,
    setImpersonatedProfile,
  } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        loadProfile(session.user.id)
      } else {
        setIsLoading(false)
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        loadProfile(session.user.id)
      } else {
        setProfile(null)
        setIsLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const loadProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()

      if (error) throw error

      const profileRow = data as { is_active?: boolean } | null

      // se conta foi desativada → forçar logout
      if (profileRow && profileRow.is_active === false) {
        await supabase.auth.signOut()
        useAuthStore.getState().logout()
        setIsLoading(false)
        navigate('/login?reason=deactivated')
        return
      }

      setProfile(data)
    } catch (error) {
      console.error('Erro ao carregar perfil:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error
    return data
  }

  const signUp = async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    })
    if (error) throw error
    return data
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    useAuthStore.getState().logout()
    navigate('/login')
  }

  const role = profile?.role ?? 'user'
  const isAdmin = role === 'admin' || role === 'super_admin'
  const isSuperAdmin = role === 'super_admin'

  // ── Visualização de conta de cliente (impersonação read-only) ──────────────
  // Só um super_admin pode visualizar; qualquer lixo no localStorage de outra
  // conta é ignorado pelo gate isSuperAdmin.
  const isImpersonating = isSuperAdmin && !!impersonatedProfile
  const effectiveProfile: Profile | null = isImpersonating ? impersonatedProfile : profile
  // ID a ser usado nas QUERIES DE LEITURA. Durante a visualização aponta para a
  // conta do cliente; caso contrário, para o próprio usuário.
  const effectiveUserId: string | null = isImpersonating
    ? impersonatedProfile!.id
    : user?.id ?? null

  const startImpersonation = (target: Profile) => {
    if (!isSuperAdmin) return
    setImpersonatedProfile(target)
  }
  const stopImpersonation = () => setImpersonatedProfile(null)

  // Plano de acesso (downsell). Durante a visualização reflete o plano do
  // CLIENTE para que o gating de menu/rotas espelhe o que ele realmente vê.
  // Default 'full' enquanto o profile não carregou para não esconder nada.
  const plan: UserPlan = effectiveProfile?.plan ?? 'full'
  const isStart = plan === 'start'
  const can = (feature: Feature) => {
    // Na visualização de conta (super_admin) as gravações ficam acessíveis em
    // modo SOMENTE LEITURA: a lista, ouvir e baixar o áudio e ler a transcrição
    // são liberados (áudio é URL pública; leitura coberta pela policy
    // super_admin_read_all). As ações de escrita são ocultadas na própria página.
    return canAccess(plan, feature)
  }
  const homeRoute = homeRouteFor(plan)

  return {
    user,
    profile,
    isLoading,
    signIn,
    signUp,
    signOut,
    isAuthenticated: !!user,
    role,
    isAdmin,
    isSuperAdmin,
    plan,
    isStart,
    can,
    homeRoute,
    // visualização de conta
    isImpersonating,
    impersonatedProfile: isImpersonating ? impersonatedProfile : null,
    effectiveProfile,
    effectiveUserId,
    startImpersonation,
    stopImpersonation,
  }
}
