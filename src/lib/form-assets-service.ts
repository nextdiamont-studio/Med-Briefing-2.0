// Upload de imagens de branding dos formulários (capa do fluxo, logo, avatar).
// Cada médico grava na PRÓPRIA pasta `<userId>/...` no bucket público
// `form-assets`. O isolamento de escrita é garantido pelo RLS de storage.objects
// (ver migration 20260618000003_form_assets_bucket.sql). Upload direto do client
// (sem Edge Function), com a sessão autenticada do médico.

import { supabase } from './supabase'

const BUCKET = 'form-assets'
const MAX_SIZE = 5 * 1024 * 1024 // 5 MB
const ALLOWED = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']

function sanitizeBaseName(name: string): string {
  const base = name.replace(/\.[^.]+$/, '') // tira extensão
  return (
    base
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'imagem'
  )
}

function extFromType(type: string): string {
  if (type === 'image/png') return 'png'
  if (type === 'image/webp') return 'webp'
  if (type === 'image/gif') return 'gif'
  return 'jpg'
}

/**
 * Envia uma imagem para o bucket `form-assets` na pasta do médico e retorna a
 * URL pública (para salvar em branding.imageUrl/logoUrl/attendantAvatarUrl).
 */
export async function uploadFormImage(userId: string, file: File): Promise<string> {
  if (!userId) throw new Error('Usuário não autenticado.')
  if (!ALLOWED.includes(file.type)) {
    throw new Error('Formato inválido. Use PNG, JPG, WEBP ou GIF.')
  }
  if (file.size > MAX_SIZE) {
    throw new Error('Imagem muito grande. Tamanho máximo: 5 MB.')
  }

  const path = `${userId}/${Date.now()}-${sanitizeBaseName(file.name)}.${extFromType(file.type)}`

  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: true,
    cacheControl: '3600',
  })
  if (error) throw new Error(`Falha no upload da imagem: ${error.message}`)

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)
  return data.publicUrl
}

/** Extrai o caminho interno (`<userId>/arquivo`) de uma URL pública do bucket. */
export function pathFromPublicUrl(publicUrl: string): string | null {
  const marker = `/object/public/${BUCKET}/`
  const i = publicUrl.indexOf(marker)
  return i === -1 ? null : publicUrl.slice(i + marker.length)
}

/** Remove uma imagem do bucket (só funciona se for da pasta do próprio médico — RLS). */
export async function deleteFormImage(publicUrl: string): Promise<void> {
  const path = pathFromPublicUrl(publicUrl)
  if (!path) return
  const { error } = await supabase.storage.from(BUCKET).remove([path])
  if (error) throw new Error(`Falha ao remover imagem: ${error.message}`)
}
