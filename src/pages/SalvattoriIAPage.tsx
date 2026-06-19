import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Sparkles,
  Send,
  ChevronDown,
  Plus,
  Trash2,
  MessageSquare,
} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import {
  type SalvattoriConversation,
  type SalvattoriMessage,
  loadConversations,
  saveConversation,
  deleteConversation,
  createConversation,
  deriveTitle,
  sendSalvattoriMessage,
  SalvattoriError,
} from '../lib/salvattori-service'
import { SALVATTORI_SUGGESTIONS } from '../lib/salvattori-persona'

/**
 * Salvattori IA — chat copiloto de vendas consultivas (Gemini + persona).
 * Layout enxuto, sem coluna lateral: histórico em dropdown no topo (estilo
 * ChatGPT). Conversas persistem em localStorage, isoladas por usuário.
 */

// ── Render leve de markdown (negrito, listas, quebras) ────────────────────────
// O projeto não tem lib de markdown; este formatador cobre o que o agente usa.
function renderRich(text: string): React.ReactNode {
  const lines = text.split('\n')
  return lines.map((line, i) => {
    const isBullet = /^\s*[-•]\s+/.test(line)
    const content = isBullet ? line.replace(/^\s*[-•]\s+/, '') : line
    return (
      <div key={i} className={isBullet ? 'flex gap-2 pl-1' : undefined}>
        {isBullet && <span className="text-[#22C55E] mt-[2px]">•</span>}
        <span>{renderInline(content)}</span>
      </div>
    )
  })
}

function renderInline(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, i) => {
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      )
    }
    return <span key={i}>{part}</span>
  })
}

export default function SalvattoriIAPage() {
  const { effectiveUserId } = useAuth()
  const [conversations, setConversations] = useState<SalvattoriConversation[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [histOpen, setHistOpen] = useState(false)

  const endRef = useRef<HTMLDivElement>(null)
  const histRef = useRef<HTMLDivElement>(null)

  const active = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  )
  const messages = active?.messages ?? []

  // Carrega o histórico do usuário ao montar.
  useEffect(() => {
    if (!effectiveUserId) return
    setConversations(loadConversations(effectiveUserId))
  }, [effectiveUserId])

  // Auto-scroll ao chegar mensagem nova.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, loading])

  // Fecha o dropdown de histórico ao clicar fora.
  useEffect(() => {
    if (!histOpen) return
    const handler = (e: MouseEvent) => {
      if (histRef.current && !histRef.current.contains(e.target as Node)) {
        setHistOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [histOpen])

  function novoChat() {
    setActiveId(null)
    setError('')
    setHistOpen(false)
  }

  function abrirConversa(id: string) {
    setActiveId(id)
    setError('')
    setHistOpen(false)
  }

  function excluirConversa(id: string) {
    if (!effectiveUserId) return
    if (!confirm('Excluir esta conversa do histórico?')) return
    deleteConversation(effectiveUserId, id)
    const remaining = conversations.filter((c) => c.id !== id)
    setConversations(remaining)
    if (activeId === id) setActiveId(null)
  }

  // Atualiza estado + localStorage de uma só vez.
  function upsertConversation(conv: SalvattoriConversation) {
    if (!effectiveUserId) return
    saveConversation(effectiveUserId, conv)
    setConversations((prev) => {
      const idx = prev.findIndex((c) => c.id === conv.id)
      const next = idx >= 0 ? [...prev] : [conv, ...prev]
      if (idx >= 0) next[idx] = conv
      return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    })
  }

  async function enviar(texto?: string) {
    const conteudo = (texto ?? input).trim()
    if (!conteudo || loading || !effectiveUserId) return
    setInput('')
    setError('')

    // Garante a conversa (cria na primeira mensagem).
    const conv = active ?? createConversation()
    const now = new Date().toISOString()
    const isFirst = conv.messages.length === 0
    const withUser: SalvattoriConversation = {
      ...conv,
      title: isFirst ? deriveTitle(conteudo) : conv.title,
      messages: [...conv.messages, { role: 'user', content: conteudo, createdAt: now }],
      updatedAt: now,
    }
    upsertConversation(withUser)
    setActiveId(withUser.id)
    setLoading(true)

    try {
      const reply = await sendSalvattoriMessage(withUser.messages)
      upsertConversation({
        ...withUser,
        messages: [
          ...withUser.messages,
          { role: 'assistant', content: reply, createdAt: new Date().toISOString() },
        ],
        updatedAt: new Date().toISOString(),
      })
    } catch (e) {
      const msg =
        e instanceof SalvattoriError
          ? e.message
          : 'Algo deu errado ao falar com o Salvattore. Tenta de novo.'
      setError(msg)
      // Reverte a mensagem do usuário e devolve o texto ao input.
      upsertConversation({ ...withUser, messages: conv.messages })
      setInput(conteudo)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#22C55E] to-[#16A34A] flex items-center justify-center text-white flex-shrink-0 drop-shadow">
          <Sparkles className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-[#414749]">Salvattore IA</h2>
          <p className="text-sm text-[#6B7A7D]">
            Copiloto de vendas consultivas — treino, consulta ao vivo e estratégia
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-3">
        {/* Barra de histórico (em cima, sem coluna lateral) */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-sm font-semibold transition-colors"
            onClick={novoChat}
          >
            <Plus className="w-4 h-4" /> Novo chat
          </button>

          <div className="relative" ref={histRef}>
            <button
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCFCE7] hover:bg-[#F0FDF4] text-[#414749] text-sm font-medium transition-colors"
              onClick={() => setHistOpen((v) => !v)}
            >
              <MessageSquare className="w-4 h-4" /> Histórico ({conversations.length})
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {histOpen && (
              <div className="absolute left-0 z-30 mt-1 w-80 max-h-[50vh] overflow-y-auto rounded-2xl bg-white shadow-xl border border-[#DCFCE7] p-2 space-y-1">
                {conversations.length === 0 && (
                  <p className="text-xs text-[#9CA3AF] px-2 py-3">Suas conversas aparecem aqui.</p>
                )}
                {conversations.map((c) => (
                  <div
                    key={c.id}
                    className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 cursor-pointer text-sm ${
                      c.id === activeId
                        ? 'bg-[#DCFCE7] text-[#16A34A] font-medium'
                        : 'hover:bg-[#F0FDF4] text-[#414749]'
                    }`}
                    onClick={() => abrirConversa(c.id)}
                  >
                    <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 opacity-50" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate" title={c.title}>{c.title}</p>
                      <p className="text-[10px] text-[#9CA3AF]">
                        {new Date(c.updatedAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    <button
                      className="px-1 opacity-0 group-hover:opacity-100 text-[#EF4444]"
                      onClick={(e) => {
                        e.stopPropagation()
                        excluirConversa(c.id)
                      }}
                      title="Excluir conversa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {active && (
            <span className="text-xs text-[#9CA3AF] truncate max-w-[40%]">{active.title}</span>
          )}
        </div>

        {/* Card de mensagens */}
        <div className="bg-white border border-[#DCFCE7] rounded-2xl shadow-sm min-h-[48vh]">
          <div className="p-5 flex flex-col gap-4">
            {messages.length === 0 && !loading && (
              <div className="text-center py-8 space-y-4">
                <p className="text-[#6B7A7D]">
                  Conte o que o paciente disse, peça um treino ou me chame pra montar sua
                  estratégia. Eu sou o Salvattore — bora vender melhor?
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  {SALVATTORI_SUGGESTIONS.map((s) => (
                    <button
                      key={s.label}
                      className="px-4 py-2 rounded-xl border border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#F0FDF4] text-[13px] font-medium text-[#414749] transition-colors"
                      onClick={() => enviar(s.prompt)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex items-end gap-2 ${
                  m.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#22C55E] to-[#16A34A] flex items-center justify-center text-white flex-shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[90%] px-4 py-2.5 rounded-2xl text-[14px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#22C55E] text-white rounded-br-md'
                      : 'bg-[#F3F4F6] text-[#414749] rounded-bl-md'
                  }`}
                >
                  {m.role === 'assistant' ? (
                    <div className="space-y-1">{renderRich(m.content)}</div>
                  ) : (
                    <span className="whitespace-pre-wrap">{m.content}</span>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-end gap-2 justify-start">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#22C55E] to-[#16A34A] flex items-center justify-center text-white flex-shrink-0 animate-pulse">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div className="bg-[#F3F4F6] rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-2">
                  <span className="flex gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-bounce" />
                  </span>
                  <span className="text-xs text-[#6B7A7D]">pensando…</span>
                </div>
              </div>
            )}

            <div ref={endRef} />
          </div>
        </div>

        {error && (
          <div className="text-sm text-[#EF4444] bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
            {error}
          </div>
        )}

        {/* Input */}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            enviar()
          }}
        >
          <input
            className="flex-1 px-4 py-3 rounded-xl border border-[#DCFCE7] focus:outline-none focus:ring-2 focus:ring-[#22C55E]/40 focus:border-[#22C55E] text-[14px] text-[#414749] placeholder:text-[#9CA3AF] disabled:opacity-60"
            placeholder="Pergunte algo, conte o que o paciente disse, ou peça um treino…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
          />
          <button
            type="submit"
            className="flex-shrink-0 w-12 flex items-center justify-center rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            disabled={loading || !input.trim()}
          >
            <Send className="w-5 h-5" />
          </button>
        </form>
      </div>
    </div>
  )
}
