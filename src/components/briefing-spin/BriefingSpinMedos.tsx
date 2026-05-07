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
      Dominante: 'text-red-600',
      Influente: 'text-yellow-600',
      Estável: 'text-green-600',
      Analítico: 'text-[#1AB4D7] dark:text-[#1AB4D7]',
    };
    return colors[perfilComportamental] || colors.Analítico;
  };

  return (
    <div className="bg-[#E0F7FB] rounded-[14px] shadow-lg p-8 mb-8 border border-[#E0F7FB]">
      {/* Header com ícone e título */}
      <div className="flex items-center gap-3 mb-6">
        <div className="bg-[#E0F7FB] dark:bg-[#E0F7FB]0/20 p-3 rounded-[14px]">
          <User className="w-6 h-6 text-[#1AB4D7] dark:text-[#1AB4D7]" />
        </div>
        <h2 className="text-2xl font-bold text-[#414749]">
          Relatório - Perfil Comportamental
        </h2>
      </div>

      {/* Perfil Identificado */}
      <div className="mb-6 text-center">
        <p className="text-[#414749] text-lg mb-2">
          Perfil Identificado:{' '}
          <span className={`font-bold ${getPerfilColor()} uppercase tracking-wide`}>
            {medos.perfilIdentificado}
          </span>
        </p>
      </div>

      {/* Medos Identificados */}
      <div className="mb-8">
        <h3 className="text-xl font-bold text-[#414749] mb-4">
          Medos Identificados
        </h3>
        <ul className="space-y-3">
          {medos.medosIdentificados.map((medo, index) => (
            <li key={index} className="flex items-start gap-3">
              <span className="text-[#6B7A7D] mt-1 flex-shrink-0">•</span>
              <span className="text-[#414749] text-base leading-relaxed">
                {medo}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Estratégia de Abordagem Recomendada */}
      <div>
        <h3 className="text-xl font-bold text-[#414749] mb-4">
          Estratégia de Abordagem Recomendada
        </h3>
        <div className="bg-white/50 rounded-[14px] p-5 border border-[#E0F7FB]">
          <p className="text-[#414749] text-base leading-relaxed whitespace-pre-line">
            {medos.estrategiaAbordagem}
          </p>
        </div>
      </div>
    </div>
  );
}
