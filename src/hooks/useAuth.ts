import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../lib/store'
import { canAccess, homeRouteFor, type Feature } from '../lib/plan-access'
import type { UserPlan } from '../lib/types'

export function useAuth() {
  const { user, profile, isLoading, setUser, setProfile, setIsLoading } = useAuthStore()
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

  // Plano de acesso (downsell). Default 'full' enquanto o profile não carregou
  // para não esconder nada de quem tem direito.
  const plan: UserPlan = profile?.plan ?? 'full'
  const isStart = plan === 'start'
  const can = (feature: Feature) => canAccess(plan, feature)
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
  }
}
