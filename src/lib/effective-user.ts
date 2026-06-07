import { useAuthStore } from './store'
import { supabase } from './supabase'

/**
 * Resolve o ID do usuário cujos dados devem ser LIDOS.
 *
 * Durante a visualização de conta (super_admin em modo read-only) retorna o ID
 * do cliente sendo analisado; caso contrário, o do usuário autenticado.
 *
 * Pode ser usado fora do React (serviços puros) pois lê o store diretamente.
 *
 * Segurança: a RLS continua sendo a defesa real. A policy `super_admin_read_all`
 * concede apenas SELECT — qualquer escrita usando o ID do cliente é rejeitada
 * pelo banco, garantindo que a visualização permaneça estritamente read-only.
 */
export async function resolveEffectiveUserId(): Promise<string> {
  const impersonated = useAuthStore.getState().impersonatedProfile
  if (impersonated) return impersonated.id

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Usuário não autenticado')
  return user.id
}

/** Versão síncrona: ID do cliente em visualização, ou null se não houver. */
export function getImpersonatedUserId(): string | null {
  return useAuthStore.getState().impersonatedProfile?.id ?? null
}
