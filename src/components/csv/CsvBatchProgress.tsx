// Componente de Progresso para Processamento em Lote de CSV
// Mostra o status de cada registro sendo processado

import React from 'react';
import { Loader2, CheckCircle2, XCircle, AlertTriangle, FileSpreadsheet, Clock } from 'lucide-react';

// ==================================
// TIPOS
// ==================================

export interface BatchItem {
  index: number;
  patientName: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  error?: string;
  result?: any;
}

interface CsvBatchProgressProps {
  items: BatchItem[];
  currentIndex: number;
  totalItems: number;
  analysisType: string;
  onCancel?: () => void;
  isComplete: boolean;
}

// ==================================
// COMPONENTE
// ==================================

export function CsvBatchProgress({
  items,
  currentIndex,
  totalItems,
  analysisType,
  onCancel,
  isComplete,
}: CsvBatchProgressProps) {
  const completedCount = items.filter(i => i.status === 'completed').length;
  const errorCount = items.filter(i => i.status === 'error').length;
  const progressPercent = Math.round((completedCount / totalItems) * 100);

  const getAnalysisTypeLabel = () => {
    switch (analysisType) {
      case 'briefing':
        return 'Briefings SPIN';
      case 'performance':
        return 'Análises de Performance';
      case 'secretary':
        return 'Relatórios de Secretária';
      case 'profile':
        return 'Mapeamentos de Perfil';
      default:
        return 'Análises';
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h3 className="font-semibold text-gray-900 dark:text-white">
                Processando {getAnalysisTypeLabel()}
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {isComplete
                  ? `Processamento concluído`
                  : `Processando ${currentIndex + 1} de ${totalItems}...`
                }
              </p>
            </div>
          </div>

          {!isComplete && onCancel && (
            <button
              onClick={onCancel}
              className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
            >
              Cancelar
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="p-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="text-gray-600 dark:text-gray-400">Progresso</span>
          <span className="font-medium text-gray-900 dark:text-white">{progressPercent}%</span>
        </div>
        <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              isComplete && errorCount === 0
                ? 'bg-green-600'
                : isComplete && errorCount > 0
                ? 'bg-yellow-500'
                : 'bg-blue-600'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Stats */}
        <div className="flex items-center gap-6 mt-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-600" />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              <span className="font-medium text-green-600">{completedCount}</span> concluídos
            </span>
          </div>
          {errorCount > 0 && (
            <div className="flex items-center gap-2">
              <XCircle className="w-4 h-4 text-red-600" />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                <span className="font-medium text-red-600">{errorCount}</span> erros
              </span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-gray-400" />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              <span className="font-medium">{totalItems - completedCount - errorCount}</span> restantes
            </span>
          </div>
        </div>
      </div>

      {/* Items List */}
      <div className="max-h-60 overflow-y-auto border-t border-gray-200 dark:border-gray-700">
        {items.map((item) => (
          <div
            key={item.index}
            className={`flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-700 last:border-b-0 ${
              item.status === 'processing' ? 'bg-blue-50 dark:bg-blue-900/20' : ''
            }`}
          >
            <div className="flex items-center gap-3">
              {/* Status Icon */}
              {item.status === 'pending' && (
                <div className="w-6 h-6 rounded-full border-2 border-gray-300 dark:border-gray-600" />
              )}
              {item.status === 'processing' && (
                <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              )}
              {item.status === 'completed' && (
                <CheckCircle2 className="w-6 h-6 text-green-600" />
              )}
              {item.status === 'error' && (
                <XCircle className="w-6 h-6 text-red-600" />
              )}

              {/* Patient Name */}
              <div>
                <p className={`text-sm font-medium ${
                  item.status === 'error'
                    ? 'text-red-600'
                    : 'text-gray-900 dark:text-white'
                }`}>
                  {item.patientName || `Registro #${item.index}`}
                </p>
                {item.error && (
                  <p className="text-xs text-red-500 mt-0.5">{item.error}</p>
                )}
              </div>
            </div>

            {/* Status Badge */}
            <span className={`px-2 py-1 text-xs rounded-full ${
              item.status === 'pending'
                ? 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                : item.status === 'processing'
                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'
                : item.status === 'completed'
                ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300'
                : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'
            }`}>
              {item.status === 'pending' && 'Aguardando'}
              {item.status === 'processing' && 'Processando...'}
              {item.status === 'completed' && 'Concluído'}
              {item.status === 'error' && 'Erro'}
            </span>
          </div>
        ))}
      </div>

      {/* Complete Message */}
      {isComplete && (
        <div className={`p-4 ${
          errorCount === 0
            ? 'bg-green-50 dark:bg-green-900/20'
            : 'bg-yellow-50 dark:bg-yellow-900/20'
        }`}>
          <div className="flex items-center gap-3">
            {errorCount === 0 ? (
              <CheckCircle2 className="w-6 h-6 text-green-600" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-yellow-600" />
            )}
            <div>
              <p className={`font-medium ${
                errorCount === 0
                  ? 'text-green-800 dark:text-green-200'
                  : 'text-yellow-800 dark:text-yellow-200'
              }`}>
                {errorCount === 0
                  ? 'Todos os registros foram processados com sucesso!'
                  : `Processamento concluído com ${errorCount} erro(s)`
                }
              </p>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                {completedCount} {getAnalysisTypeLabel().toLowerCase()} foram gerados e salvos automaticamente.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CsvBatchProgress;
