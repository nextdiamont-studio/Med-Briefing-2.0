import { Brain } from 'lucide-react';
import { BehavioralAnalysis as BehavioralAnalysisType } from './types';

interface BehavioralAnalysisProps {
  data: BehavioralAnalysisType;
}

export function BehavioralAnalysis({ data }: BehavioralAnalysisProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
          <Brain className="w-6 h-6 text-purple-600 dark:text-purple-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Análise Comportamental
        </h2>
      </div>

      <div className="space-y-6">
        {/* Perfil Identificado */}
        <div>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
            Perfil Identificado:
          </p>
          <span className="inline-block px-4 py-2 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded-lg font-bold text-lg">
            {data.profileIdentified}
          </span>
        </div>

        {/* Descrição do Paciente */}
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed italic whitespace-pre-wrap">
            "{data.patientDescription}"
          </p>
        </div>

        {/* Adaptação do Profissional */}
        <div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">
            Adaptação do Profissional
          </h3>
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
            {data.professionalAdaptation}
          </p>
        </div>

        {/* Recomendações de Comunicação */}
        <div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">
            Recomendações de Comunicação
          </h3>

          {/* Frases-chave */}
          <div className="mb-4">
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-2">
              FRASES-CHAVE
            </p>
            <ul className="space-y-2">
              {data.communicationRecommendations.keyPhrases.map((phrase, index) => (
                <li
                  key={index}
                  className="flex items-start gap-2 text-gray-700 dark:text-gray-300"
                >
                  <span className="text-purple-600 dark:text-purple-400 mt-1">•</span>
                  <span>{phrase}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Palavras-chave */}
          <div>
            <p className="text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-2">
              PALAVRAS-CHAVE
            </p>
            <div className="flex flex-wrap gap-2">
              {data.communicationRecommendations.keyWords.map((word, index) => (
                <span
                  key={index}
                  className="px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200 rounded-full text-sm font-medium"
                >
                  {word}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
