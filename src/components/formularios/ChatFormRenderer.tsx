import { useEffect, useMemo, useRef, useState } from 'react'
import { Send, Check, ShieldCheck, Loader2 } from 'lucide-react'
import type { RenderableForm } from './FormRenderer'
import { QuestionField, type AnswerValue } from './QuestionField'

interface ChatFormRendererProps {
  form: RenderableForm
  onSubmit: (
    answers: Record<string, AnswerValue>,
    consent: boolean
  ) => Promise<void>
  isPreview?: boolean
}

const DEFAULT_COLOR = '#22C55E'
const TYPING_MS = 700 // tempo do "digitando…" antes de cada bolha do bot

type Bubble = { from: 'bot' | 'user'; text?: string; image?: string; bold?: boolean }

const formatAnswer = (v: AnswerValue | undefined): string =>
  Array.isArray(v) ? v.filter(Boolean).join(', ') : (v ?? '').toString()

// Estilo Typebot: fundo limpo, bolhas sutis, sem cabeçalho.
const PALETTES = {
  light: { shell: '#FFFFFF', botBubble: '#F1F3F5', botText: '#1F2328', botDot: '#9AA4AE', inputBorder: '#E8EAED' },
  dark: { shell: '#0B0B0C', botBubble: '#1C1C1F', botText: '#E7E7EA', botDot: '#6B7280', inputBorder: '#26262A' },
}

// Renderer em CHAT no estilo Typebot: as mensagens do atendente são DISPARADAS
// uma a uma (com "digitando…" entre elas), e o input só aparece quando a fila
// de mensagens daquela etapa termina.
export function ChatFormRenderer({ form, onSubmit, isPreview = false }: ChatFormRendererProps) {
  const branding = form.branding || {}
  const color = branding.primaryColor || DEFAULT_COLOR
  const pal = branding.theme === 'dark' ? PALETTES.dark : PALETTES.light
  const questions = useMemo(() => form.schema || [], [form.schema])
  const total = questions.length
  const typingEnabled = branding.typingEffect !== false
  const attendantName = branding.attendantName?.trim() || 'Atendimento'

  const closing =
    branding.closingMessage?.trim() ||
    branding.thankYou?.trim() ||
    'Recebemos suas respostas! Em breve entraremos em contato. 💚'

  const [step, setStep] = useState(0)
  const [revealed, setRevealed] = useState<Bubble[]>([]) // tudo que já apareceu
  const [queue, setQueue] = useState<Bubble[]>([]) // bolhas do bot ainda não reveladas
  const [typing, setTyping] = useState(false)
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({})
  const [draft, setDraft] = useState<AnswerValue>('')
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  const atConsent = step >= total
  const currentQuestion = atConsent ? undefined : questions[step]

  // Bolhas do atendente para a etapa atual (welcome/imagem só na primeira).
  const botBubblesForStep = (s: number): Bubble[] => {
    const out: Bubble[] = []
    if (s >= total) {
      out.push({ from: 'bot', text: 'Para finalizar, preciso só da sua autorização abaixo. 🙏' })
      return out
    }
    const q = questions[s]
    if (!q) return out
    if (s === 0) {
      if (branding.welcome?.trim()) out.push({ from: 'bot', text: branding.welcome.trim(), bold: true })
      if (branding.imageUrl?.trim()) out.push({ from: 'bot', image: branding.imageUrl.trim() })
    }
    if (q.chatIntro?.trim()) out.push({ from: 'bot', text: q.chatIntro.trim() })
    out.push({ from: 'bot', text: q.label })
    return out
  }

  // Enfileira as bolhas do bot sempre que a etapa muda.
  useEffect(() => {
    if (done) return
    setQueue(botBubblesForStep(step))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  // Dispara as bolhas da fila uma a uma, com "digitando…" entre elas.
  useEffect(() => {
    if (done) return
    if (queue.length === 0) {
      setTyping(false)
      return
    }
    setTyping(true)
    const t = setTimeout(
      () => {
        setRevealed((prev) => [...prev, queue[0]])
        setQueue((prev) => prev.slice(1))
        setTyping(false)
      },
      typingEnabled ? TYPING_MS : 60
    )
    return () => clearTimeout(t)
  }, [queue, done, typingEnabled])

  const ready = queue.length === 0 && !typing // fila terminou → libera input

  // Auto-scroll para a última mensagem.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [revealed.length, typing, done])

  const validateDraft = (): boolean => {
    if (!currentQuestion) return true
    if (!currentQuestion.required) return true
    if (Array.isArray(draft)) return draft.length > 0
    return draft.toString().trim().length > 0
  }

  const sendAnswer = () => {
    if (!currentQuestion || !ready) return
    if (!validateDraft()) {
      setError('Esta pergunta é obrigatória.')
      return
    }
    setRevealed((prev) => [...prev, { from: 'user', text: formatAnswer(draft) }])
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: draft }))
    setDraft('')
    setError(null)
    setStep((s) => s + 1)
  }

  const finish = async () => {
    if (!consent) {
      setError('É necessário aceitar o consentimento para enviar.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await onSubmit(answers, consent)
      setRevealed((prev) => [...prev, { from: 'bot', text: closing }])
      setDone(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível enviar. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && currentQuestion && currentQuestion.type !== 'long_text') {
      e.preventDefault()
      sendAnswer()
    }
  }

  return (
    <div className="min-h-[100dvh] flex flex-col" style={{ background: pal.shell }}>
      {isPreview && (
        <div
          className="text-[10px] font-mono uppercase tracking-wider text-center py-1.5"
          style={{ color: pal.botDot }}
        >
          Pré-visualização — nada é enviado
        </div>
      )}

      {/* Conversa */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-8">
        <div className="max-w-xl mx-auto w-full space-y-2">
          {revealed.map((b, i) => {
            const isLastOfBotGroup = b.from === 'bot' && revealed[i + 1]?.from !== 'bot'
            return (
              <ChatRow
                key={i}
                bubble={b}
                color={color}
                name={attendantName}
                avatarUrl={branding.attendantAvatarUrl}
                pal={pal}
                showAvatar={isLastOfBotGroup}
              />
            )
          })}

          {!done && typing && (
            <TypingRow name={attendantName} avatarUrl={branding.attendantAvatarUrl} color={color} pal={pal} />
          )}

          {done && (
            <div className="flex justify-center pt-5">
              <div className="w-11 h-11 rounded-full flex items-center justify-center" style={{ background: `${color}1A` }}>
                <Check className="w-6 h-6" style={{ color }} strokeWidth={2.5} />
              </div>
            </div>
          )}

          {total === 0 && !done && (
            <p className="text-center text-[12px] text-[#EF4444] pt-4">
              Este formulário ainda não tem perguntas.
            </p>
          )}
        </div>
      </div>

      {/* Entrada — só aparece quando a fila de mensagens terminou */}
      {!done && ready && (
        <div
          className="px-4 pt-3 border-t"
          style={{
            background: pal.shell,
            borderColor: pal.inputBorder,
            paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
          }}
        >
          <div className="max-w-xl mx-auto w-full">
            {error && <p className="mb-2 text-[13px] text-[#EF4444]">{error}</p>}

            {currentQuestion && (
              <div className="flex items-end gap-2" onKeyDown={onKeyDown}>
                <div className="flex-1">
                  <QuestionField question={currentQuestion} value={draft} onChange={setDraft} color={color} autoFocus />
                </div>
                <button
                  onClick={sendAnswer}
                  className="flex-shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-white transition-opacity hover:opacity-90"
                  style={{ background: color }}
                  aria-label="Enviar resposta"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            )}

            {atConsent && (
              <div>
                <label className="flex items-start gap-3 cursor-pointer select-none mb-3">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded"
                    style={{ accentColor: color }}
                  />
                  <span className="text-[13px] leading-relaxed flex items-start gap-1.5" style={{ color: pal.botText }}>
                    <ShieldCheck className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color }} />
                    <span>
                      Concordo com o tratamento dos meus dados pessoais e de saúde para apoiar o meu
                      atendimento. Ciente de que minhas respostas poderão ser processadas por
                      inteligência artificial (Google Gemini), com possível transferência
                      internacional, e de que são dados sensíveis (LGPD, Art. 11).
                    </span>
                  </span>
                </label>
                <button
                  onClick={finish}
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[14px] text-white font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
                  style={{ background: color }}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Enviando…
                    </>
                  ) : (
                    <>
                      Enviar respostas <Check className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Linha de conversa (bolha + espaço do avatar à esquerda no bot) ────────────
function ChatRow({
  bubble, color, name, avatarUrl, pal, showAvatar,
}: {
  bubble: Bubble; color: string; name: string; avatarUrl?: string
  pal: typeof PALETTES.light; showAvatar: boolean
}) {
  const isBot = bubble.from === 'bot'
  return (
    <div
      className={`flex items-end gap-2 animate-in fade-in slide-in-from-bottom-2 duration-300 ${
        isBot ? 'justify-start' : 'justify-end'
      }`}
    >
      {isBot && (
        <div className="w-7 flex-shrink-0">
          {showAvatar && <Avatar name={name} url={avatarUrl} color={color} />}
        </div>
      )}
      {bubble.image ? (
        <img src={bubble.image} alt="" className="max-w-[80%] rounded-[18px] shadow-sm object-cover" />
      ) : (
        <div
          className={`max-w-[80%] px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
            bubble.bold ? 'font-semibold' : ''
          } ${isBot ? 'rounded-[18px] rounded-bl-[5px]' : 'text-white rounded-[18px] rounded-br-[5px]'}`}
          style={isBot ? { background: pal.botBubble, color: pal.botText } : { background: color }}
        >
          {bubble.text}
        </div>
      )}
    </div>
  )
}

// ── "digitando…" ──────────────────────────────────────────────────────────────
function TypingRow({ name, avatarUrl, color, pal }: { name: string; avatarUrl?: string; color: string; pal: typeof PALETTES.light }) {
  return (
    <div className="flex items-end gap-2 justify-start animate-in fade-in duration-200">
      <div className="w-7 flex-shrink-0">
        <Avatar name={name} url={avatarUrl} color={color} />
      </div>
      <div className="rounded-[18px] rounded-bl-[5px] px-4 py-3 flex items-center gap-1" style={{ background: pal.botBubble }}>
        <Dot delay="0ms" color={pal.botDot} />
        <Dot delay="150ms" color={pal.botDot} />
        <Dot delay="300ms" color={pal.botDot} />
      </div>
    </div>
  )
}

function Dot({ delay, color }: { delay: string; color: string }) {
  return (
    <span
      className="w-2 h-2 rounded-full animate-bounce"
      style={{ animationDelay: delay, animationDuration: '1s', background: color }}
    />
  )
}

// ── Avatar pequeno (foto ou inicial) ──────────────────────────────────────────
function Avatar({ name, url, color }: { name: string; url?: string; color: string }) {
  if (url) {
    return <img src={url} alt={name} className="w-7 h-7 rounded-full object-cover" />
  }
  const initial = name.trim().charAt(0).toUpperCase() || 'A'
  return (
    <span
      className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[12px] font-semibold"
      style={{ background: color }}
    >
      {initial}
    </span>
  )
}
