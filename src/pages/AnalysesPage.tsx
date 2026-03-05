// Analyses Page - UI Only (No business logic)

import { useState, useEffect } from 'react';
import { Plus, FileText, Trash2, Eye, Filter, Search, Calendar, Loader2, AlertCircle, DollarSign, Pencil, Check, X as XIcon } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { AnalysisUploadModal } from '../components/analysis/AnalysisUploadModal';
import { BriefingSpinViewer } from '../components/briefing-spin/BriefingSpinViewer';
import { PerformanceLostSaleViewer } from '../components/performance-analysis/PerformanceLostSaleViewer';
import { SecretaryReportViewer } from '../components/secretary-report/SecretaryReportViewer';
import { SecretaryClosingViewer } from '../components/secretary-report/SecretaryClosingViewer';
import { BriefingSpin } from '../lib/types';
import { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import { SecretaryReport } from '../lib/secretary-report-types';
import { SecretaryClosingReport } from '../lib/secretary-closing-types';
import {
  getSavedAnalyses,
  deleteSavedAnalysis,
  getAnalysisTypeLabel,
  getAnalysisTypeColor,
  type SavedAnalysis,
  type AnalysisType,
} from '../lib/saved-analyses-service';
import { getAllTicketValues, updateTicketValue } from '../lib/dashboard-service';

type ViewMode = 'list' | 'briefing' | 'performance' | 'secretary' | 'secretary_closing';

export function AnalysesPage() {
  const { user } = useAuth();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [currentBriefing, setCurrentBriefing] = useState<BriefingSpin | null>(null);
  const [currentPerformanceAnalysis, setCurrentPerformanceAnalysis] = useState<{
    analysis: PerformanceLostSaleAnalysis;
    patientName: string;
    outcome: 'Venda Realizada' | 'Venda Perdida';
    ticketValue?: string;
    recordingId?: string | null;
  } | null>(null);
  const [currentSecretaryReport, setCurrentSecretaryReport] = useState<SecretaryReport | null>(null);
  const [currentSecretaryClosing, setCurrentSecretaryClosing] = useState<SecretaryClosingReport | null>(null);
  const [savedAnalyses, setSavedAnalyses] = useState<SavedAnalysis[]>([]);
  const [filteredAnalyses, setFilteredAnalyses] = useState<SavedAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<AnalysisType | 'all'>('all');
  const [viewingSavedAnalysis, setViewingSavedAnalysis] = useState<SavedAnalysis | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Ticket value editing
  const [ticketMap, setTicketMap] = useState<Map<string, { perfId: string; value: number | null }>>(new Map());
  const [editingTicketId, setEditingTicketId] = useState<string | null>(null);
  const [editTicketValue, setEditTicketValue] = useState('');
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      loadSavedAnalyses();
    }
  }, [user]);

  useEffect(() => {
    let filtered = savedAnalyses;

    if (filterType !== 'all') {
      filtered = filtered.filter((a) => a.analysis_type === filterType);
    }

    if (searchTerm) {
      filtered = filtered.filter((a) =>
        a.patient_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredAnalyses(filtered);
  }, [savedAnalyses, filterType, searchTerm]);

  const loadSavedAnalyses = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const [data, ticketValues] = await Promise.all([
        getSavedAnalyses(user.id),
        getAllTicketValues(user.id),
      ]);
      // Filtrar análises de aderência ao perfil e protocolos - possuem páginas próprias
      const filteredData = data.filter(a => a && a.analysis_type && a.analysis_type !== 'profile_adherence' && a.analysis_type !== 'protocolo');
      setSavedAnalyses(filteredData);
      setFilteredAnalyses(filteredData);

      // Build ticket value lookup map: key = "recording_id|patient_name|outcome"
      const map = new Map<string, { perfId: string; value: number | null }>();
      ticketValues.forEach((tv) => {
        const key = `${tv.recording_id || ''}|${tv.patient_name}|${tv.outcome}`;
        // Keep the most recent one (already sorted desc)
        if (!map.has(key)) {
          map.set(key, { perfId: tv.id, value: tv.ticket_value });
        }
      });
      setTicketMap(map);
    } catch (error) {
      console.error('Erro ao carregar análises:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleBriefingGenerated = (briefing: BriefingSpin) => {
    setCurrentBriefing(briefing);
    setViewMode('briefing');
    setIsModalOpen(false);
  };

  const handlePerformanceAnalysisGenerated = (
    analysis: PerformanceLostSaleAnalysis,
    patientName: string,
    outcome: 'Venda Realizada' | 'Venda Perdida',
    ticketValue?: string
  ) => {
    setCurrentPerformanceAnalysis({ analysis, patientName, outcome, ticketValue });
    setViewMode('performance');
    setIsModalOpen(false);
  };

  const handleSecretaryReportGenerated = (report: SecretaryReport) => {
    setCurrentSecretaryReport(report);
    setViewMode('secretary');
    setIsModalOpen(false);
  };

  const handleSecretaryClosingGenerated = (report: SecretaryClosingReport) => {
    setCurrentSecretaryClosing(report);
    setViewMode('secretary_closing');
    setIsModalOpen(false);
  };

  const handleBack = () => {
    setCurrentBriefing(null);
    setCurrentPerformanceAnalysis(null);
    setCurrentSecretaryReport(null);
    setCurrentSecretaryClosing(null);
    setViewingSavedAnalysis(null);
    setViewMode('list');
    loadSavedAnalyses(); // Reload in case new analysis was saved
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta análise?')) return;

    setDeletingId(id);
    try {
      await deleteSavedAnalysis(id);
      await loadSavedAnalyses();
      alert('✅ Análise excluída com sucesso!');
    } catch (error: any) {
      console.error('Erro ao excluir análise:', error);
      alert(`❌ Erro ao excluir análise: ${error.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const isPerformanceType = (type: AnalysisType) =>
    type === 'performance_venda_realizada' || type === 'performance_venda_perdida';

  const getTicketInfo = (analysis: SavedAnalysis) => {
    if (!isPerformanceType(analysis.analysis_type)) return null;
    const outcome = analysis.analysis_type === 'performance_venda_realizada' ? 'Venda Realizada' : 'Venda Perdida';
    const key = `${analysis.recording_id || ''}|${analysis.patient_name}|${outcome}`;
    return ticketMap.get(key) || null;
  };

  const handleStartEditTicket = (analysisId: string, currentValue: number | null) => {
    setEditingTicketId(analysisId);
    setEditTicketValue(currentValue ? currentValue.toFixed(2).replace('.', ',') : '');
  };

  const handleCancelEditTicket = () => {
    setEditingTicketId(null);
    setEditTicketValue('');
  };

  const handleSaveTicket = async (analysis: SavedAnalysis) => {
    const info = getTicketInfo(analysis);
    if (!info) return;

    setSavingTicketId(analysis.id);
    try {
      await updateTicketValue(info.perfId, editTicketValue);
      // Update local map
      const cleanValue = editTicketValue.replace(/[R$\s.]/g, '').replace(',', '.');
      const numValue = parseFloat(cleanValue);
      const newValue = !isNaN(numValue) && numValue > 0 ? numValue : null;

      const outcome = analysis.analysis_type === 'performance_venda_realizada' ? 'Venda Realizada' : 'Venda Perdida';
      const key = `${analysis.recording_id || ''}|${analysis.patient_name}|${outcome}`;
      setTicketMap((prev) => {
        const next = new Map(prev);
        next.set(key, { perfId: info.perfId, value: newValue });
        return next;
      });
      setEditingTicketId(null);
      setEditTicketValue('');
    } catch (error: any) {
      console.error('Erro ao atualizar valor:', error);
      alert(`Erro ao atualizar valor: ${error.message}`);
    } finally {
      setSavingTicketId(null);
    }
  };

  const handleViewSavedAnalysis = (analysis: SavedAnalysis) => {
    setViewingSavedAnalysis(analysis);
    if (analysis.analysis_type === 'briefing_spin') {
      setCurrentBriefing(analysis.analysis_data as BriefingSpin);
      setViewMode('briefing');
    } else if (analysis.analysis_type === 'secretary_report') {
      setCurrentSecretaryReport(analysis.analysis_data as SecretaryReport);
      setViewMode('secretary');
    } else if (analysis.analysis_type === 'secretary_closing') {
      setCurrentSecretaryClosing(analysis.analysis_data as SecretaryClosingReport);
      setViewMode('secretary_closing');
    } else {
      setCurrentPerformanceAnalysis({
        analysis: analysis.analysis_data as PerformanceLostSaleAnalysis,
        patientName: analysis.patient_name,
        outcome:
          analysis.analysis_type === 'performance_venda_realizada'
            ? 'Venda Realizada'
            : 'Venda Perdida',
        recordingId: analysis.recording_id,
      });
      setViewMode('performance');
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  return (
    <>
      <AnalysisUploadModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onBriefingGenerated={handleBriefingGenerated}
        onPerformanceAnalysisGenerated={handlePerformanceAnalysisGenerated}
        onSecretaryReportGenerated={handleSecretaryReportGenerated}
        onSecretaryClosingGenerated={handleSecretaryClosingGenerated}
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
            <BriefingSpinViewer
              briefing={currentBriefing}
              autoSaved={viewingSavedAnalysis === null}
              viewOnly={viewingSavedAnalysis !== null}
            />
          </div>
        ) : viewMode === 'performance' && currentPerformanceAnalysis ? (
          <PerformanceLostSaleViewer
            analysis={currentPerformanceAnalysis.analysis}
            patientName={currentPerformanceAnalysis.patientName}
            outcome={currentPerformanceAnalysis.outcome}
            ticketValue={currentPerformanceAnalysis.ticketValue}
            recordingId={currentPerformanceAnalysis.recordingId}
            autoSaved={viewingSavedAnalysis === null}
            viewOnly={viewingSavedAnalysis !== null}
            onClose={handleBack}
          />
        ) : viewMode === 'secretary' && currentSecretaryReport ? (
          <div>
            <button
              onClick={handleBack}
              className="mb-4 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors flex items-center gap-2"
            >
              ← Voltar
            </button>
            <SecretaryReportViewer
              report={currentSecretaryReport}
              autoSaved={viewingSavedAnalysis === null}
              viewOnly={viewingSavedAnalysis !== null}
              onClose={handleBack}
            />
          </div>
        ) : viewMode === 'secretary_closing' && currentSecretaryClosing ? (
          <div>
            <button
              onClick={handleBack}
              className="mb-4 px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors flex items-center gap-2"
            >
              ← Voltar
            </button>
            <SecretaryClosingViewer
              report={currentSecretaryClosing}
              autoSaved={viewingSavedAnalysis === null}
              viewOnly={viewingSavedAnalysis !== null}
              onClose={handleBack}
            />
          </div>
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

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-6 gap-4 mb-6">
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 border border-gray-200 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Total</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{savedAnalyses.length}</p>
                  </div>
                  <FileText className="w-8 h-8 text-gray-400" />
                </div>
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg shadow p-4 border border-blue-200 dark:border-blue-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-blue-700 dark:text-blue-400">Briefing SPIN</p>
                    <p className="text-2xl font-bold text-blue-900 dark:text-blue-300">
                      {savedAnalyses.filter((a) => a.analysis_type === 'briefing_spin').length}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-blue-400" />
                </div>
              </div>

              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg shadow p-4 border border-green-200 dark:border-green-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-green-700 dark:text-green-400">Venda Realizada</p>
                    <p className="text-2xl font-bold text-green-900 dark:text-green-300">
                      {savedAnalyses.filter((a) => a.analysis_type === 'performance_venda_realizada').length}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-green-400" />
                </div>
              </div>

              <div className="bg-red-50 dark:bg-red-900/20 rounded-lg shadow p-4 border border-red-200 dark:border-red-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-red-700 dark:text-red-400">Venda Perdida</p>
                    <p className="text-2xl font-bold text-red-900 dark:text-red-300">
                      {savedAnalyses.filter((a) => a.analysis_type === 'performance_venda_perdida').length}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-red-400" />
                </div>
              </div>

              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg shadow p-4 border border-purple-200 dark:border-purple-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-purple-700 dark:text-purple-400">Rel. Secretária</p>
                    <p className="text-2xl font-bold text-purple-900 dark:text-purple-300">
                      {savedAnalyses.filter((a) => a.analysis_type === 'secretary_report').length}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-purple-400" />
                </div>
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg shadow p-4 border border-amber-200 dark:border-amber-800">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-amber-700 dark:text-amber-400">Fechamento</p>
                    <p className="text-2xl font-bold text-amber-900 dark:text-amber-300">
                      {savedAnalyses.filter((a) => a.analysis_type === 'secretary_closing').length}
                    </p>
                  </div>
                  <FileText className="w-8 h-8 text-amber-400" />
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4 border border-gray-200 dark:border-gray-700 mb-6">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Buscar por nome do paciente..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <Filter className="w-5 h-5 text-gray-500" />
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as AnalysisType | 'all')}
                    className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  >
                    <option value="all">Todos os tipos</option>
                    <option value="briefing_spin">Briefing SPIN</option>
                    <option value="performance_venda_realizada">Venda Realizada</option>
                    <option value="performance_venda_perdida">Venda Perdida</option>
                    <option value="secretary_report">Relatório Secretária</option>
                    <option value="secretary_closing">Fechamento Secretária</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Loading State */}
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="text-center">
                  <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
                  <p className="text-gray-600 dark:text-gray-400">Carregando análises...</p>
                </div>
              </div>
            ) : filteredAnalyses.length === 0 ? (
              /* Empty State */
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-gray-200 dark:border-gray-700 p-12">
                <div className="text-center">
                  <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
                    Nenhuma análise encontrada
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-6">
                    {searchTerm || filterType !== 'all'
                      ? 'Tente ajustar os filtros de busca'
                      : 'Comece criando sua primeira análise'}
                  </p>
                  <button
                    onClick={() => setIsModalOpen(true)}
                    className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg transition-colors"
                  >
                    Criar Análise
                  </button>
                </div>
              </div>
            ) : (
              /* Analyses Table */
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Paciente
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Tipo de Análise
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Valor (R$)
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Data
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                          Ações
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {filteredAnalyses.map((analysis) => {
                        const colors = getAnalysisTypeColor(analysis.analysis_type);
                        return (
                          <tr key={analysis.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <FileText className="w-5 h-5 text-gray-400 mr-3" />
                                <div className="text-sm font-medium text-gray-900 dark:text-white">
                                  {analysis.patient_name}
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${colors.bg} ${colors.text} ${colors.border}`}
                              >
                                {getAnalysisTypeLabel(analysis.analysis_type)}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {isPerformanceType(analysis.analysis_type) ? (() => {
                                const info = getTicketInfo(analysis);
                                const isEditing = editingTicketId === analysis.id;
                                const isSaving = savingTicketId === analysis.id;

                                if (isEditing) {
                                  return (
                                    <div className="flex items-center gap-1">
                                      <DollarSign className="w-4 h-4 text-gray-400 shrink-0" />
                                      <input
                                        type="text"
                                        inputMode="decimal"
                                        value={editTicketValue}
                                        onChange={(e) => setEditTicketValue(e.target.value.replace(/[^\d,]/g, ''))}
                                        placeholder="0,00"
                                        className="w-24 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
                                        autoFocus
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleSaveTicket(analysis);
                                          if (e.key === 'Escape') handleCancelEditTicket();
                                        }}
                                      />
                                      <button
                                        onClick={() => handleSaveTicket(analysis)}
                                        disabled={isSaving}
                                        className="p-1 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded transition-colors"
                                      >
                                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                      </button>
                                      <button
                                        onClick={handleCancelEditTicket}
                                        className="p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded transition-colors"
                                      >
                                        <XIcon className="w-4 h-4" />
                                      </button>
                                    </div>
                                  );
                                }

                                return (
                                  <button
                                    onClick={() => handleStartEditTicket(analysis.id, info?.value ?? null)}
                                    className="flex items-center gap-1.5 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors group"
                                    title="Clique para editar o valor"
                                  >
                                    <DollarSign className="w-4 h-4" />
                                    <span>
                                      {info?.value
                                        ? `R$ ${info.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                                        : 'Adicionar'
                                      }
                                    </span>
                                    <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                                  </button>
                                );
                              })() : (
                                <span className="text-sm text-gray-400">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                                <Calendar className="w-4 h-4 mr-2" />
                                {formatDate(analysis.created_at)}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleViewSavedAnalysis(analysis)}
                                  className="flex items-center gap-1 px-3 py-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                                >
                                  <Eye className="w-4 h-4" />
                                  Visualizar
                                </button>
                                <button
                                  onClick={() => handleDelete(analysis.id)}
                                  disabled={deletingId === analysis.id}
                                  className="flex items-center gap-1 px-3 py-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-50"
                                >
                                  {deletingId === analysis.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Trash2 className="w-4 h-4" />
                                  )}
                                  Excluir
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
