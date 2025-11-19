import { Target } from 'lucide-react';
import { ExecutiveSummary as ExecutiveSummaryType } from './types';

interface ExecutiveSummaryProps {
  data: ExecutiveSummaryType;
}

export function ExecutiveSummary({ data }: ExecutiveSummaryProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-cyan-100 dark:bg-cyan-900 rounded-lg flex items-center justify-center">
          <Target className="w-6 h-6 text-cyan-600 dark:text-cyan-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Estratégia de Correção
        </h2>
      </div>

      <div className="space-y-4">
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
          <h3 className="text-lg font-bold text-amber-900 dark:text-amber-100 mb-2">
            Foco Imediato
          </h3>
          <p className="text-amber-800 dark:text-amber-200 leading-relaxed whitespace-pre-wrap">
            {data.focusImediato}
          </p>
        </div>

        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <h3 className="text-lg font-bold text-blue-900 dark:text-blue-100 mb-2">
            Foco da Próxima Call
          </h3>
          <p className="text-blue-800 dark:text-blue-200 leading-relaxed whitespace-pre-wrap">
            {data.focusProximaCall}
          </p>
        </div>
      </div>
    </div>
  );
}
