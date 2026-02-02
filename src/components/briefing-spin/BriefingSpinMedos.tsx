// Componente para exibir Medos Identificados e Estratégia de Abordagem
// Design baseado no modelo de referência: fundo escuro, ícone de perfil, medos em lista, estratégia em parágrafo
// Suporte a tema claro e escuro

import { User } from 'lucide-react';
import { BriefingSpinMedosData } from '../../lib/types';

interface BriefingSpinMedosProps {
  medos: BriefingSpinMedosData;
  pacienteNome: string;
  perfilComportamental: 'Dominante' | 'Influente' | 'Estável' | 'Analítico';
}

export function BriefingSpinMedos({ medos, pacienteNome, perfilComportamental }: BriefingSpinMedosProps) {
  // Cores do perfil comportamental (ajustadas para ambos os temas)
  const getPerfilColor = (): string => {
    const colors = {
      Dominante: 'text-red-600 dark:text-red-400',
      Influente: 'text-yellow-600 dark:text-yellow-400',
      Estável: 'text-green-600 dark:text-green-400',
      Analítico: 'text-primary-600 dark:text-primary-400',
    };
    return colors[perfilComportamental] || colors.Analítico;
  };

  return (
    <div className="bg-gray-100 dark:bg-gray-900 rounded-xl shadow-lg p-8 mb-8 border border-gray-300 dark:border-gray-700">
      {/* Header com ícone e título */}
      <div className="flex items-center gap-3 mb-6">
        <div className="bg-primary-100 dark:bg-primary-500/20 p-3 rounded-lg">
          <User className="w-6 h-6 text-primary-600 dark:text-primary-400" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          Relatório - Perfil Comportamental
        </h2>
      </div>

      {/* Perfil Identificado */}
      <div className="mb-6 text-center">
        <p className="text-gray-700 dark:text-gray-300 text-lg mb-2">
          Perfil Identificado:{' '}
          <span className={`font-bold ${getPerfilColor()} uppercase tracking-wide`}>
            {medos.perfilIdentificado}
          </span>
        </p>
      </div>

      {/* Medos Identificados */}
      <div className="mb-8">
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
          Medos Identificados
        </h3>
        <ul className="space-y-3">
          {medos.medosIdentificados.map((medo, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="text-gray-500 dark:text-gray-400 mt-1 flex-shrink-0">•</span>
              <span className="text-gray-700 dark:text-gray-300 text-base leading-relaxed">
                {medo}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Estratégia de Abordagem Recomendada */}
      <div>
        <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4">
          Estratégia de Abordagem Recomendada
        </h3>
        <div className="bg-white dark:bg-gray-800/50 rounded-lg p-5 border border-gray-300 dark:border-gray-700">
          <p className="text-gray-700 dark:text-gray-300 text-base leading-relaxed whitespace-pre-line">
            {medos.estrategiaAbordagem}
          </p>
        </div>
      </div>
    </div>
  );
}
