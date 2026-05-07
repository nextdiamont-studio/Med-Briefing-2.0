// Seção de Perfil Comportamental DISC
import React from 'react';
import { Copy, Check, Quote } from 'lucide-react';
import type { PerfilComportamental } from '../../../lib/patient-profile-mapping-types';
import { DISC_COLORS, DISC_COLORS_DARK, DISC_LABELS } from '../../../lib/patient-profile-mapping-types';

interface BehavioralProfileSectionProps {
  perfil: PerfilComportamental;
  copyToClipboard: (text: string, fieldId: string) => void;
  copiedField: string | null;
}

export function BehavioralProfileSection({
  perfil,
  copyToClipboard,
  copiedField,
}: BehavioralProfileSectionProps) {
  const primary = DISC_LABELS[perfil.perfilIdentificado];
  const primaryColors = DISC_COLORS[perfil.perfilIdentificado];
  const primaryColorsDark = DISC_COLORS_DARK[perfil.perfilIdentificado];

  const secondary = perfil.perfilSecundario ? DISC_LABELS[perfil.perfilSecundario] : null;

  // Score bars configuration
  const scoreConfig = [
    { key: 'dominancia', label: 'Dominância', letter: 'D', color: 'bg-red-500' },
    { key: 'influencia', label: 'Influência', letter: 'I', color: 'bg-yellow-500' },
    { key: 'estabilidade', label: 'Estabilidade', letter: 'S', color: 'bg-green-500' },
    { key: 'conformidade', label: 'Conformidade', letter: 'C', color: 'bg-blue-500' },
  ];

  return (
    <div className="space-y-6">
      {/* Profile Badges */}
      <div className="flex flex-wrap items-center gap-3">
        <div className={`flex items-center gap-2 px-4 py-2 rounded-[14px] ${primaryColors.bg} ${primaryColorsDark.bg} border ${primaryColors.border} ${primaryColorsDark.border}`}>
          <span className={`text-2xl font-bold ${primaryColors.text} ${primaryColorsDark.text}`}>
            {primary.letter}
          </span>
          <div>
            <p className={`font-medium ${primaryColors.text} ${primaryColorsDark.text}`}>
              {primary.name}
            </p>
            <p className={`text-xs ${primaryColors.text} ${primaryColorsDark.text} opacity-75`}>
              Perfil Principal
            </p>
          </div>
        </div>

        {secondary && (
          <div className="flex items-center gap-2 px-4 py-2 rounded-[14px] bg-[#E0F7FB] border border-[#E0F7FB]">
            <span className="text-xl font-bold text-[#6B7A7D]">
              {secondary.letter}
            </span>
            <div>
              <p className="font-medium text-[#414749]">
                {secondary.name}
              </p>
              <p className="text-xs text-[#6B7A7D]">
                Secundário
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Score Bars */}
      <div className="bg-[#F0F8FA]/30 rounded-[14px] p-4">
        <h3 className="font-medium text-[#414749] mb-4">Scores por Dimensão</h3>
        <div className="space-y-3">
          {scoreConfig.map((item) => {
            const value = perfil.scores[item.key as keyof typeof perfil.scores];
            return (
              <div key={item.key} className="flex items-center gap-3">
                <span className="w-6 text-center font-bold text-[#6B7A7D]">
                  {item.letter}
                </span>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-[#6B7A7D]">
                      {item.label}
                    </span>
                    <span className="text-sm font-medium text-[#414749]">
                      {value}%
                    </span>
                  </div>
                  <div className="h-2 bg-[#E0F7FB] rounded-full overflow-hidden">
                    <div
                      className={`h-full ${item.color} transition-all duration-500`}
                      style={{ width: `${value}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Descrição */}
      <div className="relative group">
        <h3 className="font-medium text-[#414749] mb-2">Descrição do Perfil</h3>
        <p className="text-[#6B7A7D] leading-relaxed whitespace-pre-line">
          {perfil.descricao}
        </p>
        <button
          onClick={() => copyToClipboard(perfil.descricao, 'descricaoPerfil')}
          className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          {copiedField === 'descricaoPerfil' ? (
            <Check className="w-4 h-4 text-green-600" />
          ) : (
            <Copy className="w-4 h-4 text-[#6B7A7D] hover:text-[#6B7A7D]" />
          )}
        </button>
      </div>

      {/* Como se Comunicar */}
      <div className="relative group bg-[#E0F7FB] dark:bg-primary-900/20 rounded-[14px] p-4">
        <h3 className="font-medium text-[#0D8FAD] dark:text-primary-200 mb-2">Como se Comunicar</h3>
        <p className="text-[#0D8FAD] dark:text-primary-300 leading-relaxed whitespace-pre-line">
          {perfil.comoSeComunicar}
        </p>
        <button
          onClick={() => copyToClipboard(perfil.comoSeComunicar, 'comoSeComunicar')}
          className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          {copiedField === 'comoSeComunicar' ? (
            <Check className="w-4 h-4 text-green-600" />
          ) : (
            <Copy className="w-4 h-4 text-[#1AB4D7] hover:text-[#1AB4D7]" />
          )}
        </button>
      </div>

      {/* Características Observadas */}
      <div>
        <h3 className="font-medium text-[#414749] mb-2">Características Observadas</h3>
        <div className="flex flex-wrap gap-2">
          {perfil.caracteristicasObservadas.map((caracteristica, index) => (
            <span
              key={index}
              className={`px-3 py-1.5 rounded-[14px] text-sm ${primaryColors.bg} ${primaryColorsDark.bg} ${primaryColors.text} ${primaryColorsDark.text}`}
            >
              {caracteristica}
            </span>
          ))}
        </div>
      </div>

      {/* Evidências do Texto */}
      {perfil.evidenciasTexto.length > 0 && (
        <div>
          <h3 className="font-medium text-[#414749] mb-3">Evidências do Texto</h3>
          <div className="space-y-2">
            {perfil.evidenciasTexto.map((evidencia, index) => (
              <div
                key={index}
                className="flex items-start gap-2 p-3 bg-[#F0F8FA]/30 rounded-[14px]"
              >
                <Quote className="w-4 h-4 text-[#6B7A7D] flex-shrink-0 mt-0.5" />
                <p className="text-sm text-[#6B7A7D] italic">
                  "{evidencia}"
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
