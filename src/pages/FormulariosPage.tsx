import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  FileText,
  Link2,
  Pencil,
  Trash2,
  Inbox,
  Check,
  Copy,
  Loader2,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import type { Form } from '../lib/types'
import { listForms, countResponsesByForm, deleteForm, publicFormUrl } from '../lib/forms-service'

export default function FormulariosPage() {
  const { effectiveUserId, isImpersonating } = useAuth()
  const navigate = useNavigate()
  const [forms, setForms] = useState<Form[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (effectiveUserId) loadData()
  }, [effectiveUserId])

  const loadData = async () => {
    setIsLoading(true)
    setLoadError(null)
    try {
      const [list, c] = await Promise.all([
        listForms(effectiveUserId!),
        countResponsesByForm(effectiveUserId!),
      ])
      setForms(list)
      setCounts(c)
    } catch (err) {
      console.error('[FormulariosPage] erro ao carregar:', err)
      setLoadError(
        'Não foi possível carregar os formulários. A tabela pode ainda não ter sido criada no banco.'
      )
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopy = async (form: Form) => {
    try {
      await navigator.clipboard.writeText(publicFormUrl(form.slug))
      setCopiedId(form.id)
      setTimeout(() => setCopiedId(null), 2000)
    } catch {
      /* ignore */
    }
  }

  const handleDelete = async (form: Form) => {
    if (!confirm(`Excluir o formulário "${form.title}" e todas as respostas?`)) return
    setDeletingId(form.id)
    try {
      await deleteForm(form.id)
      setForms((prev) => prev.filter((f) => f.id !== form.id))
    } catch (err) {
      console.error('[FormulariosPage] erro ao excluir:', err)
      alert('Não foi possível excluir o formulário.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#414749]">Formulários</h1>
          <p className="text-[#6B7A7D] mt-1 text-[14px]">
            Crie formulários com link próprio para enviar aos pacientes. As respostas geram a
            análise de briefing num clique.
          </p>
        </div>
        {!isImpersonating && forms.length < 2 && (
          <button
            onClick={() => navigate('/formularios/novo')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-[#22C55E] text-white font-semibold hover:opacity-90 transition-opacity flex-shrink-0"
          >
            <Plus className="w-4 h-4" /> Novo formulário
          </button>
        )}
        {forms.length > 0 && (
          <span className="text-[12px] text-[#6B7A7D] bg-[#F1F5F4] border border-[#E5EFEA] rounded-full px-3 py-1.5 flex-shrink-0">
            Limite de 2 formulários por conta
          </span>
        )}
      </header>

      {isLoading ? (
        <div className="flex items-center gap-2 text-[#6B7A7D] py-16 justify-center">
          <Loader2 className="w-5 h-5 animate-spin" /> Carregando…
        </div>
      ) : loadError ? (
        <div className="text-center py-16 px-4 bg-white border border-[#FEE2E2] rounded-[16px]">
          <p className="text-[#EF4444] font-medium">{loadError}</p>
        </div>
      ) : forms.length === 0 ? (
        <div className="text-center py-16 px-4 bg-white border border-[#DCFCE7] rounded-[16px]">
          <FileText className="w-10 h-10 text-[#22C55E] mx-auto mb-3" strokeWidth={1.5} />
          <h3 className="text-[#414749] font-semibold mb-1">Nenhum formulário ainda</h3>
          <p className="text-[#6B7A7D] text-[14px] mb-5">
            Crie seu primeiro formulário e comece a coletar respostas dos pacientes.
          </p>
          {!isImpersonating && (
            <button
              onClick={() => navigate('/formularios/novo')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[14px] bg-[#22C55E] text-white font-semibold hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" /> Criar formulário
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {forms.map((form) => (
            <div
              key={form.id}
              className="bg-white border border-[#DCFCE7] rounded-[16px] p-5 flex flex-col"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <h3 className="font-semibold text-[#414749] leading-tight">{form.title}</h3>
                <span
                  className={`text-[10px] font-mono uppercase tracking-wider px-2 py-1 rounded-full flex-shrink-0 ${
                    form.is_published
                      ? 'bg-[#DCFCE7] text-[#16A34A]'
                      : 'bg-[#F1F5F4] text-[#6B7A7D]'
                  }`}
                >
                  {form.is_published ? 'Publicado' : 'Rascunho'}
                </span>
              </div>

              <div className="flex items-center gap-2 text-[12px] text-[#6B7A7D] mb-1">
                <Link2 className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate font-mono">/f/{form.slug}</span>
              </div>
              <div className="flex items-center gap-2 text-[12px] text-[#6B7A7D] mb-4">
                <Inbox className="w-3.5 h-3.5 flex-shrink-0" />
                {counts[form.id] || 0} resposta{(counts[form.id] || 0) === 1 ? '' : 's'} ·{' '}
                {form.schema?.length || 0} pergunta{(form.schema?.length || 0) === 1 ? '' : 's'}
              </div>

              <div className="mt-auto grid grid-cols-2 gap-2">
                <button
                  onClick={() => navigate('/mapeamento-perfil')}
                  title="As respostas são analisadas em Mapeamento de Perfil"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[12px] bg-[#F0FDF4] text-[#16A34A] text-[13px] font-medium hover:bg-[#DCFCE7] transition-colors"
                >
                  <Inbox className="w-3.5 h-3.5" /> Ver em Mapeamento
                </button>
                <button
                  onClick={() => handleCopy(form)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[12px] bg-[#F1F5F4] text-[#414749] text-[13px] font-medium hover:bg-[#E5EFEA] transition-colors"
                >
                  {copiedId === form.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16A34A]" /> Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copiar link
                    </>
                  )}
                </button>
                {!isImpersonating && (
                  <>
                    <button
                      onClick={() => navigate(`/formularios/${form.id}`)}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[12px] bg-[#F1F5F4] text-[#414749] text-[13px] font-medium hover:bg-[#E5EFEA] transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button
                      onClick={() => handleDelete(form)}
                      disabled={deletingId === form.id}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[12px] bg-[#FEF2F2] text-[#EF4444] text-[13px] font-medium hover:bg-[#FEE2E2] transition-colors disabled:opacity-50"
                    >
                      {deletingId === form.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}{' '}
                      Excluir
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
