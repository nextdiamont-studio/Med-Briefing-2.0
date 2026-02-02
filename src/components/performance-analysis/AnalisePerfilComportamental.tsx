// Componente Análise de Perfil Comportamental - Análise detalhada do perfil DISC
// Mostra perfil identificado, análise de adaptação e recomendações específicas

import { User } from 'lucide-react';

export interface AnalisePerfilComportamentalData {
  perfilIdentificado: string; // Ex: "Estável-Influente"
  analiseAdaptacao: string; // Parágrafo completo sobre como o closer se adaptou (ou não)
  recomendacoes: string; // Parágrafo com recomendações para futuras interações
  frasesRecomendadas: string[]; // 3-5 frases recomendadas específicas para o perfil
}

interface AnalisePerfilComportamentalProps {
  data: AnalisePerfilComportamentalData;
}

export function AnalisePerfilComportamental({ data }: AnalisePerfilComportamentalProps) {
  // Cores por perfil
  const getPerfilColor = (): string => {
    if (data.perfilIdentificado.includes('Dominante')) {
      return 'text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30 border-red-300 dark:border-red-700';
    } else if (data.perfilIdentificado.includes('Influente')) {
      return 'text-yellow-600 dark:text-yellow-400 bg-yellow-100 dark:bg-yellow-900/30 border-yellow-300 dark:border-yellow-700';
    } else if (data.perfilIdentificado.includes('Estável')) {
      return 'text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700';
    } else if (data.perfilIdentificado.includes('Analítico') || data.perfilIdentificado.includes('Conforme')) {
      return 'text-primary-600 dark:text-primary-400 bg-primary-100 dark:bg-primary-900/30 border-primary-300 dark:border-primary-700';
    }
    return 'text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-900/30 border-gray-300 dark:border-gray-700';
  };

  const colorClasses = getPerfilColor();

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${colorClasses.split(' ')[2]} ${colorClasses.split(' ')[3]}`}>
          <User className={`w-6 h-6 ${colorClasses.split(' ')[0]} ${colorClasses.split(' ')[1]}`} />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Análise de Perfil Comportamental
        </h2>
      </div>

      {/* Perfil Identificado */}
      <div className="mb-6">
        <p className="text-sm font-semibold text-gray-600 dark:text-gray-400 uppercase mb-2">
          Perfil Identificado:
        </p>
        <div className={`inline-block px-4 py-2 rounded-lg font-bold text-lg border-2 ${colorClasses}`}>
          {data.perfilIdentificado}
        </div>
      </div>

      {/* Análise de Adaptação */}
      <div className="mb-6">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase mb-3">
          Análise de Adaptação:
        </h3>
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
            {data.analiseAdaptacao}
          </p>
        </div>
      </div>

      {/* Recomendações */}
      <div className="mb-6">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase mb-3">
          Recomendações:
        </h3>
        <div className="bg-primary-50 dark:bg-primary-900/20 rounded-lg p-4 border-l-4 border-primary-500">
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
            {data.recomendacoes}
          </p>
        </div>
      </div>

      {/* Frases Recomendadas */}
      <div>
        <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase mb-3">
          Frases Recomendadas:
        </h3>
        <ul className="space-y-3">
          {data.frasesRecomendadas.map((frase, index) => (
            <li
              key={index}
              className="flex items-start gap-3 bg-green-50 dark:bg-green-900/10 rounded-lg p-3 border-l-4 border-green-500"
            >
              <span className="text-green-600 dark:text-green-400 font-bold flex-shrink-0">•</span>
              <span className="text-gray-700 dark:text-gray-300 text-sm italic leading-relaxed">
                "{frase}"
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
