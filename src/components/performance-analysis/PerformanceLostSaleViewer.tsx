import { useState, useEffect } from 'react';
import { CheckCircle, ArrowLeft, Save, Check, FileDown, Loader2, DollarSign, Pencil, X as XIcon } from 'lucide-react';
import { PerformanceLostSaleAnalysis } from './types';
import { ExecutiveSummary } from './ExecutiveSummary';
import { BehavioralAnalysis } from './BehavioralAnalysis';
import { CriticalObservations } from './CriticalObservations';
import { StageAnalysis } from './StageAnalysis';
import { savePerformanceAnalysis, getTicketValue, updateTicketValue } from '../../lib/dashboard-service';
import { saveAnalysis, type AnalysisType } from '../../lib/saved-analyses-service';
import { useAuth } from '../../hooks/useAuth';
import { exportPerformanceAnalysisToPDF } from '../../lib/pdf-export-service';
import { DominoDaPerda } from './DominoDaPerda';

interface PerformanceLostSaleViewerProps {
  analysis: PerformanceLostSaleAnalysis;
  patientName: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  recordingId?: string | null;
  ticketValue?: string | null; // Valor do ticket para vendas realizadas ou valor perdido para vendas perdidas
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

  // Ticket value editing state
  const [performanceAnalysisId, setPerformanceAnalysisId] = useState<string | null>(null);
  const [currentTicketValue, setCurrentTicketValue] = useState<number | null>(null);
  const [isEditingTicket, setIsEditingTicket] = useState(false);
  const [editTicketValue, setEditTicketValue] = useState('');
  const [isSavingTicket, setIsSavingTicket] = useState(false);

  // Load ticket value from performance_analyses table
  useEffect(() => {
    if (user && patientName && outcome) {
      getTicketValue(user.id, recordingId || null, patientName, outcome)
        .then((record) => {
          if (record) {
            setPerformanceAnalysisId(record.id);
            setCurrentTicketValue(record.ticket_value);
          }
        })
        .catch((err) => console.error('Erro ao carregar ticket value:', err));
    }
  }, [user, recordingId, patientName, outcome]);

  const handleEditTicket = () => {
    setEditTicketValue(currentTicketValue ? currentTicketValue.toFixed(2).replace('.', ',') : '');
    setIsEditingTicket(true);
  };

  const handleCancelEditTicket = () => {
    setIsEditingTicket(false);
    setEditTicketValue('');
  };

  const handleSaveTicket = async () => {
    if (!performanceAnalysisId) return;
    setIsSavingTicket(true);
    try {
      await updateTicketValue(performanceAnalysisId, editTicketValue);
      const cleanValue = editTicketValue.replace(/[R$\s.]/g, '').replace(',', '.');
      const numValue = parseFloat(cleanValue);
      setCurrentTicketValue(!isNaN(numValue) && numValue > 0 ? numValue : null);
      setIsEditingTicket(false);
    } catch (error: any) {
      console.error('Erro ao atualizar valor:', error);
      alert(`Erro ao atualizar valor: ${error.message}`);
    } finally {
      setIsSavingTicket(false);
    }
  };

  const formatTicketCurrency = (value: string) => {
    return value.replace(/[^\d,]/g, '');
  };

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
      {/* Header - Responsivo para Mobile */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shadow-sm">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-3 sm:py-4">
          {/* Linha 1: Voltar + Título + Pontuação */}
          <div className="flex items-center justify-between gap-2 mb-3 sm:mb-0">
            <button
              onClick={onClose}
              className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors text-sm sm:text-base"
            >
              <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Voltar</span>
            </button>

            <div className="text-center flex-1 min-w-0">
              <h1 className="text-base sm:text-2xl font-bold text-gray-900 dark:text-white truncate">
                Análise de Performance - {outcome}
              </h1>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-0.5 sm:mt-1 truncate">
                Paciente: {patientName}
              </p>
              {/* Ticket Value Display/Edit */}
              {performanceAnalysisId && (
                <div className="flex items-center justify-center gap-2 mt-1">
                  {isEditingTicket ? (
                    <div className="flex items-center gap-1.5">
                      <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                      <input
                        type="text"
                        inputMode="decimal"
                        value={editTicketValue}
                        onChange={(e) => setEditTicketValue(formatTicketCurrency(e.target.value))}
                        placeholder="0,00"
                        className="w-28 px-2 py-0.5 text-xs sm:text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveTicket();
                          if (e.key === 'Escape') handleCancelEditTicket();
                        }}
                      />
                      <button
                        onClick={handleSaveTicket}
                        disabled={isSavingTicket}
                        className="p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded transition-colors"
                        title="Salvar"
                      >
                        {isSavingTicket ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={handleCancelEditTicket}
                        className="p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                        title="Cancelar"
                      >
                        <XIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleEditTicket}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-gray-500 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors group"
                      title="Clique para editar o valor"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>
                        {currentTicketValue
                          ? `R$ ${currentTicketValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                          : 'Adicionar valor'
                        }
                      </span>
                      <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="text-right shrink-0">
              <p className="text-[10px] sm:text-xs text-gray-600 dark:text-gray-400 uppercase">
                Pontuação
              </p>
              <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white">
                {averageScore.toFixed(1)}/10
              </p>
            </div>
          </div>

          {/* Linha 2: Botões de ação (em mobile ficam abaixo) */}
          <div className="flex items-center justify-center sm:justify-end gap-2 sm:gap-3 flex-wrap">
            {!viewOnly && (
              <>
                {autoSaved ? (
                  <div className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-lg text-xs sm:text-sm">
                    <Check className="w-4 h-4 sm:w-5 sm:h-5" />
                    <span className="font-medium hidden sm:inline">Salvo Automaticamente</span>
                    <span className="font-medium sm:hidden">Salvo</span>
                  </div>
                ) : (
                  <button
                    onClick={handleSaveAnalysis}
                    disabled={isSaving || isSaved}
                    className={`flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 rounded-lg font-medium transition-colors text-xs sm:text-sm ${
                      isSaved
                        ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 cursor-default'
                        : 'bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50'
                    }`}
                  >
                    {isSaving ? (
                      <>
                        <div className="w-4 h-4 sm:w-5 sm:h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span className="hidden sm:inline">Salvando...</span>
                      </>
                    ) : isSaved ? (
                      <>
                        <Check className="w-4 h-4 sm:w-5 sm:h-5" />
                        <span>Salvo</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4 sm:w-5 sm:h-5" />
                        <span className="hidden sm:inline">Salvar</span>
                      </>
                    )}
                  </button>
                )}
              </>
            )}

            <button
              onClick={handleExportPDF}
              disabled={isExporting}
              className="flex items-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 bg-secondary-600 hover:bg-secondary-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-xs sm:text-sm"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                  <span className="hidden sm:inline">Gerando...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span>Exportar PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Executive Summary */}
        <ExecutiveSummary data={analysis.executiveSummary} outcome={outcome} />

        {/* Dominó da Perda (apenas Venda Perdida) */}
        {analysis.dominoDaPerda && (
          <DominoDaPerda data={analysis.dominoDaPerda} />
        )}

        {/* Grid: Behavioral Analysis + Critical Observations */}
        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          <BehavioralAnalysis data={analysis.behavioralAnalysis} />
          <CriticalObservations data={analysis.criticalObservations} outcome={outcome} />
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
              <StageAnalysis key={stage.stageNumber} data={stage} outcome={outcome} />
            ))}
          </div>
        </div>

        {/* Summary Footer */}
        <div className="bg-gradient-to-r from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20 rounded-xl p-6 border border-primary-200 dark:border-primary-800">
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
