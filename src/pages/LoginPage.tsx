import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { Mail, Lock, AlertCircle, LogIn, Loader2 } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const { signIn } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      await signIn(email, password)
      navigate('/')
    } catch (err: any) {
      setError(err.message || 'Erro ao processar sua solicitação')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F0FDF4] flex items-center justify-center p-5">
      <div className="bg-white rounded-[24px] shadow-xl p-6 sm:p-10 w-full max-w-[460px]">
        {/* Logo */}
        <div className="text-center mb-7">
          <img
            src="/logo-completo.png"
            alt="Med Briefing"
            className="w-[260px] max-w-full h-auto mx-auto mb-3 block object-contain"
          />
          <p className="text-[14px] text-[#6B7A7D]">
            Inteligência em consultas médicas
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
            <p className="text-[13.5px] text-[#DC2626]">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1.5">
            <label className="text-[14px] font-medium text-[#414749]">
              E-mail
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" strokeWidth={1.75} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-3.5 py-3 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[15px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]"
                placeholder="seu@email.com"
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-[14px] font-medium text-[#414749]">
              Senha
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" strokeWidth={1.75} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-3.5 py-3 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[15px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]"
                placeholder="••••••••"
                required
                minLength={6}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="mt-2 w-full inline-flex items-center justify-center gap-2 bg-[#22C55E] hover:bg-[#16A34A] text-white font-semibold text-[14.5px] py-3 px-4 rounded-[14px] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" strokeWidth={2} />
                Processando...
              </>
            ) : (
              <>
                <LogIn className="w-[18px] h-[18px]" strokeWidth={2} />
                Entrar na plataforma
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}
