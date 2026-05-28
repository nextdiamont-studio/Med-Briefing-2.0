// Analysis Type Selection Modal - Pabau

import { Brain, TrendingUp, X, UserCheck } from 'lucide-react';

export type AnalysisTypeOption = 'briefing' | 'performance' | 'secretary';

interface AnalysisTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (type: AnalysisTypeOption) => void;
}

export function AnalysisTypeModal({ isOpen, onClose, onSelect }: AnalysisTypeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl max-w-2xl w-full">
        <div className="flex items-center justify-between p-6 border-b border-[#F0FDF4]">
          <div>
            <h2 className="text-[20px] font-bold text-[#414749]">Escolha o Tipo de Análise</h2>
            <p className="text-[13.5px] text-[#6B7A7D] mt-0.5">
              Selecione qual análise deseja realizar nesta transcrição
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <button
            onClick={() => onSelect('briefing')}
            className="bg-white border-[1.5px] border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#DCFCE7] rounded-[14px] p-5 transition-colors text-left"
          >
            <div className="w-9 h-9 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center mb-3">
              <Brain className="w-[18px] h-[18px] text-[#22C55E]" strokeWidth={1.75} />
            </div>
            <h3 className="text-[14px] font-semibold text-[#414749] mb-1">Briefing SPIN</h3>
            <p className="text-[12px] text-[#6B7A7D]">Análise comportamental e SPIN</p>
          </button>

          <button
            onClick={() => onSelect('performance')}
            className="bg-white border-[1.5px] border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#DCFCE7] rounded-[14px] p-5 transition-colors text-left"
          >
            <div className="w-9 h-9 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center mb-3">
              <TrendingUp className="w-[18px] h-[18px] text-[#22C55E]" strokeWidth={1.75} />
            </div>
            <h3 className="text-[14px] font-semibold text-[#414749] mb-1">Performance</h3>
            <p className="text-[12px] text-[#6B7A7D]">Análise de desempenho da consulta</p>
          </button>

          <button
            onClick={() => onSelect('secretary')}
            className="bg-white border-[1.5px] border-[#DCFCE7] hover:border-[#8B5CF6] hover:bg-[#EDE9FE] rounded-[14px] p-5 transition-colors text-left"
          >
            <div className="w-9 h-9 bg-[#EDE9FE] rounded-[4px] flex items-center justify-center mb-3">
              <UserCheck className="w-[18px] h-[18px] text-[#8B5CF6]" strokeWidth={1.75} />
            </div>
            <h3 className="text-[14px] font-semibold text-[#414749] mb-1">Rel. Secretária</h3>
            <p className="text-[12px] text-[#6B7A7D]">Relatório para fechamento</p>
          </button>
        </div>

        <div className="border-t border-[#F0FDF4] p-6">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 border-[1.5px] border-[#DCFCE7] text-[#6B7A7D] hover:bg-[#F0FDF4] rounded-[14px] transition-colors font-semibold text-[13.5px]"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
