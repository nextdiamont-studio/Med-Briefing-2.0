// Seção de Casos Relacionados
import React from 'react';
import { Copy, Check, User, Star, ArrowRight } from 'lucide-react';
import type { CasoRelacionado } from '../../../lib/patient-profile-mapping-types';

interface RelatedCasesSectionProps {
  casos: CasoRelacionado[];
  copyToClipboard: (text: string, fieldId: string) => void;
  copiedField: string | null;
}

export function RelatedCasesSection({
  casos,
  copyToClipboard,
  copiedField,
}: RelatedCasesSectionProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-neutral-500 dark:text-neutral-400">
        {casos.length} casos de sucesso relevantes para usar como referência
      </p>

      <div className="grid gap-4">
        {casos.map((caso, index) => (
          <div
            key={index}
            className="border border-neutral-200 dark:border-neutral-700 rounded-lg overflow-hidden hover:border-primary-300 dark:hover:border-primary-700 transition-colors"
          >
            {/* Case Header */}
            <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-primary-50 to-transparent dark:from-primary-900/20">
              <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900/30">
                <User className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-neutral-900 dark:text-white">
                  {caso.titulo}
                </h4>
                {caso.investimento && (
                  <p className="text-sm text-primary-600 dark:text-primary-400 font-medium">
                    {caso.investimento}
                  </p>
                )}
              </div>
              <Star className="w-5 h-5 text-yellow-500" />
            </div>

            {/* Case Content */}
            <div className="p-4 space-y-4 relative group">
              {/* Situação Inicial */}
              <div>
                <h5 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase mb-1">
                  Situação Inicial
                </h5>
                <p className="text-sm text-neutral-700 dark:text-neutral-300">
                  {caso.situacaoInicial}
                </p>
              </div>

              {/* Protocolo e Resultado */}
              <div className="flex items-start gap-4">
                <ArrowRight className="w-4 h-4 text-neutral-400 flex-shrink-0 mt-1" />
                <div className="flex-1 grid sm:grid-cols-2 gap-4">
                  <div>
                    <h5 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase mb-1">
                      Protocolo
                    </h5>
                    <p className="text-sm text-neutral-700 dark:text-neutral-300">
                      {caso.protocoloRealizado}
                    </p>
                  </div>
                  <div>
                    <h5 className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase mb-1">
                      Resultado
                    </h5>
                    <p className="text-sm text-green-700 dark:text-green-400 font-medium">
                      {caso.resultadoAlcancado}
                    </p>
                  </div>
                </div>
              </div>

              {/* Por que é Relevante */}
              <div className="bg-primary-50 dark:bg-primary-900/20 rounded-lg p-3">
                <h5 className="text-xs font-medium text-primary-600 dark:text-primary-400 uppercase mb-1">
                  Por que é relevante para este paciente
                </h5>
                <p className="text-sm text-primary-800 dark:text-primary-200">
                  {caso.porqueRelevante}
                </p>
              </div>

              {/* Copy Button */}
              <button
                onClick={() => {
                  const fullCase = `${caso.titulo}\n\nSituação Inicial: ${caso.situacaoInicial}\n\nProtocolo: ${caso.protocoloRealizado}\n\nResultado: ${caso.resultadoAlcancado}\n\nRelevância: ${caso.porqueRelevante}`;
                  copyToClipboard(fullCase, `caso-${index}`);
                }}
                className="absolute top-2 right-2 p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                {copiedField === `caso-${index}` ? (
                  <Check className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4 text-neutral-400" />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Tip */}
      <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-3 text-sm text-yellow-800 dark:text-yellow-200">
        <strong>Dica:</strong> Use estes casos como prova social durante a consulta.
        Mencione casos com situações similares às do paciente para criar conexão e confiança.
      </div>
    </div>
  );
}
