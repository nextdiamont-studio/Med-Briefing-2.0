// Seção de Resumo Executivo
import React from 'react';
import { AlertTriangle, TrendingUp, Target, Copy, Check } from 'lucide-react';
import type { ResumoExecutivo, DISCProfile } from '../../../lib/patient-profile-mapping-types';
import { DISC_COLORS, DISC_COLORS_DARK, DISC_LABELS } from '../../../lib/patient-profile-mapping-types';

interface ExecutiveSummarySectionProps {
  resumo: ResumoExecutivo;
  perfilIdentificado: DISCProfile;
  copyToClipboard: (text: string, fieldId: string) => void;
  copiedField: string | null;
}

export function ExecutiveSummarySection({
  resumo,
  perfilIdentificado,
  copyToClipboard,
  copiedField,
}: ExecutiveSummarySectionProps) {
  const discColors = DISC_COLORS[perfilIdentificado];
  const discColorsDark = DISC_COLORS_DARK[perfilIdentificado];

  const getRiskColor = (nivel: string) => {
    switch (nivel) {
      case 'alto':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'medio':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'baixo':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      default:
        return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-300';
    }
  };

  const getTicketColor = (nivel: string) => {
    switch (nivel) {
      case 'alto':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'medio':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'baixo':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      default:
        return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-300';
    }
  };

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 overflow-hidden">
      {/* Header */}
      <div className={`px-4 py-3 ${discColors.bg} ${discColorsDark.bg} border-b ${discColors.border} ${discColorsDark.border}`}>
        <h2 className={`text-lg font-semibold ${discColors.text} ${discColorsDark.text}`}>
          Resumo Executivo
        </h2>
      </div>

      <div className="p-4 sm:p-6 space-y-6">
        {/* Visão Geral */}
        <div className="relative group">
          <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
            {resumo.visaoGeral}
          </p>
          <button
            onClick={() => copyToClipboard(resumo.visaoGeral, 'visaoGeral')}
            className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {copiedField === 'visaoGeral' ? (
              <Check className="w-4 h-4 text-green-600" />
            ) : (
              <Copy className="w-4 h-4 text-neutral-400 hover:text-neutral-600" />
            )}
          </button>
        </div>

        {/* Grid de Pontos e Oportunidades */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* Pontos de Atenção */}
          <div className="bg-red-50 dark:bg-red-900/10 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
              <h3 className="font-medium text-red-800 dark:text-red-300">Pontos de Atenção</h3>
            </div>
            <ul className="space-y-2">
              {resumo.pontosAtencao.map((ponto, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
                  <span className="text-red-500 mt-1">•</span>
                  {ponto}
                </li>
              ))}
            </ul>
          </div>

          {/* Oportunidades */}
          <div className="bg-green-50 dark:bg-green-900/10 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="w-5 h-5 text-green-600 dark:text-green-400" />
              <h3 className="font-medium text-green-800 dark:text-green-300">Oportunidades</h3>
            </div>
            <ul className="space-y-2">
              {resumo.oportunidades.map((oportunidade, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-green-700 dark:text-green-300">
                  <span className="text-green-500 mt-1">•</span>
                  {oportunidade}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Estratégia Recomendada */}
        <div className="bg-primary-50 dark:bg-primary-900/20 rounded-lg p-4">
          <div className="flex items-center gap-2 mb-2">
            <Target className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            <h3 className="font-medium text-primary-800 dark:text-primary-300">Estratégia Recomendada</h3>
          </div>
          <p className="text-primary-700 dark:text-primary-300">
            {resumo.estrategiaRecomendada}
          </p>
        </div>

        {/* Badges de Risco e Ticket */}
        <div className="flex flex-wrap gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-neutral-500">Risco de Perda:</span>
            <span className={`px-2 py-1 rounded text-xs font-medium ${getRiskColor(resumo.riscoPerca.nivel)}`}>
              {resumo.riscoPerca.nivel.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-neutral-500">Potencial de Ticket:</span>
            <span className={`px-2 py-1 rounded text-xs font-medium ${getTicketColor(resumo.potencialTicket.nivel)}`}>
              {resumo.potencialTicket.nivel.toUpperCase()}
              {resumo.potencialTicket.estimativa && ` - ${resumo.potencialTicket.estimativa}`}
            </span>
          </div>
        </div>

        {/* Objetivos da Consulta */}
        <div>
          <h3 className="font-medium text-neutral-900 dark:text-white mb-2">Objetivos da Consulta</h3>
          <div className="flex flex-wrap gap-2">
            {resumo.objetivosConsulta.map((objetivo, index) => (
              <span
                key={index}
                className="px-3 py-1.5 bg-neutral-100 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300 rounded-lg text-sm"
              >
                {objetivo}
              </span>
            ))}
          </div>
        </div>

        {/* Erros Fatais */}
        <div className="bg-neutral-50 dark:bg-neutral-700/30 rounded-lg p-4">
          <h3 className="font-medium text-neutral-900 dark:text-white mb-3">Erros Fatais a Evitar</h3>
          <div className="grid sm:grid-cols-2 gap-2">
            {resumo.errosFatais.map((erro, index) => (
              <div
                key={index}
                className="flex items-start gap-2 text-sm text-neutral-600 dark:text-neutral-400"
              >
                <span className="text-red-500 flex-shrink-0">❌</span>
                <span>{erro.replace(/^❌\s*/, '')}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
