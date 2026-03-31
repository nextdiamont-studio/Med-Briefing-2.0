import { Target } from 'lucide-react';
import { ExecutiveSummary as ExecutiveSummaryType } from './types';

interface ExecutiveSummaryProps {
  data: ExecutiveSummaryType;
  outcome?: 'Venda Realizada' | 'Venda Perdida';
}

export function ExecutiveSummary({ data, outcome }: ExecutiveSummaryProps) {
  const isVendaRealizada = outcome === 'Venda Realizada';
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center">
          <Target className="w-6 h-6 text-primary-600 dark:text-primary-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          {isVendaRealizada ? 'Estratégia de Otimização' : 'Estratégia de Correção'}
        </h2>
      </div>

      <div className="space-y-4">
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
          <h3 className="text-lg font-bold text-amber-900 dark:text-amber-100 mb-2">
            {isVendaRealizada ? 'Pontos Fortes' : 'Foco Imediato'}
          </h3>
          <p className="text-amber-800 dark:text-amber-200 leading-relaxed whitespace-pre-wrap">
            {data.focusImediato}
          </p>
        </div>

        <div className="bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-lg p-4">
          <h3 className="text-lg font-bold text-primary-900 dark:text-primary-100 mb-2">
            {isVendaRealizada ? 'Oportunidades de Crescimento' : 'Foco da Próxima Call'}
          </h3>
          <p className="text-primary-800 dark:text-primary-200 leading-relaxed whitespace-pre-wrap">
            {data.focusProximaCall}
          </p>
        </div>
      </div>
    </div>
  );
}
