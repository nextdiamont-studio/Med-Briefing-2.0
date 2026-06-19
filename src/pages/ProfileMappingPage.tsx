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
  Download,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  PatientProfileUploadModal,
  type ProcessingResult,
} from '../components/patient-profile-mapping/PatientProfileUploadModal';
import type {
  PatientProfileMapping,
  PatientProfileMappingRow,
  PatientProfileMappingInsert,
} from '../lib/patient-profile-mapping-types';
import { DISC_COLORS, DISC_COLORS_DARK, DISC_LABELS } from '../lib/patient-profile-mapping-types';
import {
  getPatientProfileMappingsByUserId,
  getPatientProfileMappingById,
  deletePatientProfileMapping,
  createPatientProfileMapping,
} from '../lib/patient-profile-mapping-db-service';
import {
  generatePatientProfileMapping,
  calculateConfidenceScore,
  normalizeDISCProfile,
} from '../lib/patient-profile-mapping-service';
import {
  listAllResponses,
  answersToText,
  extractPatientInfo,
  extractCrmFields,
  upsertPatientFromMapping,
  markResponseMapped,
  type FormResponseWithForm,
} from '../lib/forms-service';
import { exportProfileMappingToPDF } from '../lib/pdf-export-service';
import { linkReportToPatient } from '../lib/supabase/gestao-service';

// Import sections
import { ExecutiveSummarySection } from '../components/patient-profile-mapping/sections/ExecutiveSummarySection';
import { BehavioralProfileSection } from '../components/patient-profile-mapping/sections/BehavioralProfileSection';
import { SpinAnalysisSection } from '../components/patient-profile-mapping/sections/SpinAnalysisSection';
import { StrategicQuestionsSection } from '../components/patient-profile-mapping/sections/StrategicQuestionsSection';
import { FearsObjectionsSection } from '../components/patient-profile-mapping/sections/FearsObjectionsSection';

type TabId = 'perfil' | 'spin' | 'perguntas' | 'objecoes';

// Chave de persistência do aceite do aviso de processamento por IA (LGPD).
const AI_CONSENT_ACK_KEY = 'ai-consent-ack';

export default function ProfileMappingPage() {
  const { effectiveUserId } = useAuth();

  // Modais
  const [showUploadModal, setShowUploadModal] = useState(false);

  // Aviso de processamento por IA (mostrado UMA vez, antes de gerar mapeamento).
  const [showAiConsent, setShowAiConsent] = useState(false);
  const pendingAiActionRef = useRef<(() => void) | null>(null);

  // Garante que o aviso de IA foi aceito antes de gerar. Se já aceito, executa
  // direto; senão, guarda a ação e abre o modal de confirmação.
  const ensureAiConsent = (action: () => void) => {
    let acked = false;
    try {
      acked = localStorage.getItem(AI_CONSENT_ACK_KEY) === 'true';
    } catch {
      acked = false;
    }
    if (acked) {
      action();
      return;
    }
    pendingAiActionRef.current = action;
    setShowAiConsent(true);
  };

  const confirmAiConsent = () => {
    try {
      localStorage.setItem(AI_CONSENT_ACK_KEY, 'true');
    } catch {
      /* ignore */
    }
    setShowAiConsent(false);
    const action = pendingAiActionRef.current;
    pendingAiActionRef.current = null;
    action?.();
  };

  const cancelAiConsent = () => {
    pendingAiActionRef.current = null;
    setShowAiConsent(false);
  };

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

  // Ref para scroll automático ao conteúdo da aba
  const tabContentRef = useRef<HTMLDivElement>(null);

  // PDF download state
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Respostas de formulários (entram aqui — não na aba Formulários)
  const [pendingResponses, setPendingResponses] = useState<FormResponseWithForm[]>([]);
  const [loadingResponses, setLoadingResponses] = useState(true);
  const [generatingId, setGeneratingId] = useState<string | null>(null);

  // Carregar mapeamentos salvos
  const loadMappings = useCallback(async () => {
    if (!effectiveUserId) return;

    setIsLoadingList(true);
    setListError(null);

    try {
      const mappings = await getPatientProfileMappingsByUserId(effectiveUserId, {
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
  }, [effectiveUserId]);

  // Carregar mapeamentos ao montar o componente
  useEffect(() => {
    loadMappings();
  }, [loadMappings]);

  // Carregar respostas de formulários ainda não transformadas em mapeamento
  const loadResponses = useCallback(async () => {
    if (!effectiveUserId) return;
    setLoadingResponses(true);
    try {
      const all = await listAllResponses(effectiveUserId);
      setPendingResponses(all.filter((r) => !(r.meta as { mappingId?: string })?.mappingId));
    } catch (error) {
      console.error('[Page] Erro ao carregar respostas:', error);
    } finally {
      setLoadingResponses(false);
    }
  }, [effectiveUserId]);

  useEffect(() => {
    loadResponses();
  }, [loadResponses]);

  // Gera o mapeamento de perfil a partir das respostas de um formulário (client-side, Gemini)
  const handleGenerateFromResponse = async (r: FormResponseWithForm) => {
    if (!effectiveUserId) return;
    setGeneratingId(r.id);
    try {
      const fileContent = answersToText(r.form, r);
      if (fileContent.trim().length < 30) {
        throw new Error('Respostas insuficientes para gerar a análise.');
      }
      const { name, age } = extractPatientInfo(r.form, r);
      const sourceName = `Formulário: ${r.form?.title || 'sem título'}`;

      const mapping = await generatePatientProfileMapping({
        patientName: name,
        patientAge: age,
        fileContent,
        fileName: sourceName,
        fileType: 'txt',
      });

      const confidenceScore = calculateConfidenceScore(mapping);
      const safeDisc = normalizeDISCProfile(mapping.perfilComportamental.perfilIdentificado, 'INFLUENTE');
      const safeSec = normalizeDISCProfile(mapping.perfilComportamental.perfilSecundario, null);

      const dbInsert: PatientProfileMappingInsert = {
        user_id: effectiveUserId,
        patient_name: name,
        patient_age: age,
        disc_profile: safeDisc,
        disc_profile_secondary: safeSec && safeSec !== safeDisc ? safeSec : null,
        source_file_name: sourceName,
        source_file_type: 'txt',
        source_file_size: fileContent.length,
        mapping_data: mapping,
        confidence_score: Math.round(confidenceScore),
        warnings: [],
        status: 'completed',
      };

      const saved = await createPatientProfileMapping(dbInsert);

      // Envia automaticamente para o CRM de Pacientes (cria ou atualiza)
      try {
        const crm = extractCrmFields(r.form, r);
        const behavioralName = DISC_LABELS[safeDisc]?.name;
        const behavioral = ['Dominante', 'Influente', 'Estável', 'Analítico'].includes(behavioralName)
          ? behavioralName
          : null;
        const up = await upsertPatientFromMapping(effectiveUserId, {
          name,
          age,
          phone: crm.phone,
          email: crm.email,
          mainComplaint: crm.mainComplaint,
          behavioralProfile: behavioral,
          sourceTitle: r.form?.title || 'Formulário',
        });
        // Vincula o mapeamento ao paciente no CRM (aba "Mapeamento" do painel).
        await linkReportToPatient(up.id, saved.id);
      } catch (crmError) {
        console.error('[Page] Mapeamento salvo, mas falhou ao enviar ao CRM:', crmError);
      }

      await markResponseMapped(r.id, saved.id, r.meta);
      await loadResponses();
      await loadMappings();
      await handleViewMapping(saved.id);
    } catch (error: any) {
      console.error('[Page] Erro ao gerar mapeamento da resposta:', error);
      alert('Erro ao gerar mapeamento: ' + (error.message || 'erro desconhecido'));
    } finally {
      setGeneratingId(null);
    }
  };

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
  };

  // Exportar mapeamento completo para PDF
  const handleExportPdf = async () => {
    const mapping = viewingMapping || processingResult;
    if (!mapping) return;

    setIsExportingPdf(true);
    try {
      const isFromDb = !!viewingMapping;
      const mappingData = isFromDb ? viewingMapping!.mapping_data : processingResult!.mapping;
      const name = isFromDb ? viewingMapping!.patient_name : processingResult!.patientName;
      const age = isFromDb ? viewingMapping!.patient_age : processingResult!.patientAge;
      const score = isFromDb ? (viewingMapping!.confidence_score || 0) : processingResult!.confidenceScore;

      await exportProfileMappingToPDF(mappingData, name, age, score);
    } catch (error: any) {
      console.error('[Page] Erro ao exportar PDF:', error);
      alert('Erro ao gerar PDF: ' + (error.message || 'Erro desconhecido'));
    } finally {
      setIsExportingPdf(false);
    }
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
        <div className="stat-card rounded-lg">
          <div className="p-4 flex items-center justify-between">
            {/* Left */}
            <div className="flex items-center gap-4">
              <button
                onClick={handleBack}
                className="p-2 hover:bg-[#DCFCE7] rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-[#6B7A7D]" />
              </button>

              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg ${discColors.bg} ${discColors.text}`}
                >
                  {discLabel.letter}
                </div>
                <div>
                  <h1 className="text-xl font-bold text-[#414749]">
                    {patientName}
                  </h1>
                  <div className="flex items-center gap-2 text-sm text-[#6B7A7D]">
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
              {/* PDF Download Button */}
              <button
                onClick={handleExportPdf}
                disabled={isExportingPdf}
                className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg transition-colors text-sm font-medium"
                title="Baixar análise completa em PDF"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Baixar PDF
              </button>
              <div className="px-3 py-1.5 bg-green-100 rounded-lg flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                <span className="text-sm font-medium text-green-700 dark:text-green-300">
                  Salvo
                </span>
              </div>
              <div className="text-right text-sm">
                <p className="text-[#6B7A7D]">Confiança</p>
                <p className="font-semibold text-[#414749]">
                  {Math.round(confidenceScore)}%
                </p>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="border-t border-[#DCFCE7]">
            <div className="flex overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-purple-600 text-purple-600'
                      : 'border-transparent text-[#6B7A7D] hover:text-[#414749] dark:hover:text-neutral-200'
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
        <div className="stat-card rounded-lg p-6">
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
          className="stat-card rounded-lg p-6"
        >
          {/* Título da seção ativa */}
          <div className="mb-6 pb-4 border-b border-[#DCFCE7]">
            <h2 className="text-xl font-semibold text-[#414749] flex items-center gap-2">
              {tabs.find(t => t.id === activeTab)?.icon && (
                (() => {
                  const Icon = tabs.find(t => t.id === activeTab)!.icon;
                  return <Icon className="w-5 h-5 text-purple-600" />;
                })()
              )}
              {tabs.find(t => t.id === activeTab)?.label}
            </h2>
            <p className="text-sm text-[#6B7A7D] mt-1">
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
            <div className="text-center py-12 text-[#6B7A7D]">
              <Target className="w-12 h-12 mx-auto mb-4 text-[#6B7A7D]" />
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
            <div className="text-center py-12 text-[#6B7A7D]">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 text-[#6B7A7D]" />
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
            <div className="text-center py-12 text-[#6B7A7D]">
              <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-[#6B7A7D]" />
              <p className="text-lg font-medium">Medos e objeções não disponíveis</p>
              <p className="text-sm mt-2">Os dados de medos e objeções não foram gerados.</p>
            </div>
          )}
        </div>

        {/* Info Footer */}
        <div className="bg-[#DCFCE7] rounded-lg p-4 text-sm">
          <p className="font-medium text-[#414749] mb-2">
            Informações do Registro:
          </p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-[#6B7A7D]">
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
              <span className="text-green-600">Salvo</span>
            </div>
          </div>
        </div>

      </div>
    );
  }

  // Tela inicial - lista de mapeamentos
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#414749] flex items-center gap-3">
            <UserSearch className="w-8 h-8 text-purple-600" />
            Mapeamento de Perfil
          </h1>
          <p className="text-[#6B7A7D] mt-1">
            Analise arquivos de pacientes e gere perfis comportamentais completos
          </p>
          <p className="text-sm text-green-600 mt-2 flex items-center gap-1">
            <Database className="w-4 h-4" />
            {savedMappings.length} mapeamento{savedMappings.length !== 1 ? 's' : ''} salvo{savedMappings.length !== 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={loadMappings}
            disabled={isLoadingList}
            className="p-2 hover:bg-[#DCFCE7] rounded-lg transition-colors disabled:opacity-50"
            title="Atualizar lista"
          >
            <RefreshCw className={`w-5 h-5 text-[#6B7A7D] ${isLoadingList ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => ensureAiConsent(() => setShowUploadModal(true))}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
          >
            <Plus className="w-5 h-5" />
            Novo Mapeamento
          </button>
        </div>
      </div>

      {/* Respostas de formulários → viram mapeamento de perfil aqui */}
      {(loadingResponses || pendingResponses.length > 0) && (
        <div className="stat-card rounded-lg p-4">
          <div className="flex items-center gap-2 mb-3">
            <MessageSquare className="w-5 h-5 text-purple-600" />
            <h2 className="font-bold text-[#414749]">Respostas de formulários</h2>
            {pendingResponses.length > 0 && (
              <span className="text-xs font-medium bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
                {pendingResponses.length} aguardando análise
              </span>
            )}
          </div>
          {loadingResponses ? (
            <p className="text-sm text-[#6B7A7D] flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Carregando respostas…
            </p>
          ) : (
            <div className="space-y-2">
              {pendingResponses.map((r) => {
                const info = extractPatientInfo(r.form, r);
                return (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 border border-[#E5EFEA] rounded-lg p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#414749] truncate">{info.name}</p>
                      <p className="text-xs text-[#6B7A7D] truncate">
                        {r.form?.title || 'Formulário'} •{' '}
                        {new Date(r.created_at).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                    <button
                      onClick={() => ensureAiConsent(() => handleGenerateFromResponse(r))}
                      disabled={generatingId === r.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium flex-shrink-0"
                    >
                      {generatingId === r.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Gerando…
                        </>
                      ) : (
                        <>
                          <Brain className="w-4 h-4" /> Gerar mapeamento
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Loading State */}
      {isLoadingList && savedMappings.length === 0 && (
        <div className="stat-card rounded-lg p-12">
          <div className="flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 text-purple-600 animate-spin mb-4" />
            <p className="text-[#6B7A7D]">Carregando mapeamentos...</p>
          </div>
        </div>
      )}

      {/* Error State */}
      {listError && (
        <div className="bg-red-50 rounded-lg p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0" />
          <p className="text-red-700">{listError}</p>
          <button
            onClick={loadMappings}
            className="ml-auto text-sm text-red-600 hover:text-red-800"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Mappings List — sem header redundante */}
      {!isLoadingList && savedMappings.length > 0 && (
        <div className="stat-card rounded-[14px] overflow-hidden">
          <div className="divide-y divide-[#F0FDF4]">
            {savedMappings.map((mapping) => {
              const discColors = DISC_COLORS[mapping.disc_profile];
              const discLabel = DISC_LABELS[mapping.disc_profile];

              return (
                <div
                  key={mapping.id}
                  className="p-4 hover:bg-[#F0FDF4] transition-colors"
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
                        <h3 className="font-medium text-[#414749]">
                          {mapping.patient_name}
                        </h3>
                        <div className="flex items-center gap-2 text-sm text-[#6B7A7D]">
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
        <div className="stat-card rounded-lg p-12">
          <div className="text-center max-w-md mx-auto">
            <div className="w-20 h-20 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
              <Brain className="w-10 h-10 text-purple-600 dark:text-purple-300" />
            </div>

            <h3 className="text-xl font-semibold text-[#414749] mb-2">
              Pronto para Mapear!
            </h3>

            <p className="text-[#6B7A7D] mb-6">
              Faça upload de um arquivo de paciente (PDF ou TXT) para gerar uma análise
              completa do perfil comportamental, perguntas estratégicas, objeções e
              oportunidades de tratamento.
            </p>

            <button
              onClick={() => ensureAiConsent(() => setShowUploadModal(true))}
              className="inline-flex items-center gap-2 px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
            >
              <FileText className="w-5 h-5" />
              Selecionar Arquivo
            </button>

            <div className="mt-8 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg text-left">
              <p className="text-sm font-medium text-green-800 dark:text-green-300 mb-2 flex items-center gap-2">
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
        <div className="fixed inset-0 bg-[#414749]/45 flex items-center justify-center z-50">
          <div className="stat-card rounded-lg p-6 flex items-center gap-4">
            <Loader2 className="w-6 h-6 text-purple-600 animate-spin" />
            <p className="text-[#414749]">Carregando mapeamento...</p>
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

      {/* Aviso de processamento por IA (LGPD) — exibido uma única vez */}
      {showAiConsent && (
        <div className="fixed inset-0 bg-[#414749]/45 flex items-center justify-center z-50 p-4">
          <div className="stat-card bg-white dark:bg-neutral-900 rounded-2xl p-6 max-w-md w-full shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center flex-shrink-0">
                <Brain className="w-5 h-5 text-purple-600" />
              </div>
              <h2 className="text-lg font-bold text-[#414749]">
                Processamento por Inteligência Artificial
              </h2>
            </div>

            <div className="space-y-3 text-sm text-[#6B7A7D] leading-relaxed">
              <p>
                O Mapeamento de Perfil será gerado pelo Google Gemini a partir das respostas e
                arquivos do paciente. O processamento ocorre em servidores do Google e pode envolver
                transferência internacional de dados, com salvaguardas (Cláusulas Contratuais
                Padrão / DPA do Google).
              </p>
              <p>
                O resultado é de apoio e não substitui o julgamento clínico.
              </p>
              <p className="text-xs text-[#6B7A7D]/80">
                Os dados não são utilizados para treinar os modelos do Google (quando aplicável ao
                serviço contratado). Saiba mais no{' '}
                <a
                  href="/conformidade-ia"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-purple-600 underline font-medium"
                >
                  Termo de Conformidade de IA
                </a>
                .
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={cancelAiConsent}
                className="px-4 py-2 rounded-lg text-sm font-medium text-[#6B7A7D] hover:bg-[#F0FDF4] transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={confirmAiConsent}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors"
              >
                Gerar Mapeamento
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
