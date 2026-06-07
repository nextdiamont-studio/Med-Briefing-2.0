import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
  FileText,
  Trash2,
  Eye,
  Filter,
  Search,
  Calendar,
  Loader2,
  AlertCircle,
  UserSearch,
} from 'lucide-react';
import {
  getSavedAnalyses,
  deleteSavedAnalysis,
  getAnalysisTypeLabel,
  getAnalysisTypeColor,
  getSourceTypeLabel,
  getSourceTypeColor,
  type SavedAnalysis,
  type AnalysisType,
  type SourceType,
} from '../lib/saved-analyses-service';
import { BriefingSpinViewer } from '../components/briefing-spin/BriefingSpinViewer';
import { PerformanceLostSaleViewer } from '../components/performance-analysis/PerformanceLostSaleViewer';
import { SecretaryReportViewer } from '../components/secretary-report/SecretaryReportViewer';
import type { BriefingSpin } from '../lib/types';
import type { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import type { SecretaryReport } from '../lib/secretary-report-types';

export default function SavedAnalysesPage() {
  const { effectiveUserId } = useAuth();
  const [analyses, setAnalyses] = useState<SavedAnalysis[]>([]);
  const [filteredAnalyses, setFilteredAnalyses] = useState<SavedAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<AnalysisType | 'all'>('all');
  const [filterSource, setFilterSource] = useState<SourceType | 'all'>('all');
  const [viewingAnalysis, setViewingAnalysis] = useState<SavedAnalysis | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (effectiveUserId) {
      loadAnalyses();
    }
  }, [effectiveUserId]);

  useEffect(() => {
    let filtered = analyses;

    // Filter by type
    if (filterType !== 'all') {
      filtered = filtered.filter((a) => a.analysis_type === filterType);
    }

    // Filter by source
    if (filterSource !== 'all') {
      filtered = filtered.filter((a) => a.source_type === filterSource);
    }

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter((a) =>
        a.patient_name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredAnalyses(filtered);
  }, [analyses, filterType, filterSource, searchTerm]);

  const loadAnalyses = async () => {
    if (!effectiveUserId) return;

    setIsLoading(true);
    try {
      const data = await getSavedAnalyses(effectiveUserId);
      // Filtrar análises de aderência ao perfil - elas são visualizadas no Mapeamento de Perfil
      const filteredData = data.filter(a => a && a.analysis_type && a.analysis_type !== 'profile_adherence');
      setAnalyses(filteredData);
      setFilteredAnalyses(filteredData);
    } catch (error) {
      console.error('Erro ao carregar análises:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir esta análise?')) return;

    setDeletingId(id);
    try {
      await deleteSavedAnalysis(id);
      await loadAnalyses();
      alert('✅ Análise excluída com sucesso!');
    } catch (error: any) {
      console.error('Erro ao excluir análise:', error);
      alert(`❌ Erro ao excluir análise: ${error.message}`);
    } finally {
      setDeletingId(null);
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-[#22C55E] animate-spin mx-auto mb-4" />
          <p className="text-[#6B7A7D]">Carregando análises...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-[#414749]">Análises Salvas</h1>
        <p className="text-[#6B7A7D] mt-1">
          Histórico completo de todas as suas análises
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white rounded-lg shadow p-4 border border-[#DCFCE7]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-[#6B7A7D]">Total</p>
              <p className="text-2xl font-bold text-[#414749]">{analyses.length}</p>
            </div>
            <FileText className="w-8 h-8 text-[#6B7A7D]" />
          </div>
        </div>

        <div className="bg-blue-50 rounded-lg shadow p-4 border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-blue-700">Briefing SPIN</p>
              <p className="text-2xl font-bold text-blue-900">
                {analyses.filter((a) => a.analysis_type === 'briefing_spin').length}
              </p>
            </div>
            <FileText className="w-8 h-8 text-blue-400" />
          </div>
        </div>

        <div className="bg-green-50 rounded-lg shadow p-4 border border-green-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-green-700">Venda Realizada</p>
              <p className="text-2xl font-bold text-green-900">
                {
                  analyses.filter((a) => a.analysis_type === 'performance_venda_realizada')
                    .length
                }
              </p>
            </div>
            <FileText className="w-8 h-8 text-green-400" />
          </div>
        </div>

        <div className="bg-red-50 rounded-lg shadow p-4 border border-red-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-red-700">Venda Perdida</p>
              <p className="text-2xl font-bold text-red-900">
                {analyses.filter((a) => a.analysis_type === 'performance_venda_perdida').length}
              </p>
            </div>
            <FileText className="w-8 h-8 text-red-400" />
          </div>
        </div>

        <div className="bg-purple-50 rounded-lg shadow p-4 border border-purple-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-purple-700">Rel. Secretária</p>
              <p className="text-2xl font-bold text-purple-900">
                {analyses.filter((a) => a.analysis_type === 'secretary_report').length}
              </p>
            </div>
            <FileText className="w-8 h-8 text-purple-400" />
          </div>
        </div>

      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4 border border-[#DCFCE7]">
        <div className="flex flex-col sm:flex-row gap-4">
          {/* Search */}
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#6B7A7D]" />
            <input
              type="text"
              placeholder="Buscar por nome do paciente..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-[#DCFCE7] rounded-lg focus:ring-2 focus:ring-[#22C55E] focus:border-[#22C55E]"
            />
          </div>

          {/* Type Filter */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-5 h-5 text-[#6B7A7D] flex-shrink-0" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as AnalysisType | 'all')}
              className="flex-1 sm:flex-none px-4 py-2 border border-[#DCFCE7] rounded-lg focus:ring-2 focus:ring-[#22C55E] focus:border-[#22C55E] bg-white text-[#414749]"
            >
              <option value="all">Todos os tipos</option>
              <option value="briefing_spin">Briefing SPIN</option>
              <option value="performance_venda_realizada">Venda Realizada</option>
              <option value="performance_venda_perdida">Venda Perdida</option>
              <option value="secretary_report">Relatório Secretária</option>
            </select>
          </div>

          {/* Source Filter */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <UserSearch className="w-5 h-5 text-[#6B7A7D] flex-shrink-0" />
            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value as SourceType | 'all')}
              className="flex-1 sm:flex-none px-4 py-2 border border-[#DCFCE7] rounded-lg focus:ring-2 focus:ring-[#22C55E] focus:border-[#22C55E] bg-white text-[#414749]"
            >
              <option value="all">Todas as origens</option>
              <option value="recording">Via Gravação</option>
              <option value="profile_mapping">Via Mapeamento de Perfil</option>
            </select>
          </div>
        </div>
      </div>

      {/* Analyses List */}
      {filteredAnalyses.length === 0 ? (
        <div className="bg-white rounded-lg shadow border border-[#DCFCE7] p-12">
          <div className="text-center">
            <AlertCircle className="w-16 h-16 text-[#6B7A7D] mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-[#414749] mb-2">
              Nenhuma análise encontrada
            </h3>
            <p className="text-[#6B7A7D]">
              {searchTerm || filterType !== 'all'
                ? 'Tente ajustar os filtros de busca'
                : 'Faça sua primeira análise para começar'}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow border border-[#DCFCE7] overflow-hidden">
          <div className="overflow-x-auto -webkit-overflow-scrolling-touch">
            <table className="w-full min-w-[860px]">
              <thead className="bg-[#F0FDF4] border-b border-[#DCFCE7]">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7A7D] uppercase tracking-wider">
                    Paciente
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7A7D] uppercase tracking-wider">
                    Tipo de Análise
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7A7D] uppercase tracking-wider">
                    Origem
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7A7D] uppercase tracking-wider">
                    Data
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-[#6B7A7D] uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filteredAnalyses.map((analysis) => {
                  const colors = getAnalysisTypeColor(analysis.analysis_type);
                  const sourceColors = analysis.source_type ? getSourceTypeColor(analysis.source_type) : null;
                  const sourceLabel = analysis.source_type ? getSourceTypeLabel(analysis.source_type) : null;
                  return (
                    <tr key={analysis.id} className="hover:bg-[#F0FDF4] transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <FileText className="w-5 h-5 text-[#6B7A7D] mr-3" />
                          <div className="text-sm font-medium text-[#414749]">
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
                        {sourceLabel && sourceColors ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${sourceColors.bg} ${sourceColors.text} ${sourceColors.border}`}
                          >
                            {analysis.source_type === 'profile_mapping' && (
                              <UserSearch className="w-3 h-3" />
                            )}
                            {sourceLabel}
                          </span>
                        ) : (
                          <span className="text-xs text-[#6B7A7D]">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-sm text-[#6B7A7D]">
                          <Calendar className="w-4 h-4 mr-2" />
                          {formatDate(analysis.created_at)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setViewingAnalysis(analysis)}
                            className="flex items-center gap-1 px-3 py-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                            Visualizar
                          </button>
                          <button
                            onClick={() => handleDelete(analysis.id)}
                            disabled={deletingId === analysis.id}
                            className="flex items-center gap-1 px-3 py-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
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

      {/* Viewing Modal */}
      {viewingAnalysis && (
        <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="w-full max-w-7xl my-8">
            <div className="bg-white rounded-xl shadow-2xl">
              {/* Close button */}
              <div className="sticky top-0 bg-white border-b border-[#DCFCE7] p-4 flex justify-end z-10 rounded-t-xl">
                <button
                  onClick={() => setViewingAnalysis(null)}
                  className="px-4 py-2 text-[#6B7A7D] hover:bg-[#DCFCE7] rounded-lg transition-colors"
                >
                  Fechar
                </button>
              </div>

              {/* Content */}
              <div className="p-6">
                {viewingAnalysis.analysis_type === 'briefing_spin' ? (
                  <BriefingSpinViewer
                    briefing={viewingAnalysis.analysis_data as BriefingSpin}
                    viewOnly={true}
                  />
                ) : viewingAnalysis.analysis_type === 'secretary_report' ? (
                  <SecretaryReportViewer
                    report={viewingAnalysis.analysis_data as SecretaryReport}
                    viewOnly={true}
                    onClose={() => setViewingAnalysis(null)}
                  />
                ) : (
                  <PerformanceLostSaleViewer
                    analysis={viewingAnalysis.analysis_data as PerformanceLostSaleAnalysis}
                    patientName={viewingAnalysis.patient_name}
                    outcome={
                      viewingAnalysis.analysis_type === 'performance_venda_realizada'
                        ? 'Venda Realizada'
                        : 'Venda Perdida'
                    }
                    viewOnly={true}
                    onClose={() => setViewingAnalysis(null)}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
