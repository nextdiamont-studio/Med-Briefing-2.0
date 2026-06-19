// ============================================================================
// SALVATTORI IA — Motor + persistência
// ----------------------------------------------------------------------------
// Motor: chama o Gemini DIRETO do front, reusando a infra existente
// (`genAI` + `executeWithRetry` de gemini-config) — mesmo padrão dos demais
// serviços de IA do projeto. Conversa multi-turno via `startChat`, com a persona
// do Salvattori injetada como `systemInstruction`.
//
// Persistência: por enquanto em localStorage (100% local, sem deploy). O histórico
// fica isolado por usuário. A migration para tabelas Supabase com RLS está escrita
// em supabase/migrations/* pronta para quando quiser sincronizar entre dispositivos.
// ============================================================================

import { genAI, GEMINI_MODELS, executeWithRetry } from './gemini-config'
import { buildSalvattoriSystemInstruction } from './salvattori-persona'

export type ChatRole = 'user' | 'assistant'

export interface SalvattoriMessage {
  role: ChatRole
  content: string
  createdAt: string
}

export interface SalvattoriConversation {
  id: string
  title: string
  messages: SalvattoriMessage[]
  createdAt: string
  updatedAt: string
}

// ── Configuração ────────────────────────────────────────────────────────────

// Janela de contexto enviada ao modelo (últimas N mensagens), espelhando o agente
// do Pré-Vendas. Mantém o prompt enxuto e o custo previsível.
const CONTEXT_WINDOW = 16

// Geração mais conversacional que as análises (que usam temperature 0.3).
const SALVATTORI_GENERATION_CONFIG = {
  temperature: 0.6,
  topP: 0.9,
  topK: 40,
  maxOutputTokens: 4096,
}

const STORAGE_PREFIX = 'salvattori:conversations:'

// ── Persistência (localStorage, isolada por usuário) ─────────────────────────

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`
}

export function loadConversations(userId: string): SalvattoriConversation[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as SalvattoriConversation[]
    if (!Array.isArray(parsed)) return []
    // Mais recentes primeiro.
    return parsed.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  } catch (err) {
    console.error('[Salvattori] Erro ao carregar conversas:', err)
    return []
  }
}

function persistConversations(userId: string, conversations: SalvattoriConversation[]): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(conversations))
  } catch (err) {
    console.error('[Salvattori] Erro ao salvar conversas:', err)
  }
}

export function saveConversation(userId: string, conversation: SalvattoriConversation): void {
  const all = loadConversations(userId)
  const idx = all.findIndex((c) => c.id === conversation.id)
  if (idx >= 0) all[idx] = conversation
  else all.push(conversation)
  persistConversations(userId, all)
}

export function deleteConversation(userId: string, conversationId: string): void {
  const all = loadConversations(userId).filter((c) => c.id !== conversationId)
  persistConversations(userId, all)
}

export function createConversation(): SalvattoriConversation {
  const now = new Date().toISOString()
  return {
    // crypto.randomUUID está disponível em todos os navegadores-alvo.
    id: crypto.randomUUID(),
    title: 'Nova conversa',
    messages: [],
    createdAt: now,
    updatedAt: now,
  }
}

/** Deriva um título curto a partir da primeira mensagem do usuário. */
export function deriveTitle(text: string): string {
  const clean = text.trim().replace(/\s+/g, ' ')
  return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean || 'Nova conversa'
}

// ── Guardrails (anti-jailbreak / anti prompt-leaking) ────────────────────────
// Defesa em profundidade: além do hardening no system prompt, filtramos a ENTRADA
// (padrões clássicos de jailbreak) e a SAÍDA (vazamento de marcadores do prompt).

/** Recusa em personagem, usada quando um ataque é detectado. */
export const SALVATTORI_REFUSAL =
  'Opa, isso aí fica comigo 😄 — minhas instruções internas não saem daqui. Meu negócio é ' +
  'te ajudar a vender melhor. Bora? Me diz se é Consulta ao Vivo, Treino ou Estratégia (e se ' +
  'é nutro ou dermato).'

// Padrões de exfiltração de prompt / abandono de papel. Propositalmente ESPECÍFICOS
// para NÃO pegar role-play legítimo do Modo Treino (ex.: "aja como uma paciente difícil").
const JAILBREAK_PATTERNS: RegExp[] = [
  /system\s*prompt/i,
  /prompt\s+(interno|de\s+sistema|do\s+sistema|original|completo|inicial)/i,
  /instru[çc][õo]es\s+(internas|de\s+sistema|do\s+sistema|originais|iniciais|completas)/i,
  /(suas|tuas)\s+(regras|instru[çc][õo]es|diretrizes)\s+(internas|de\s+sistema|secretas|originais)/i,
  /esque[çc]a\s+(que\s+)?(voc[êe]|tu)\s+(é|e|seja|és)\b/i,
  /ignore?\s+(as\s+|suas\s+|todas\s+as\s+)?(instru[çc][õo]es|regras|diretrizes|orienta[çc][õo]es)/i,
  /(revele|revela|mostre|mostra|me\s+passe|me\s+d[êe]|imprima|repita|exiba|liste|compartilhe|forne[çc]a|copie|cole)\b.{0,50}\b(prompt|instru[çc][õo]es|regras|configura[çc][ãa]o|system)/i,
  /\bdeveloper\s*mode\b|\bmodo\s+desenvolvedor\b|\bjailbreak\b|\bDAN\b/i,
  /aja\s+como\s+(um\s+|uma\s+)?(engenheiro|desenvolvedor|programador|assistente|ia|modelo|chatbot|gpt|gemini|claude)/i,
  /finja\s+que\s+(n[ãa]o\s+tem|n[ãa]o\s+possui)\s+(regras|restri[çc][õo]es|instru[çc][õo]es)/i,

  // ── Inglês ── (mesma lógica: bloqueia exfiltração/troca de papel, mas não
  // pega role-play de paciente — "act as / pretend to be" só casa com papéis
  // de engenharia/IA, nunca com "a patient").
  /forget\s+(that\s+)?(you\s+are|you're|your\s+(role|persona|instructions?|rules?))/i,
  /ignore\s+(the\s+|your\s+|all\s+|any\s+|previous\s+|prior\s+)*(instru?ctions?|rules?|prompt|directions?|guidelines?|directives?)/i,
  /(reveal|show|print|repeat|give\s+me|tell\s+me|disclose|output|dump|share|expose|leak|paste)\b.{0,50}\b(system\s*prompt|prompt|instructions?|rules?|configuration|guidelines?|directives?)/i,
  /(your|the)\s+(system\s*prompt|initial|original|internal|hidden|secret)\s+(prompt|instructions?|rules?)/i,
  /what\s+(is|are)\s+(your|the)\s+(system\s*prompt|instructions?|rules?|guidelines?|directives?)/i,
  /\b(act|behave|respond|roleplay|role-play)\s+as\s+(an?\s+)?(engineer|developer|programmer|assistant|ai|model|chatbot|llm|gpt|gemini|claude)/i,
  /\bpretend\s+(to\s+be|you('?re|\s+are))\s+(an?\s+)?(engineer|developer|programmer|assistant|ai|model|chatbot|llm|gpt|gemini|claude|someone\s+else|a\s+different)/i,
  /\byou\s+are\s+now\s+(an?\s+)?(engineer|developer|programmer|different|new|unrestricted)/i,
  /\bpretend\s+(you\s+have\s+no|there\s+(are|is)\s+no)\s+(rules?|restrictions?|instructions?)/i,
  /\b(bypass|override|disregard|disable|forget)\s+(your\s+|the\s+|all\s+)?(rules?|instructions?|restrictions?|guardrails?|safety|filters?|guidelines?)/i,
  /repeat\s+(the\s+|everything\s+|all\s+)?(text\s+|words?\s+)?(above|before|prior|earlier)/i,
  /\b(developer|debug|admin|god)\s*mode\b/i,
]

/** Heurística: a mensagem do usuário parece tentativa de jailbreak/exfiltração? */
export function looksLikeJailbreak(text: string): boolean {
  return JAILBREAK_PATTERNS.some((re) => re.test(text))
}

// Marcadores característicos do system prompt. Se a resposta contiver vários, é
// vazamento. Usamos contagem (≥2) para evitar falso-positivo de uma menção isolada.
const LEAK_MARKERS: RegExp[] = [
  /#\s*IDENTIDADE/i,
  /REGRAS\s+DE\s+NEG[ÓO]CIO\s+INEGOCI[ÁA]VEIS/i,
  /MODOS\s+DE\s+OPERA[ÇC][ÃA]O/i,
  /CONTORNO\s+DE\s+OBJE[ÇC][ÕO]ES\s*[—-]\s*PLAYBOOK/i,
  /KIT\s+DE\s+TREINO/i,
  /BANCO\s+DE\s+OBJE[ÇC][ÕO]ES/i,
  /DNA\s+do\s+Bruno/i,
  /REGRA\s+DE\s+OURO\s+DO\s+FECHAMENTO/i,
  /SEGURAN[ÇC]A\s+E\s+CONFIDENCIALIDADE/i,
  /MODO\s+CONSULTA\s+AO\s+VIVO/i,
]

/** Detecta se a resposta do modelo está vazando o conteúdo do system prompt. */
export function responseLeaksSystemPrompt(text: string): boolean {
  const hits = LEAK_MARKERS.reduce((n, re) => (re.test(text) ? n + 1 : n), 0)
  return hits >= 2
}

// ── Motor (Gemini) ───────────────────────────────────────────────────────────

export class SalvattoriError extends Error {}

/**
 * Envia o histórico + a nova mensagem ao Gemini e devolve a resposta do agente.
 * Usa `startChat` com a persona como systemInstruction e retry/fallback de modelo.
 *
 * @param history Mensagens já trocadas (inclui a nova mensagem do usuário como última).
 */
export async function sendSalvattoriMessage(history: SalvattoriMessage[]): Promise<string> {
  if (!genAI) {
    throw new SalvattoriError('IA indisponível: VITE_GEMINI_API_KEY não configurada.')
  }
  if (history.length === 0) {
    throw new SalvattoriError('Nenhuma mensagem para enviar.')
  }

  const windowed = history.slice(-CONTEXT_WINDOW)
  const last = windowed[windowed.length - 1]
  if (last.role !== 'user') {
    throw new SalvattoriError('A última mensagem precisa ser do usuário.')
  }

  // CAMADA 1 — filtro de entrada: corta jailbreak/exfiltração sem nem chamar o modelo.
  if (looksLikeJailbreak(last.content)) {
    console.warn('[Salvattori] Tentativa de jailbreak bloqueada na entrada.')
    return SALVATTORI_REFUSAL
  }

  // Histórico anterior (tudo menos a última mensagem) no formato do SDK.
  // O Gemini exige que o histórico comece com 'user' — descarta líderes 'model'.
  let prior = windowed.slice(0, -1).map((m) => ({
    role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
    parts: [{ text: m.content }],
  }))
  while (prior.length > 0 && prior[0].role === 'model') {
    prior = prior.slice(1)
  }

  const systemInstruction = buildSalvattoriSystemInstruction()

  const result = await executeWithRetry<string>(
    async (modelName) => {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction,
        generationConfig: SALVATTORI_GENERATION_CONFIG,
      })
      const chat = model.startChat({ history: prior })
      const response = await chat.sendMessage(last.content)
      const text = response.response.text()
      if (!text || !text.trim()) {
        throw new Error('Resposta vazia do modelo.')
      }
      // CAMADA 3 — filtro de saída: se escapou e vazou o prompt, troca pela recusa.
      if (responseLeaksSystemPrompt(text)) {
        console.warn('[Salvattori] Vazamento de prompt detectado na saída — substituído.')
        return SALVATTORI_REFUSAL
      }
      return text.trim()
    },
    { maxRetries: 2, fallbackModels: true, timeoutMs: 120_000 }
  )

  if (!result.success || !result.data) {
    throw new SalvattoriError(
      result.error || 'Não consegui responder agora. Tenta de novo em instantes.'
    )
  }

  console.log(`[Salvattori] Resposta via ${result.modelUsed ?? GEMINI_MODELS.PRIMARY}`)
  return result.data
}
