// ============================================================================
// PreparePanelModal — escolhe quais dados exportar para o Painel Completo
// ============================================================================
// Usado em 2 lugares:
//  1. No drawer da lista de pacientes, antes de abrir o painel pela 1ª vez
//  2. Dentro do painel, pelo botão "Editar exportação" no header
// ============================================================================

import { useState } from 'react'
import {
  X, Check, UserSearch, Brain, ClipboardList, Activity, DollarSign,
  Eye, ArrowRight,
} from 'lucide-react'
import { ModalPortal } from '../shared/ModalPortal'

export type PanelSection =
  | 'mapeamento'
  | 'spin'
  | 'protocolo'
  | 'procedimentos'
  | 'financeiro'

const ALL_SECTIONS: PanelSection[] = ['mapeamento', 'spin', 'protocolo', 'procedimentos', 'financeiro']

const SECTION_META: Record<PanelSection, { label: string; description: string; icon: React.ComponentType<any>; color: string }> = {
  mapeamento: {
    label: 'Mapeamento de Perfil (DISC)',
    description: 'Relatórios de perfil comportamental vinculados ao paciente',
    icon: UserSearch,
    color: '#8B5CF6',
  },
  spin: {
    label: 'Briefings SPIN',
    description: 'Briefings de consulta gerados nas análises',
    icon: Brain,
    color: '#22C55E',
  },
  protocolo: {
    label: 'Planos de Acompanhamento',
    description: 'Planos de acompanhamento ativos/concluídos',
    icon: ClipboardList,
    color: '#F59E0B',
  },
  procedimentos: {
    label: 'Histórico de Procedimentos',
    description: 'Timeline de consultas e procedimentos realizados',
    icon: Activity,
    color: '#22C55E',
  },
  financeiro: {
    label: 'Movimentações Financeiras',
    description: 'Pagamentos, recebimentos e LTV do paciente',
    icon: DollarSign,
    color: '#10B981',
  },
}

// Helpers de codificação/decodificação da query string
export function encodeSections(sections: PanelSection[]): string {
  if (sections.length === ALL_SECTIONS.length) return 'all'
  return sections.join(',')
}

export function decodeSections(param: string | null): PanelSection[] {
  if (!param || param === 'all') return [...ALL_SECTIONS]
  return param
    .split(',')
    .filter((s): s is PanelSection => (ALL_SECTIONS as string[]).includes(s))
}

export const ALL_PANEL_SECTIONS = ALL_SECTIONS

// ============================================================================
// Modal principal
// ============================================================================
export function PreparePanelModal({
  patientName,
  initialSections,
  counts,
  onClose,
  onConfirm,
  mode = 'open',
  hiddenSections = [],
}: {
  patientName: string
  initialSections?: PanelSection[]
  counts: Partial<Record<PanelSection, number>>
  onClose: () => void
  onConfirm: (sections: PanelSection[]) => void
  mode?: 'open' | 'edit'  // 'open' = abrindo painel pela 1ª vez; 'edit' = ajustando
  hiddenSections?: PanelSection[]  // seções ocultas pelo plano (ex.: 'spin' no Start)
}) {
  // Seções disponíveis para este usuário/plano
  const sections = ALL_SECTIONS.filter(s => !hiddenSections.includes(s))

  const [selected, setSelected] = useState<Set<PanelSection>>(
    new Set(initialSections || sections)
  )

  const toggle = (section: PanelSection) => {
    setSelected(prev => {
      const next = new Set(prev)
      if (next.has(section)) next.delete(section)
      else next.add(section)
      return next
    })
  }

  const selectAll = () => setSelected(new Set(sections))
  const selectNone = () => setSelected(new Set())

  const handleConfirm = () => onConfirm(Array.from(selected))

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog">
      <div className="absolute inset-0 bg-[#414749]/40 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[88vh] glass glass--strong flex flex-col">
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-white/30">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold text-[#414749]">
                {mode === 'open' ? 'Preparar Painel' : 'Editar exportação'}
              </h2>
              <p className="text-[12px] text-[#6B7A7D] mt-0.5">
                {mode === 'open'
                  ? `Escolha quais dados serão exportados para o painel de ${patientName.split(' ')[0]}`
                  : `Ajuste o que está visível no painel de ${patientName.split(' ')[0]}`}
              </p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-white/60 rounded-[10px]">
              <X className="w-4 h-4 text-[#6B7A7D]" />
            </button>
          </div>

          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={selectAll}
              className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#22C55E] hover:text-[#16A34A] px-2 py-1 hover:bg-white/60 rounded-[8px] transition-colors"
            >
              Selecionar tudo
            </button>
            <span className="text-[#6B7A7D]">·</span>
            <button
              onClick={selectNone}
              className="text-[11px] font-mono uppercase tracking-wider font-semibold text-[#6B7A7D] hover:text-[#414749] px-2 py-1 hover:bg-white/60 rounded-[8px] transition-colors"
            >
              Limpar
            </button>
          </div>
        </div>

        {/* Lista de seções */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
          {sections.map(section => {
            const meta = SECTION_META[section]
            const Icon = meta.icon
            const count = counts[section] ?? 0
            const isSelected = selected.has(section)
            const isEmpty = count === 0

            return (
              <button
                key={section}
                type="button"
                onClick={() => toggle(section)}
                className={`w-full text-left glass p-3.5 flex items-start gap-3 transition-all ${
                  isSelected ? 'ring-2' : 'hover:bg-white/70'
                } ${isEmpty ? 'opacity-70' : ''}`}
                style={isSelected ? { boxShadow: `0 0 0 2px ${meta.color}` } : undefined}
              >
                <div
                  className={`w-5 h-5 rounded-[6px] flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                    isSelected ? 'text-white' : 'bg-white/60 border border-[#6B7A7D]/30'
                  }`}
                  style={isSelected ? { background: meta.color } : undefined}
                >
                  {isSelected && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </div>
                <div
                  className="w-9 h-9 rounded-[10px] flex items-center justify-center flex-shrink-0"
                  style={{ background: `${meta.color}1A`, color: meta.color }}
                >
                  <Icon className="w-4.5 h-4.5" strokeWidth={1.75} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-[13.5px] font-semibold text-[#414749]">{meta.label}</p>
                    <span
                      className="text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded-full"
                      style={{ color: isEmpty ? '#6B7A7D' : meta.color, background: isEmpty ? 'rgba(107,122,125,0.12)' : `${meta.color}1A` }}
                    >
                      {count} {isEmpty ? 'vazio' : count === 1 ? 'item' : 'itens'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#6B7A7D] mt-0.5 leading-snug">{meta.description}</p>
                </div>
              </button>
            )
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/30 flex items-center justify-between gap-3">
          <span className="text-[12px] text-[#6B7A7D]">
            <Eye className="w-3.5 h-3.5 inline mr-1" />
            {selected.size === 0
              ? 'Painel sem seções (vai mostrar só visão geral)'
              : `${selected.size} de ${sections.length} seções no painel`}
          </span>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-[12px] text-[13px] font-semibold text-[#6B7A7D] hover:bg-white/60 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              className="px-4 py-2 rounded-[12px] text-[13px] font-semibold text-white bg-gradient-to-br from-[#22C55E] to-[#16A34A] shadow-md hover:shadow-lg transition-shadow flex items-center gap-2"
            >
              {mode === 'open' ? <>Abrir painel <ArrowRight className="w-3.5 h-3.5" /></> : 'Aplicar'}
            </button>
          </div>
        </div>
      </div>
      </div>
    </ModalPortal>
  )
}
