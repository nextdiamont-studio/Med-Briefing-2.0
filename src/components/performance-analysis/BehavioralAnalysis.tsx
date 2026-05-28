import { Brain } from 'lucide-react';
import { BehavioralAnalysis as BehavioralAnalysisType } from './types';

interface BehavioralAnalysisProps {
  data: BehavioralAnalysisType;
}

export function BehavioralAnalysis({ data }: BehavioralAnalysisProps) {
  const keyPhrases = data?.communicationRecommendations?.keyPhrases ?? [];
  const keyWords = data?.communicationRecommendations?.keyWords ?? [];

  return (
    <div className="bg-white rounded-[14px] shadow-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-[14px] flex items-center justify-center">
          <Brain className="w-6 h-6 text-purple-600" />
        </div>
        <h2 className="text-2xl font-bold text-[#414749]">
          Análise Comportamental
        </h2>
      </div>

      <div className="space-y-6">
        {/* Perfil Identificado */}
        <div>
          <p className="text-sm font-medium text-[#6B7A7D] mb-2">
            Perfil Identificado:
          </p>
          <span className="inline-block px-4 py-2 bg-purple-100 dark:bg-purple-900 text-purple-800 rounded-[14px] font-bold text-lg">
            {data.profileIdentified}
          </span>
        </div>

        {/* Descrição do Paciente */}
        <div className="bg-[#F0FDF4] rounded-[14px] p-4">
          <p className="text-[#414749] leading-relaxed italic whitespace-pre-wrap">
            "{data.patientDescription}"
          </p>
        </div>

        {/* Adaptação do Profissional */}
        <div>
          <h3 className="text-sm font-bold text-[#414749] mb-2">
            Adaptação do Profissional
          </h3>
          <p className="text-[#414749] leading-relaxed whitespace-pre-wrap">
            {data.professionalAdaptation}
          </p>
        </div>

        {/* Recomendações de Comunicação */}
        <div>
          <h3 className="text-sm font-bold text-[#414749] mb-3">
            Recomendações de Comunicação
          </h3>

          {/* Frases-chave */}
          {keyPhrases.length > 0 && (
            <div className="mb-4">
              <p className="text-xs font-semibold text-[#6B7A7D] uppercase mb-2">
                FRASES-CHAVE
              </p>
              <ul className="space-y-2">
                {keyPhrases.map((phrase, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-2 text-[#414749]"
                  >
                    <span className="text-purple-600 mt-1">•</span>
                    <span>{phrase}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Palavras-chave */}
          {keyWords.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#6B7A7D] uppercase mb-2">
                PALAVRAS-CHAVE
              </p>
              <div className="flex flex-wrap gap-2">
                {keyWords.map((word, index) => (
                  <span
                    key={index}
                    className="px-3 py-1 bg-purple-100 dark:bg-purple-900 text-purple-800 rounded-full text-sm font-medium"
                  >
                    {word}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
