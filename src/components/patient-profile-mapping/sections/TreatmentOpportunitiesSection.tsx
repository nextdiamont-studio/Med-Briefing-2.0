// Seção de Oportunidades de Tratamento
import React from 'react';
import { Copy, Check, Sparkles, Clock, DollarSign, Tag } from 'lucide-react';
import type { OportunidadeTratamento } from '../../../lib/patient-profile-mapping-types';

interface TreatmentOpportunitiesSectionProps {
  oportunidades: OportunidadeTratamento[];
  copyToClipboard: (text: string, fieldId: string) => void;
  copiedField: string | null;
}

export function TreatmentOpportunitiesSection({
  oportunidades,
  copyToClipboard,
  copiedField,
}: TreatmentOpportunitiesSectionProps) {
  const getPriorityConfig = (prioridade: string) => {
    switch (prioridade) {
      case 'principal':
        return {
          label: 'Principal',
          bg: 'bg-primary-100 dark:bg-primary-900/30',
          text: 'text-primary-800 dark:text-primary-200',
          border: 'border-primary-300 dark:border-primary-700',
          badge: 'bg-primary-600 text-white',
        };
      case 'complementar':
        return {
          label: 'Complementar',
          bg: 'bg-blue-50 dark:bg-blue-900/20',
          text: 'text-blue-800 dark:text-blue-200',
          border: 'border-blue-200 dark:border-blue-800',
          badge: 'bg-blue-500 text-white',
        };
      case 'futuro':
        return {
          label: 'Futuro',
          bg: 'bg-neutral-50 dark:bg-neutral-800',
          text: 'text-neutral-700 dark:text-neutral-300',
          border: 'border-neutral-200 dark:border-neutral-700',
          badge: 'bg-neutral-500 text-white',
        };
      default:
        return {
          label: prioridade,
          bg: 'bg-neutral-50 dark:bg-neutral-800',
          text: 'text-neutral-700 dark:text-neutral-300',
          border: 'border-neutral-200 dark:border-neutral-700',
          badge: 'bg-neutral-500 text-white',
        };
    }
  };

  // Agrupar por prioridade
  const principais = oportunidades.filter((o) => o.prioridade === 'principal');
  const complementares = oportunidades.filter((o) => o.prioridade === 'complementar');
  const futuros = oportunidades.filter((o) => o.prioridade === 'futuro');

  const renderOportunidade = (oportunidade: OportunidadeTratamento, index: number) => {
    const config = getPriorityConfig(oportunidade.prioridade);

    return (
      <div
        key={`${oportunidade.prioridade}-${index}`}
        className={`border ${config.border} ${config.bg} rounded-lg overflow-hidden`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center gap-3">
            <Sparkles className={`w-5 h-5 ${config.text}`} />
            <h4 className={`font-medium ${config.text}`}>
              {oportunidade.protocolo}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            {oportunidade.valorEstimado && (
              <span className="flex items-center gap-1 text-sm text-green-700 dark:text-green-400 font-medium">
                <DollarSign className="w-4 h-4" />
                {oportunidade.valorEstimado}
              </span>
            )}
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${config.badge}`}>
              {config.label}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3 relative group">
          {/* Motivação */}
          <div>
            <p className={`text-sm ${config.text}`}>
              {oportunidade.motivacao}
            </p>
          </div>

          {/* Problemas Relacionados */}
          {oportunidade.problemasRelacionados.length > 0 && (
            <div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                Problemas que resolve:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {oportunidade.problemasRelacionados.map((problema, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-neutral-100 dark:bg-neutral-700 rounded text-xs text-neutral-700 dark:text-neutral-300"
                  >
                    <Tag className="w-3 h-3" />
                    {problema}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Momento de Abordagem */}
          <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
            <Clock className="w-4 h-4" />
            <span>
              <strong>Quando apresentar:</strong> {oportunidade.momentoAbordagem}
            </span>
          </div>

          {/* Copy Button */}
          <button
            onClick={() => {
              const text = `${oportunidade.protocolo}\n\nMotivação: ${oportunidade.motivacao}\n\nValor: ${oportunidade.valorEstimado || 'A definir'}\n\nMomento: ${oportunidade.momentoAbordagem}`;
              copyToClipboard(text, `oportunidade-${oportunidade.prioridade}-${index}`);
            }}
            className="absolute top-2 right-2 p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {copiedField === `oportunidade-${oportunidade.prioridade}-${index}` ? (
              <Check className="w-4 h-4 text-green-600" />
            ) : (
              <Copy className="w-4 h-4 text-neutral-400" />
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Principais */}
      {principais.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-primary-700 dark:text-primary-300 uppercase mb-3">
            Tratamentos Principais
          </h3>
          <div className="space-y-3">
            {principais.map((o, i) => renderOportunidade(o, i))}
          </div>
        </div>
      )}

      {/* Complementares */}
      {complementares.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-blue-700 dark:text-blue-300 uppercase mb-3">
            Tratamentos Complementares
          </h3>
          <div className="space-y-3">
            {complementares.map((o, i) => renderOportunidade(o, i))}
          </div>
        </div>
      )}

      {/* Futuros */}
      {futuros.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-neutral-600 dark:text-neutral-400 uppercase mb-3">
            Para o Futuro
          </h3>
          <div className="space-y-3">
            {futuros.map((o, i) => renderOportunidade(o, i))}
          </div>
        </div>
      )}

      {/* Summary */}
      <div className="bg-gradient-to-r from-green-50 to-primary-50 dark:from-green-900/20 dark:to-primary-900/20 rounded-lg p-4">
        <div className="flex items-center gap-3 text-sm">
          <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
          <span className="text-neutral-700 dark:text-neutral-300">
            <strong>Potencial total:</strong>{' '}
            {oportunidades
              .filter((o) => o.valorEstimado)
              .map((o) => o.valorEstimado)
              .join(' + ') || 'A calcular'}
          </span>
        </div>
      </div>
    </div>
  );
}
