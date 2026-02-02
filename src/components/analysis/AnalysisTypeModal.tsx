// Analysis Type Selection Modal - UI Only (No business logic)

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
        <div className="p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Briefing SPIN */}
          <button
            onClick={() => onSelect('briefing')}
            className="group relative overflow-hidden bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20 border-2 border-primary-200 dark:border-primary-700 hover:border-primary-400 dark:hover:border-primary-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 bg-gradient-to-br from-primary-500 to-primary-600 rounded-full flex items-center justify-center shadow-lg">
                <Brain className="w-7 h-7 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-1">
                  Briefing SPIN
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Análise comportamental e metodologia SPIN
                </p>
              </div>
            </div>
          </button>

          {/* Performance de Vendas */}
          <button
            onClick={() => onSelect('performance')}
            className="group relative overflow-hidden bg-gradient-to-br from-secondary-50 to-secondary-100 dark:from-secondary-900/20 dark:to-secondary-800/20 border-2 border-secondary-300 dark:border-secondary-700 hover:border-secondary-400 dark:hover:border-secondary-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 bg-gradient-to-br from-secondary-500 to-secondary-600 rounded-full flex items-center justify-center shadow-lg">
                <TrendingUp className="w-7 h-7 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-1">
                  Performance
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Análise de desempenho da consulta
                </p>
              </div>
            </div>
          </button>

          {/* Relatório Secretária */}
          <button
            onClick={() => onSelect('secretary')}
            className="group relative overflow-hidden bg-gradient-to-br from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20 border-2 border-primary-300 dark:border-primary-700 hover:border-primary-400 dark:hover:border-primary-500 rounded-xl p-6 transition-all duration-200 hover:scale-105 hover:shadow-lg"
          >
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 bg-gradient-to-br from-primary-600 to-primary-700 rounded-full flex items-center justify-center shadow-lg">
                <UserCheck className="w-7 h-7 text-white" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-neutral-900 dark:text-white mb-1">
                  Rel. Secretária
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Relatório para fechamento rápido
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
