import { Check } from 'lucide-react'
import type { FormQuestion } from '../../lib/types'

export type AnswerValue = string | string[]

// Campo de entrada de cada tipo de pergunta. Compartilhado entre o renderer em
// cartão (Typeform) e o renderer em chat — a aparência da casca muda, o input não.
export function QuestionField({
  question,
  value,
  onChange,
  color,
  autoFocus = false,
}: {
  question: FormQuestion
  value: AnswerValue | undefined
  onChange: (v: AnswerValue) => void
  color: string
  autoFocus?: boolean
}) {
  const inputClass =
    'w-full px-4 py-3 rounded-[14px] border border-[#DCE7E2] bg-white text-[#414749] outline-none focus:border-[#22C55E] focus:ring-2 focus:ring-[#22C55E]/20 transition'

  switch (question.type) {
    case 'long_text':
      return (
        <textarea
          rows={4}
          autoFocus={autoFocus}
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Digite sua resposta…"
          className={inputClass}
        />
      )
    case 'number':
    case 'date':
    case 'email':
    case 'phone':
    case 'short_text': {
      const htmlType =
        question.type === 'number'
          ? 'number'
          : question.type === 'date'
            ? 'date'
            : question.type === 'email'
              ? 'email'
              : question.type === 'phone'
                ? 'tel'
                : 'text'
      return (
        <input
          type={htmlType}
          autoFocus={autoFocus}
          value={(value as string) || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Digite sua resposta…"
          className={inputClass}
        />
      )
    }
    case 'single_choice':
      return (
        <div className="space-y-2">
          {(question.options || []).map((opt) => {
            const selected = value === opt
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onChange(opt)}
                // `bg-white` (classe) adapta ao tema escuro junto com o texto;
                // selecionado usa tinta translúcida da cor da marca, que deixa o
                // tema transparecer — legível em qualquer cor/tema.
                className={`w-full text-left px-4 py-3 rounded-[14px] border transition flex items-center gap-3 ${selected ? '' : 'bg-white'}`}
                style={{
                  borderColor: selected ? color : '#DCE7E2',
                  ...(selected ? { background: `${color}1F` } : {}),
                }}
              >
                <span
                  className="w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0"
                  style={{ borderColor: selected ? color : '#B7C4C0' }}
                >
                  {selected && <span className="w-2 h-2 rounded-full" style={{ background: color }} />}
                </span>
                <span className="text-[#414749]">{opt}</span>
              </button>
            )
          })}
        </div>
      )
    case 'multi_choice': {
      const arr = Array.isArray(value) ? value : []
      const toggle = (opt: string) =>
        onChange(arr.includes(opt) ? arr.filter((o) => o !== opt) : [...arr, opt])
      return (
        <div className="space-y-2">
          {(question.options || []).map((opt) => {
            const selected = arr.includes(opt)
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggle(opt)}
                // `bg-white` (classe) adapta ao tema escuro junto com o texto;
                // selecionado usa tinta translúcida da cor da marca, que deixa o
                // tema transparecer — legível em qualquer cor/tema.
                className={`w-full text-left px-4 py-3 rounded-[14px] border transition flex items-center gap-3 ${selected ? '' : 'bg-white'}`}
                style={{
                  borderColor: selected ? color : '#DCE7E2',
                  ...(selected ? { background: `${color}1F` } : {}),
                }}
              >
                <span
                  className="w-4 h-4 rounded-[5px] border flex items-center justify-center flex-shrink-0"
                  style={{
                    borderColor: selected ? color : '#B7C4C0',
                    background: selected ? color : 'transparent',
                  }}
                >
                  {selected && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                </span>
                <span className="text-[#414749]">{opt}</span>
              </button>
            )
          })}
        </div>
      )
    }
    default:
      return null
  }
}
