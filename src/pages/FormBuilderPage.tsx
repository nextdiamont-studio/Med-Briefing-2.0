import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Eye,
  Save,
  Loader2,
  Check,
  X,
  GripVertical,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { uploadFormImage } from '../lib/form-assets-service'
import type {
  Form,
  FormQuestion,
  FormQuestionType,
  FormQuestionMapping,
  FormDisplayMode,
} from '../lib/types'
import {
  getForm,
  listForms,
  createForm,
  updateForm,
  isValidSlug,
  isSlugAvailable,
  slugify,
  publicFormUrl,
  type FormInput,
} from '../lib/forms-service'
import { FormRenderer } from '../components/formularios/FormRenderer'
import { supabase } from '../lib/supabase'

const QUESTION_TYPES: { value: FormQuestionType; label: string }[] = [
  { value: 'short_text', label: 'Texto curto' },
  { value: 'long_text', label: 'Texto longo' },
  { value: 'number', label: 'Número' },
  { value: 'email', label: 'E-mail' },
  { value: 'phone', label: 'Telefone' },
  { value: 'date', label: 'Data' },
  { value: 'single_choice', label: 'Escolha única' },
  { value: 'multi_choice', label: 'Múltipla escolha' },
]

const MAPPINGS: { value: FormQuestionMapping; label: string }[] = [
  { value: 'none', label: 'Pergunta extra (vai p/ observações)' },
  { value: 'patientName', label: 'Nome do paciente' },
  { value: 'patientAge', label: 'Idade do paciente' },
  { value: 'mainComplaint', label: 'Queixa principal' },
  { value: 'additionalNotes', label: 'Observações adicionais' },
]

let qCounter = 0
const newQuestion = (): FormQuestion => ({
  id: `q_${Date.now()}_${qCounter++}`,
  type: 'short_text',
  label: '',
  required: false,
  mapsTo: 'none',
})

const STARTER_SCHEMA = (): FormQuestion[] => [
  { id: `q_${Date.now()}_a`, type: 'short_text', label: 'Qual o seu nome?', required: true, mapsTo: 'patientName' },
  { id: `q_${Date.now()}_b`, type: 'number', label: 'Qual a sua idade?', required: false, mapsTo: 'patientAge' },
  { id: `q_${Date.now()}_c`, type: 'long_text', label: 'Qual a sua principal queixa ou objetivo?', required: true, mapsTo: 'mainComplaint' },
]

export default function FormBuilderPage() {
  const { id } = useParams<{ id: string }>()
  const isNew = !id || id === 'novo'
  const navigate = useNavigate()
  const { effectiveUserId } = useAuth()

  const [loading, setLoading] = useState(!isNew)
  const [saving, setSaving] = useState(false)
  const [limitBlocked, setLimitBlocked] = useState(false) // já existem 2 formulários (limite por conta)
  const [showPreview, setShowPreview] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'ok' | 'taken' | 'invalid'>('idle')
  const [primaryColor, setPrimaryColor] = useState('#22C55E')
  const [welcome, setWelcome] = useState('')
  const [thankYou, setThankYou] = useState('')
  // Modo de apresentação + campos do atendimento em chat
  const [mode, setMode] = useState<FormDisplayMode>('card')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [attendantName, setAttendantName] = useState('')
  const [attendantAvatarUrl, setAttendantAvatarUrl] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [typingEffect, setTypingEffect] = useState(true)
  const [closingMessage, setClosingMessage] = useState('')
  const [isPublished, setIsPublished] = useState(false)
  // Importação de identidade visual a partir de um PDF (IA)
  const [pdfImporting, setPdfImporting] = useState(false)
  const [pdfMsg, setPdfMsg] = useState<string | null>(null)
  const [imgBusy, setImgBusy] = useState<string | null>(null)
  const [questions, setQuestions] = useState<FormQuestion[]>(isNew ? STARTER_SCHEMA() : [])

  // Carrega o formulário existente
  useEffect(() => {
    if (isNew) return
    ;(async () => {
      try {
        const form = await getForm(id!)
        if (!form) {
          setError('Formulário não encontrado.')
          return
        }
        hydrate(form)
      } catch (err) {
        console.error('[FormBuilder] erro ao carregar:', err)
        setError('Não foi possível carregar o formulário.')
      } finally {
        setLoading(false)
      }
    })()
  }, [id])

  const hydrate = (form: Form) => {
    setTitle(form.title)
    setDescription(form.description || '')
    setSlug(form.slug)
    setSlugTouched(true)
    setSlugStatus('ok')
    setPrimaryColor(form.branding?.primaryColor || '#22C55E')
    setWelcome(form.branding?.welcome || '')
    setThankYou(form.branding?.thankYou || '')
    setMode(form.branding?.mode === 'chat' ? 'chat' : 'card')
    setTheme(form.branding?.theme === 'dark' ? 'dark' : 'light')
    setAttendantName(form.branding?.attendantName || '')
    setAttendantAvatarUrl(form.branding?.attendantAvatarUrl || '')
    setImageUrl(form.branding?.imageUrl || '')
    setTypingEffect(form.branding?.typingEffect !== false)
    setClosingMessage(form.branding?.closingMessage || '')
    setIsPublished(form.is_published)
    setQuestions(form.schema || [])
  }

  // Limite de 2 formulários por conta: bloqueia criação se já existem dois
  useEffect(() => {
    if (!isNew || !effectiveUserId) return
    listForms(effectiveUserId)
      .then((fs) => {
        if (fs.length >= 2) setLimitBlocked(true)
      })
      .catch(() => {})
  }, [isNew, effectiveUserId])

  // Auto-slug a partir do título enquanto o usuário não editou o slug manualmente
  useEffect(() => {
    if (isNew && !slugTouched && title) setSlug(slugify(title))
  }, [title, isNew, slugTouched])

  // Verifica disponibilidade do slug (debounce simples)
  useEffect(() => {
    if (!slug) {
      setSlugStatus('idle')
      return
    }
    if (!isValidSlug(slug)) {
      setSlugStatus('invalid')
      return
    }
    setSlugStatus('checking')
    const t = setTimeout(async () => {
      const ok = await isSlugAvailable(slug, isNew ? undefined : id)
      setSlugStatus(ok ? 'ok' : 'taken')
    }, 450)
    return () => clearTimeout(t)
  }, [slug, id, isNew])

  // ── Manipulação de perguntas ──────────────────────────────────────────────
  const updateQuestion = (qid: string, patch: Partial<FormQuestion>) =>
    setQuestions((prev) => prev.map((q) => (q.id === qid ? { ...q, ...patch } : q)))
  const removeQuestion = (qid: string) =>
    setQuestions((prev) => prev.filter((q) => q.id !== qid))
  const move = (idx: number, dir: -1 | 1) =>
    setQuestions((prev) => {
      const next = [...prev]
      const target = idx + dir
      if (target < 0 || target >= next.length) return prev
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })

  const canSave = useMemo(() => {
    return (
      !limitBlocked &&
      title.trim().length > 0 &&
      slug.length > 0 &&
      (slugStatus === 'ok') &&
      questions.length > 0 &&
      questions.every((q) => q.label.trim().length > 0)
    )
  }, [title, slug, slugStatus, questions, limitBlocked])

  const buildBranding = () => ({
    primaryColor,
    welcome: welcome.trim(),
    thankYou: thankYou.trim(),
    mode,
    // Campos de chat só fazem sentido (e só são salvos) quando o modo é chat.
    ...(mode === 'chat'
      ? {
          theme,
          attendantName: attendantName.trim(),
          attendantAvatarUrl: attendantAvatarUrl.trim(),
          imageUrl: imageUrl.trim(),
          typingEffect,
          closingMessage: closingMessage.trim(),
        }
      : {}),
  })

  const buildInput = (): FormInput => ({
    slug,
    title: title.trim(),
    description: description.trim() || null,
    branding: buildBranding(),
    // Limpa as opções de cada pergunta ao salvar: remove espaços e linhas vazias
    // que ficam enquanto o médico digita várias opções no textarea.
    schema: questions.map((q) =>
      q.options
        ? { ...q, options: q.options.map((o) => o.trim()).filter(Boolean) }
        : q
    ),
    is_published: isPublished,
  })

  const handleSave = async () => {
    if (!canSave || !effectiveUserId) return
    setSaving(true)
    setError(null)
    try {
      if (isNew) {
        const created = await createForm(effectiveUserId, buildInput())
        navigate(`/formularios/${created.id}`, { replace: true })
      } else {
        await updateForm(id!, buildInput())
      }
    } catch (err) {
      console.error('[FormBuilder] erro ao salvar:', err)
      const msg = err instanceof Error ? err.message : ''
      setError(
        msg.includes('duplicate') || msg.includes('unique')
          ? 'Esse link já está em uso. Escolha outro.'
          : 'Não foi possível salvar. Verifique se a tabela foi criada no banco.'
      )
    } finally {
      setSaving(false)
    }
  }

  // Lê o PDF de apresentação do médico e adapta a identidade visual (cor + tema)
  // via Gemini. As perguntas e textos seguem sendo feitos pelo médico.
  const fileToBase64 = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(String(r.result).split(',')[1] || '')
      r.onerror = () => reject(new Error('read error'))
      r.readAsDataURL(file)
    })

  // Upload de imagem de branding (capa do fluxo / avatar do atendente).
  // Vai para o bucket `form-assets`, na pasta do próprio médico (RLS isola).
  const handleImageUpload = async (
    file: File | undefined,
    setUrl: (u: string) => void,
    key: string,
  ) => {
    if (!file || !effectiveUserId) return
    setImgBusy(key)
    setError(null)
    try {
      setUrl(await uploadFormImage(effectiveUserId, file))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao enviar a imagem.')
    } finally {
      setImgBusy(null)
    }
  }

  const handlePdfFile = async (file: File) => {
    if (!file) return
    if (file.size > 15 * 1024 * 1024) {
      setError('PDF muito grande (máx. 15 MB).')
      return
    }
    setPdfImporting(true)
    setPdfMsg(null)
    setError(null)
    try {
      const pdfBase64 = await fileToBase64(file)
      const { data, error } = await supabase.functions.invoke('extract-branding-from-pdf', {
        body: { pdfBase64 },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error.message)
      const b = data.data as {
        primaryColor: string; theme: 'light' | 'dark'
        doctorName: string; specialty: string; attendantName: string
      }
      if (b.primaryColor) setPrimaryColor(b.primaryColor)
      setMode('chat')
      setTheme(b.theme === 'dark' ? 'dark' : 'light')
      if (b.attendantName && !attendantName.trim()) setAttendantName(b.attendantName)
      const quem = [b.doctorName, b.specialty].filter(Boolean).join(' · ')
      setPdfMsg(
        `Identidade visual aplicada${quem ? ` (${quem})` : ''}. Revise a cor e o tema; as perguntas você monta abaixo.`
      )
    } catch {
      setError('Não foi possível ler a identidade do PDF. Tente outro arquivo.')
    } finally {
      setPdfImporting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-[#6B7A7D] py-20 justify-center">
        <Loader2 className="w-5 h-5 animate-spin" /> Carregando…
      </div>
    )
  }

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-[12px] border border-[#DCE7E2] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-[#414749] dark:text-neutral-100 placeholder:text-[#9AA8A4] dark:placeholder:text-neutral-500 text-[14px] outline-none focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/15 transition'

  return (
    <div className="max-w-3xl mx-auto pb-24">
      <button
        onClick={() => navigate('/formularios')}
        className="inline-flex items-center gap-1.5 text-[#6B7A7D] hover:text-[#414749] text-[13px] mb-4 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Voltar aos formulários
      </button>

      <header className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#414749]">
          {isNew ? 'Novo formulário' : 'Editar formulário'}
        </h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] bg-[#F1F5F4] dark:bg-neutral-700 text-[#414749] dark:text-neutral-100 text-[13px] font-medium hover:bg-[#E5EFEA] dark:hover:bg-neutral-600 transition-colors"
          >
            <Eye className="w-4 h-4" /> Pré-visualizar
          </button>
          <button
            onClick={handleSave}
            disabled={!canSave || saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[12px] bg-[#22C55E] text-white text-[13px] font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Salvar
          </button>
        </div>
      </header>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-[12px] bg-[#FEF2F2] border border-[#FEE2E2] text-[#EF4444] text-[13px]">
          {error}
        </div>
      )}

      {limitBlocked && (
        <div className="mb-4 px-4 py-3 rounded-[12px] bg-[#FEF9C3] border border-[#FDE68A] text-[#854D0E] text-[13px]">
          Você já atingiu o limite de <strong>2 formulários por conta</strong>. Edite
          ou exclua um existente para criar um novo.
        </div>
      )}

      {/* ── Dados gerais ── */}
      <Section title="Identificação">
        <Field label="Título do formulário">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Anamnese pré-consulta"
            className={inputClass}
          />
        </Field>
        <Field label="Descrição (opcional)">
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="Aparece abaixo do título para o paciente."
            className={inputClass}
          />
        </Field>
        <Field label="Link público">
          <div className="flex items-center gap-2">
            <span className="text-[13px] text-[#6B7A7D] font-mono flex-shrink-0">/f/</span>
            <input
              value={slug}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(slugify(e.target.value))
              }}
              placeholder="dr-joao-estetica"
              className={inputClass}
            />
          </div>
          <SlugHint status={slugStatus} slug={slug} />
        </Field>
      </Section>

      {/* ── Perguntas ── */}
      <Section
        title="Perguntas"
        action={
          <button
            onClick={() => setQuestions((p) => [...p, newQuestion()])}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#F0FDF4] text-[#16A34A] text-[12px] font-semibold hover:bg-[#DCFCE7] transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar
          </button>
        }
      >
        {questions.length === 0 && (
          <p className="text-[13px] text-[#6B7A7D] py-2">Nenhuma pergunta. Adicione ao menos uma.</p>
        )}
        <div className="space-y-3">
          {questions.map((q, idx) => (
            <div key={q.id} className="border border-[#E5EFEA] dark:border-neutral-700 rounded-[14px] p-4 bg-[#FBFEFC] dark:bg-neutral-800/50">
              <div className="flex items-start gap-2 mb-3">
                <GripVertical className="w-4 h-4 text-[#B7C4C0] mt-2.5 flex-shrink-0" />
                <input
                  value={q.label}
                  onChange={(e) => updateQuestion(q.id, { label: e.target.value })}
                  placeholder={`Pergunta ${idx + 1}`}
                  className={inputClass}
                />
                <div className="flex flex-col gap-1">
                  <button
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-[#6B7A7D] hover:text-[#414749] disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => move(idx, 1)}
                    disabled={idx === questions.length - 1}
                    className="p-1 text-[#6B7A7D] hover:text-[#414749] disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
                <button
                  onClick={() => removeQuestion(q.id)}
                  className="p-1.5 text-[#EF4444] hover:bg-[#FEF2F2] rounded-[8px] mt-0.5"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 pl-6">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                    Tipo
                  </label>
                  <select
                    value={q.type}
                    onChange={(e) =>
                      updateQuestion(q.id, { type: e.target.value as FormQuestionType })
                    }
                    className={inputClass}
                  >
                    {QUESTION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                    Alimenta o briefing como
                  </label>
                  <select
                    value={q.mapsTo}
                    onChange={(e) =>
                      updateQuestion(q.id, { mapsTo: e.target.value as FormQuestionMapping })
                    }
                    className={inputClass}
                  >
                    {MAPPINGS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {(q.type === 'single_choice' || q.type === 'multi_choice') && (
                <div className="pl-6 mt-3">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                    Opções (uma por linha)
                  </label>
                  <textarea
                    value={(q.options || []).join('\n')}
                    onChange={(e) =>
                      updateQuestion(q.id, {
                        // Mantém as linhas como digitadas (inclusive vazias) para
                        // permitir adicionar várias opções. A limpeza (trim +
                        // remover vazias) acontece ao salvar, em buildInput().
                        options: e.target.value.split('\n'),
                      })
                    }
                    rows={3}
                    placeholder={'Opção 1\nOpção 2\nOpção 3'}
                    className={inputClass}
                  />
                </div>
              )}

              {mode === 'chat' && (
                <div className="pl-6 mt-3">
                  <label className="block text-[11px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">
                    Mensagem antes (modo chat, opcional)
                  </label>
                  <input
                    value={q.chatIntro || ''}
                    onChange={(e) => updateQuestion(q.id, { chatIntro: e.target.value })}
                    placeholder="Ex.: Perfeito! Agora me conta uma coisa…"
                    className={inputClass}
                  />
                </div>
              )}

              <label className="flex items-center gap-2 mt-3 pl-6 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={q.required}
                  onChange={(e) => updateQuestion(q.id, { required: e.target.checked })}
                  className="w-4 h-4 rounded"
                  style={{ accentColor: '#22C55E' }}
                />
                <span className="text-[13px] text-[#6B7A7D]">Resposta obrigatória</span>
              </label>
            </div>
          ))}
        </div>
      </Section>

      {/* ── Aparência ── */}
      <Section title="Aparência & mensagens">
        <div className="mb-4 pb-4 border-b border-[#E5EFEA]">
          <label className="block text-[12px] font-medium text-[#414749] mb-1.5">
            Adaptar identidade visual de um PDF
          </label>
          <p className="text-[12px] text-[#6B7A7D] mb-2.5">
            Suba o material de apresentação do médico (PDF). A IA detecta a cor e o tema da marca e
            adapta o visual do formulário. As perguntas e os textos você monta abaixo.
          </p>
          <div className="flex items-center gap-3 flex-wrap">
            <label
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] text-[13px] font-medium cursor-pointer transition-colors ${
                pdfImporting
                  ? 'bg-[#F1F5F4] text-[#9AA8A4] cursor-not-allowed'
                  : 'bg-[#F0FDF4] text-[#16A34A] hover:bg-[#DCFCE7]'
              }`}
            >
              {pdfImporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Analisando PDF…
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" /> Escolher PDF
                </>
              )}
              <input
                type="file"
                accept="application/pdf,.pdf"
                disabled={pdfImporting}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) handlePdfFile(f)
                  e.target.value = ''
                }}
                className="hidden"
              />
            </label>
          </div>
          {pdfMsg && <p className="mt-2 text-[12px] text-[#16A34A]">{pdfMsg}</p>}
        </div>

        <Field label="Formato para o paciente">
          <div className="grid grid-cols-2 gap-2">
            <ModeOption
              active={mode === 'card'}
              onClick={() => setMode('card')}
              title="Cartão"
              subtitle="Estilo formulário, uma pergunta por vez"
            />
            <ModeOption
              active={mode === 'chat'}
              onClick={() => setMode('chat')}
              title="Chat"
              subtitle="Conversa de atendimento, estilo WhatsApp"
            />
          </div>
        </Field>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="Cor principal">
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-10 h-10 rounded-[10px] border border-[#DCE7E2] cursor-pointer"
              />
              <input
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className={inputClass}
              />
            </div>
          </Field>
        </div>
        <Field label="Mensagem de boas-vindas (opcional)">
          <textarea
            value={welcome}
            onChange={(e) => setWelcome(e.target.value)}
            rows={2}
            placeholder="Olá! Responda algumas perguntas rápidas antes da sua consulta."
            className={inputClass}
          />
        </Field>
        <Field label="Mensagem de agradecimento (opcional)">
          <textarea
            value={thankYou}
            onChange={(e) => setThankYou(e.target.value)}
            rows={2}
            placeholder="Obrigado! Recebemos suas respostas e já estamos nos preparando para você."
            className={inputClass}
          />
        </Field>

        {/* ── Personalização exclusiva do modo chat ── */}
        {mode === 'chat' && (
          <div className="mt-4 pt-4 border-t border-[#E5EFEA] space-y-3">
            <p className="text-[12px] text-[#6B7A7D]">
              No modo chat, as perguntas chegam como mensagens de um atendente. Personalize abaixo.
            </p>
            <Field label="Tema visual">
              <div className="grid grid-cols-2 gap-2">
                <ModeOption
                  active={theme === 'light'}
                  onClick={() => setTheme('light')}
                  title="Claro"
                  subtitle="Fundo claro, amigável"
                />
                <ModeOption
                  active={theme === 'dark'}
                  onClick={() => setTheme('dark')}
                  title="Escuro"
                  subtitle="Fundo escuro, elegante/premium"
                />
              </div>
            </Field>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Nome do atendente">
                <input
                  value={attendantName}
                  onChange={(e) => setAttendantName(e.target.value)}
                  placeholder="Ex.: Ana, secretária do Dr. João"
                  className={inputClass}
                />
              </Field>
              <Field label="Foto do atendente (envie ou cole a URL)">
                <div className="flex gap-2">
                  <input
                    value={attendantAvatarUrl}
                    onChange={(e) => setAttendantAvatarUrl(e.target.value)}
                    placeholder="https://…/foto.jpg"
                    className={inputClass}
                  />
                  <label className="shrink-0 px-3 py-2 rounded-[12px] bg-[#DCFCE7] text-[#16A34A] text-[12.5px] font-semibold cursor-pointer hover:bg-[#bbf7d0] transition-colors flex items-center whitespace-nowrap">
                    {imgBusy === 'avatar' ? 'Enviando…' : 'Enviar'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0], setAttendantAvatarUrl, 'avatar')}
                    />
                  </label>
                </div>
                {attendantAvatarUrl && (
                  <img src={attendantAvatarUrl} alt="" className="mt-2 w-12 h-12 rounded-full object-cover border border-[#DCFCE7]" />
                )}
              </Field>
            </div>
            <Field label="Imagem do fluxo (envie ou cole a URL)">
              <div className="flex gap-2">
                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://…/capa.jpg — aparece logo após a saudação"
                  className={inputClass}
                />
                <label className="shrink-0 px-3 py-2 rounded-[12px] bg-[#DCFCE7] text-[#16A34A] text-[12.5px] font-semibold cursor-pointer hover:bg-[#bbf7d0] transition-colors flex items-center whitespace-nowrap">
                  {imgBusy === 'cover' ? 'Enviando…' : 'Enviar'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e.target.files?.[0], setImageUrl, 'cover')}
                  />
                </label>
              </div>
              {imageUrl && (
                <img src={imageUrl} alt="" className="mt-2 h-20 rounded-[10px] object-cover border border-[#DCFCE7]" />
              )}
            </Field>
            <Field label="Mensagem de encerramento (próximos passos)">
              <textarea
                value={closingMessage}
                onChange={(e) => setClosingMessage(e.target.value)}
                rows={2}
                placeholder="Recebemos tudo! O Dr. João entra em contato em até 24h para agendar. 💚"
                className={inputClass}
              />
            </Field>
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={typingEffect}
                onChange={(e) => setTypingEffect(e.target.checked)}
                className="w-4 h-4 rounded"
                style={{ accentColor: '#22C55E' }}
              />
              <span className="text-[13px] text-[#6B7A7D]">
                Mostrar "digitando…" entre as mensagens (parece atendimento humano)
              </span>
            </label>
          </div>
        )}
      </Section>

      {/* ── Publicação ── */}
      <Section title="Publicação">
        <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
          <div>
            <span className="text-[14px] font-medium text-[#414749]">Formulário publicado</span>
            <p className="text-[12px] text-[#6B7A7D]">
              Quando ligado, qualquer pessoa com o link consegue responder. Rascunhos ficam
              inacessíveis publicamente.
            </p>
          </div>
          <input
            type="checkbox"
            checked={isPublished}
            onChange={(e) => setIsPublished(e.target.checked)}
            className="w-5 h-5 rounded flex-shrink-0"
            style={{ accentColor: '#22C55E' }}
          />
        </label>
        {!isNew && isPublished && slugStatus === 'ok' && (
          <p className="mt-3 text-[12px] text-[#6B7A7D] font-mono break-all">
            {publicFormUrl(slug)}
          </p>
        )}
      </Section>

      {/* ── Modal de preview ── */}
      {showPreview && (
        <div className="fixed inset-0 z-[60] bg-black/50 overflow-auto">
          <div className="min-h-screen">
            <button
              onClick={() => setShowPreview(false)}
              className="fixed top-4 right-4 z-[61] p-2.5 rounded-full bg-white dark:bg-neutral-800 shadow-md text-[#414749] dark:text-neutral-100 hover:bg-[#F0FDF4] dark:hover:bg-neutral-700 transition-colors"
              aria-label="Fechar pré-visualização"
            >
              <X className="w-5 h-5" />
            </button>
            <FormRenderer
              isPreview
              form={{
                title,
                description,
                branding: buildBranding(),
                schema: questions,
              }}
              onSubmit={async () => {
                /* preview: não envia */
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ── Subcomponentes de layout ─────────────────────────────────────────────────
function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="bg-white dark:bg-neutral-900 border border-[#DCFCE7] dark:border-neutral-800 rounded-[16px] p-5 mb-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-[13px] font-mono uppercase tracking-[0.12em] text-[#6B7A7D]">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

function ModeOption({
  active,
  onClick,
  title,
  subtitle,
}: {
  active: boolean
  onClick: () => void
  title: string
  subtitle: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left px-4 py-3 rounded-[12px] border transition ${
        active
          ? 'border-[#22C55E] bg-[#F0FDF4] dark:bg-emerald-950/40'
          : 'border-[#DCE7E2] dark:border-neutral-700 bg-white dark:bg-neutral-800'
      }`}
    >
      <span className="block text-[14px] font-semibold text-[#414749] dark:text-neutral-100">{title}</span>
      <span className="block text-[12px] text-[#6B7A7D] dark:text-neutral-400 mt-0.5">{subtitle}</span>
    </button>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 last:mb-0">
      <label className="block text-[12px] font-medium text-[#414749] mb-1.5">{label}</label>
      {children}
    </div>
  )
}

function SlugHint({
  status,
  slug,
}: {
  status: 'idle' | 'checking' | 'ok' | 'taken' | 'invalid'
  slug: string
}) {
  if (!slug || status === 'idle') return null
  const map = {
    checking: { text: 'Verificando disponibilidade…', cls: 'text-[#6B7A7D]', icon: <Loader2 className="w-3.5 h-3.5 animate-spin" /> },
    ok: { text: 'Link disponível', cls: 'text-[#16A34A]', icon: <Check className="w-3.5 h-3.5" /> },
    taken: { text: 'Esse link já está em uso', cls: 'text-[#EF4444]', icon: <X className="w-3.5 h-3.5" /> },
    invalid: { text: 'Use 3+ caracteres: letras, números e hífens', cls: 'text-[#EF4444]', icon: <X className="w-3.5 h-3.5" /> },
  }[status]
  return (
    <p className={`mt-1.5 flex items-center gap-1.5 text-[12px] ${map.cls}`}>
      {map.icon} {map.text}
    </p>
  )
}
