import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Target,
  FileText,
  MessageSquare,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  Award,
  AlertCircle,
  Zap,
  BookOpen,
  Settings,
  ThumbsUp,
} from 'lucide-react';
import type { BriefingAdherenceAnalysis, BriefingPhaseAdherence, InformationItem } from '../../lib/briefing-adherence-types';
import { getAdherenceLevelDisplay } from '../../lib/briefing-adherence-service';

interface BriefingAdherenceViewerProps {
  analysis: BriefingAdherenceAnalysis;
  patientName?: string;
}

export function BriefingAdherenceViewer({ analysis, patientName }: BriefingAdherenceViewerProps) {
  const [expandedPhases, setExpandedPhases] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<'summary' | 'phases' | 'information' | 'recommendations'>('summary');
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const togglePhase = (phaseNumber: number) => {
    setExpandedPhases((prev) =>
      prev.includes(phaseNumber)
        ? prev.filter((p) => p !== phaseNumber)
        : [...prev, phaseNumber]
    );
  };

  const levelDisplay = getAdherenceLevelDisplay(analysis.executiveSummary.adherenceLevel);

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-green-600';
    if (score >= 70) return 'text-blue-600';
    if (score >= 50) return 'text-yellow-600';
    if (score >= 30) return 'text-orange-600 dark:text-orange-400';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score >= 85) return 'bg-green-500';
    if (score >= 70) return 'bg-blue-500';
    if (score >= 50) return 'bg-yellow-500';
    if (score >= 30) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const getQualityBadge = (quality: string) => {
    switch (quality) {
      case 'excellent':
        return 'bg-green-100 text-green-700';
      case 'good':
        return 'bg-blue-100 text-blue-700';
      case 'partial':
        return 'bg-yellow-100 text-yellow-700';
      case 'poor':
        return 'bg-orange-100 text-orange-700 dark:text-orange-400';
      case 'not_executed':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-[#DCFCE7] text-[#414749]';
    }
  };

  const getQualityLabel = (quality: string) => {
    switch (quality) {
      case 'excellent': return 'Excelente';
      case 'good': return 'Bom';
      case 'partial': return 'Parcial';
      case 'poor': return 'Fraco';
      case 'not_executed': return 'Não executado';
      default: return quality;
    }
  };

  const getAdaptationBadge = (type: string) => {
    switch (type) {
      case 'literal':
        return 'bg-green-100 text-green-700';
      case 'adapted':
        return 'bg-blue-100 text-blue-700';
      case 'improvised':
        return 'bg-yellow-100 text-yellow-700';
      case 'missed':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-[#DCFCE7] text-[#414749]';
    }
  };

  const getAdaptationLabel = (type: string) => {
    switch (type) {
      case 'literal': return 'Literal';
      case 'adapted': return 'Adaptado';
      case 'improvised': return 'Improvisado';
      case 'missed': return 'Não executado';
      default: return type;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header com Score Geral */}
      <div className="bg-white rounded-[14px] shadow-lg border border-[#DCFCE7] p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#414749] flex items-center gap-3">
              <Target className="w-7 h-7 text-purple-600" />
              Análise de Aderência ao Briefing
            </h2>
            {patientName && (
              <p className="text-[#6B7A7D] mt-1">
                Paciente: <span className="font-medium">{patientName}</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className={`px-4 py-2 rounded-[14px] ${levelDisplay.bgColor}`}>
              <span className={`text-lg font-bold ${levelDisplay.color}`}>
                {levelDisplay.label}
              </span>
            </div>
            <div className="text-center">
              <div className={`text-4xl font-bold ${getScoreColor(analysis.overallAdherenceScore)}`}>
                {analysis.overallAdherenceScore}%
              </div>
              <p className="text-xs text-[#6B7A7D]">Score Geral</p>
            </div>
          </div>
        </div>

        {/* Scores Secundários */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          <div className="bg-[#F0FDF4]/50 rounded-[14px] p-4 text-center">
            <div className={`text-2xl font-bold ${getScoreColor(analysis.informationUsageScore)}`}>
              {analysis.informationUsageScore}%
            </div>
            <p className="text-xs text-[#6B7A7D] mt-1">Uso de Informações</p>
            <div className="w-full bg-[#DCFCE7] dark:bg-gray-600 rounded-full h-2.5 mt-2 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-1000 ease-out ${getScoreBg(analysis.informationUsageScore)}`}
                style={{ width: animated ? `${analysis.informationUsageScore}%` : '0%' }}
              />
            </div>
          </div>

          <div className="bg-[#F0FDF4]/50 rounded-[14px] p-4 text-center">
            <div className={`text-2xl font-bold ${getScoreColor(analysis.scriptAdherenceScore)}`}>
              {analysis.scriptAdherenceScore}%
            </div>
            <p className="text-xs text-[#6B7A7D] mt-1">Aderência ao Script</p>
            <div className="w-full bg-[#DCFCE7] dark:bg-gray-600 rounded-full h-2.5 mt-2 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-1000 ease-out ${getScoreBg(analysis.scriptAdherenceScore)}`}
                style={{ width: animated ? `${analysis.scriptAdherenceScore}%` : '0%', transitionDelay: '200ms' }}
              />
            </div>
          </div>

          <div className="bg-[#F0FDF4]/50 rounded-[14px] p-4 text-center">
            <div className={`text-2xl font-bold ${getScoreColor(analysis.phaseCompletionScore)}`}>
              {analysis.phaseCompletionScore}%
            </div>
            <p className="text-xs text-[#6B7A7D] mt-1">Conclusão de Fases</p>
            <div className="w-full bg-[#DCFCE7] dark:bg-gray-600 rounded-full h-2.5 mt-2 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-1000 ease-out ${getScoreBg(analysis.phaseCompletionScore)}`}
                style={{ width: animated ? `${analysis.phaseCompletionScore}%` : '0%', transitionDelay: '400ms' }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs de Navegação */}
      <div className="flex gap-2 border-b border-[#DCFCE7] pb-2 overflow-x-auto scrollbar-hide">
        {[
          { id: 'summary', label: 'Resumo', icon: FileText },
          { id: 'phases', label: 'Fases', icon: Target },
          { id: 'information', label: 'Informações', icon: MessageSquare },
          { id: 'recommendations', label: 'Recomendações', icon: Lightbulb },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-[14px] text-sm font-medium transition-colors flex-shrink-0 whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-purple-100 text-purple-700'
                : 'text-[#6B7A7D] hover:bg-[#DCFCE7]'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Conteúdo das Tabs */}
      {activeTab === 'summary' && (
        <div className="space-y-6">
          {/* Estatísticas do Resumo */}
          <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
            <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              Resumo Executivo
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-blue-50 rounded-[14px] p-4 text-center">
                <div className="text-3xl font-bold text-blue-600">
                  {analysis.executiveSummary.totalItemsPlanned}
                </div>
                <p className="text-sm text-[#6B7A7D]">Itens Planejados</p>
              </div>
              <div className="bg-green-50 rounded-[14px] p-4 text-center">
                <div className="text-3xl font-bold text-green-600">
                  {analysis.executiveSummary.totalItemsExecuted}
                </div>
                <p className="text-sm text-[#6B7A7D]">Itens Executados</p>
              </div>
              <div className="bg-red-50 rounded-[14px] p-4 text-center">
                <div className="text-3xl font-bold text-red-600">
                  {analysis.executiveSummary.totalItemsMissed}
                </div>
                <p className="text-sm text-[#6B7A7D]">Itens Perdidos</p>
              </div>
            </div>

            <div className="bg-[#F0FDF4]/50 rounded-[14px] p-4 mb-6">
              <p className="text-[#414749]">
                {analysis.executiveSummary.overallAssessment}
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* Conquistas */}
              <div>
                <h4 className="font-medium text-[#414749] mb-3 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  Pontos Fortes
                </h4>
                <ul className="space-y-2">
                  {analysis.executiveSummary.keyAchievements.map((achievement, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm text-[#414749]">
                      <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                      {achievement}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Falhas Críticas */}
              <div>
                <h4 className="font-medium text-[#414749] mb-3 flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-red-500" />
                  Pontos a Melhorar
                </h4>
                <ul className="space-y-2">
                  {analysis.executiveSummary.criticalMisses.map((miss, index) => (
                    <li key={index} className="flex items-start gap-2 text-sm text-[#414749]">
                      <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                      {miss}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'phases' && (
        <div className="space-y-4">
          {analysis.phaseAnalysis.map((phase) => (
            <PhaseCard
              key={phase.phaseNumber}
              phase={phase}
              isExpanded={expandedPhases.includes(phase.phaseNumber)}
              onToggle={() => togglePhase(phase.phaseNumber)}
              getScoreColor={getScoreColor}
              getScoreBg={getScoreBg}
              getQualityBadge={getQualityBadge}
              getQualityLabel={getQualityLabel}
              getAdaptationBadge={getAdaptationBadge}
              getAdaptationLabel={getAdaptationLabel}
            />
          ))}
        </div>
      )}

      {activeTab === 'information' && (
        <div className="space-y-6">
          {/* Informações Usadas */}
          <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
            <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
              Informações Utilizadas ({analysis.informationUsage.usedFromBriefing.length})
            </h3>
            <div className="space-y-3">
              {analysis.informationUsage.usedFromBriefing.map((item, index) => (
                <InformationCard key={index} item={item} type="used" />
              ))}
              {analysis.informationUsage.usedFromBriefing.length === 0 && (
                <p className="text-[#6B7A7D] text-sm italic">
                  Nenhuma informação do briefing foi identificada como utilizada.
                </p>
              )}
            </div>
          </div>

          {/* Informações Não Usadas */}
          <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
            <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-500" />
              Informações Não Utilizadas ({analysis.informationUsage.missedFromBriefing.length})
            </h3>
            <div className="space-y-3">
              {analysis.informationUsage.missedFromBriefing.map((item, index) => (
                <InformationCard key={index} item={item} type="missed" />
              ))}
              {analysis.informationUsage.missedFromBriefing.length === 0 && (
                <p className="text-[#6B7A7D] text-sm italic">
                  Todas as informações do briefing foram utilizadas.
                </p>
              )}
            </div>
          </div>

          {/* Palavras-Gatilho */}
          {analysis.informationUsage.triggerWordsUsage.length > 0 && (
            <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
              <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-500" />
                Palavras-Gatilho
              </h3>
              <div className="flex flex-wrap gap-2">
                {analysis.informationUsage.triggerWordsUsage.map((word, index) => (
                  <div
                    key={index}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium ${
                      word.wasUsed
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {word.word}
                    {word.wasUsed && word.timesUsed > 0 && (
                      <span className="ml-1 opacity-70">({word.timesUsed}x)</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tratamento de Objeções */}
          {analysis.informationUsage.objectionHandling.length > 0 && (
            <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
              <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                Tratamento de Objeções
              </h3>
              <div className="space-y-4">
                {analysis.informationUsage.objectionHandling.map((objection, index) => (
                  <div
                    key={index}
                    className="bg-[#F0FDF4]/50 rounded-[14px] p-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <p className="font-medium text-[#414749]">
                          {objection.objection}
                        </p>
                        {objection.responseUsed && (
                          <p className="text-sm text-[#6B7A7D] mt-2">
                            Resposta: {objection.responseUsed}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          objection.wasAddressed
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}>
                          {objection.wasAddressed ? 'Tratada' : 'Não tratada'}
                        </span>
                        {objection.handlingQuality && (
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${getQualityBadge(objection.handlingQuality)}`}>
                            {getQualityLabel(objection.handlingQuality)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Novas Informações */}
          {analysis.informationUsage.addedDuringConsultation.length > 0 && (
            <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
              <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-blue-500" />
                Informações Adicionadas Durante Consulta
              </h3>
              <ul className="space-y-2">
                {analysis.informationUsage.addedDuringConsultation.map((info, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-[#414749]">
                    <span className="text-blue-500 mt-0.5">•</span>
                    {info}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {activeTab === 'recommendations' && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Próxima Consulta */}
          <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
            <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
              <Target className="w-5 h-5 text-purple-500" />
              Para Próxima Consulta
            </h3>
            <ul className="space-y-3">
              {analysis.recommendations.forNextConsultation.map((rec, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-[#414749]">
                  <span className="w-5 h-5 bg-purple-100 text-purple-700 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0">
                    {index + 1}
                  </span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>

          {/* Foco de Treinamento */}
          <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
            <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-500" />
              Foco de Treinamento
            </h3>
            <ul className="space-y-3">
              {analysis.recommendations.trainingFocus.map((rec, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-[#414749]">
                  <span className="w-5 h-5 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0">
                    {index + 1}
                  </span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>

          {/* Melhorias no Processo */}
          <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
            <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
              <Settings className="w-5 h-5 text-orange-500" />
              Melhorias no Processo
            </h3>
            <ul className="space-y-3">
              {analysis.recommendations.processImprovements.map((rec, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-[#414749]">
                  <span className="w-5 h-5 bg-orange-100 text-orange-700 dark:text-orange-400 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0">
                    {index + 1}
                  </span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>

          {/* Pontos Fortes */}
          <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] p-6">
            <h3 className="text-lg font-semibold text-[#414749] mb-4 flex items-center gap-2">
              <ThumbsUp className="w-5 h-5 text-green-500" />
              Pontos Fortes a Manter
            </h3>
            <ul className="space-y-3">
              {analysis.recommendations.strengths.map((rec, index) => (
                <li key={index} className="flex items-start gap-2 text-sm text-[#414749]">
                  <span className="w-5 h-5 bg-green-100 text-green-700 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0">
                    {index + 1}
                  </span>
                  {rec}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

// Componente de Card de Fase
interface PhaseCardProps {
  phase: BriefingPhaseAdherence;
  isExpanded: boolean;
  onToggle: () => void;
  getScoreColor: (score: number) => string;
  getScoreBg: (score: number) => string;
  getQualityBadge: (quality: string) => string;
  getQualityLabel: (quality: string) => string;
  getAdaptationBadge: (type: string) => string;
  getAdaptationLabel: (type: string) => string;
}

function PhaseCard({
  phase,
  isExpanded,
  onToggle,
  getScoreColor,
  getScoreBg,
  getQualityBadge,
  getQualityLabel,
  getAdaptationBadge,
  getAdaptationLabel,
}: PhaseCardProps) {
  return (
    <div className="bg-white rounded-[14px] shadow border border-[#DCFCE7] overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full p-4 flex items-center justify-between hover:bg-[#F0FDF4]/50 transition-colors"
      >
        <div className="flex items-center gap-4">
          <div className={`w-10 h-10 rounded-[14px] ${getScoreBg(phase.adherenceScore)} bg-opacity-20 flex items-center justify-center`}>
            <span className={`text-lg font-bold ${getScoreColor(phase.adherenceScore)}`}>
              {phase.phaseNumber}
            </span>
          </div>
          <div className="text-left">
            <h4 className="font-medium text-[#414749]">
              {phase.phaseName}
            </h4>
            <p className="text-sm text-[#6B7A7D]">
              {phase.plannedActions.filter((a) => a.wasExecuted).length}/{phase.plannedActions.length} ações executadas
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right">
            <span className={`text-xl font-bold ${getScoreColor(phase.adherenceScore)}`}>
              {phase.adherenceScore}%
            </span>
          </div>
          {isExpanded ? (
            <ChevronUp className="w-5 h-5 text-[#6B7A7D]" />
          ) : (
            <ChevronDown className="w-5 h-5 text-[#6B7A7D]" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-[#DCFCE7] p-4 space-y-4">
          {/* Ações Planejadas */}
          <div>
            <h5 className="text-sm font-medium text-[#414749] mb-2">
              Ações Planejadas
            </h5>
            <div className="space-y-2">
              {phase.plannedActions.map((action, index) => (
                <div
                  key={index}
                  className="flex items-start gap-3 p-3 bg-[#F0FDF4]/50 rounded-[14px]"
                >
                  {action.wasExecuted ? (
                    <CheckCircle2 className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-500 mt-0.5 flex-shrink-0" />
                  )}
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm text-[#414749]">
                        {action.action}
                      </p>
                      {action.executionQuality && (
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${getQualityBadge(action.executionQuality)}`}>
                          {getQualityLabel(action.executionQuality)}
                        </span>
                      )}
                    </div>
                    {action.evidence && (
                      <p className="text-xs text-[#6B7A7D] mt-1 italic">
                        "{action.evidence}"
                      </p>
                    )}
                    {action.notes && (
                      <p className="text-xs text-[#6B7A7D] mt-1">
                        {action.notes}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Comparação de Script */}
          {phase.scriptComparison && (
            <div className="border-t border-[#DCFCE7] pt-4">
              <div className="flex items-center justify-between mb-3">
                <h5 className="text-sm font-medium text-[#414749]">
                  Comparação de Script
                </h5>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${getAdaptationBadge(phase.scriptComparison.adaptationType)}`}>
                    {getAdaptationLabel(phase.scriptComparison.adaptationType)}
                  </span>
                  <span className={`text-sm font-medium ${getScoreColor(phase.scriptComparison.similarity)}`}>
                    {phase.scriptComparison.similarity}% similar
                  </span>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-blue-50 rounded-[14px] p-3">
                  <p className="text-xs font-medium text-blue-700 mb-1">
                    Script Planejado
                  </p>
                  <p className="text-sm text-[#414749]">
                    {phase.scriptComparison.plannedScript || '-'}
                  </p>
                </div>
                <div className="bg-green-50 rounded-[14px] p-3">
                  <p className="text-xs font-medium text-green-700 mb-1">
                    Script Real
                  </p>
                  <p className="text-sm text-[#414749]">
                    {phase.scriptComparison.actualScript || '-'}
                  </p>
                </div>
              </div>

              {phase.scriptComparison.feedback && (
                <p className="text-sm text-[#6B7A7D] mt-3 italic">
                  {phase.scriptComparison.feedback}
                </p>
              )}
            </div>
          )}

          {/* Avaliação da Fase */}
          {phase.phaseAssessment && (
            <div className="border-t border-[#DCFCE7] pt-4">
              <p className="text-sm text-[#414749]">
                {phase.phaseAssessment}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Componente de Card de Informação
interface InformationCardProps {
  item: InformationItem;
  type: 'used' | 'missed';
}

function InformationCard({ item, type }: InformationCardProps) {
  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'dor_paciente': return 'Dor do Paciente';
      case 'objecao': return 'Objeção';
      case 'plano_acompanhamento':
      case 'protocolo': return 'Plano de Acompanhamento';
      case 'valor': return 'Valor';
      case 'medo': return 'Medo';
      case 'motivacao': return 'Motivação';
      default: return 'Outro';
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'dor_paciente': return 'bg-red-100 text-red-700';
      case 'objecao': return 'bg-orange-100 text-orange-700 dark:text-orange-400';
      case 'plano_acompanhamento':
      case 'protocolo': return 'bg-blue-100 text-blue-700';
      case 'valor': return 'bg-green-100 text-green-700';
      case 'medo': return 'bg-purple-100 text-purple-700';
      case 'motivacao': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400';
      default: return 'bg-[#DCFCE7] text-[#414749]';
    }
  };

  const getImportanceColor = (importance: string) => {
    switch (importance) {
      case 'critical': return 'bg-red-100 text-red-700';
      case 'important': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400';
      default: return 'bg-[#DCFCE7] text-[#414749]';
    }
  };

  const getImportanceLabel = (importance: string) => {
    switch (importance) {
      case 'critical': return 'Crítico';
      case 'important': return 'Importante';
      default: return 'Opcional';
    }
  };

  return (
    <div className={`p-3 rounded-[14px] ${
      type === 'used'
        ? 'bg-green-50 dark:bg-green-900/10 border border-green-200 dark:border-green-900/30'
        : 'bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30'
    }`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1">
          <p className="text-sm text-[#414749]">
            {item.content}
          </p>
          {item.usageContext && (
            <p className="text-xs text-[#6B7A7D] mt-1 italic">
              "{item.usageContext}"
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${getCategoryColor(item.category)}`}>
            {getCategoryLabel(item.category)}
          </span>
          <span className={`px-2 py-0.5 rounded text-xs font-medium ${getImportanceColor(item.importance)}`}>
            {getImportanceLabel(item.importance)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default BriefingAdherenceViewer;
