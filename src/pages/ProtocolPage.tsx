import { useState, useEffect } from 'react';
import {
  Plus,
  ClipboardList,
  Eye,
  Pencil,
  Trash2,
  Loader2,
  Search,
  Filter,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  Zap,
  FileEdit,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { ProtocolEditor } from '../components/protocol/ProtocolEditor';
import { ProtocolControlEditor } from '../components/protocol/ProtocolControlEditor';
import { ProtocolViewer } from '../components/protocol/ProtocolViewer';
import { getProtocols, saveProtocol, deleteProtocol, finalizeProtocol } from '../lib/protocol-service';
import { createEmptyProtocol } from '../lib/protocol-types';
import type { ProtocolData, ProtocolStatus, ProtocolMode } from '../lib/protocol-types';
import type { SavedAnalysis } from '../lib/saved-analyses-service';

type PageView = 'list' | 'editor' | 'viewer' | 'mode-select';

export default function ProtocolPage() {
  const { user } = useAuth();
  const [view, setView] = useState<PageView>('list');
  const [protocols, setProtocols] = useState<SavedAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<ProtocolStatus | 'all'>('all');
  const [currentProtocol, setCurrentProtocol] = useState<ProtocolData | null>(null);
  const [currentProtocolId, setCurrentProtocolId] = useState<string | undefined>();
  const [currentCreatedAt, setCurrentCreatedAt] = useState<string | undefined>();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (user) loadProtocols();
  }, [user]);

  const loadProtocols = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const data = await getProtocols(user.id);
      setProtocols(data);
    } catch (error) {
      console.error('Erro ao carregar protocolos:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredProtocols = protocols.filter(p => {
    const data = p.analysis_data as ProtocolData;
    const matchesSearch = p.patient_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || data.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const handleNewProtocol = () => {
    setView('mode-select');
  };

  const handleSelectMode = (mode: ProtocolMode) => {
    setCurrentProtocol(createEmptyProtocol(mode));
    setCurrentProtocolId(undefined);
    setCurrentCreatedAt(undefined);
    setView('editor');
  };

  const handleEdit = (analysis: SavedAnalysis) => {
    setCurrentProtocol(analysis.analysis_data as ProtocolData);
    setCurrentProtocolId(analysis.id);
    setCurrentCreatedAt(analysis.created_at);
    setView('editor');
  };

  const handleView = (analysis: SavedAnalysis) => {
    setCurrentProtocol(analysis.analysis_data as ProtocolData);
    setCurrentProtocolId(analysis.id);
    setCurrentCreatedAt(analysis.created_at);
    setView('viewer');
  };

  const handleSave = async (data: ProtocolData) => {
    if (!user) return;
    const result = await saveProtocol(user.id, data, currentProtocolId);
    setCurrentProtocolId(result.id);
    await loadProtocols();
  };

  const handleFinalize = async (data: ProtocolData) => {
    if (!user) return;
    let id = currentProtocolId;
    if (!id) {
      const result = await saveProtocol(user.id, data);
      id = result.id;
    }
    await finalizeProtocol(id, data);
    await loadProtocols();
    setView('list');
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este protocolo?')) return;
    setDeletingId(id);
    try {
      await deleteProtocol(id);
      await loadProtocols();
    } catch (error: any) {
      alert(`Erro ao excluir: ${error.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleBack = () => {
    setCurrentProtocol(null);
    setCurrentProtocolId(undefined);
    setCurrentCreatedAt(undefined);
    setView('list');
    loadProtocols();
  };

  const formatDate = (dateString: string) => {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  };

  const stats = {
    total: protocols.length,
    rascunho: protocols.filter(p => (p.analysis_data as ProtocolData).status === 'rascunho').length,
    finalizado: protocols.filter(p => (p.analysis_data as ProtocolData).status === 'finalizado').length,
  };

  // ========================================
  // MODE SELECT MODAL
  // ========================================
  if (view === 'mode-select') {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
        <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 relative">
          <button
            onClick={() => setView('list')}
            className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            Novo Protocolo
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            Escolha como deseja registrar o protocolo da consulta.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Flash Mode */}
            <button
              onClick={() => handleSelectMode('flash')}
              className="group relative flex flex-col items-start p-5 rounded-xl border-2 border-neutral-200 dark:border-neutral-600 hover:border-amber-400 dark:hover:border-amber-500 transition-all hover:shadow-lg text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-3">
                <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">
                Flash
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                Registro rápido e estruturado. Campos prontos para procedimentos, produtos, valores e anotações categorizadas.
              </p>
              <span className="mt-3 text-xs font-medium text-amber-600 dark:text-amber-400 group-hover:underline">
                Ideal para consultas rápidas →
              </span>
            </button>

            {/* Control Mode */}
            <button
              onClick={() => handleSelectMode('control')}
              className="group relative flex flex-col items-start p-5 rounded-xl border-2 border-neutral-200 dark:border-neutral-600 hover:border-blue-400 dark:hover:border-blue-500 transition-all hover:shadow-lg text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center mb-3">
                <FileEdit className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">
                Control
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                Documento livre estilo Google Docs. Escreva tudo do seu jeito, sem campos pré-definidos.
              </p>
              <span className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 group-hover:underline">
                Ideal para protocolos detalhados →
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========================================
  // EDITOR VIEW (delegates to correct editor)
  // ========================================
  if (view === 'editor' && currentProtocol) {
    const EditorComponent = currentProtocol.mode === 'control' ? ProtocolControlEditor : ProtocolEditor;
    return (
      <div className="p-4 sm:p-6">
        <EditorComponent
          protocol={currentProtocol}
          protocolId={currentProtocolId}
          onSave={handleSave}
          onFinalize={handleFinalize}
          onBack={handleBack}
        />
      </div>
    );
  }

  // ========================================
  // VIEWER
  // ========================================
  if (view === 'viewer' && currentProtocol) {
    return (
      <div className="p-4 sm:p-6">
        <ProtocolViewer
          protocol={currentProtocol}
          createdAt={currentCreatedAt}
          onBack={handleBack}
        />
      </div>
    );
  }

  // ========================================
  // LIST VIEW
  // ========================================
  return (
    <div className="p-4 sm:p-6">
      {/* Header */}
      <div className="mb-4 sm:mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 mb-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
              <ClipboardList className="w-7 h-7 sm:w-8 sm:h-8 text-primary-600" />
              Protocolo
            </h1>
            <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 mt-1">
              Registre os protocolos da primeira consulta para a secretária
            </p>
          </div>
          <button
            onClick={handleNewProtocol}
            className="flex items-center justify-center gap-2 px-4 sm:px-6 py-2.5 sm:py-3 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-colors w-full sm:w-auto text-sm sm:text-base"
          >
            <Plus className="w-4 h-4 sm:w-5 sm:h-5" />
            Novo Protocolo
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm p-4 border border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Total</p>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
            </div>
            <ClipboardList className="w-8 h-8 text-gray-400" />
          </div>
        </div>
        <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg shadow-sm p-4 border border-yellow-200 dark:border-yellow-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-yellow-700 dark:text-yellow-400">Rascunhos</p>
              <p className="text-2xl font-bold text-yellow-900 dark:text-yellow-300">{stats.rascunho}</p>
            </div>
            <Clock className="w-8 h-8 text-yellow-400" />
          </div>
        </div>
        <div className="bg-green-50 dark:bg-green-900/20 rounded-lg shadow-sm p-4 border border-green-200 dark:border-green-800">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-green-700 dark:text-green-400">Finalizados</p>
              <p className="text-2xl font-bold text-green-900 dark:text-green-300">{stats.finalizado}</p>
            </div>
            <CheckCircle2 className="w-8 h-8 text-green-400" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm p-4 border border-neutral-200 dark:border-neutral-700 mb-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por nome do paciente..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-gray-500" />
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as ProtocolStatus | 'all')}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white"
            >
              <option value="all">Todos os status</option>
              <option value="rascunho">Rascunho</option>
              <option value="finalizado">Finalizado</option>
            </select>
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <Loader2 className="w-12 h-12 text-primary-600 animate-spin mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400">Carregando protocolos...</p>
          </div>
        </div>
      ) : filteredProtocols.length === 0 ? (
        <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-neutral-200 dark:border-neutral-700 p-12">
          <div className="text-center">
            <AlertCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
              Nenhum protocolo encontrado
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              {searchTerm || filterStatus !== 'all'
                ? 'Tente ajustar os filtros de busca'
                : 'Comece registrando o protocolo da sua próxima consulta'}
            </p>
            <button
              onClick={handleNewProtocol}
              className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white font-semibold rounded-lg transition-colors"
            >
              Criar Protocolo
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm border border-neutral-200 dark:border-neutral-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Paciente
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Modo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Data
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                {filteredProtocols.map(protocol => {
                  const data = protocol.analysis_data as ProtocolData;
                  const isFinalized = data.status === 'finalizado';
                  const isControl = data.mode === 'control';
                  return (
                    <tr key={protocol.id} className="hover:bg-gray-50 dark:hover:bg-neutral-700/50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <ClipboardList className="w-5 h-5 text-primary-500 mr-3" />
                          <div>
                            <div className="text-sm font-medium text-gray-900 dark:text-white">
                              {protocol.patient_name}
                            </div>
                            {!isControl && data.protocoloRecomendado && (
                              <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">
                                {data.protocoloRecomendado}
                                {data.valorTotal && (
                                  <span className="ml-1 font-medium text-green-600 dark:text-green-400">• {data.valorTotal}</span>
                                )}
                              </div>
                            )}
                            {isControl && data.documentoCompleto && (
                              <div className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px]">
                                {data.documentoCompleto.substring(0, 60)}...
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {isControl ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-700">
                            <FileEdit className="w-3 h-3" />
                            Control
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-700">
                            <Zap className="w-3 h-3" />
                            Flash
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          isFinalized
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-700'
                            : 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 border border-yellow-200 dark:border-yellow-700'
                        }`}>
                          {isFinalized ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          {isFinalized ? 'Finalizado' : 'Rascunho'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-sm text-gray-600 dark:text-gray-400">
                          <Calendar className="w-4 h-4 mr-2" />
                          {formatDate(protocol.created_at)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleView(protocol)}
                            className="flex items-center gap-1 px-3 py-1.5 text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg transition-colors text-sm"
                          >
                            <Eye className="w-4 h-4" />
                            Ver
                          </button>
                          {!isFinalized && (
                            <button
                              onClick={() => handleEdit(protocol)}
                              className="flex items-center gap-1 px-3 py-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors text-sm"
                            >
                              <Pencil className="w-4 h-4" />
                              Editar
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(protocol.id)}
                            disabled={deletingId === protocol.id}
                            className="flex items-center gap-1 px-3 py-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors text-sm disabled:opacity-50"
                          >
                            {deletingId === protocol.id ? (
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
    </div>
  );
}
