// Secretary Type Selection Modal - Pabau

import { FileText, DollarSign, X } from 'lucide-react';

export type SecretaryTypeOption = 'report' | 'closing';

interface SecretaryTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (type: SecretaryTypeOption) => void;
}

export function SecretaryTypeModal({ isOpen, onClose, onSelect }: SecretaryTypeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl max-w-lg w-full">
        <div className="flex items-center justify-between p-6 border-b border-[#F0FDF4]">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Tipo de Relatório</h2>
            <p className="text-[13px] text-[#6B7A7D] mt-0.5">Selecione o tipo de relatório</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            onClick={() => onSelect('report')}
            className="bg-white border-[1.5px] border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#DCFCE7] rounded-[14px] p-5 transition-colors text-left"
          >
            <div className="w-9 h-9 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center mb-3">
              <FileText className="w-[18px] h-[18px] text-[#22C55E]" strokeWidth={1.75} />
            </div>
            <h3 className="text-[14px] font-semibold text-[#414749] mb-1">Relatório Secretária</h3>
            <p className="text-[12px] text-[#6B7A7D]">Análise completa para fechamento</p>
          </button>

          <button
            onClick={() => onSelect('closing')}
            className="bg-white border-[1.5px] border-[#DCFCE7] hover:border-[#F59E0B] hover:bg-[#FEF3C7] rounded-[14px] p-5 transition-colors text-left"
          >
            <div className="w-9 h-9 bg-[#FEF3C7] rounded-[4px] flex items-center justify-center mb-3">
              <DollarSign className="w-[18px] h-[18px] text-[#F59E0B]" strokeWidth={1.75} />
            </div>
            <h3 className="text-[14px] font-semibold text-[#414749] mb-1">Fechamento Secretária</h3>
            <p className="text-[12px] text-[#6B7A7D]">Etapas 11-15: Negociação</p>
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
