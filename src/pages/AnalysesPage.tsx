// Analyses Page - UI Only (No business logic)

import { useState } from 'react';
import { Plus, FileText } from 'lucide-react';
import { AnalysisUploadModal } from '../components/analysis/AnalysisUploadModal';
import { BriefingSpinViewer } from '../components/briefing-spin/BriefingSpinViewer';
import { PerformanceLostSaleViewer } from '../components/performance-analysis/PerformanceLostSaleViewer';
import { BriefingSpin } from '../lib/types';
import { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';

type ViewMode = 'list' | 'briefing' | 'performance';

export function AnalysesPage() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [currentBriefing, setCurrentBriefing] = useState<BriefingSpin | null>(null);
  const [currentPerformanceAnalysis, setCurrentPerformanceAnalysis] = useState<{
    analysis: PerformanceLostSaleAnalysis;
    patientName: string;
    outcome: 'Venda Realizada' | 'Venda Perdida';
  } | null>(null);

  const handleBriefingGenerated = (briefing: BriefingSpin) => {
    setCurrentBriefing(briefing);
    setViewMode('briefing');
  };

  const handlePerformanceAnalysisGenerated = (
    analysis: PerformanceLostSaleAnalysis,
    patientName: string,
    outcome: 'Venda Realizada' | 'Venda Perdida'
  ) => {
    setCurrentPerformanceAnalysis({ analysis, patientName, outcome });
    setViewMode('performance');
  };

  const handleBack = () => {
    setCurrentBriefing(null);
    setCurrentPerformanceAnalysis(null);
    setViewMode('list');
  };

  return (
    <>
      <AnalysisUploadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onBriefingGenerated={handleBriefingGenerated}
        onPerformanceAnalysisGenerated={handlePerformanceAnalysisGenerated}
      />

      <div className="p-4 sm:p-6">
        {/* Show Briefing Viewer if briefing was generated */}
        {viewMode === 'briefing' && currentBriefing ? (
          <div>
            <button
              onClick={handleBack}
              className="mb-4 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors flex items-center gap-2"
            >
              ← Voltar
            </button>
            <BriefingSpinViewer briefing={currentBriefing} />
          </div>
        ) : viewMode === 'performance' && currentPerformanceAnalysis ? (
          <PerformanceLostSaleViewer
            analysis={currentPerformanceAnalysis.analysis}
            patientName={currentPerformanceAnalysis.patientName}
            outcome={currentPerformanceAnalysis.outcome}
            onClose={handleBack}
          />
        ) : (
          <>
            {/* Header */}
            <div className="mb-4 sm:mb-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 mb-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
                    Análises
                  </h1>
                  <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mt-1">
                    Gerencie e visualize todas as suas análises de consultas
                  </p>
                </div>

                <button
                  onClick={() => setIsModalOpen(true)}
                  className="flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors w-full sm:w-auto text-sm sm:text-base"
                >
                  <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
                  Nova Análise
                </button>
              </div>
            </div>

            {/* Empty State */}
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileText className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                Nenhuma análise encontrada
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Comece criando sua primeira análise
              </p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
              >
                Criar Análise
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
