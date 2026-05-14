import { useState } from 'react'
import { X, RefreshCw, Copy, Check, KeyRound } from 'lucide-react'
import { adminService, generateStrongPassword } from '../../lib/admin-service'

interface ResetPasswordModalProps {
  open: boolean
  userId: string
  userName: string
  onClose: () => void
  onSuccess?: () => void
}

export default function ResetPasswordModal({
  open,
  userId,
  userName,
  onClose,
  onSuccess,
}: ResetPasswordModalProps) {
  const [password, setPassword] = useState(generateStrongPassword())
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const handleSubmit = async () => {
    if (password.length < 8) {
      setError('A senha precisa de no mínimo 8 caracteres.')
      return
    }
    setLoading(true)
    setError('')
    try {
      await adminService.resetPassword(userId, password)
      setSuccess(true)
      onSuccess?.()
    } catch (e) {
      const err = e as Error
      setError(err.message || 'Erro ao alterar senha.')
    } finally {
      setLoading(false)
    }
  }

  const copy = async () => {
    await navigator.clipboard.writeText(password)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const reset = () => {
    setSuccess(false)
    setPassword(generateStrongPassword())
    setError('')
    onClose()
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-[480px] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E0F7FB]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#E0F7FB] flex items-center justify-center">
              <KeyRound className="w-4 h-4 text-[#1AB4D7]" strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-[15px] font-bold text-[#414749]">Resetar Senha</h3>
              <p className="text-[12px] text-[#6B7A7D]">{userName}</p>
            </div>
          </div>
          <button
            onClick={reset}
            className="p-1 text-[#6B7A7D] hover:text-[#414749] rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-5">
          {!success ? (
            <>
              <label className="text-[13px] font-medium text-[#414749] block mb-2">
                Nova senha
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-[12px] border-[1.5px] border-[#E0F7FB] bg-white text-[14px] text-[#414749] font-mono outline-none focus:border-[#1AB4D7] focus:ring-[3px] focus:ring-[#1AB4D7]/[0.12]"
                />
                <button
                  onClick={() => setPassword(generateStrongPassword())}
                  className="px-3 rounded-[12px] border-[1.5px] border-[#E0F7FB] text-[#1AB4D7] hover:bg-[#F0F8FA] transition-colors"
                  title="Gerar senha forte"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11.5px] text-[#6B7A7D] mt-2">
                Mínimo 8 caracteres. Recomendado: deixar gerador automático.
              </p>

              {error && (
                <div className="mt-3 p-2.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[10px] text-[12.5px] text-[#B91C1C]">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 mt-5">
                <button
                  onClick={reset}
                  disabled={loading}
                  className="px-4 py-2 rounded-[12px] text-[13.5px] font-medium text-[#414749] hover:bg-[#F0F8FA] transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="px-4 py-2 rounded-[12px] text-[13.5px] font-semibold text-white bg-[#1AB4D7] hover:bg-[#1399BB] transition-colors disabled:opacity-60"
                >
                  {loading ? 'Salvando…' : 'Salvar Nova Senha'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="p-3 bg-[#DCFCE7] border-l-[3px] border-[#22C55E] rounded-[10px] mb-4">
                <p className="text-[13px] font-semibold text-[#15803D]">
                  Senha alterada com sucesso!
                </p>
                <p className="text-[12px] text-[#15803D]/85 mt-0.5">
                  Comunique a nova senha ao usuário pelo canal apropriado.
                </p>
              </div>

              <div className="flex items-center gap-2 px-3.5 py-3 rounded-[12px] bg-[#F0F8FA] border border-[#E0F7FB]">
                <code className="flex-1 text-[14px] font-mono text-[#414749] break-all">
                  {password}
                </code>
                <button
                  onClick={copy}
                  className="p-2 rounded-[10px] text-[#1AB4D7] hover:bg-white transition-colors"
                  title="Copiar"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>

              <div className="flex justify-end mt-5">
                <button
                  onClick={reset}
                  className="px-4 py-2 rounded-[12px] text-[13.5px] font-semibold text-white bg-[#1AB4D7] hover:bg-[#1399BB] transition-colors"
                >
                  Fechar
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
