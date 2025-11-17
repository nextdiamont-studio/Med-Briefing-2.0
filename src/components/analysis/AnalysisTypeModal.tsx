// Analysis Type Selection Modal - UI Only (No business logic)

import { Brain, TrendingUp, X } from 'lucide-react';

export type AnalysisTypeOption = 'briefing' | 'performance';

interface AnalysisTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (type: AnalysisTypeOption) => void;
}

export function AnalysisTypeModal({ isOpen, onClose, onSelect }: AnalysisTypeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-2xl w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-200 dark:border-neutral-700">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900 dark:text-white">
              Escolha o Tipo de Análise
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
              Selecione qual análise deseja realizar nesta transcrição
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
          {/* Briefing SPIN */}
          <button
            onClick={() => onSelect('briefing')}
            className="group relative overflow-hidden bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border-2 border-purple-200 dark:border-purple-700 hover:border-purple-400 dark:hover:border-purple-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center shadow-lg">
                <Brain className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-1">
                  Briefing SPIN
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Análise comportamental e metodologia SPIN para identificar perfil do paciente e estratégias de abordagem
                </p>
              </div>
            </div>
          </button>

          {/* Performance de Vendas */}
          <button
            onClick={() => onSelect('performance')}
            className="group relative overflow-hidden bg-gradient-to-br from-blue-50 to-cyan-50 dark:from-blue-900/20 dark:to-cyan-900/20 border-2 border-blue-200 dark:border-blue-700 hover:border-blue-400 dark:hover:border-blue-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-full flex items-center justify-center shadow-lg">
                <TrendingUp className="w-8 h-8 text-white" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-neutral-900 dark:text-white mb-1">
                  Performance de Vendas
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">
                  Análise de desempenho da consulta, pontos fortes e áreas de melhoria na abordagem comercial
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
