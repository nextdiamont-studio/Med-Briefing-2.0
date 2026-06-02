import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, RefreshCw, Check, Copy, AlertCircle, UserPlus } from 'lucide-react'
import { adminService, generateStrongPassword } from '../../lib/admin-service'
import type { UserPlan } from '../../lib/types'

export default function AdminCreateUserPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [clinicName, setClinicName] = useState('')
  const [phone, setPhone] = useState('')
  const [plan, setPlan] = useState<UserPlan>('full')
  const [password, setPassword] = useState(generateStrongPassword())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<null | { userId: string; password: string }>(null)
  const [copied, setCopied] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await adminService.createUser({
        email,
        password,
        full_name: fullName,
        specialty,
        clinic_name: clinicName || null,
        phone: phone || null,
        plan,
      })
      setCreated({ userId: res.user_id, password })
    } catch (e) {
      setError((e as Error).message || 'Erro ao criar usuário.')
    } finally {
      setLoading(false)
    }
  }

  const copyCredentials = async () => {
    const text = `E-mail: ${email}\nSenha: ${created?.password ?? ''}`
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="max-w-[640px] mx-auto">
      <button
        onClick={() => navigate('/admin/usuarios')}
        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#6B7A7D] hover:text-[#414749] mb-3 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Voltar para Usuários
      </button>

      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-full bg-[#DCFCE7] flex items-center justify-center">
          <UserPlus className="w-5 h-5 text-[#22C55E]" strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-[20px] font-bold text-[#414749]">Cadastrar Novo Médico</h1>
          <p className="text-[13px] text-[#6B7A7D] mt-0.5">
            Crie a conta e defina a senha inicial.
          </p>
        </div>
      </div>

      {created ? (
        <div className="bg-white rounded-[18px] border border-[#DCFCE7] p-6">
          <div className="p-3 bg-[#DCFCE7] border-l-[3px] border-[#22C55E] rounded-[10px] mb-4">
            <p className="text-[13.5px] font-semibold text-[#15803D]">
              Conta criada com sucesso!
            </p>
            <p className="text-[12.5px] text-[#15803D]/85 mt-0.5">
              Comunique as credenciais ao médico pelo canal apropriado.
            </p>
          </div>

          <div className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">
            Credenciais
          </div>
          <div className="p-3.5 rounded-[12px] bg-[#F0FDF4] border border-[#DCFCE7] mb-4">
            <div className="text-[12.5px] text-[#6B7A7D] mb-1">E-mail</div>
            <div className="text-[14px] font-mono text-[#414749] mb-3 break-all">{email}</div>
            <div className="text-[12.5px] text-[#6B7A7D] mb-1">Senha temporária</div>
            <div className="text-[14px] font-mono text-[#414749] break-all">{created.password}</div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={copyCredentials}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] border-[1.5px] border-[#22C55E] text-[#22C55E] text-[13.5px] font-semibold hover:bg-[#F0FDF4] transition-colors"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado!' : 'Copiar credenciais'}
            </button>
            <button
              onClick={() => navigate(`/admin/usuarios/${created.userId}`)}
              className="flex-1 px-4 py-2.5 rounded-[12px] bg-[#22C55E] text-white text-[13.5px] font-semibold hover:bg-[#1399BB] transition-colors"
            >
              Ver perfil →
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-[18px] border border-[#DCFCE7] p-6 space-y-5"
        >
          <Section title="Dados pessoais">
            <Field label="Nome completo *">
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputClass}
                placeholder="Dr. Ana Silva"
              />
            </Field>
            <Field label="E-mail *">
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
                placeholder="medico@clinica.com"
              />
            </Field>
            <Field label="Especialidade *">
              <input
                required
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className={inputClass}
                placeholder="Dermatologia"
              />
            </Field>
            <Field label="Clínica (opcional)">
              <input
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className={inputClass}
                placeholder="Clínica Vida"
              />
            </Field>
            <Field label="Telefone (opcional)">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={inputClass}
                placeholder="(11) 99999-9999"
              />
            </Field>
          </Section>

          <Section title="Acesso">
            <Field label="Plano de acesso *">
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as UserPlan)}
                className={inputClass}
              >
                <option value="full">Med Briefing Completo</option>
                <option value="start">Med Briefing Start</option>
              </select>
              <p className="text-[11.5px] text-[#6B7A7D] mt-1.5">
                Start: gestão + mapeamento de perfil. Completo: todos os recursos.
              </p>
            </Field>
            <Field label="Senha temporária *">
              <div className="flex gap-2">
                <input
                  required
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
                <button
                  type="button"
                  onClick={() => setPassword(generateStrongPassword())}
                  className="px-3 rounded-[12px] border-[1.5px] border-[#DCFCE7] text-[#22C55E] hover:bg-[#F0FDF4] transition-colors"
                  title="Gerar senha forte"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11.5px] text-[#6B7A7D] mt-1.5">
                Mínimo 8 caracteres. Recomendamos manter o gerador automático.
              </p>
            </Field>
          </Section>

          {error && (
            <div className="p-3 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[10px] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" />
              <p className="text-[13px] text-[#B91C1C]">{error}</p>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => navigate('/admin/usuarios')}
              className="px-4 py-2.5 rounded-[12px] text-[13.5px] font-medium text-[#414749] hover:bg-[#F0FDF4] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 rounded-[12px] bg-[#22C55E] text-white text-[13.5px] font-semibold hover:bg-[#1399BB] transition-colors disabled:opacity-60"
            >
              {loading ? 'Criando…' : 'Criar Conta →'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

const inputClass =
  'flex-1 w-full px-3.5 py-2.5 rounded-[12px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-3 font-semibold">
        {title}
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-[13px] font-medium text-[#414749] block mb-1.5">{label}</label>
      {children}
    </div>
  )
}
