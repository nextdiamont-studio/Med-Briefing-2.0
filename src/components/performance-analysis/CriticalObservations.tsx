import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { CriticalObservations as CriticalObservationsType } from './types';

interface CriticalObservationsProps {
  data: CriticalObservationsType;
  outcome?: 'Venda Realizada' | 'Venda Perdida';
}

export function CriticalObservations({ data, outcome }: CriticalObservationsProps) {
  const isVendaRealizada = outcome === 'Venda Realizada';
  return (
    <div className="bg-white rounded-[14px] shadow-lg p-6 mb-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900 rounded-[14px] flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-amber-600 dark:text-amber-400" />
        </div>
        <h2 className="text-2xl font-bold text-[#414749]">
          Observações Críticas
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {/* Pontos de Controle Essenciais */}
        <div>
          <h3 className="text-sm font-bold text-[#414749] mb-3">
            Pontos de Controle Essenciais
          </h3>
          <div className="space-y-2">
            {data.essentialControlPoints.map((point, index) => (
              <div
                key={index}
                className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-[14px]"
              >
                <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-green-800 dark:text-green-200">
                  {point}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Erros Fatais */}
        <div>
          <h3 className="text-sm font-bold text-[#414749] mb-3">
            {isVendaRealizada ? 'Pontos de Atenção' : 'Erros Fatais'}
          </h3>
          <div className="space-y-2">
            {data.fatalErrors.map((error, index) => (
              <div
                key={index}
                className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-[14px]"
              >
                <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-800 dark:text-red-200">
                  {error}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
