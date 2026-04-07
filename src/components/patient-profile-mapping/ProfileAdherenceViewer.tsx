// Visualizador de Análise de Aderência ao Perfil
// Exibe os resultados da comparação entre mapeamento de perfil e transcrição

import React, { useState } from 'react';
import {
  ArrowLeft,
  TrendingUp,
  Target,
  MessageSquare,
  HelpCircle,
  AlertTriangle,
  Stethoscope,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  User,
  Sparkles,
  Save,
  Loader2,
} from 'lucide-react';
import type { ProfileAdherenceAnalysis } from '../../lib/profile-adherence-types';
import type { PatientProfileMappingRow } from '../../lib/patient-profile-mapping-types';
import type { Recording } from '../../lib/recordings-service';
import { getAdherenceLevelDisplay, getExecutionQualityDisplay } from '../../lib/profile-adherence-types';
import { saveAnalysis } from '../../lib/saved-analyses-service';
import { useAuth } from '../../hooks/useAuth';

// ==================================
// TIPOS
// ==================================

interface ProfileAdherenceViewerProps {
  analysis: ProfileAdherenceAnalysis;
  patientMapping?: PatientProfileMappingRow;
  patientName?: string; // Para modo viewOnly quando não temos patientMapping
  recording?: Recording;
  onBack: () => void;
  onAnalysisSaved?: () => void;
  viewOnly?: boolean; // Modo somente visualização (para análises salvas)
}

// ==================================
// COMPONENTES AUXILIARES
// ==================================

function ScoreGauge({ score, label, size = 'md' }: { score: number; label: string; size?: 'sm' | 'md' | 'lg' }) {
  const [animatedOffset, setAnimatedOffset] = React.useState<number | null>(null);
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (score / 100) * circumference;

  React.useEffect(() => {
    const timer = setTimeout(() => setAnimatedOffset(targetOffset), 100);
    return () => clearTimeout(timer);
  }, [targetOffset]);

  const getScoreColor = (s: number) => {
    if (s >= 85) return '#22c55e';
    if (s >= 70) return '#3b82f6';
    if (s >= 50) return '#eab308';
    if (s >= 30) return '#f97316';
    return '#ef4444';
  };

  const sizeClasses = {
    sm: 'w-16 h-16',
    md: 'w-24 h-24',
    lg: 'w-32 h-32',
  };

  const textSize = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
  };

  return (
    <div className="flex flex-col items-center">
      <div className={`relative ${sizeClasses[size]}`}>
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r={radius}
            stroke="currentColor"
            strokeWidth="8"
            fill="none"
            className="text-neutral-200 dark:text-neutral-700"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            stroke={getScoreColor(score)}
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={animatedOffset !== null ? animatedOffset : circumference}
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`${textSize[size]} font-bold text-neutral-900 dark:text-white`}>
            {score}%
          </span>
        </div>
      </div>
      <span className="mt-2 text-xs text-neutral-500 dark:text-neutral-400 text-center">
        {label}
      </span>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  total,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  total: number;
  color: string;
}) {
  const [animated, setAnimated] = React.useState(false);
  const percentage = total > 0 ? Math.round((value / total) * 100) : 0;

  React.useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), 200);
    return () => clearTimeout(timer);
  }, []);

  const getBgColor = (textColor: string) => {
    const colorMap: Record<string, string> = {
      'text-blue-600': 'bg-blue-600',
      'text-orange-600': 'bg-orange-600',
      'text-green-600': 'bg-green-600',
      'text-purple-600': 'bg-purple-600',
      'text-red-600': 'bg-red-600',
      'text-yellow-600': 'bg-yellow-600',
      'text-teal-600': 'bg-teal-600',
    };
    return colorMap[textColor] || 'bg-purple-600';
  };

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-lg border border-neutral-200 dark:border-neutral-700 p-4">
      <div className="flex items-center gap-2 mb-2">
        <Icon className={`w-4 h-4 ${color}`} />
        <span className="text-sm text-neutral-600 dark:text-neutral-400">{label}</span>
      </div>
      <div className="flex items-end justify-between">
        <span className="text-2xl font-bold text-neutral-900 dark:text-white">
          {value}/{total}
        </span>
        <span className={`text-sm font-medium ${color}`}>
          {percentage}%
        </span>
      </div>
      <div className="mt-2 h-1.5 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-out ${getBgColor(color)}`}
          style={{ width: animated ? `${percentage}%` : '0%' }}
        />
      </div>
    </div>
  );
}

function ExpandableSection({
  title,
  icon: Icon,
  children,
  defaultOpen = false,
  badge,
}: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
  defaultOpen?: boolean;
  badge?: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border border-neutral-200 dark:border-neutral-700 rounded-lg overflow-hidden">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between p-4 bg-neutral-50 dark:bg-neutral-800/50 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5 text-purple-600" />
          <span className="font-medium text-neutral-900 dark:text-white">{title}</span>
          {badge}
        </div>
        {isOpen ? (
          <ChevronUp className="w-5 h-5 text-neutral-500" />
        ) : (
          <ChevronDown className="w-5 h-5 text-neutral-500" />
        )}
      </button>
      {isOpen && (
        <div className="p-4 bg-white dark:bg-neutral-800">
          {children}
        </div>
      )}
    </div>
  );
}

// ==================================
// COMPONENTE PRINCIPAL
// ==================================

export function ProfileAdherenceViewer({
  analysis,
  patientMapping,
  patientName: propPatientName,
  recording,
  onBack,
  onAnalysisSaved,
  viewOnly = false,
}: ProfileAdherenceViewerProps) {
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(viewOnly); // Se viewOnly, já está salvo

  const levelDisplay = getAdherenceLevelDisplay(analysis.executiveSummary.adherenceLevel);
  const { sectionAnalysis, executiveSummary, recommendations, triggerWordsAnalysis } = analysis;

  // Nome do paciente - pode vir do mapping ou da prop direta
  const displayPatientName = patientMapping?.patient_name || propPatientName || 'Paciente';
  // Nome da gravação - pode vir do recording ou dos metadados da análise
  const displayRecordingName = recording?.name || analysis.metadata?.recordingName || 'Consulta';

  // Salvar automaticamente quando a análise é gerada (não em viewOnly)
  React.useEffect(() => {
    const autoSave = async () => {
      if (viewOnly || isSaved || !user?.id || !recording || !patientMapping) return;

      setIsSaving(true);
      try {
        await saveAnalysis({
          userId: user.id,
          recordingId: recording.id,
          patientName: patientMapping.patient_name,
          analysisType: 'profile_adherence',
          analysisData: analysis,
          sourceType: 'profile_mapping',
          sourceMappingId: patientMapping.id,
        });
        setIsSaved(true);
        // Notificar a página pai que a análise foi salva
        onAnalysisSaved?.();
      } catch (error: any) {
        console.error('Erro ao salvar análise automaticamente:', error);
      } finally {
        setIsSaving(false);
      }
    };

    autoSave();
  }, [analysis, user?.id, recording, patientMapping, viewOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onBack}
              className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors flex-shrink-0"
            >
              <ArrowLeft className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-purple-600 flex-shrink-0" />
                <span className="truncate">Análise de Aderência</span>
                {viewOnly && (
                  <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full flex-shrink-0">
                    Salvo
                  </span>
                )}
              </h1>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 truncate ml-9">
                {displayPatientName} | {displayRecordingName}
              </p>
            </div>
          </div>

          {/* Indicador de salvamento automático */}
          <div className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-2 flex-shrink-0 ${
            isSaved
              ? 'bg-green-100 text-green-700'
              : isSaving
                ? 'bg-yellow-100 text-yellow-700'
                : 'bg-neutral-100 text-neutral-500'
          }`}>
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm hidden sm:inline">Salvando...</span>
              </>
            ) : isSaved ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-sm hidden sm:inline">Salvo</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span className="text-sm hidden sm:inline">Aguardando</span>
              </>
            )}
          </div>
        </div>
      </div>

        {/* Score Overview - Layout simplificado */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-6">
          {/* Score Principal e Badge */}
          <div className="flex flex-col sm:flex-row items-center gap-4 mb-4">
            <ScoreGauge score={analysis.overallAdherenceScore} label="Aderência Geral" size="lg" />
            <div className="flex-1 text-center sm:text-left">
              <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${levelDisplay.bgColor} ${levelDisplay.color}`}>
                {levelDisplay.label}
              </span>
              <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {executiveSummary.overallAssessment}
              </p>
            </div>
          </div>

          {/* Scores Secundários */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-neutral-200 dark:border-neutral-700">
            <ScoreGauge score={analysis.informationUsageScore} label="Uso de Info" size="sm" />
            <ScoreGauge score={analysis.questionsUsageScore} label="Perguntas" size="sm" />
            <ScoreGauge score={analysis.communicationAlignmentScore} label="Comunicação" size="sm" />
            <ScoreGauge score={analysis.objectionHandlingScore} label="Objeções" size="sm" />
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <MetricCard
            icon={HelpCircle}
            label="Perguntas Estratégicas"
            value={sectionAnalysis.strategicQuestions.totalUsed}
            total={sectionAnalysis.strategicQuestions.totalPlanned}
            color="text-blue-600"
          />
          <MetricCard
            icon={AlertTriangle}
            label="Objeções Tratadas"
            value={sectionAnalysis.objections.addressedObjections}
            total={sectionAnalysis.objections.predictedObjections}
            color="text-orange-600"
          />
          <MetricCard
            icon={FileText}
            label="Casos Mencionados"
            value={sectionAnalysis.relatedCases.totalMentioned}
            total={sectionAnalysis.relatedCases.totalAvailable}
            color="text-green-600"
          />
          <MetricCard
            icon={Stethoscope}
            label="Tratamentos Apresentados"
            value={sectionAnalysis.treatmentOpportunities.totalPresented}
            total={sectionAnalysis.treatmentOpportunities.totalIdentified}
            color="text-purple-600"
          />
        </div>

        {/* Executive Summary */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-6">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-600" />
            Resumo Executivo
          </h2>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Achievements */}
            <div>
              <h3 className="text-sm font-medium text-green-700 dark:text-green-400 mb-2 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Conquistas ({executiveSummary.keyAchievements.length})
              </h3>
              <ul className="space-y-2">
                {executiveSummary.keyAchievements.map((item, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                    <CheckCircle2 className="w-4 h-4 text-green-500 flex-shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Critical Misses */}
            <div>
              <h3 className="text-sm font-medium text-red-700 dark:text-red-400 mb-2 flex items-center gap-2">
                <XCircle className="w-4 h-4" />
                Falhas Críticas ({executiveSummary.criticalMisses.length})
              </h3>
              <ul className="space-y-2">
                {executiveSummary.criticalMisses.map((item, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                    <XCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Section Analysis */}
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
            Análise por Seção
          </h2>

          {/* Behavioral Profile */}
          <ExpandableSection
            title="Perfil Comportamental (DISC)"
            icon={User}
            badge={
              <span className={`text-xs px-2 py-0.5 rounded-full ${
                sectionAnalysis.behavioralProfile.wasUsed
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
              }`}>
                {sectionAnalysis.behavioralProfile.communicationAlignment}% alinhado
              </span>
            }
          >
            <div className="space-y-3">
              <p className="text-sm text-neutral-700 dark:text-neutral-300">
                <strong>Qualidade da Adaptação:</strong> {sectionAnalysis.behavioralProfile.adaptationQuality || 'N/A'}
              </p>
              <p className="text-sm text-neutral-700 dark:text-neutral-300">
                <strong>Feedback:</strong> {sectionAnalysis.behavioralProfile.feedback || 'N/A'}
              </p>
              {sectionAnalysis.behavioralProfile.evidences.length > 0 && (
                <div>
                  <strong className="text-sm text-neutral-700 dark:text-neutral-300">Evidências:</strong>
                  <ul className="mt-1 space-y-1">
                    {sectionAnalysis.behavioralProfile.evidences.map((e, i) => (
                      <li key={i} className="text-sm text-neutral-600 dark:text-neutral-400 pl-4 border-l-2 border-purple-300">
                        "{e}"
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </ExpandableSection>

          {/* Strategic Questions */}
          <ExpandableSection
            title="Perguntas Estratégicas"
            icon={HelpCircle}
            badge={
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                {sectionAnalysis.strategicQuestions.usagePercentage}% usadas
              </span>
            }
          >
            <div className="space-y-3">
              {sectionAnalysis.strategicQuestions.questionsAnalysis.map((q, index) => {
                const qualityDisplay = q.executionQuality ? getExecutionQualityDisplay(q.executionQuality) : null;
                return (
                  <div key={index} className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-neutral-900 dark:text-white">
                          {q.question}
                        </p>
                        <p className="text-xs text-neutral-500 mt-1">Tipo: {q.questionType}</p>
                      </div>
                      {qualityDisplay && (
                        <span className={`text-xs px-2 py-0.5 rounded-full ${qualityDisplay.bgColor} ${qualityDisplay.color}`}>
                          {qualityDisplay.label}
                        </span>
                      )}
                    </div>
                    {q.evidence && (
                      <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400 italic border-l-2 border-blue-300 pl-2">
                        "{q.evidence}"
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </ExpandableSection>

          {/* Objections */}
          <ExpandableSection
            title="Objeções"
            icon={AlertTriangle}
            badge={
              <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400">
                {sectionAnalysis.objections.handlingPercentage}% tratadas
              </span>
            }
          >
            <div className="space-y-3">
              {sectionAnalysis.objections.objectionsAnalysis.map((obj, index) => {
                const qualityDisplay = obj.responseQuality ? getExecutionQualityDisplay(obj.responseQuality) : null;
                return (
                  <div key={index} className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-neutral-900 dark:text-white">
                          {obj.objection}
                        </p>
                        <p className="text-xs text-neutral-500 mt-1">Tipo: {obj.objectionType}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {obj.wasAddressed ? (
                          <CheckCircle2 className="w-4 h-4 text-green-500" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-500" />
                        )}
                        {qualityDisplay && (
                          <span className={`text-xs px-2 py-0.5 rounded-full ${qualityDisplay.bgColor} ${qualityDisplay.color}`}>
                            {qualityDisplay.label}
                          </span>
                        )}
                      </div>
                    </div>
                    {obj.responseUsed && (
                      <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
                        <strong>Resposta usada:</strong> "{obj.responseUsed}"
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </ExpandableSection>

          {/* Treatment Opportunities */}
          <ExpandableSection
            title="Oportunidades de Tratamento"
            icon={Stethoscope}
            badge={
              <span className="text-xs px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400">
                {sectionAnalysis.treatmentOpportunities.presentationPercentage}% apresentados
              </span>
            }
          >
            <div className="space-y-3">
              {sectionAnalysis.treatmentOpportunities.opportunitiesAnalysis.map((opp, index) => (
                <div key={index} className="p-3 bg-neutral-50 dark:bg-neutral-700/50 rounded-lg">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-neutral-900 dark:text-white">
                        {opp.treatment}
                      </p>
                      <p className="text-xs text-neutral-500 mt-1">Prioridade: {opp.priority}</p>
                    </div>
                    {opp.wasPresented ? (
                      <CheckCircle2 className="w-4 h-4 text-green-500" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-500" />
                    )}
                  </div>
                  {opp.context && (
                    <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
                      {opp.context}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </ExpandableSection>

          {/* SPIN Analysis */}
          <ExpandableSection
            title="Análise SPIN"
            icon={MessageSquare}
            badge={
              <span className="text-xs px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400">
                Score: {sectionAnalysis.spinAnalysis.spinScore}%
              </span>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className={`p-3 rounded-lg ${sectionAnalysis.spinAnalysis.situationExplored ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Situação</p>
                  <p className={`text-sm font-semibold ${sectionAnalysis.spinAnalysis.situationExplored ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                    {sectionAnalysis.spinAnalysis.situationExplored ? 'Explorada' : 'Não explorada'}
                  </p>
                </div>
                <div className={`p-3 rounded-lg ${sectionAnalysis.spinAnalysis.problemsAddressed ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Problemas</p>
                  <p className={`text-sm font-semibold ${sectionAnalysis.spinAnalysis.problemsAddressed ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                    {sectionAnalysis.spinAnalysis.problemsAddressed ? 'Abordados' : 'Não abordados'}
                  </p>
                </div>
                <div className={`p-3 rounded-lg ${sectionAnalysis.spinAnalysis.implicationsDiscussed ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Implicações</p>
                  <p className={`text-sm font-semibold ${sectionAnalysis.spinAnalysis.implicationsDiscussed ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                    {sectionAnalysis.spinAnalysis.implicationsDiscussed ? 'Discutidas' : 'Não discutidas'}
                  </p>
                </div>
                <div className={`p-3 rounded-lg ${sectionAnalysis.spinAnalysis.needsIdentified ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Necessidades</p>
                  <p className={`text-sm font-semibold ${sectionAnalysis.spinAnalysis.needsIdentified ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                    {sectionAnalysis.spinAnalysis.needsIdentified ? 'Identificadas' : 'Não identificadas'}
                  </p>
                </div>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                {sectionAnalysis.spinAnalysis.details}
              </p>
            </div>
          </ExpandableSection>
        </div>

        {/* Trigger Words */}
        {triggerWordsAnalysis.length > 0 && (
          <div className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-6">
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
              <Target className="w-5 h-5 text-purple-600" />
              Palavras-Gatilho
            </h2>
            <div className="flex flex-wrap gap-2">
              {triggerWordsAnalysis.map((word, index) => (
                <span
                  key={index}
                  className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm ${
                    word.wasUsed
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-neutral-100 text-neutral-500 dark:bg-neutral-700 dark:text-neutral-400'
                  }`}
                >
                  {word.word}
                  {word.wasUsed && (
                    <span className="text-xs font-medium">({word.timesUsed}x)</span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Recommendations */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-700 p-6">
          <h2 className="text-lg font-semibold text-neutral-900 dark:text-white mb-4 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-600" />
            Recomendações
          </h2>

          <div className="grid md:grid-cols-2 gap-6">
            {recommendations.forNextConsultation.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Para Próxima Consulta
                </h3>
                <ul className="space-y-1">
                  {recommendations.forNextConsultation.map((item, index) => (
                    <li key={index} className="text-sm text-neutral-600 dark:text-neutral-400 flex items-start gap-2">
                      <span className="text-purple-600">•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {recommendations.trainingFocus.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Foco de Treinamento
                </h3>
                <ul className="space-y-1">
                  {recommendations.trainingFocus.map((item, index) => (
                    <li key={index} className="text-sm text-neutral-600 dark:text-neutral-400 flex items-start gap-2">
                      <span className="text-blue-600">•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {recommendations.strengths.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Pontos Fortes
                </h3>
                <ul className="space-y-1">
                  {recommendations.strengths.map((item, index) => (
                    <li key={index} className="text-sm text-neutral-600 dark:text-neutral-400 flex items-start gap-2">
                      <span className="text-green-600">•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {recommendations.processImprovements.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
                  Melhorias no Processo
                </h3>
                <ul className="space-y-1">
                  {recommendations.processImprovements.map((item, index) => (
                    <li key={index} className="text-sm text-neutral-600 dark:text-neutral-400 flex items-start gap-2">
                      <span className="text-orange-600">•</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Footer info */}
        {analysis.metadata && (
          <div className="text-center text-sm text-neutral-500 dark:text-neutral-400">
            Análise realizada em {new Date(analysis.metadata.analysisDate).toLocaleDateString('pt-BR')}
          </div>
        )}
    </div>
  );
}

export default ProfileAdherenceViewer;
