import { useState } from 'react';
import { CheckCircle, ArrowLeft, Save, Check, FileDown, Loader2 } from 'lucide-react';
import { PerformanceLostSaleAnalysis } from './types';
import { ExecutiveSummary } from './ExecutiveSummary';
import { BehavioralAnalysis } from './BehavioralAnalysis';
import { CriticalObservations } from './CriticalObservations';
import { StageAnalysis } from './StageAnalysis';
import { savePerformanceAnalysis } from '../../lib/dashboard-service';
import { saveAnalysis, type AnalysisType } from '../../lib/saved-analyses-service';
import { useAuth } from '../../hooks/useAuth';
import { exportPerformanceAnalysisToPDF } from '../../lib/pdf-export-service';
import { BriefingSpinMedos } from '../briefing-spin/BriefingSpinMedos';
import { DominoDaPerda } from './DominoDaPerda';
import { AnalisePerfilComportamental } from './AnalisePerfilComportamental';

interface PerformanceLostSaleViewerProps {
  analysis: PerformanceLostSaleAnalysis;
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  recordingId?: string | null;
  ticketValue?: string | null; // Valor do ticket para vendas realizadas
  autoSaved?: boolean; // Flag to indicate if analysis was auto-saved from audio
  viewOnly?: boolean; // Flag to hide save actions (for viewing saved analyses)
  onClose: () => void;
}

export function PerformanceLostSaleViewer({
  analysis,
  patientName,
  outcome,
  recordingId,
  ticketValue,
  autoSaved = false,
  viewOnly = false,
  onClose,
}: PerformanceLostSaleViewerProps) {
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(autoSaved);
  const [isExporting, setIsExporting] = useState(false);

  const totalScore = analysis.stages.reduce((sum, stage) => sum + stage.score, 0);
  const maxTotalScore = analysis.stages.length * 10;
  const averageScore = (totalScore / maxTotalScore) * 10;

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      await exportPerformanceAnalysisToPDF(analysis, patientName, outcome);
      alert('✅ PDF exportado com sucesso!');
    } catch (error) {
      console.error('Erro ao exportar PDF:', error);
      alert('❌ Erro ao exportar PDF. Tente novamente.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveAnalysis = async () => {
    if (!user) {
      alert('Você precisa estar autenticado para salvar a análise');
      return;
    }

    setIsSaving(true);
    try {
      // Salvar no dashboard (para métricas)
      await savePerformanceAnalysis(
        user.id,
        recordingId || null,
        patientName,
        outcome,
        analysis,
        ticketValue
      );

      // Salvar no histórico de análises (para visualização)
      const analysisType: AnalysisType =
        outcome === 'Venda Realizada'
          ? 'performance_venda_realizada'
          : 'performance_venda_perdida';

      await saveAnalysis({
        userId: user.id,
        recordingId: recordingId || null,
        patientName,
        analysisType,
        analysisData: analysis,
      });

      setIsSaved(true);
      alert('✅ Análise salva com sucesso!');
    } catch (error: any) {
      console.error('Erro ao salvar análise:', error);
      alert(`❌ Erro ao salvar análise: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10 shadow-sm">
        <div className="max-w-6xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={onClose}
              className="flex items-center gap-2 px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Voltar</span>
            </button>

            <div className="text-center">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                Análise de Performance - {outcome}
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Paciente: {patientName}
              </p>
            </div>

            <div className="flex items-center gap-3">
              {!viewOnly && (
                <>
                  {autoSaved ? (
                    <div className="flex items-center gap-2 px-4 py-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-lg">
                      <Check className="w-5 h-5" />
                      <span className="font-medium">Análise Salva Automaticamente</span>
                    </div>
                  ) : (
                    <button
                      onClick={handleSaveAnalysis}
                      disabled={isSaving || isSaved}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                        isSaved
                          ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 cursor-default'
                          : 'bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50'
                      }`}
                    >
                      {isSaving ? (
                        <>
                          <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Salvando...
                        </>
                      ) : isSaved ? (
                        <>
                          <Check className="w-5 h-5" />
                          Salvo
                        </>
                      ) : (
                        <>
                          <Save className="w-5 h-5" />
                          Salvar Análise
                        </>
                      )}
                    </button>
                  )}
                </>
              )}

              <button
                onClick={handleExportPDF}
                disabled={isExporting}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Gerando PDF...
                  </>
                ) : (
                  <>
                    <FileDown className="w-5 h-5" />
                    Exportar PDF
                  </>
                )}
              </button>

              <div className="text-right">
                <p className="text-xs text-gray-600 dark:text-gray-400 uppercase">
                  Pontuação Geral
                </p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                  {averageScore.toFixed(1)}/10
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Executive Summary */}
        <ExecutiveSummary data={analysis.executiveSummary} />

        {/* Medos Identificados e Estratégia de Abordagem */}
        {analysis.fearsAnalysis && (
          <BriefingSpinMedos
            medos={analysis.fearsAnalysis}
            pacienteNome={patientName}
            perfilComportamental={
              analysis.behavioralAnalysis.profileIdentified as 'Dominante' | 'Influente' | 'Estável' | 'Analítico'
            }
          />
        )}

        {/* Dominó da Perda */}
        {analysis.dominoDaPerda && (
          <DominoDaPerda data={analysis.dominoDaPerda} />
        )}

        {/* Análise de Perfil Comportamental Detalhada */}
        {analysis.analisePerfilDetalhada && (
          <AnalisePerfilComportamental data={analysis.analisePerfilDetalhada} />
        )}

        {/* Grid: Behavioral Analysis + Critical Observations */}
        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          <BehavioralAnalysis data={analysis.behavioralAnalysis} />
          <CriticalObservations data={analysis.criticalObservations} />
        </div>

        {/* Análise Completa das Etapas */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                Análise Completa das Etapas
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                {analysis.stages.length} etapas avaliadas • Clique para expandir
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {analysis.stages.map((stage) => (
              <StageAnalysis key={stage.stageNumber} data={stage} />
            ))}
          </div>
        </div>

        {/* Summary Footer */}
        <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-xl p-6 border border-blue-200 dark:border-blue-800">
          <div className="text-center">
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
              Análise concluída com sucesso
            </p>
            <p className="text-lg font-semibold text-gray-900 dark:text-white">
              Pontuação Total: {totalScore}/{maxTotalScore} pontos ({averageScore.toFixed(1)}/10)
            </p>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
              Use os insights acima para melhorar suas próximas consultas
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
