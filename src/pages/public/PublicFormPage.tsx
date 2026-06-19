import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Loader2, AlertTriangle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import type { PublicForm } from '../../lib/types'
import { FormRenderer } from '../../components/formularios/FormRenderer'

// Página PÚBLICA — sem login. Carrega a estrutura do formulário pela Edge
// Function `public-form-get` (que só expõe o necessário, nunca o user_id) e
// envia as respostas pela `public-form-submit`. O cliente nunca toca as tabelas.
export default function PublicFormPage() {
  const { slug } = useParams<{ slug: string }>()
  const [form, setForm] = useState<PublicForm | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setNotFound(false)
      try {
        const { data, error } = await supabase.functions.invoke('public-form-get', {
          body: { slug },
        })
        if (cancelled) return
        if (error || !data?.form) {
          setNotFound(true)
        } else {
          setForm(data.form as PublicForm)
        }
      } catch {
        if (!cancelled) setNotFound(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [slug])

  const handleSubmit = async (
    answers: Record<string, string | string[]>,
    consent: boolean
  ): Promise<void> => {
    const { data, error } = await supabase.functions.invoke('public-form-submit', {
      body: { slug, answers, consent },
    })
    if (error) throw new Error('Não foi possível enviar suas respostas.')
    if (data?.error) throw new Error(data.error.message || 'Falha no envio.')
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7FBF9] flex items-center justify-center">
        <div className="flex items-center gap-2 text-[#6B7A7D]">
          <Loader2 className="w-5 h-5 animate-spin" /> Carregando formulário…
        </div>
      </div>
    )
  }

  if (notFound || !form) {
    return (
      <div className="min-h-screen bg-[#F7FBF9] flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="w-14 h-14 rounded-full bg-[#FEF2F2] flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-7 h-7 text-[#EF4444]" />
          </div>
          <h1 className="text-xl font-bold text-[#414749] mb-2">Formulário indisponível</h1>
          <p className="text-[#6B7A7D] text-[14px]">
            Este link não existe ou o formulário não está publicado. Confira o endereço com quem o
            enviou.
          </p>
        </div>
      </div>
    )
  }

  return <FormRenderer form={form} onSubmit={handleSubmit} />
}
