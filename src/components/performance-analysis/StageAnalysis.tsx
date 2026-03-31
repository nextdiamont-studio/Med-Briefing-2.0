import { useState } from 'react';
import { ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { StageAnalysis as StageAnalysisType } from './types';
import { ScriptCorrection } from './ScriptCorrection';

interface StageAnalysisProps {
  data: StageAnalysisType;
  outcome?: 'Venda Realizada' | 'Venda Perdida';
}

export function StageAnalysis({ data, outcome }: StageAnalysisProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  // Thresholds ajustados para serem mais construtivos
  // Vermelho apenas para notas muito baixas (0-2)
  // Amarelo para notas médias (3-5)
  // Verde para notas boas (6+)
  const getScoreColor = (score: number) => {
    if (score <= 2) return 'text-red-600 dark:text-red-400';
    if (score <= 5) return 'text-amber-600 dark:text-amber-400';
    return 'text-green-600 dark:text-green-400';
  };

  const getScoreBgColor = (score: number) => {
    if (score <= 2) return 'bg-red-100 dark:bg-red-900/30';
    if (score <= 5) return 'bg-amber-100 dark:bg-amber-900/30';
    return 'bg-green-100 dark:bg-green-900/30';
  };

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-lg overflow-hidden mb-4 border border-gray-200 dark:border-neutral-700">
      {/* Header - Always visible */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-5 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-neutral-700 transition-colors"
      >
        <div className="flex items-center gap-4">
          <span className="text-2xl font-bold text-gray-400 dark:text-gray-600">
            {data.stageNumber}
          </span>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white text-left">
            {data.stageName}
          </h3>
        </div>

        <div className="flex items-center gap-4">
          <div className={`px-4 py-2 rounded-lg ${getScoreBgColor(data.score)}`}>
            <span className={`text-xl font-bold ${getScoreColor(data.score)}`}>
              {data.score}/{data.maxScore}
            </span>
          </div>
          {isExpanded ? (
            <ChevronUp className="w-6 h-6 text-gray-400" />
          ) : (
            <ChevronDown className="w-6 h-6 text-gray-400" />
          )}
        </div>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="p-6 border-t border-gray-200 dark:border-neutral-700 space-y-6">
          {/* O que deu certo */}
          {data.whatWentRight.length > 0 && (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <h4 className="text-sm font-bold text-green-900 dark:text-green-100 mb-3 uppercase">
                ✅ O que deu certo:
              </h4>
              <ul className="space-y-2">
                {data.whatWentRight.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-2 text-sm text-green-800 dark:text-green-200"
                  >
                    <span className="text-green-600 dark:text-green-400 mt-1">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Oportunidades de melhoria */}
          {data.improvementOpportunities.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-4">
              <h4 className="text-sm font-bold text-amber-900 dark:text-amber-100 mb-3 uppercase">
                🔶 Oportunidades de melhoria:
              </h4>
              <ul className="space-y-2">
                {data.improvementOpportunities.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-200"
                  >
                    <span className="text-amber-600 dark:text-amber-400 mt-1">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Script de Correção */}
          {data.scriptCorrection.whatWasSaid && (
            <ScriptCorrection data={data.scriptCorrection} outcome={outcome} score={data.score} />
          )}

          {/* Diferença Crucial */}
          {data.crucialDifference && (
            <div className="bg-primary-50 dark:bg-primary-900/20 border-2 border-primary-200 dark:border-primary-800 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Zap className="w-5 h-5 text-primary-600 dark:text-primary-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-primary-900 dark:text-primary-100 mb-2 uppercase">
                    Diferença Crucial:
                  </h4>
                  <p className="text-sm text-primary-800 dark:text-primary-200 leading-relaxed font-medium">
                    {data.crucialDifference}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
