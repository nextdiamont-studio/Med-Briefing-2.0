import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Loader2, ShieldCheck } from 'lucide-react'
import type { FormQuestion, FormBranding } from '../../lib/types'
import { QuestionField, type AnswerValue } from './QuestionField'
import { ChatFormRenderer } from './ChatFormRenderer'

export interface RenderableForm {
  title: string
  description?: string | null
  branding: FormBranding
  schema: FormQuestion[]
}

interface FormRendererProps {
  form: RenderableForm
  onSubmit: (
    answers: Record<string, AnswerValue>,
    consent: boolean
  ) => Promise<void>
  /** Modo pré-visualização: não envia de verdade, mostra aviso. */
  isPreview?: boolean
}

const DEFAULT_COLOR = '#22C55E'

export function FormRenderer({ form, onSubmit, isPreview = false }: FormRendererProps) {
  // Despacha para o renderer de chat quando o médico escolheu esse modo.
  if (form.branding?.mode === 'chat') {
    return <ChatFormRenderer form={form} onSubmit={onSubmit} isPreview={isPreview} />
  }
  return <CardFormRenderer form={form} onSubmit={onSubmit} isPreview={isPreview} />
}

// ── Renderer em cartão (Typeform, uma pergunta por vez) ───────────────────────
function CardFormRenderer({ form, onSubmit, isPreview = false }: FormRendererProps) {
  const color = form.branding?.primaryColor || DEFAULT_COLOR
  const questions = form.schema || []

  // Etapas: 0 = boas-vindas, 1..N = perguntas, N+1 = consentimento, N+2 = enviado
  const total = questions.length
  const [step, setStep] = useState(0)
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({})
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isWelcome = step === 0
  const isConsent = step === total + 1
  const questionIndex = step - 1
  const currentQuestion: FormQuestion | undefined = questions[questionIndex]

  const progress = useMemo(() => {
    if (isWelcome) return 0
    if (done) return 100
    return Math.round((Math.min(step, total + 1) / (total + 1)) * 100)
  }, [step, total, isWelcome, done])

  const setAnswer = (id: string, value: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [id]: value }))
    setError(null)
  }

  const validateCurrent = (): boolean => {
    if (!currentQuestion) return true
    if (!currentQuestion.required) return true
    const v = answers[currentQuestion.id]
    if (v == null) return false
    if (Array.isArray(v)) return v.length > 0
    return v.trim().length > 0
  }

  const goNext = () => {
    if (!isWelcome && currentQuestion && !validateCurrent()) {
      setError('Esta pergunta é obrigatória.')
      return
    }
    setError(null)
    setStep((s) => s + 1)
  }
  const goBack = () => {
    setError(null)
    setStep((s) => Math.max(0, s - 1))
  }

  const handleSubmit = async () => {
    if (!consent) {
      setError('É necessário aceitar o consentimento para enviar.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(answers, consent)
      setDone(true)
      setStep(total + 2)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Tela final (enviado) ───────────────────────────────────────────────────
  if (done) {
    return (
      <Shell color={color} progress={100}>
        <div className="text-center py-8">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ background: `${color}1A` }}
          >
            <Check className="w-8 h-8" style={{ color }} strokeWidth={2} />
          </div>
          <h2 className="text-2xl font-bold text-[#414749] mb-2">Tudo certo!</h2>
          <p className="text-[#6B7A7D] max-w-md mx-auto">
            {form.branding?.thankYou ||
              'Obrigado por preencher. Suas respostas foram enviadas com sucesso.'}
          </p>
        </div>
      </Shell>
    )
  }

  return (
    <Shell color={color} progress={progress}>
      {isPreview && (
        <div className="mb-4 text-[11px] font-mono uppercase tracking-wider text-center text-[#6B7A7D] bg-[#F0FDF4] border border-[#DCFCE7] rounded-[10px] py-1.5">
          Pré-visualização — nada é enviado
        </div>
      )}

      {/* ── Boas-vindas ── */}
      {isWelcome && (
        <div className="py-6">
          {form.branding?.logoUrl && (
            <img src={form.branding.logoUrl} alt="" className="h-12 w-auto mb-6 object-contain" />
          )}
          <h1 className="text-3xl font-bold text-[#414749] mb-3">{form.title || 'Formulário'}</h1>
          {form.branding?.welcome && (
            <p className="text-[#6B7A7D] text-lg leading-relaxed mb-2">{form.branding.welcome}</p>
          )}
          {form.description && <p className="text-[#6B7A7D] leading-relaxed">{form.description}</p>}
          <button
            onClick={goNext}
            className="mt-8 inline-flex items-center gap-2 px-6 py-3 rounded-[14px] text-white font-semibold transition-opacity hover:opacity-90"
            style={{ background: color }}
          >
            Começar <ArrowRight className="w-4 h-4" />
          </button>
          {total === 0 && (
            <p className="mt-4 text-[12px] text-[#EF4444]">
              Este formulário ainda não tem perguntas.
            </p>
          )}
        </div>
      )}

      {/* ── Pergunta atual ── */}
      {!isWelcome && !isConsent && currentQuestion && (
        <div className="py-4">
          <div className="text-[12px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">
            Pergunta {questionIndex + 1} de {total}
          </div>
          <label className="block text-xl font-semibold text-[#414749] mb-1">
            {currentQuestion.label || 'Pergunta sem título'}
            {currentQuestion.required && <span style={{ color }}> *</span>}
          </label>
          {currentQuestion.description && (
            <p className="text-[#6B7A7D] mb-4">{currentQuestion.description}</p>
          )}
          <div className="mt-4">
            <QuestionField
              question={currentQuestion}
              value={answers[currentQuestion.id]}
              onChange={(v) => setAnswer(currentQuestion.id, v)}
              color={color}
            />
          </div>
        </div>
      )}

      {/* ── Consentimento + envio ── */}
      {isConsent && (
        <div className="py-6">
          <div
            className="w-12 h-12 rounded-full flex items-center justify-center mb-4"
            style={{ background: `${color}1A` }}
          >
            <ShieldCheck className="w-6 h-6" style={{ color }} />
          </div>
          <h2 className="text-xl font-bold text-[#414749] mb-3">Quase lá</h2>
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-1 w-4 h-4 rounded"
              style={{ accentColor: color }}
            />
            <span className="text-[14px] text-[#6B7A7D] leading-relaxed">
              Li e concordo com o tratamento dos meus dados pessoais e de saúde para apoiar o meu
              atendimento. Estou ciente de que minhas respostas poderão ser processadas por
              inteligência artificial (Google Gemini), o que pode envolver transferência
              internacional de dados, e de que se tratam de dados pessoais sensíveis (LGPD, Art. 11).
            </span>
          </label>
          <p className="mt-3 text-[12px] text-[#6B7A7D] leading-relaxed">
            Seus dados de saúde são protegidos por sigilo médico e tratados conforme a LGPD
            (Lei nº 13.709/2018). O preenchimento é voluntário.
          </p>
        </div>
      )}

      {error && <p className="mt-3 text-[13px] text-[#EF4444]">{error}</p>}

      {/* ── Navegação ── */}
      {!isWelcome && (
        <div className="mt-8 flex items-center justify-between gap-3">
          <button
            onClick={goBack}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[14px] text-[#6B7A7D] font-medium hover:bg-[#F0FDF4] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" /> Voltar
          </button>
          {isConsent ? (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[14px] text-white font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
              style={{ background: color }}
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Enviando…
                </>
              ) : (
                <>
                  Enviar <Check className="w-4 h-4" />
                </>
              )}
            </button>
          ) : (
            <button
              onClick={goNext}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-[14px] text-white font-semibold transition-opacity hover:opacity-90"
              style={{ background: color }}
            >
              {questionIndex + 1 === total ? 'Avançar' : 'Próxima'} <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </Shell>
  )
}

// ── Casca visual com barra de progresso ──────────────────────────────────────
function Shell({
  children,
  color,
  progress,
}: {
  children: React.ReactNode
  color: string
  progress: number
}) {
  return (
    <div className="min-h-[100dvh] bg-[#F7FBF9] flex flex-col">
      <div className="h-1.5 w-full bg-[#E5EFEA]">
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${progress}%`, background: color }}
        />
      </div>
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-xl bg-white border border-[#E5EFEA] rounded-[20px] shadow-sm px-6 py-8 sm:px-10 sm:py-10">
          {children}
        </div>
      </div>
      <div className="text-center pb-6 text-[11px] font-mono uppercase tracking-wider text-[#B7C4C0]">
        Med Briefing
      </div>
    </div>
  )
}
