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
          bg: 'bg-[#DCFCE7] dark:bg-primary-900/30',
          text: 'text-[#16A34A] dark:text-primary-200',
          border: 'border-[#DCFCE7] dark:border-primary-700',
          badge: 'bg-[#22C55E] text-white',
        };
      case 'complementar':
        return {
          label: 'Complementar',
          bg: 'bg-blue-50 dark:bg-blue-950/40',
          text: 'text-blue-800 dark:text-blue-200',
          border: 'border-blue-200 dark:border-blue-800',
          badge: 'bg-blue-500 text-white',
        };
      case 'futuro':
        return {
          label: 'Futuro',
          bg: 'bg-[#F0FDF4]',
          text: 'text-[#414749]',
          border: 'border-[#DCFCE7]',
          badge: 'bg-[#F0FDF4]0 text-white',
        };
      default:
        return {
          label: prioridade,
          bg: 'bg-[#F0FDF4]',
          text: 'text-[#414749]',
          border: 'border-[#DCFCE7]',
          badge: 'bg-[#F0FDF4]0 text-white',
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
        className={`border ${config.border} ${config.bg} rounded-[14px] overflow-hidden`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#DCFCE7]">
          <div className="flex items-center gap-3">
            <Sparkles className={`w-5 h-5 ${config.text}`} />
            <h4 className={`font-medium ${config.text}`}>
              {oportunidade.protocolo}
            </h4>
          </div>
          <div className="flex items-center gap-2">
            {oportunidade.valorEstimado && (
              <span className="flex items-center gap-1 text-sm text-green-700 font-medium">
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
              <p className="text-xs text-[#6B7A7D] mb-1.5">
                Problemas que resolve:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {oportunidade.problemasRelacionados.map((problema, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#DCFCE7] rounded text-xs text-[#414749]"
                  >
                    <Tag className="w-3 h-3" />
                    {problema}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Momento de Abordagem */}
          <div className="flex items-center gap-2 text-sm text-[#6B7A7D]">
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
            className="absolute top-2 right-2 p-1.5 rounded hover:bg-[#DCFCE7] opacity-0 group-hover:opacity-100 transition-opacity"
          >
            {copiedField === `oportunidade-${oportunidade.prioridade}-${index}` ? (
              <Check className="w-4 h-4 text-green-600" />
            ) : (
              <Copy className="w-4 h-4 text-[#6B7A7D]" />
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
          <h3 className="text-sm font-medium text-[#16A34A] dark:text-primary-300 uppercase mb-3">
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
          <h3 className="text-sm font-medium text-[#6B7A7D] uppercase mb-3">
            Para o Futuro
          </h3>
          <div className="space-y-3">
            {futuros.map((o, i) => renderOportunidade(o, i))}
          </div>
        </div>
      )}

      {/* Summary */}
      <div className="bg-gradient-to-r from-green-50 to-primary-50 dark:from-green-900/20 dark:to-primary-900/20 rounded-[14px] p-4">
        <div className="flex items-center gap-3 text-sm">
          <DollarSign className="w-5 h-5 text-green-600" />
          <span className="text-[#414749]">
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
