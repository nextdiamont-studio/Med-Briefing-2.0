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
    if (score <= 2) return 'text-red-600';
    if (score <= 5) return 'text-amber-600 dark:text-amber-400';
    return 'text-green-600';
  };

  const getScoreBgColor = (score: number) => {
    if (score <= 2) return 'bg-red-100';
    if (score <= 5) return 'bg-amber-100 dark:bg-amber-900/30';
    return 'bg-green-100';
  };

  return (
    <div className="bg-white rounded-[14px] shadow-lg overflow-hidden mb-4 border border-[#DCFCE7]">
      {/* Header - Always visible */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full p-5 flex items-center justify-between hover:bg-[#F0FDF4] transition-colors"
      >
        <div className="flex items-center gap-4">
          <span className="text-2xl font-bold text-[#6B7A7D] dark:text-[#6B7A7D]">
            {data.stageNumber}
          </span>
          <h3 className="text-lg font-bold text-[#414749] text-left">
            {data.stageName}
          </h3>
        </div>

        <div className="flex items-center gap-4">
          <div className={`px-4 py-2 rounded-[14px] ${getScoreBgColor(data.score)}`}>
            <span className={`text-xl font-bold ${getScoreColor(data.score)}`}>
              {data.score}/{data.maxScore}
            </span>
          </div>
          {isExpanded ? (
            <ChevronUp className="w-6 h-6 text-[#6B7A7D]" />
          ) : (
            <ChevronDown className="w-6 h-6 text-[#6B7A7D]" />
          )}
        </div>
      </button>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="p-6 border-t border-[#DCFCE7] space-y-6">
          {/* O que deu certo */}
          {data.whatWentRight.length > 0 && (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-[14px] p-4">
              <h4 className="text-sm font-bold text-green-900 dark:text-green-100 mb-3 uppercase">
                ✅ O que deu certo:
              </h4>
              <ul className="space-y-2">
                {data.whatWentRight.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-2 text-sm text-green-800 dark:text-green-200"
                  >
                    <span className="text-green-600 dark:text-green-400 leading-5 shrink-0">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Oportunidades de melhoria */}
          {data.improvementOpportunities.length > 0 && (
            <div className="bg-amber-50 dark:bg-amber-900/20 rounded-[14px] p-4">
              <h4 className="text-sm font-bold text-amber-900 dark:text-amber-100 mb-3 uppercase">
                🔶 Oportunidades de melhoria:
              </h4>
              <ul className="space-y-2">
                {data.improvementOpportunities.map((item, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-200"
                  >
                    <span className="text-amber-600 dark:text-amber-400 leading-5 shrink-0">•</span>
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
            <div className="bg-[#DCFCE7] dark:bg-primary-900/20 border border-[#DCFCE7] dark:border-primary-800 rounded-[14px] p-4">
              <div className="flex items-start gap-3">
                <Zap className="w-5 h-5 text-[#22C55E] dark:text-[#22C55E] flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-primary-900 dark:text-primary-100 mb-2 uppercase">
                    Diferença Crucial:
                  </h4>
                  <p className="text-sm text-[#16A34A] dark:text-primary-200 leading-relaxed font-medium">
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
