// Secretary Type Selection Modal - Escolha entre Relatório Secretária e Fechamento Secretária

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
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-lg w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div>
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
              Tipo de Relatorio
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Selecione o tipo de relatorio para a secretaria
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
          {/* Relatorio Secretaria */}
          <button
            onClick={() => onSelect('report')}
            className="group relative overflow-hidden bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-2 border-green-200 dark:border-green-700 hover:border-green-400 dark:hover:border-green-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-emerald-500 rounded-full flex items-center justify-center shadow-lg">
                <FileText className="w-7 h-7 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-1">
                  Relatorio Secretaria
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Analise completa para fechamento rapido
                </p>
              </div>
            </div>
          </button>

          {/* Fechamento Secretaria */}
          <button
            onClick={() => onSelect('closing')}
            className="group relative overflow-hidden bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-2 border-amber-200 dark:border-amber-700 hover:border-amber-400 dark:hover:border-amber-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 bg-gradient-to-br from-amber-500 to-orange-500 rounded-full flex items-center justify-center shadow-lg">
                <DollarSign className="w-7 h-7 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-1">
                  Fechamento Secretaria
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Etapas 11-15: Negociacao e precos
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
