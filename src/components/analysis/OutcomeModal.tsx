// Outcome Selection Modal - Two-step: 1) Choose outcome, 2) Enter ticket value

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
    // Reset state for next opening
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

  const formatCurrency = (value: string) => {
    // Remove non-numeric characters except comma and dot
    const cleaned = value.replace(/[^\d,]/g, '');
    return cleaned;
  };

  const outcomeLabel = selectedOutcome === 'won' ? 'Venda Realizada' : 'Venda Perdida';
  const outcomeColor = selectedOutcome === 'won' ? 'green' : 'red';

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-2xl w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">
              {step === 'outcome' ? 'Resultado da Consulta' : 'Valor da Consulta'}
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              {step === 'outcome'
                ? 'Qual foi o resultado desta consulta de venda?'
                : `Informe o valor do procedimento para ${outcomeLabel}`
              }
            </p>
          </div>
          <button
            onClick={handleClose}
            className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        {step === 'outcome' ? (
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Venda Perdida */}
            <button
              onClick={() => handleOutcomeClick('lost')}
              className="group relative overflow-hidden bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20 border-2 border-red-200 dark:border-red-700 hover:border-red-400 dark:hover:border-red-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
            >
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-orange-500 rounded-full flex items-center justify-center shadow-lg">
                  <TrendingDown className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-1">
                    Venda Perdida
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    O paciente não fechou o procedimento ou demonstrou desinteresse
                  </p>
                </div>
              </div>
            </button>

            {/* Venda Realizada */}
            <button
              onClick={() => handleOutcomeClick('won')}
              className="group relative overflow-hidden bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-2 border-green-200 dark:border-green-700 hover:border-green-400 dark:hover:border-green-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
            >
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center shadow-lg">
                  <TrendingUp className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-1">
                    Venda Realizada
                  </h3>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">
                    O paciente fechou o procedimento com sucesso
                  </p>
                </div>
              </div>
            </button>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            {/* Selected outcome badge */}
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
              outcomeColor === 'green'
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
            }`}>
              {selectedOutcome === 'won' ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              {outcomeLabel}
            </div>

            {/* Ticket value input */}
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                Valor do Procedimento (R$)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <DollarSign className="w-5 h-5 text-neutral-400" />
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  value={ticketValue}
                  onChange={(e) => setTicketValue(formatCurrency(e.target.value))}
                  placeholder="0,00"
                  className="block w-full pl-10 pr-4 py-3 border-2 border-neutral-300 dark:border-neutral-600 rounded-xl bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors text-lg"
                  autoFocus
                />
              </div>
              <p className="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
                {selectedOutcome === 'won'
                  ? 'Informe o valor fechado com o paciente. Este dado alimenta o Dashboard.'
                  : 'Informe o valor estimado do procedimento perdido. Este dado alimenta o Dashboard.'
                }
              </p>
            </div>

            {/* Action buttons */}
            <div className="flex gap-3 pt-2">
              <button
                onClick={handleBack}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-3 border-2 border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors font-medium"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar
              </button>
              <button
                onClick={handleConfirm}
                disabled={!ticketValue.trim()}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium transition-all duration-200 ${
                  ticketValue.trim()
                    ? outcomeColor === 'green'
                      ? 'bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white shadow-lg hover:shadow-xl'
                      : 'bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-white shadow-lg hover:shadow-xl'
                    : 'bg-neutral-200 dark:bg-neutral-600 text-neutral-400 dark:text-neutral-500 cursor-not-allowed'
                }`}
              >
                Analisar
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Footer - only on step 1 */}
        {step === 'outcome' && (
          <div className="border-t border-neutral-200 dark:border-neutral-700 p-6">
            <button
              onClick={handleClose}
              className="w-full px-4 py-2.5 border-2 border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors font-medium"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
