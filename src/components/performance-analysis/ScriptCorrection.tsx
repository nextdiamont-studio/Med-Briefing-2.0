import { XCircle, CheckCircle } from 'lucide-react';
import { ScriptCorrection as ScriptCorrectionType } from './types';

interface ScriptCorrectionProps {
  data: ScriptCorrectionType;
}

export function ScriptCorrection({ data }: ScriptCorrectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="h-px flex-1 bg-red-200 dark:bg-red-800"></div>
        <span className="text-sm font-bold text-red-600 dark:text-red-400 uppercase">
          Script de Correção
        </span>
        <div className="h-px flex-1 bg-red-200 dark:bg-red-800"></div>
      </div>

      {/* O QUE FOI DITO */}
      <div className="bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800 rounded-lg p-4">
        <div className="flex items-start gap-3 mb-3">
          <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
          <h4 className="text-sm font-bold text-red-900 dark:text-red-100 uppercase">
            O que foi dito:
          </h4>
        </div>
        <p className="text-sm text-red-800 dark:text-red-200 leading-relaxed whitespace-pre-wrap pl-8">
          {data.whatWasSaid}
        </p>
      </div>

      {/* O QUE DEVERIA TER SIDO DITO */}
      <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-lg p-4">
        <div className="flex items-start gap-3 mb-3">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
          <h4 className="text-sm font-bold text-green-900 dark:text-green-100 uppercase">
            O que deveria ter sido dito:
          </h4>
        </div>
        <p className="text-sm text-green-800 dark:text-green-200 leading-relaxed whitespace-pre-wrap pl-8">
          {data.whatShouldHaveBeenSaid}
        </p>
      </div>
    </div>
  );
}
