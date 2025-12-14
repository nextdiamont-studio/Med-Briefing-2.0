// Visualizador de Mapeamento de Perfil do Paciente
import React, { useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  Trash2,
  Link2,
  MoreVertical,
  User,
  Brain,
  MessageSquare,
  Target,
  AlertTriangle,
  Sparkles,
  History,
  Copy,
  Check,
} from 'lucide-react';
import type { PatientProfileMapping, PatientProfileMappingRow } from '../../lib/patient-profile-mapping-types';
import { DISC_COLORS, DISC_COLORS_DARK, DISC_LABELS } from '../../lib/patient-profile-mapping-types';

// Import sections
import { ExecutiveSummarySection } from './sections/ExecutiveSummarySection';
import { BehavioralProfileSection } from './sections/BehavioralProfileSection';
import { SpinAnalysisSection } from './sections/SpinAnalysisSection';
import { StrategicQuestionsSection } from './sections/StrategicQuestionsSection';
import { RelatedCasesSection } from './sections/RelatedCasesSection';
import { FearsObjectionsSection } from './sections/FearsObjectionsSection';
import { TreatmentOpportunitiesSection } from './sections/TreatmentOpportunitiesSection';

// ==================================
// TIPOS
// ==================================

interface PatientProfileViewerProps {
  mapping: PatientProfileMappingRow;
  onBack: () => void;
  onDelete?: () => void;
  onGenerateBriefing?: () => void;
  onLinkPatient?: () => void;
}

type TabId = 'perfil' | 'spin' | 'perguntas' | 'casos' | 'objecoes' | 'oportunidades';

// ==================================
// COMPONENTE
// ==================================

export function PatientProfileViewer({
  mapping,
  onBack,
  onDelete,
  onGenerateBriefing,
  onLinkPatient,
}: PatientProfileViewerProps) {
  const [activeTab, setActiveTab] = useState<TabId>('perfil');
  const [showMenu, setShowMenu] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const data = mapping.mapping_data;
  const profile = data.perfilComportamental;
  const discColors = DISC_COLORS[profile.perfilIdentificado];
  const discColorsDark = DISC_COLORS_DARK[profile.perfilIdentificado];
  const discLabel = DISC_LABELS[profile.perfilIdentificado];

  // Copy to clipboard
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
    { id: 'casos', label: 'Casos', icon: User },
    { id: 'objecoes', label: 'Objeções', icon: AlertTriangle },
    { id: 'oportunidades', label: 'Tratamentos', icon: Sparkles },
  ];

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-900">
      {/* Header */}
      <div className="bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {/* Left */}
            <div className="flex items-center gap-4">
              <button
                onClick={onBack}
                className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
              >
                <ArrowLeft className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
              </button>

              <div>
                <h1 className="text-lg font-semibold text-neutral-900 dark:text-white">
                  {data.patientName}, {data.patientAge} anos
                </h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${discColors.bg} ${discColors.text} ${discColorsDark.bg} ${discColorsDark.text}`}
                  >
                    {discLabel.letter} - {discLabel.name}
                  </span>
                  {mapping.confidence_score && (
                    <span className="text-xs text-neutral-500">
                      {mapping.confidence_score}% confiança
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center gap-2">
              {onGenerateBriefing && (
                <button
                  onClick={onGenerateBriefing}
                  className="hidden sm:flex items-center gap-2 px-3 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  Gerar Briefing
                </button>
              )}

              <div className="relative">
                <button
                  onClick={() => setShowMenu(!showMenu)}
                  className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                >
                  <MoreVertical className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </button>

                {showMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowMenu(false)}
                    />
                    <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-neutral-800 rounded-lg shadow-lg border border-neutral-200 dark:border-neutral-700 py-1 z-20">
                      {onGenerateBriefing && (
                        <button
                          onClick={() => {
                            setShowMenu(false);
                            onGenerateBriefing();
                          }}
                          className="sm:hidden w-full flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                        >
                          <FileText className="w-4 h-4" />
                          Gerar Briefing
                        </button>
                      )}
                      {onLinkPatient && (
                        <button
                          onClick={() => {
                            setShowMenu(false);
                            onLinkPatient();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                        >
                          <Link2 className="w-4 h-4" />
                          Vincular Paciente
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setShowMenu(false);
                          // TODO: Export PDF
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                      >
                        <Download className="w-4 h-4" />
                        Exportar PDF
                      </button>
                      {onDelete && (
                        <button
                          onClick={() => {
                            setShowMenu(false);
                            onDelete();
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                        >
                          <Trash2 className="w-4 h-4" />
                          Excluir
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {/* Executive Summary */}
        <ExecutiveSummarySection
          resumo={data.resumoExecutivo}
          perfilIdentificado={profile.perfilIdentificado}
          copyToClipboard={copyToClipboard}
          copiedField={copiedField}
        />

        {/* Tabs */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 overflow-hidden">
          {/* Tab Headers */}
          <div className="border-b border-neutral-200 dark:border-neutral-700 overflow-x-auto">
            <div className="flex min-w-max">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                      : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tab Content */}
          <div className="p-4 sm:p-6">
            {activeTab === 'perfil' && (
              <BehavioralProfileSection
                perfil={profile}
                copyToClipboard={copyToClipboard}
                copiedField={copiedField}
              />
            )}

            {activeTab === 'spin' && (
              <SpinAnalysisSection
                spin={data.spinDoPaciente}
                copyToClipboard={copyToClipboard}
                copiedField={copiedField}
              />
            )}

            {activeTab === 'perguntas' && (
              <StrategicQuestionsSection
                perguntas={data.perguntasEstrategicas}
                patientName={data.patientName}
                copyToClipboard={copyToClipboard}
                copiedField={copiedField}
              />
            )}

            {activeTab === 'casos' && (
              <RelatedCasesSection
                casos={data.casosRelacionados}
                copyToClipboard={copyToClipboard}
                copiedField={copiedField}
              />
            )}

            {activeTab === 'objecoes' && (
              <FearsObjectionsSection
                medosEObjecoes={data.medosEObjecoes}
                copyToClipboard={copyToClipboard}
                copiedField={copiedField}
              />
            )}

            {activeTab === 'oportunidades' && (
              <TreatmentOpportunitiesSection
                oportunidades={data.oportunidadesTratamento}
                copyToClipboard={copyToClipboard}
                copiedField={copiedField}
              />
            )}
          </div>
        </div>

        {/* Quick Actions Footer */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl p-4 border border-neutral-200 dark:border-neutral-700">
          <div className="flex flex-wrap gap-2">
            <span className="text-sm text-neutral-500 mr-2">Palavras-gatilho:</span>
            {data.resumoExecutivo.palavrasGatilho.map((palavra, index) => (
              <span
                key={index}
                className="px-2 py-1 text-xs font-medium bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 rounded"
              >
                {palavra}
              </span>
            ))}
          </div>
        </div>

        {/* Metadata Footer */}
        <div className="text-center text-xs text-neutral-400">
          <p>
            Mapeamento gerado em{' '}
            {new Date(mapping.created_at).toLocaleDateString('pt-BR', {
              day: '2-digit',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
          <p>Arquivo: {mapping.source_file_name}</p>
        </div>
      </div>
    </div>
  );
}

export default PatientProfileViewer;
