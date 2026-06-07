// ============================================================================
// FunnelSelect — dropdown para escolher o funil de origem em um formulário.
// ============================================================================
// Lista os funis ativos + o funil atual (mesmo se inativo, para não perder a
// seleção ao editar). Inclui um atalho opcional para abrir o gerenciador.
// ============================================================================

import { useFunnels } from '../../hooks/useFunnels'

interface FunnelSelectProps {
  value?: string | null
  onChange: (funnelId: string | undefined) => void
  /** Classe do <select> para casar com o estilo do formulário hospedeiro. */
  className?: string
  /** Se informado, mostra um botão "Gerenciar" ao lado do label. */
  onManage?: () => void
}

export function FunnelSelect({ value, onChange, className = '', onManage }: FunnelSelectProps) {
  const { activeFunnels, byId, isLoading } = useFunnels()

  // Se o valor atual aponta para um funil inativo, ainda precisamos exibi-lo.
  const current = value ? byId.get(value) : undefined
  const options = [...activeFunnels]
  if (current && !current.isActive) options.push(current)

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="block text-[12.5px] font-medium text-[#414749]">
          Funil de origem
        </label>
        {onManage && (
          <button
            type="button"
            onClick={onManage}
            className="text-[11.5px] font-semibold text-[#22C55E] hover:text-[#16A34A] transition-colors"
          >
            + Gerenciar funis
          </button>
        )}
      </div>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value || undefined)}
        disabled={isLoading}
        className={className}
      >
        <option value="">
          {isLoading ? 'Carregando...' : 'Não informado'}
        </option>
        {options.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
            {!f.isActive ? ' (inativo)' : ''}
          </option>
        ))}
      </select>
      {!isLoading && activeFunnels.length === 0 && (
        <p className="text-[11px] text-[#6B7A7D] mt-1">
          Nenhum funil cadastrado ainda.
          {onManage ? ' Clique em "Gerenciar funis" para criar.' : ''}
        </p>
      )}
    </div>
  )
}
