import { XCircle, CheckCircle } from 'lucide-react';
import { ScriptCorrection as ScriptCorrectionType } from './types';

interface ScriptCorrectionProps {
  data: ScriptCorrectionType;
  outcome?: 'Venda Realizada' | 'Venda Perdida';
  score?: number;
}

export function ScriptCorrection({ data, outcome, score }: ScriptCorrectionProps) {
  const isVendaRealizada = outcome === 'Venda Realizada';
  const isHighScore = score !== undefined && score >= 7;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-4">
        <div className={`h-px flex-1 ${isVendaRealizada && isHighScore ? 'bg-blue-200 dark:bg-blue-800' : 'bg-red-200 dark:bg-red-800'}`}></div>
        <span className={`text-sm font-bold uppercase ${isVendaRealizada && isHighScore ? 'text-blue-600 dark:text-blue-400' : 'text-red-600 dark:text-red-400'}`}>
          {isVendaRealizada && isHighScore ? 'Script de Otimização' : 'Script de Correção'}
        </span>
        <div className={`h-px flex-1 ${isVendaRealizada && isHighScore ? 'bg-blue-200 dark:bg-blue-800' : 'bg-red-200 dark:bg-red-800'}`}></div>
      </div>

      {/* O QUE FOI DITO / O QUE FOI BEM */}
      <div className={`${isVendaRealizada && isHighScore ? 'bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-200 dark:border-blue-800' : 'bg-red-50 dark:bg-red-900/20 border-2 border-red-200 dark:border-red-800'} rounded-lg p-4`}>
        <div className="flex items-start gap-3 mb-3">
          {isVendaRealizada && isHighScore ? (
            <CheckCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
          ) : (
            <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
          )}
          <h4 className={`text-sm font-bold uppercase ${isVendaRealizada && isHighScore ? 'text-blue-900 dark:text-blue-100' : 'text-red-900 dark:text-red-100'}`}>
            {isVendaRealizada && isHighScore ? 'O que foi bem:' : 'O que foi dito:'}
          </h4>
        </div>
        <p className={`text-sm leading-relaxed whitespace-pre-wrap pl-8 ${isVendaRealizada && isHighScore ? 'text-blue-800 dark:text-blue-200' : 'text-red-800 dark:text-red-200'}`}>
          {data.whatWasSaid}
        </p>
      </div>

      {/* O QUE DEVERIA TER SIDO DITO / COMO PODE SER AINDA MELHOR */}
      <div className="bg-green-50 dark:bg-green-900/20 border-2 border-green-200 dark:border-green-800 rounded-lg p-4">
        <div className="flex items-start gap-3 mb-3">
          <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
          <h4 className="text-sm font-bold text-green-900 dark:text-green-100 uppercase">
            {isVendaRealizada && isHighScore ? 'Como pode ser ainda melhor:' : 'O que deveria ter sido dito:'}
          </h4>
        </div>
        <p className="text-sm text-green-800 dark:text-green-200 leading-relaxed whitespace-pre-wrap pl-8">
          {data.whatShouldHaveBeenSaid}
        </p>
      </div>
    </div>
  );
}
