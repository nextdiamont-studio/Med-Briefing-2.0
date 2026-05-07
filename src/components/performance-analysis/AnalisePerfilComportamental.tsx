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
      return 'text-red-600 bg-red-100 border-red-300';
    } else if (data.perfilIdentificado.includes('Influente')) {
      return 'text-yellow-600 bg-yellow-100 border-yellow-300';
    } else if (data.perfilIdentificado.includes('Estável')) {
      return 'text-green-600 bg-green-100 border-green-300';
    } else if (data.perfilIdentificado.includes('Analítico') || data.perfilIdentificado.includes('Conforme')) {
      return 'text-[#1AB4D7] dark:text-[#1AB4D7] bg-[#E0F7FB] dark:bg-primary-900/30 border-[#E0F7FB] dark:border-primary-700';
    }
    return 'text-[#6B7A7D] bg-[#E0F7FB]/30 border-[#E0F7FB]';
  };

  const colorClasses = getPerfilColor();

  return (
    <div className="bg-white rounded-[14px] shadow-lg p-6 mb-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className={`w-10 h-10 rounded-[14px] flex items-center justify-center ${colorClasses.split(' ')[2]} ${colorClasses.split(' ')[3]}`}>
          <User className={`w-6 h-6 ${colorClasses.split(' ')[0]} ${colorClasses.split(' ')[1]}`} />
        </div>
        <h2 className="text-2xl font-bold text-[#414749]">
          Análise de Perfil Comportamental
        </h2>
      </div>

      {/* Perfil Identificado */}
      <div className="mb-6">
        <p className="text-sm font-semibold text-[#6B7A7D] uppercase mb-2">
          Perfil Identificado:
        </p>
        <div className={`inline-block px-4 py-2 rounded-[14px] font-bold text-lg border-2 ${colorClasses}`}>
          {data.perfilIdentificado}
        </div>
      </div>

      {/* Análise de Adaptação */}
      <div className="mb-6">
        <h3 className="text-sm font-bold text-[#414749] uppercase mb-3">
          Análise de Adaptação:
        </h3>
        <div className="bg-[#F0F8FA] rounded-[14px] p-4 border border-[#E0F7FB]">
          <p className="text-[#414749] leading-relaxed whitespace-pre-line">
            {data.analiseAdaptacao}
          </p>
        </div>
      </div>

      {/* Recomendações */}
      <div className="mb-6">
        <h3 className="text-sm font-bold text-[#414749] uppercase mb-3">
          Recomendações:
        </h3>
        <div className="bg-[#E0F7FB] dark:bg-primary-900/20 rounded-[14px] p-4 border-l-4 border-[#1AB4D7]">
          <p className="text-[#414749] leading-relaxed whitespace-pre-line">
            {data.recomendacoes}
          </p>
        </div>
      </div>

      {/* Frases Recomendadas */}
      <div>
        <h3 className="text-sm font-bold text-[#414749] uppercase mb-3">
          Frases Recomendadas:
        </h3>
        <ul className="space-y-3">
          {data.frasesRecomendadas.map((frase, index) => (
            <li
              key={index}
              className="flex items-start gap-3 bg-green-50 dark:bg-green-900/10 rounded-[14px] p-3 border-l-4 border-green-500"
            >
              <span className="text-green-600 font-bold flex-shrink-0">•</span>
              <span className="text-[#414749] text-sm italic leading-relaxed">
                "{frase}"
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
