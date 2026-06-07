import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import { User } from '@supabase/supabase-js'
import { Profile } from './types'

interface AuthState {
  user: User | null
  profile: Profile | null
  isLoading: boolean
  // Conta de cliente sendo VISUALIZADA pelo super_admin (read-only). null = nenhuma.
  impersonatedProfile: Profile | null
  setUser: (user: User | null) => void
  setProfile: (profile: Profile | null) => void
  setIsLoading: (isLoading: boolean) => void
  setImpersonatedProfile: (profile: Profile | null) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      profile: null,
      isLoading: true,
      impersonatedProfile: null,
      setUser: (user) => set({ user }),
      setProfile: (profile) => set({ profile }),
      setIsLoading: (isLoading) => set({ isLoading }),
      setImpersonatedProfile: (impersonatedProfile) => set({ impersonatedProfile }),
      logout: () => set({ user: null, profile: null, impersonatedProfile: null }),
    }),
    {
      name: 'mb-impersonation',
      storage: createJSONStorage(() => localStorage),
      // Persistir SOMENTE o contexto de visualização — user/profile vêm do Supabase
      // e são reidratados pela sessão a cada carregamento.
      partialize: (state) => ({ impersonatedProfile: state.impersonatedProfile }),
    }
  )
)
