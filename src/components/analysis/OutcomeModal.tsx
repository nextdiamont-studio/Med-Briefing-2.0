// Outcome Selection Modal - Pabau

import { useState } from 'react';
import { TrendingDown, TrendingUp, X, DollarSign, ArrowLeft, ArrowRight } from 'lucide-react';

export type OutcomeType = 'lost' | 'won';

interface OutcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (outcome: OutcomeType, ticketValue: string) => void;
}

export function OutcomeModal({ isOpen, onClose, onSelect }: OutcomeModalProps) {
  const [step, setStep] = useState<'outcome' | 'value'>('outcome');
  const [selectedOutcome, setSelectedOutcome] = useState<OutcomeType | null>(null);
  const [ticketValue, setTicketValue] = useState('');

  if (!isOpen) return null;

  const handleOutcomeClick = (outcome: OutcomeType) => {
    setSelectedOutcome(outcome);
    setStep('value');
  };

  const handleBack = () => {
    setStep('outcome');
    setSelectedOutcome(null);
    setTicketValue('');
  };

  const handleConfirm = () => {
    if (!selectedOutcome) return;
    onSelect(selectedOutcome, ticketValue);
    setStep('outcome');
    setSelectedOutcome(null);
    setTicketValue('');
  };

  const handleClose = () => {
    setStep('outcome');
    setSelectedOutcome(null);
    setTicketValue('');
    onClose();
  };

  const formatCurrency = (value: string) => value.replace(/[^\d,]/g, '');

  const outcomeLabel = selectedOutcome === 'won' ? 'Venda Realizada' : 'Venda Perdida';
  const isWon = selectedOutcome === 'won';

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl max-w-xl w-full">
        <div className="flex items-center justify-between p-6 border-b border-[#F0FDF4]">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">
              {step === 'outcome' ? 'Resultado da Consulta' : 'Valor da Consulta'}
            </h2>
            <p className="text-[13px] text-[#6B7A7D] mt-0.5">
              {step === 'outcome'
                ? 'Qual foi o resultado desta consulta de venda?'
                : `Informe o valor do procedimento para ${outcomeLabel}`}
            </p>
          </div>
          <button
            onClick={handleClose}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        {step === 'outcome' ? (
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              onClick={() => handleOutcomeClick('lost')}
              className="bg-white border-[1.5px] border-[#DCFCE7] hover:border-[#EF4444] hover:bg-[#FEE2E2] rounded-[14px] p-5 transition-colors text-left"
            >
              <div className="w-10 h-10 bg-[#FEE2E2] rounded-[4px] flex items-center justify-center mb-3">
                <TrendingDown className="w-5 h-5 text-[#EF4444]" strokeWidth={1.75} />
              </div>
              <h3 className="text-[15px] font-bold text-[#414749] mb-1">Venda Perdida</h3>
              <p className="text-[12.5px] text-[#6B7A7D]">
                O paciente não fechou o procedimento
              </p>
            </button>

            <button
              onClick={() => handleOutcomeClick('won')}
              className="bg-white border-[1.5px] border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#DCFCE7] rounded-[14px] p-5 transition-colors text-left"
            >
              <div className="w-10 h-10 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center mb-3">
                <TrendingUp className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
              </div>
              <h3 className="text-[15px] font-bold text-[#414749] mb-1">Venda Realizada</h3>
              <p className="text-[12.5px] text-[#6B7A7D]">
                O paciente fechou com sucesso
              </p>
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            <div
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-semibold ${
                isWon ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#FEE2E2] text-[#DC2626]'
              }`}
            >
              {isWon ? <TrendingUp className="w-3.5 h-3.5" strokeWidth={2} /> : <TrendingDown className="w-3.5 h-3.5" strokeWidth={2} />}
              {outcomeLabel}
            </div>

            <div>
              <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                Valor do Procedimento (R$)
              </label>
              <div className="relative">
                <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" strokeWidth={1.75} />
                <input
                  type="text"
                  inputMode="decimal"
                  value={ticketValue}
                  onChange={(e) => setTicketValue(formatCurrency(e.target.value))}
                  placeholder="0,00"
                  className="w-full pl-10 pr-3.5 py-3 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[15px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]"
                  autoFocus
                />
              </div>
              <p className="mt-2 text-[12px] text-[#6B7A7D]">
                {isWon
                  ? 'Valor fechado com o paciente. Alimenta o Dashboard.'
                  : 'Valor estimado do procedimento perdido. Alimenta o Dashboard.'}
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={handleBack}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 border-[1.5px] border-[#DCFCE7] text-[#6B7A7D] hover:bg-[#F0FDF4] rounded-[14px] transition-colors font-semibold text-[13.5px]"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={2} />
                Voltar
              </button>
              <button
                onClick={handleConfirm}
                disabled={!ticketValue.trim()}
                className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[14px] font-semibold text-[13.5px] transition-colors ${
                  ticketValue.trim()
                    ? isWon
                      ? 'bg-[#22C55E] hover:bg-[#16A34A] text-white'
                      : 'bg-[#EF4444] hover:bg-[#DC2626] text-white'
                    : 'bg-[#F0FDF4] text-[#6B7A7D] cursor-not-allowed'
                }`}
              >
                Analisar
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        )}

        {step === 'outcome' && (
          <div className="border-t border-[#F0FDF4] p-6">
            <button
              onClick={handleClose}
              className="w-full px-4 py-2.5 border-[1.5px] border-[#DCFCE7] text-[#6B7A7D] hover:bg-[#F0FDF4] rounded-[14px] transition-colors font-semibold text-[13.5px]"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
