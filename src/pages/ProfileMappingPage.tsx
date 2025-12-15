// Página de Mapeamento de Perfil de Pacientes
// Salva automaticamente no banco de dados Supabase
import { useState, useRef, useEffect, useCallback } from 'react';
import {
  UserSearch,
  Plus,
  Brain,
  ArrowLeft,
  FileText,
  Target,
  MessageSquare,
  AlertTriangle,
  Database,
  CheckCircle2,
  Loader2,
  Calendar,
  Trash2,
  Eye,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  PatientProfileUploadModal,
  type ProcessingResult,
} from '../components/patient-profile-mapping/PatientProfileUploadModal';
import type { PatientProfileMapping, PatientProfileMappingRow } from '../lib/patient-profile-mapping-types';
import { DISC_COLORS, DISC_COLORS_DARK, DISC_LABELS } from '../lib/patient-profile-mapping-types';
import {
  getPatientProfileMappingsByUserId,
  getPatientProfileMappingById,
  deletePatientProfileMapping,
} from '../lib/patient-profile-mapping-db-service';
import type { Recording } from '../lib/recordings-service';
import type { ProfileAdherenceAnalysis } from '../lib/profile-adherence-types';
import { getSavedAnalysesByMappingId, type SavedAnalysis } from '../lib/saved-analyses-service';

// Import adherence components
import { AdherenceAudioSelectModal } from '../components/patient-profile-mapping/AdherenceAudioSelectModal';
import { ProfileAdherenceViewer } from '../components/patient-profile-mapping/ProfileAdherenceViewer';
import { ProfileAdherenceSavedViewer } from '../components/patient-profile-mapping/ProfileAdherenceSavedViewer';
import { SaleReportModal } from '../components/patient-profile-mapping/SaleReportModal';

// Import sections
import { ExecutiveSummarySection } from '../components/patient-profile-mapping/sections/ExecutiveSummarySection';
import { BehavioralProfileSection } from '../components/patient-profile-mapping/sections/BehavioralProfileSection';
import { SpinAnalysisSection } from '../components/patient-profile-mapping/sections/SpinAnalysisSection';
import { StrategicQuestionsSection } from '../components/patient-profile-mapping/sections/StrategicQuestionsSection';
import { FearsObjectionsSection } from '../components/patient-profile-mapping/sections/FearsObjectionsSection';

type TabId = 'perfil' | 'spin' | 'perguntas' | 'objecoes';

export default function ProfileMappingPage() {
  const { user } = useAuth();

  // Modais
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Lista de mapeamentos salvos
  const [savedMappings, setSavedMappings] = useState<PatientProfileMappingRow[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // Mapeamento sendo visualizado (do banco de dados)
  const [viewingMapping, setViewingMapping] = useState<PatientProfileMappingRow | null>(null);
  const [isLoadingMapping, setIsLoadingMapping] = useState(false);

  // Resultado do processamento recém criado
  const [processingResult, setProcessingResult] = useState<ProcessingResult | null>(null);

  // Viewer state
  const [activeTab, setActiveTab] = useState<TabId>('perfil');
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Adherence flow state
  const [showAdherenceModal, setShowAdherenceModal] = useState(false);
  const [adherenceAnalysis, setAdherenceAnalysis] = useState<ProfileAdherenceAnalysis | null>(null);
  const [selectedRecordingForAdherence, setSelectedRecordingForAdherence] = useState<Recording | null>(null);
  const [showAdherenceViewer, setShowAdherenceViewer] = useState(false);
  const [showSaleReportModal, setShowSaleReportModal] = useState(false);

  // Saved adherence analyses by mapping ID
  const [savedAdherenceByMapping, setSavedAdherenceByMapping] = useState<Record<string, SavedAnalysis[]>>({});
  const [viewingSavedAdherence, setViewingSavedAdherence] = useState<SavedAnalysis | null>(null);

  // Ref para scroll automático ao conteúdo da aba
  const tabContentRef = useRef<HTMLDivElement>(null);

  // Carregar mapeamentos salvos
  const loadMappings = useCallback(async () => {
    if (!user?.id) return;

    setIsLoadingList(true);
    setListError(null);

    try {
      const mappings = await getPatientProfileMappingsByUserId(user.id, {
        orderBy: 'created_at',
        orderDirection: 'desc',
        limit: 50,
      });
      setSavedMappings(mappings);
    } catch (error: any) {
      console.error('[Page] Erro ao carregar mapeamentos:', error);
      setListError(error.message || 'Erro ao carregar mapeamentos');
    } finally {
      setIsLoadingList(false);
    }
  }, [user?.id]);

  // Carregar mapeamentos ao montar o componente
  useEffect(() => {
    loadMappings();
  }, [loadMappings]);

  // Carregar análises de aderência salvas para cada mapeamento
  const loadSavedAdherenceAnalyses = useCallback(async () => {
    if (savedMappings.length === 0) return;

    const adherenceMap: Record<string, SavedAnalysis[]> = {};

    // Carregar análises em paralelo
    await Promise.all(
      savedMappings.map(async (mapping) => {
        try {
          const analyses = await getSavedAnalysesByMappingId(mapping.id);
          const adherenceAnalyses = analyses.filter(a => a.analysis_type === 'profile_adherence');
          if (adherenceAnalyses.length > 0) {
            adherenceMap[mapping.id] = adherenceAnalyses;
          }
        } catch (error) {
          console.error(`Erro ao carregar aderências para ${mapping.id}:`, error);
        }
      })
    );

    setSavedAdherenceByMapping(adherenceMap);
  }, [savedMappings]);

  // Carregar análises de aderência quando mapeamentos mudam
  useEffect(() => {
    loadSavedAdherenceAnalyses();
  }, [loadSavedAdherenceAnalyses]);

  // Visualizar um mapeamento salvo
  const handleViewMapping = async (id: string) => {
    setIsLoadingMapping(true);
    try {
      const mapping = await getPatientProfileMappingById(id);
      if (mapping) {
        setViewingMapping(mapping);
        setProcessingResult(null);
        setActiveTab('perfil');
      }
    } catch (error: any) {
      console.error('[Page] Erro ao carregar mapeamento:', error);
      alert('Erro ao carregar mapeamento: ' + error.message);
    } finally {
      setIsLoadingMapping(false);
    }
  };

  // Deletar um mapeamento
  const handleDeleteMapping = async (id: string, patientName: string) => {
    if (!confirm(`Tem certeza que deseja excluir o mapeamento de "${patientName}"?`)) {
      return;
    }

    try {
      await deletePatientProfileMapping(id);
      setSavedMappings((prev) => prev.filter((m) => m.id !== id));
    } catch (error: any) {
      console.error('[Page] Erro ao deletar mapeamento:', error);
      alert('Erro ao deletar: ' + error.message);
    }
  };

  // Handler para mudança de aba com log e scroll
  const handleTabChange = (tabId: TabId) => {
    console.log('[ProfileMappingPage] Mudando aba de', activeTab, 'para', tabId);
    setActiveTab(tabId);

    // Scroll suave para o conteúdo da aba
    setTimeout(() => {
      tabContentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const handleUploadSuccess = (result: ProcessingResult) => {
    console.log('[Page] Resultado recebido:', result);
    setShowUploadModal(false);
    setProcessingResult(result);
    setViewingMapping(null);
    setActiveTab('perfil');
    // Recarregar lista para incluir o novo mapeamento
    loadMappings();
  };

  const handleBack = () => {
    setProcessingResult(null);
    setViewingMapping(null);
    // Reset adherence state
    setAdherenceAnalysis(null);
    setSelectedRecordingForAdherence(null);
    setShowAdherenceViewer(false);
  };

  // Adherence handlers
  const handleAdherenceComplete = (analysis: ProfileAdherenceAnalysis, recording: Recording) => {
    setAdherenceAnalysis(analysis);
    setSelectedRecordingForAdherence(recording);
    setShowAdherenceModal(false);
    setShowAdherenceViewer(true);
  };

  const handleBackFromAdherence = () => {
    setShowAdherenceViewer(false);
    setAdherenceAnalysis(null);
    setSelectedRecordingForAdherence(null);
  };

  const handleGenerateSaleReport = () => {
    setShowSaleReportModal(true);
  };

  const handleSaleReportGenerated = (savedAnalysis: SavedAnalysis) => {
    setShowSaleReportModal(false);
    setShowAdherenceViewer(false);
    setAdherenceAnalysis(null);
    setSelectedRecordingForAdherence(null);
    // Mostrar mensagem de sucesso ou navegar
    alert('Relatório de venda salvo com sucesso! Você pode visualizá-lo na seção de Análises Salvas.');
  };

  const copyToClipboard = async (text: string, fieldId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldId);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('Erro ao copiar:', err);
    }
  };

  // Tabs configuration
  const tabs: { id: TabId; label: string; icon: React.ElementType }[] = [
    { id: 'perfil', label: 'Perfil DISC', icon: Brain },
    { id: 'spin', label: 'SPIN', icon: Target },
    { id: 'perguntas', label: 'Perguntas', icon: MessageSquare },
    { id: 'objecoes', label: 'Objeções', icon: AlertTriangle },
  ];

  // Se tem resultado (novo ou carregado do banco), mostra o viewer
  const currentMapping = viewingMapping || processingResult;

  // Se está visualizando análise de aderência, mostrar o viewer
  if (showAdherenceViewer && adherenceAnalysis && selectedRecordingForAdherence && viewingMapping) {
    return (
      <>
        <ProfileAdherenceViewer
          analysis={adherenceAnalysis}
          patientMapping={viewingMapping}
          recording={selectedRecordingForAdherence}
          onGenerateSaleReport={handleGenerateSaleReport}
          onBack={handleBackFromAdherence}
          onAnalysisSaved={loadSavedAdherenceAnalyses}
        />

        {/* Sale Report Modal */}
        {showSaleReportModal && (
          <SaleReportModal
            isOpen={showSaleReportModal}
            onClose={() => setShowSaleReportModal(false)}
            adherenceAnalysis={adherenceAnalysis}
            patientMapping={viewingMapping}
            recording={selectedRecordingForAdherence}
            onReportGenerated={handleSaleReportGenerated}
          />
        )}
      </>
    );
  }

  if (currentMapping) {
    // Determinar dados com base na origem
    const isFromDb = !!viewingMapping;
    const data = isFromDb ? viewingMapping.mapping_data : processingResult!.mapping;
    const patientName = isFromDb ? viewingMapping.patient_name : processingResult!.patientName;
    const patientAge = isFromDb ? viewingMapping.patient_age : processingResult!.patientAge;
    const confidenceScore = isFromDb ? (viewingMapping.confidence_score || 0) : processingResult!.confidenceScore;
    const recordId = isFromDb ? viewingMapping.id : processingResult!.id;
    const createdAt = isFromDb ? viewingMapping.created_at : null;

    const profile = data.perfilComportamental;
    const discColors = DISC_COLORS[profile.perfilIdentificado];
    const discLabel = DISC_LABELS[profile.perfilIdentificado];

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-neutral-200 dark:border-gray-700">
          <div className="p-4 flex items-center justify-between">
            {/* Left */}
            <div className="flex items-center gap-4">
              <button
                onClick={handleBack}
                className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
              </button>

              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${discColors.bg} ${discColors.text}`}
                >
                  {discLabel.letter}
                </div>
                <div>
                  <h1 className="text-xl font-bold text-neutral-900 dark:text-white">
                    {patientName}
                  </h1>
                  <div className="flex items-center gap-2 text-sm text-neutral-500">
                    <span>{patientAge} anos</span>
                    <span>•</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${discColors.bg} ${discColors.text}`}
                    >
                      {discLabel.letter} - {discLabel.name}
                    </span>
                    {createdAt && (
                      <>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(createdAt).toLocaleDateString('pt-BR')}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right - Actions and Saved Badge */}
            <div className="flex items-center gap-3">
              {/* Adherence Button - Only for saved mappings */}
              {isFromDb && viewingMapping && (
                <button
                  onClick={() => setShowAdherenceModal(true)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors text-sm font-medium"
                >
                  <TrendingUp className="w-4 h-4" />
                  Analisar Aderência
                </button>
              )}
              <div className="px-3 py-1.5 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-400" />
                <span className="text-sm font-medium text-green-700 dark:text-green-300">
                  Salvo
                </span>
              </div>
              <div className="text-right text-sm">
                <p className="text-neutral-500">Confiança</p>
                <p className="font-semibold text-neutral-900 dark:text-white">
                  {Math.round(confidenceScore)}%
                </p>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-t border-neutral-200 dark:border-neutral-700">
            <div className="flex overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-purple-600 text-purple-600 dark:text-purple-400'
                      : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Executive Summary */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-neutral-200 dark:border-gray-700 p-6">
          <ExecutiveSummarySection
            resumo={data.resumoExecutivo}
            perfilIdentificado={profile.perfilIdentificado}
            copyToClipboard={copyToClipboard}
            copiedField={copiedField}
          />
        </div>

        {/* Tab Content */}
        <div
          ref={tabContentRef}
          className="bg-white dark:bg-gray-800 rounded-lg shadow border border-neutral-200 dark:border-gray-700 p-6"
        >
          {/* Título da seção ativa */}
          <div className="mb-6 pb-4 border-b border-neutral-200 dark:border-neutral-700">
            <h2 className="text-xl font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              {tabs.find(t => t.id === activeTab)?.icon && (
                (() => {
                  const Icon = tabs.find(t => t.id === activeTab)!.icon;
                  return <Icon className="w-5 h-5 text-purple-600" />;
                })()
              )}
              {tabs.find(t => t.id === activeTab)?.label}
            </h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {activeTab === 'perfil' && 'Análise comportamental DISC do paciente'}
              {activeTab === 'spin' && 'Situação, Problemas, Implicações e Necessidades'}
              {activeTab === 'perguntas' && 'Perguntas estratégicas personalizadas para a consulta'}
              {activeTab === 'objecoes' && 'Medos identificados e objeções prováveis'}
            </p>
          </div>

          {/* Conteúdo da aba */}
          {activeTab === 'perfil' && data.perfilComportamental && (
            <BehavioralProfileSection
              perfil={data.perfilComportamental}
              copyToClipboard={copyToClipboard}
              copiedField={copiedField}
            />
          )}

          {activeTab === 'spin' && data.spinDoPaciente ? (
            <SpinAnalysisSection
              spin={data.spinDoPaciente}
              copyToClipboard={copyToClipboard}
              copiedField={copiedField}
            />
          ) : activeTab === 'spin' && (
            <div className="text-center py-12 text-neutral-500">
              <Target className="w-12 h-12 mx-auto mb-4 text-neutral-300" />
              <p className="text-lg font-medium">Dados SPIN não disponíveis</p>
              <p className="text-sm mt-2">Os dados da análise SPIN não foram gerados para este paciente.</p>
            </div>
          )}

          {activeTab === 'perguntas' && Array.isArray(data.perguntasEstrategicas) && data.perguntasEstrategicas.length > 0 ? (
            <StrategicQuestionsSection
              perguntas={data.perguntasEstrategicas}
              patientName={patientName}
              copyToClipboard={copyToClipboard}
              copiedField={copiedField}
            />
          ) : activeTab === 'perguntas' && (
            <div className="text-center py-12 text-neutral-500">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 text-neutral-300" />
              <p className="text-lg font-medium">Perguntas estratégicas não disponíveis</p>
              <p className="text-sm mt-2">Não foram geradas perguntas estratégicas para este paciente.</p>
            </div>
          )}

          {activeTab === 'objecoes' && data.medosEObjecoes ? (
            <FearsObjectionsSection
              medosEObjecoes={data.medosEObjecoes}
              copyToClipboard={copyToClipboard}
              copiedField={copiedField}
            />
          ) : activeTab === 'objecoes' && (
            <div className="text-center py-12 text-neutral-500">
              <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-neutral-300" />
              <p className="text-lg font-medium">Medos e objeções não disponíveis</p>
              <p className="text-sm mt-2">Os dados de medos e objeções não foram gerados.</p>
            </div>
          )}
        </div>

        {/* Info Footer */}
        <div className="bg-neutral-100 dark:bg-neutral-800 rounded-lg p-4 text-sm">
          <p className="font-medium text-neutral-700 dark:text-neutral-300 mb-2">
            Informações do Registro:
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-neutral-600 dark:text-neutral-400">
            <div>
              <span className="font-medium">ID:</span>{' '}
              <span className="font-mono text-xs">{recordId?.substring(0, 8)}...</span>
            </div>
            <div>
              <span className="font-medium">Arquivo:</span>{' '}
              {isFromDb ? viewingMapping.source_file_name : processingResult?.fileName}
            </div>
            <div>
              <span className="font-medium">Tipo:</span>{' '}
              {isFromDb ? viewingMapping.source_file_type.toUpperCase() : processingResult?.fileType?.toUpperCase()}
            </div>
            <div>
              <span className="font-medium">Status:</span>{' '}
              <span className="text-green-600 dark:text-green-400">Salvo</span>
            </div>
          </div>
        </div>

        {/* Adherence Audio Select Modal - dentro do visualizador */}
        {showAdherenceModal && viewingMapping && (
          <AdherenceAudioSelectModal
            isOpen={showAdherenceModal}
            onClose={() => setShowAdherenceModal(false)}
            patientMapping={viewingMapping}
            onAnalysisComplete={handleAdherenceComplete}
          />
        )}
      </div>
    );
  }

  // Tela inicial - lista de mapeamentos
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900 dark:text-white flex items-center gap-3">
            <UserSearch className="w-8 h-8 text-purple-600" />
            Mapeamento de Perfil
          </h1>
          <p className="text-neutral-600 dark:text-neutral-400 mt-1">
            Analise arquivos de pacientes e gere perfis comportamentais completos
          </p>
          <p className="text-sm text-green-600 dark:text-green-400 mt-2 flex items-center gap-1">
            <Database className="w-4 h-4" />
            {savedMappings.length} mapeamento{savedMappings.length !== 1 ? 's' : ''} salvo{savedMappings.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadMappings}
            disabled={isLoadingList}
            className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50"
            title="Atualizar lista"
          >
            <RefreshCw className={`w-5 h-5 text-neutral-600 dark:text-neutral-400 ${isLoadingList ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowUploadModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
          >
            <Plus className="w-5 h-5" />
            Novo Mapeamento
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoadingList && savedMappings.length === 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-neutral-200 dark:border-gray-700 p-12">
          <div className="flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 text-purple-600 animate-spin mb-4" />
            <p className="text-neutral-600 dark:text-neutral-400">Carregando mapeamentos...</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {listError && (
        <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
          <p className="text-red-700 dark:text-red-300">{listError}</p>
          <button
            onClick={loadMappings}
            className="ml-auto text-sm text-red-600 hover:text-red-800 dark:text-red-400"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Mappings List */}
      {!isLoadingList && savedMappings.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-neutral-200 dark:border-gray-700">
          <div className="p-4 border-b border-neutral-200 dark:border-neutral-700">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              Mapeamentos Salvos
            </h2>
          </div>
          <div className="divide-y divide-neutral-200 dark:divide-neutral-700">
            {savedMappings.map((mapping) => {
              const discColors = DISC_COLORS[mapping.disc_profile];
              const discLabel = DISC_LABELS[mapping.disc_profile];

              return (
                <div
                  key={mapping.id}
                  className="p-4 hover:bg-neutral-50 dark:hover:bg-neutral-700/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      {/* DISC Badge */}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${discColors.bg} ${discColors.text}`}
                      >
                        {discLabel.letter}
                      </div>

                      {/* Info */}
                      <div>
                        <h3 className="font-medium text-neutral-900 dark:text-white">
                          {mapping.patient_name}
                        </h3>
                        <div className="flex items-center gap-2 text-sm text-neutral-500">
                          <span>{mapping.patient_age} anos</span>
                          <span>•</span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${discColors.bg} ${discColors.text}`}>
                            {discLabel.name}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(mapping.created_at).toLocaleDateString('pt-BR')}
                          </span>
                          {mapping.confidence_score && (
                            <>
                              <span>•</span>
                              <span>{mapping.confidence_score}% confiança</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleViewMapping(mapping.id)}
                        disabled={isLoadingMapping}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg transition-colors disabled:opacity-50"
                      >
                        <Eye className="w-4 h-4" />
                        Ver
                      </button>
                      {/* Botão Ver Aderência (azul) - aparece quando existe análise salva */}
                      {savedAdherenceByMapping[mapping.id]?.length > 0 && (
                        <button
                          onClick={() => {
                            const savedAnalysis = savedAdherenceByMapping[mapping.id][0];
                            setViewingSavedAdherence(savedAnalysis);
                          }}
                          className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                        >
                          <TrendingUp className="w-4 h-4" />
                          Ver Aderência
                        </button>
                      )}
                      <button
                        onClick={() => {
                          // Carregar o mapeamento e abrir o modal de aderência
                          setViewingMapping(mapping);
                          setShowAdherenceModal(true);
                        }}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
                      >
                        <TrendingUp className="w-4 h-4" />
                        Aderência
                      </button>
                      <button
                        onClick={() => handleDeleteMapping(mapping.id, mapping.patient_name)}
                        className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty State */}
      {!isLoadingList && savedMappings.length === 0 && !listError && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow border border-neutral-200 dark:border-gray-700 p-12">
          <div className="text-center max-w-md mx-auto">
            <div className="w-20 h-20 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <Brain className="w-10 h-10 text-purple-600" />
            </div>

            <h3 className="text-xl font-semibold text-neutral-900 dark:text-white mb-2">
              Pronto para Mapear!
            </h3>

            <p className="text-neutral-600 dark:text-neutral-400 mb-6">
              Faça upload de um arquivo de paciente (PDF ou TXT) para gerar uma análise
              completa do perfil comportamental, perguntas estratégicas, objeções e
              oportunidades de tratamento.
            </p>

            <button
              onClick={() => setShowUploadModal(true)}
              className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
            >
              <FileText className="w-5 h-5" />
              Selecionar Arquivo
            </button>

            <div className="mt-8 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg text-left">
              <p className="text-sm font-medium text-green-800 dark:text-green-200 mb-2 flex items-center gap-2">
                <Database className="w-4 h-4" />
                Salvamento Automático
              </p>
              <p className="text-sm text-green-700 dark:text-green-300">
                Os resultados do mapeamento serão automaticamente salvos no banco de dados,
                permitindo que você acesse os perfis dos pacientes a qualquer momento.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay */}
      {isLoadingMapping && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-neutral-800 rounded-lg p-6 flex items-center gap-4">
            <Loader2 className="w-6 h-6 text-purple-600 animate-spin" />
            <p className="text-neutral-900 dark:text-white">Carregando mapeamento...</p>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <PatientProfileUploadModal
          isOpen={showUploadModal}
          onClose={() => setShowUploadModal(false)}
          onSuccess={handleUploadSuccess}
        />
      )}

      {/* Adherence Audio Select Modal */}
      {showAdherenceModal && viewingMapping && (
        <AdherenceAudioSelectModal
          isOpen={showAdherenceModal}
          onClose={() => setShowAdherenceModal(false)}
          patientMapping={viewingMapping}
          onAnalysisComplete={handleAdherenceComplete}
        />
      )}

      {/* Modal para visualizar análise de aderência salva */}
      {viewingSavedAdherence && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="w-full max-w-5xl my-8">
            <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-2xl">
              {/* Header */}
              <div className="sticky top-0 bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 p-4 flex items-center justify-between z-10 rounded-t-xl">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-blue-600" />
                  <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
                    Análise de Aderência Salva
                  </h2>
                </div>
                <button
                  onClick={() => setViewingSavedAdherence(null)}
                  className="px-4 py-2 text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                >
                  Fechar
                </button>
              </div>

              {/* Content */}
              <div className="p-6 max-h-[80vh] overflow-y-auto">
                <ProfileAdherenceSavedViewer
                  analysis={viewingSavedAdherence.analysis_data as ProfileAdherenceAnalysis}
                  patientName={viewingSavedAdherence.patient_name}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
