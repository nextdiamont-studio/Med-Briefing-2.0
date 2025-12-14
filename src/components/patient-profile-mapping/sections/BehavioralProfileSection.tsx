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
        <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${primaryColors.bg} ${primaryColorsDark.bg} border ${primaryColors.border} ${primaryColorsDark.border}`}>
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
          <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-neutral-100 dark:bg-neutral-700 border border-neutral-200 dark:border-neutral-600">
            <span className="text-xl font-bold text-neutral-600 dark:text-neutral-300">
              {secondary.letter}
            </span>
            <div>
              <p className="font-medium text-neutral-700 dark:text-neutral-200">
                {secondary.name}
              </p>
              <p className="text-xs text-neutral-500">
                Secundário
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Score Bars */}
      <div className="bg-neutral-50 dark:bg-neutral-700/30 rounded-lg p-4">
        <h3 className="font-medium text-neutral-900 dark:text-white mb-4">Scores por Dimensão</h3>
        <div className="space-y-3">
          {scoreConfig.map((item) => {
            const value = perfil.scores[item.key as keyof typeof perfil.scores];
            return (
              <div key={item.key} className="flex items-center gap-3">
                <span className="w-6 text-center font-bold text-neutral-600 dark:text-neutral-400">
                  {item.letter}
                </span>
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-neutral-600 dark:text-neutral-400">
                      {item.label}
                    </span>
                    <span className="text-sm font-medium text-neutral-900 dark:text-white">
                      {value}%
                    </span>
                  </div>
                  <div className="h-2 bg-neutral-200 dark:bg-neutral-600 rounded-full overflow-hidden">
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
        <h3 className="font-medium text-neutral-900 dark:text-white mb-2">Descrição do Perfil</h3>
        <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed whitespace-pre-line">
          {perfil.descricao}
        </p>
        <button
          onClick={() => copyToClipboard(perfil.descricao, 'descricaoPerfil')}
          className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          {copiedField === 'descricaoPerfil' ? (
            <Check className="w-4 h-4 text-green-600" />
          ) : (
            <Copy className="w-4 h-4 text-neutral-400 hover:text-neutral-600" />
          )}
        </button>
      </div>

      {/* Como se Comunicar */}
      <div className="relative group bg-primary-50 dark:bg-primary-900/20 rounded-lg p-4">
        <h3 className="font-medium text-primary-800 dark:text-primary-200 mb-2">Como se Comunicar</h3>
        <p className="text-primary-700 dark:text-primary-300 leading-relaxed whitespace-pre-line">
          {perfil.comoSeComunicar}
        </p>
        <button
          onClick={() => copyToClipboard(perfil.comoSeComunicar, 'comoSeComunicar')}
          className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
        >
          {copiedField === 'comoSeComunicar' ? (
            <Check className="w-4 h-4 text-green-600" />
          ) : (
            <Copy className="w-4 h-4 text-primary-400 hover:text-primary-600" />
          )}
        </button>
      </div>

      {/* Características Observadas */}
      <div>
        <h3 className="font-medium text-neutral-900 dark:text-white mb-2">Características Observadas</h3>
        <div className="flex flex-wrap gap-2">
          {perfil.caracteristicasObservadas.map((caracteristica, index) => (
            <span
              key={index}
              className={`px-3 py-1.5 rounded-lg text-sm ${primaryColors.bg} ${primaryColorsDark.bg} ${primaryColors.text} ${primaryColorsDark.text}`}
            >
              {caracteristica}
            </span>
          ))}
        </div>
      </div>

      {/* Evidências do Texto */}
      {perfil.evidenciasTexto.length > 0 && (
        <div>
          <h3 className="font-medium text-neutral-900 dark:text-white mb-3">Evidências do Texto</h3>
          <div className="space-y-2">
            {perfil.evidenciasTexto.map((evidencia, index) => (
              <div
                key={index}
                className="flex items-start gap-2 p-3 bg-neutral-50 dark:bg-neutral-700/30 rounded-lg"
              >
                <Quote className="w-4 h-4 text-neutral-400 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-neutral-600 dark:text-neutral-400 italic">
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
