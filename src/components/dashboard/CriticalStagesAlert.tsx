import { AlertTriangle, Lightbulb } from 'lucide-react';
import type { CriticalStage } from '../../lib/dashboard-types';

interface CriticalStagesAlertProps {
  data: CriticalStage[];
}

export function CriticalStagesAlert({ data }: CriticalStagesAlertProps) {
  if (data.length === 0) {
    return (
      <div className="bg-green-50 rounded-xl border-2 border-green-200 p-6">
        <h3 className="text-lg font-semibold text-green-900 mb-2 flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-green-600" />
          Parabéns!
        </h3>
        <p className="text-sm text-green-700">
          Todas as etapas estão com performance acima de 5.0! Continue assim! 🎉
        </p>
      </div>
    );
  }

  return (
    <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl border-2 border-amber-300 dark:border-amber-800 p-6">
      <h3 className="text-lg font-semibold text-amber-900 dark:text-amber-300 mb-2 flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-500" />
        Atenção: Etapas Críticas
      </h3>
      <p className="text-sm text-amber-700 dark:text-amber-400 mb-4">
        {data.length} etapa{data.length > 1 ? 's' : ''} com score abaixo de 5.0
      </p>
      <div className="space-y-2 mb-4">
        {data.map((stage) => (
          <div
            key={stage.stageNumber}
            className="flex items-center justify-between bg-white dark:bg-neutral-800 rounded-lg p-3 border border-amber-200 dark:border-amber-800"
          >
            <div className="flex-1">
              <p className="text-sm font-medium text-neutral-900 dark:text-white">
                Etapa {stage.stageNumber}: {stage.stageName}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-red-600 dark:text-red-400">
                {stage.averageScore.toFixed(1)}/10
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3 border border-blue-200 dark:border-blue-800">
        <p className="text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
          <Lightbulb className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            <strong>Sugestão:</strong> Revise os scripts e técnicas destas etapas no seu próximo
            treinamento. Foque nos erros mais frequentes.
          </span>
        </p>
      </div>
    </div>
  );
}
