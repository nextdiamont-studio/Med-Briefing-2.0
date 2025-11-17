// Outcome Selection Modal - UI Only (No business logic)

import { TrendingDown, TrendingUp, X } from 'lucide-react';

export type OutcomeType = 'lost' | 'won';

interface OutcomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (outcome: OutcomeType) => void;
}

export function OutcomeModal({ isOpen, onClose, onSelect }: OutcomeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-2xl w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">
              Resultado da Consulta
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Qual foi o resultado desta consulta de venda?
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Venda Perdida */}
          <button
            onClick={() => onSelect('lost')}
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
            onClick={() => onSelect('won')}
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

        {/* Footer */}
        <div className="border-t border-neutral-200 dark:border-neutral-700 p-6">
          <button
            onClick={onClose}
            className="w-full px-4 py-2.5 border-2 border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors font-medium"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
}
