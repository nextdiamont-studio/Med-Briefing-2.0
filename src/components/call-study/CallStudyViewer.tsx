import { useState } from 'react';
import {
  Trophy,
  XCircle,
  TrendingUp,
  TrendingDown,
  MessageSquare,
  Users,
  Target,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  BookOpen,
  AlertCircle,
  Zap,
  Heart,
  Brain,
  Phone,
  ThumbsUp,
  ThumbsDown,
  Quote,
} from 'lucide-react';
import type { CallStudyAnalysis, SalesPhaseAnalysis, MissedOpportunity, CriticalMoment } from '../../lib/call-study-types';
import { getScoreDisplay, getOutcomeDisplay } from '../../lib/call-study-service';

interface CallStudyViewerProps {
  analysis: CallStudyAnalysis;
  onClose?: () => void;
}

type TabId = 'summary' | 'phases' | 'communication' | 'rapport' | 'needs' | 'objections' | 'closing' | 'opportunities' | 'recommendations';

export function CallStudyViewer({ analysis, onClose }: CallStudyViewerProps) {
  const [activeTab, setActiveTab] = useState<TabId>('summary');
  const [expandedPhases, setExpandedPhases] = useState<number[]>([]);

  const togglePhase = (phaseNumber: number) => {
    setExpandedPhases((prev) =>
      prev.includes(phaseNumber)
        ? prev.filter((p) => p !== phaseNumber)
        : [...prev, phaseNumber]
    );
  };

  const outcomeDisplay = getOutcomeDisplay(analysis.outcome);
  const overallScoreDisplay = getScoreDisplay(analysis.overallScore);

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-green-600 dark:text-green-400';
    if (score >= 70) return 'text-blue-600 dark:text-blue-400';
    if (score >= 50) return 'text-yellow-600 dark:text-yellow-400';
    if (score >= 30) return 'text-orange-600 dark:text-orange-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getScoreBg = (score: number) => {
    if (score >= 85) return 'bg-green-500';
    if (score >= 70) return 'bg-blue-500';
    if (score >= 50) return 'bg-yellow-500';
    if (score >= 30) return 'bg-orange-500';
    return 'bg-red-500';
  };

  const tabs: { id: TabId; label: string; icon: React.ElementType }[] = [
    { id: 'summary', label: 'Resumo', icon: Target },
    { id: 'phases', label: 'Fases', icon: Clock },
    { id: 'communication', label: 'Comunicação', icon: MessageSquare },
    { id: 'rapport', label: 'Rapport', icon: Heart },
    { id: 'needs', label: 'Necessidades', icon: Brain },
    { id: 'objections', label: 'Objeções', icon: AlertTriangle },
    { id: 'closing', label: 'Fechamento', icon: Trophy },
    { id: 'opportunities', label: 'Oportunidades', icon: AlertCircle },
    { id: 'recommendations', label: 'Recomendações', icon: Lightbulb },
  ];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-neutral-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="p-6 bg-gradient-to-br from-neutral-800 to-neutral-900 text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className={`w-14 h-14 rounded-xl ${analysis.outcome === 'won' ? 'bg-green-500' : 'bg-red-500'} flex items-center justify-center`}>
              {analysis.outcome === 'won' ? (
                <Trophy className="w-7 h-7 text-white" />
              ) : (
                <XCircle className="w-7 h-7 text-white" />
              )}
            </div>
            <div>
              <h2 className="text-2xl font-bold">Estudo de Call</h2>
              <p className="text-neutral-300">
                Paciente: <span className="font-medium text-white">{analysis.patientName}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className={`px-4 py-2 rounded-lg ${outcomeDisplay.bgColor}`}>
              <span className={`text-lg font-bold ${outcomeDisplay.color}`}>
                {outcomeDisplay.label}
              </span>
            </div>
            <div className="text-center">
              <div className={`text-4xl font-bold ${getScoreColor(analysis.overallScore)}`}>
                {analysis.overallScore}%
              </div>
              <p className="text-xs text-neutral-400">Score Geral</p>
            </div>
          </div>
        </div>

        {/* Scores Grid */}
        <div className="grid grid-cols-5 gap-3 mt-4">
          {[
            { label: 'Comunicação', score: analysis.communicationScore, icon: MessageSquare },
            { label: 'Rapport', score: analysis.rapportScore, icon: Heart },
            { label: 'Necessidades', score: analysis.needDiscoveryScore, icon: Brain },
            { label: 'Objeções', score: analysis.objectionHandlingScore, icon: AlertTriangle },
            { label: 'Fechamento', score: analysis.closingScore, icon: Trophy },
          ].map((item) => (
            <div key={item.label} className="bg-white/10 rounded-lg p-3 text-center">
              <item.icon className="w-5 h-5 mx-auto mb-1 text-neutral-300" />
              <div className={`text-xl font-bold ${getScoreColor(item.score)}`}>
                {item.score}%
              </div>
              <p className="text-xs text-neutral-400">{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-neutral-200 dark:border-gray-700 px-4 overflow-x-auto">
        <div className="flex gap-1 min-w-max">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                activeTab === tab.id
                  ? 'border-primary-600 text-primary-600 dark:text-primary-400'
                  : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-6 max-h-[60vh] overflow-y-auto">
        {activeTab === 'summary' && (
          <SummaryTab analysis={analysis} getScoreColor={getScoreColor} />
        )}

        {activeTab === 'phases' && (
          <PhasesTab
            phases={analysis.salesPhases}
            expandedPhases={expandedPhases}
            togglePhase={togglePhase}
            getScoreColor={getScoreColor}
            getScoreBg={getScoreBg}
          />
        )}

        {activeTab === 'communication' && (
          <CommunicationTab analysis={analysis.communicationAnalysis} getScoreColor={getScoreColor} />
        )}

        {activeTab === 'rapport' && (
          <RapportTab analysis={analysis.rapportAnalysis} getScoreColor={getScoreColor} />
        )}

        {activeTab === 'needs' && (
          <NeedsTab analysis={analysis.needDiscovery} getScoreColor={getScoreColor} />
        )}

        {activeTab === 'objections' && (
          <ObjectionsTab analysis={analysis.objectionHandling} getScoreColor={getScoreColor} />
        )}

        {activeTab === 'closing' && (
          <ClosingTab analysis={analysis.closingAnalysis} getScoreColor={getScoreColor} outcome={analysis.outcome} />
        )}

        {activeTab === 'opportunities' && (
          <OpportunitiesTab
            missedOpportunities={analysis.missedOpportunities}
            criticalMoments={analysis.criticalMoments}
          />
        )}

        {activeTab === 'recommendations' && (
          <RecommendationsTab recommendations={analysis.recommendations} />
        )}
      </div>

      {/* Footer */}
      {onClose && (
        <div className="p-4 border-t border-neutral-200 dark:border-gray-700 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-neutral-800 hover:bg-neutral-900 text-white rounded-lg transition-colors"
          >
            Fechar
          </button>
        </div>
      )}
    </div>
  );
}

// Summary Tab Component
function SummaryTab({
  analysis,
  getScoreColor,
}: {
  analysis: CallStudyAnalysis;
  getScoreColor: (score: number) => string;
}) {
  return (
    <div className="space-y-6">
      {/* Outcome Reason */}
      <div className={`p-4 rounded-lg border ${
        analysis.outcome === 'won'
          ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
          : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
      }`}>
        <h3 className={`font-medium mb-2 ${
          analysis.outcome === 'won' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'
        }`}>
          {analysis.outcome === 'won' ? 'Motivo do Sucesso' : 'Motivo da Perda'}
        </h3>
        <p className="text-neutral-700 dark:text-neutral-300">
          {analysis.executiveSummary.outcomeReason}
        </p>
      </div>

      {/* Overall Assessment */}
      <div className="bg-neutral-50 dark:bg-gray-700/50 rounded-lg p-4">
        <h3 className="font-medium text-neutral-900 dark:text-white mb-2">Avaliação Geral</h3>
        <p className="text-neutral-700 dark:text-neutral-300">
          {analysis.executiveSummary.overallAssessment}
        </p>
      </div>

      {/* Strengths & Weaknesses */}
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-green-500" />
            Pontos Fortes
          </h4>
          <ul className="space-y-2">
            {analysis.executiveSummary.mainStrengths.map((strength, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                {strength}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-red-500" />
            Pontos Fracos
          </h4>
          <ul className="space-y-2">
            {analysis.executiveSummary.mainWeaknesses.map((weakness, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                <XCircle className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0" />
                {weakness}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Improvement Areas */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
          <Target className="w-4 h-4 text-purple-500" />
          Áreas de Melhoria Prioritárias
        </h4>
        <div className="flex flex-wrap gap-2">
          {analysis.executiveSummary.improvementAreas.map((area, index) => (
            <span
              key={index}
              className="px-3 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 rounded-full text-sm"
            >
              {area}
            </span>
          ))}
        </div>
      </div>

      {/* Next Step */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
        <h3 className="font-medium text-blue-700 dark:text-blue-400 mb-2 flex items-center gap-2">
          <Phone className="w-4 h-4" />
          Próximo Passo Sugerido
        </h3>
        <p className="text-neutral-700 dark:text-neutral-300">
          {analysis.executiveSummary.nextStepSuggestion}
        </p>
      </div>
    </div>
  );
}

// Phases Tab Component
function PhasesTab({
  phases,
  expandedPhases,
  togglePhase,
  getScoreColor,
  getScoreBg,
}: {
  phases: SalesPhaseAnalysis[];
  expandedPhases: number[];
  togglePhase: (n: number) => void;
  getScoreColor: (score: number) => string;
  getScoreBg: (score: number) => string;
}) {
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'excellent':
        return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
      case 'good':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'partial':
        return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400';
      case 'poor':
        return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400';
      default:
        return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
    }
  };

  return (
    <div className="space-y-4">
      {phases.map((phase) => (
        <div key={phase.phaseNumber} className="border border-neutral-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <button
            onClick={() => togglePhase(phase.phaseNumber)}
            className="w-full p-4 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <div className="flex items-center gap-4">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${getScoreBg(phase.score)} bg-opacity-20`}>
                <span className={`text-lg font-bold ${getScoreColor(phase.score)}`}>{phase.phaseNumber}</span>
              </div>
              <div className="text-left">
                <h4 className="font-medium text-neutral-900 dark:text-white">{phase.phaseName}</h4>
                <p className="text-sm text-neutral-500 dark:text-neutral-400">{phase.timeSpent}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusBadge(phase.status)}`}>
                {phase.status}
              </span>
              <span className={`text-xl font-bold ${getScoreColor(phase.score)}`}>{phase.score}%</span>
              {expandedPhases.includes(phase.phaseNumber) ? (
                <ChevronUp className="w-5 h-5 text-neutral-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-neutral-400" />
              )}
            </div>
          </button>

          {expandedPhases.includes(phase.phaseNumber) && (
            <div className="border-t border-neutral-200 dark:border-gray-700 p-4 space-y-4">
              {/* Briefing vs Reality */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-400 mb-1">Planejado</p>
                  <p className="text-sm text-neutral-700 dark:text-neutral-300">
                    {phase.briefingVsReality.plannedApproach}
                  </p>
                </div>
                <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                  <p className="text-xs font-medium text-green-700 dark:text-green-400 mb-1">Executado</p>
                  <p className="text-sm text-neutral-700 dark:text-neutral-300">
                    {phase.briefingVsReality.actualApproach}
                  </p>
                </div>
              </div>

              {/* Key Actions */}
              <div>
                <h5 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Ações-Chave</h5>
                <div className="space-y-2">
                  {phase.keyActions.map((action, index) => (
                    <div key={index} className="flex items-start gap-2 p-2 bg-neutral-50 dark:bg-gray-700/50 rounded">
                      {action.wasExecuted ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-500 mt-0.5" />
                      )}
                      <div className="flex-1">
                        <p className="text-sm text-neutral-700 dark:text-neutral-300">{action.action}</p>
                        {action.evidence && (
                          <p className="text-xs text-neutral-500 italic mt-1">"{action.evidence}"</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Improvements */}
              {phase.improvements.length > 0 && (
                <div>
                  <h5 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">Sugestões de Melhoria</h5>
                  <ul className="list-disc list-inside text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
                    {phase.improvements.map((imp, index) => (
                      <li key={index}>{imp}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Transcript */}
              {phase.transcript && (
                <div className="border-t border-neutral-200 dark:border-gray-700 pt-4">
                  <h5 className="text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2 flex items-center gap-2">
                    <Quote className="w-4 h-4" />
                    Trecho da Transcrição
                  </h5>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 italic bg-neutral-50 dark:bg-gray-700/50 p-3 rounded">
                    "{phase.transcript}"
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// Communication Tab Component
function CommunicationTab({
  analysis,
  getScoreColor,
}: {
  analysis: CallStudyAnalysis['communicationAnalysis'];
  getScoreColor: (score: number) => string;
}) {
  return (
    <div className="space-y-6">
      <div className="grid md:grid-cols-2 gap-6">
        {/* Strengths */}
        <div>
          <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
            <ThumbsUp className="w-4 h-4 text-green-500" />
            Pontos Fortes
          </h4>
          <div className="space-y-3">
            {analysis.strengths.map((item, index) => (
              <div key={index} className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <p className="font-medium text-green-700 dark:text-green-400">{item.aspect}</p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">{item.description}</p>
                {item.example && (
                  <p className="text-xs text-neutral-500 italic mt-1">"{item.example}"</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Improvements */}
        <div>
          <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
            <ThumbsDown className="w-4 h-4 text-orange-500" />
            A Melhorar
          </h4>
          <div className="space-y-3">
            {analysis.improvements.map((item, index) => (
              <div key={index} className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                <p className="font-medium text-orange-700 dark:text-orange-400">{item.aspect}</p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">{item.description}</p>
                {item.example && (
                  <p className="text-xs text-neutral-500 italic mt-1">"{item.example}"</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Active Listening */}
      <div className="bg-neutral-50 dark:bg-gray-700/50 rounded-lg p-4">
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3">
          Escuta Ativa: <span className={getScoreColor(analysis.activeListening.score)}>{analysis.activeListening.score}%</span>
        </h4>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium text-green-600 dark:text-green-400 mb-2">Exemplos Positivos</p>
            <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
              {analysis.activeListening.examples.map((ex, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3 h-3 text-green-500 mt-1 flex-shrink-0" />
                  {ex}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-sm font-medium text-red-600 dark:text-red-400 mb-2">Sinais Perdidos</p>
            <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
              {analysis.activeListening.missedCues.map((cue, i) => (
                <li key={i} className="flex items-start gap-2">
                  <XCircle className="w-3 h-3 text-red-500 mt-1 flex-shrink-0" />
                  {cue}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Question Analysis */}
      <div className="bg-neutral-50 dark:bg-gray-700/50 rounded-lg p-4">
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3">Análise de Perguntas</h4>
        <div className="grid grid-cols-3 gap-4 mb-3">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{analysis.questionAnalysis.openQuestions}</div>
            <p className="text-xs text-neutral-500">Abertas</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">{analysis.questionAnalysis.closedQuestions}</div>
            <p className="text-xs text-neutral-500">Fechadas</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">{analysis.questionAnalysis.followUpQuestions}</div>
            <p className="text-xs text-neutral-500">Follow-up</p>
          </div>
        </div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">{analysis.questionAnalysis.qualityAssessment}</p>
      </div>
    </div>
  );
}

// Rapport Tab Component
function RapportTab({
  analysis,
  getScoreColor,
}: {
  analysis: CallStudyAnalysis['rapportAnalysis'];
  getScoreColor: (score: number) => string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-gray-700/50 rounded-lg">
        <div>
          <h3 className="font-medium text-neutral-900 dark:text-white">Score de Rapport</h3>
          <p className="text-sm text-neutral-500">Nível: {analysis.level}</p>
        </div>
        <div className={`text-4xl font-bold ${getScoreColor(analysis.score)}`}>
          {analysis.score}%
        </div>
      </div>

      {/* Techniques Used */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3">Técnicas Utilizadas</h4>
        <div className="grid md:grid-cols-2 gap-3">
          {analysis.techniquesUsed.map((tech, index) => (
            <div
              key={index}
              className={`p-3 rounded-lg border ${
                tech.wasUsed
                  ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                  : 'bg-neutral-50 dark:bg-gray-700/50 border-neutral-200 dark:border-gray-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-neutral-900 dark:text-white">{tech.name}</span>
                {tech.wasUsed ? (
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-neutral-400" />
                )}
              </div>
              {tech.example && (
                <p className="text-xs text-neutral-500 mt-1 italic">"{tech.example}"</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Emotional Connection */}
      <div className="bg-neutral-50 dark:bg-gray-700/50 rounded-lg p-4">
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
          <Heart className="w-4 h-4 text-pink-500" />
          Conexão Emocional: {analysis.emotionalConnection.achieved ? 'Alcançada' : 'Não alcançada'}
        </h4>
        {analysis.emotionalConnection.moments.length > 0 && (
          <div className="mb-3">
            <p className="text-sm font-medium text-green-600 mb-1">Momentos de conexão:</p>
            <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
              {analysis.emotionalConnection.moments.map((m, i) => (
                <li key={i}>• {m}</li>
              ))}
            </ul>
          </div>
        )}
        {analysis.emotionalConnection.suggestions.length > 0 && (
          <div>
            <p className="text-sm font-medium text-blue-600 mb-1">Sugestões:</p>
            <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
              {analysis.emotionalConnection.suggestions.map((s, i) => (
                <li key={i}>• {s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

// Needs Tab Component
function NeedsTab({
  analysis,
  getScoreColor,
}: {
  analysis: CallStudyAnalysis['needDiscovery'];
  getScoreColor: (score: number) => string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-gray-700/50 rounded-lg">
        <h3 className="font-medium text-neutral-900 dark:text-white">Score de Descoberta</h3>
        <div className={`text-4xl font-bold ${getScoreColor(analysis.score)}`}>
          {analysis.score}%
        </div>
      </div>

      {/* SPIN Analysis */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
        <h4 className="font-medium text-blue-700 dark:text-blue-400 mb-3">Análise SPIN</h4>
        <div className="grid grid-cols-4 gap-3 mb-3">
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{analysis.spinAnalysis.situationQuestions}</div>
            <p className="text-xs text-neutral-500">Situação</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-orange-600">{analysis.spinAnalysis.problemQuestions}</div>
            <p className="text-xs text-neutral-500">Problema</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-purple-600">{analysis.spinAnalysis.implicationQuestions}</div>
            <p className="text-xs text-neutral-500">Implicação</p>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">{analysis.spinAnalysis.needPayoffQuestions}</div>
            <p className="text-xs text-neutral-500">Necessidade</p>
          </div>
        </div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">{analysis.spinAnalysis.quality}</p>
      </div>

      {/* Identified Needs */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3">Necessidades Identificadas</h4>
        <div className="space-y-2">
          {analysis.identifiedNeeds.map((need, index) => (
            <div key={index} className="p-3 bg-neutral-50 dark:bg-gray-700/50 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="font-medium text-neutral-900 dark:text-white">{need.need}</span>
                <span className={`px-2 py-0.5 text-xs rounded ${
                  need.importance === 'critical' ? 'bg-red-100 text-red-700' :
                  need.importance === 'important' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-gray-100 text-gray-700'
                }`}>
                  {need.importance}
                </span>
              </div>
              <p className="text-sm text-neutral-500 mt-1">
                {need.wasAddressed ? '✓ Endereçada' : '✗ Não endereçada'} - {need.addressingQuality}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Pain Points */}
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <h4 className="font-medium text-green-600 mb-2">Dores Exploradas Profundamente</h4>
          <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
            {analysis.painPoints.deeplyExplored.map((p, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3 h-3 text-green-500 mt-1" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="font-medium text-red-600 mb-2">Dores Perdidas</h4>
          <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
            {analysis.painPoints.missed.map((p, i) => (
              <li key={i} className="flex items-start gap-2">
                <XCircle className="w-3 h-3 text-red-500 mt-1" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// Objections Tab Component
function ObjectionsTab({
  analysis,
  getScoreColor,
}: {
  analysis: CallStudyAnalysis['objectionHandling'];
  getScoreColor: (score: number) => string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-gray-700/50 rounded-lg">
        <h3 className="font-medium text-neutral-900 dark:text-white">Score de Objeções</h3>
        <div className={`text-4xl font-bold ${getScoreColor(analysis.score)}`}>
          {analysis.score}%
        </div>
      </div>

      {/* Objections Faced */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3">Objeções Enfrentadas</h4>
        <div className="space-y-3">
          {analysis.objectionsFaced.map((obj, index) => (
            <div key={index} className="p-4 border border-neutral-200 dark:border-gray-700 rounded-lg">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="font-medium text-neutral-900 dark:text-white">{obj.objection}</p>
                  <span className="text-xs text-neutral-500">{obj.type}</span>
                </div>
                <span className={`px-2 py-0.5 text-xs rounded ${
                  obj.outcome === 'overcome' ? 'bg-green-100 text-green-700' :
                  obj.outcome === 'partially_overcome' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {obj.outcome === 'overcome' ? 'Superada' :
                   obj.outcome === 'partially_overcome' ? 'Parcial' : 'Não superada'}
                </span>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-2">
                <span className="font-medium">Resposta:</span> {obj.response}
              </p>
              {obj.betterApproach && (
                <p className="text-sm text-blue-600 dark:text-blue-400">
                  <span className="font-medium">Melhor abordagem:</span> {obj.betterApproach}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Techniques */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3">Técnicas de Contorno</h4>
        <div className="grid md:grid-cols-2 gap-3">
          {analysis.techniquesUsed.map((tech, index) => (
            <div key={index} className="p-3 bg-neutral-50 dark:bg-gray-700/50 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="font-medium">{tech.name}</span>
                <span className="text-sm text-neutral-500">{tech.timesUsed}x</span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">Efetividade: {tech.effectiveness}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Closing Tab Component
function ClosingTab({
  analysis,
  getScoreColor,
  outcome,
}: {
  analysis: CallStudyAnalysis['closingAnalysis'];
  getScoreColor: (score: number) => string;
  outcome: 'won' | 'lost';
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between p-4 bg-neutral-50 dark:bg-gray-700/50 rounded-lg">
        <div>
          <h3 className="font-medium text-neutral-900 dark:text-white">Score de Fechamento</h3>
          <p className="text-sm text-neutral-500">Resultado: {analysis.outcome}</p>
        </div>
        <div className={`text-4xl font-bold ${getScoreColor(analysis.score)}`}>
          {analysis.score}%
        </div>
      </div>

      {/* Closing Attempts */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3">Tentativas de Fechamento</h4>
        <div className="space-y-3">
          {analysis.closingAttempts.map((attempt, index) => (
            <div key={index} className="p-3 border border-neutral-200 dark:border-gray-700 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="font-medium text-neutral-900 dark:text-white">{attempt.technique}</span>
                <span className={`px-2 py-0.5 text-xs rounded ${
                  attempt.outcome === 'success' ? 'bg-green-100 text-green-700' :
                  attempt.outcome === 'objection' ? 'bg-yellow-100 text-yellow-700' :
                  'bg-red-100 text-red-700'
                }`}>
                  {attempt.outcome}
                </span>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">{attempt.analysis}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Buying Signals */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
          <h4 className="font-medium text-green-700 dark:text-green-400 mb-2">Sinais Identificados</h4>
          <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
            {analysis.buyingSignals.identified.map((s, i) => (
              <li key={i}>• {s}</li>
            ))}
          </ul>
        </div>
        <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4">
          <h4 className="font-medium text-red-700 dark:text-red-400 mb-2">Sinais Perdidos</h4>
          <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
            {analysis.buyingSignals.missed.map((s, i) => (
              <li key={i}>• {s}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Next Steps */}
      <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
        <h4 className="font-medium text-blue-700 dark:text-blue-400 mb-2">Próximos Passos</h4>
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          {analysis.nextSteps.description}
        </p>
        <div className="flex gap-4 mt-2">
          <span className={`text-xs ${analysis.nextSteps.defined ? 'text-green-600' : 'text-red-600'}`}>
            {analysis.nextSteps.defined ? '✓ Definidos' : '✗ Não definidos'}
          </span>
          <span className={`text-xs ${analysis.nextSteps.commitment ? 'text-green-600' : 'text-red-600'}`}>
            {analysis.nextSteps.commitment ? '✓ Com compromisso' : '✗ Sem compromisso'}
          </span>
        </div>
      </div>
    </div>
  );
}

// Opportunities Tab Component
function OpportunitiesTab({
  missedOpportunities,
  criticalMoments,
}: {
  missedOpportunities: MissedOpportunity[];
  criticalMoments: CriticalMoment[];
}) {
  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high': case 'decisive': return 'bg-red-100 text-red-700';
      case 'medium': case 'significant': return 'bg-yellow-100 text-yellow-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  return (
    <div className="space-y-6">
      {/* Missed Opportunities */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-orange-500" />
          Oportunidades Perdidas ({missedOpportunities.length})
        </h4>
        <div className="space-y-3">
          {missedOpportunities.map((opp, index) => (
            <div key={index} className="p-4 border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-xs text-orange-600 dark:text-orange-400">{opp.type} • {opp.moment}</span>
                  <p className="font-medium text-neutral-900 dark:text-white mt-1">{opp.description}</p>
                </div>
                <span className={`px-2 py-0.5 text-xs rounded ${getImpactColor(opp.impact)}`}>
                  {opp.impact}
                </span>
              </div>
              <p className="text-sm text-blue-600 dark:text-blue-400">
                <span className="font-medium">Sugestão:</span> {opp.suggestion}
              </p>
              {opp.transcript && (
                <p className="text-xs text-neutral-500 italic mt-2 bg-white/50 dark:bg-gray-900/50 p-2 rounded">
                  "{opp.transcript}"
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Critical Moments */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
          <Zap className="w-5 h-5 text-purple-500" />
          Momentos Críticos ({criticalMoments.length})
        </h4>
        <div className="space-y-3">
          {criticalMoments.map((moment, index) => (
            <div key={index} className="p-4 border border-purple-200 dark:border-purple-800 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <span className="text-xs text-purple-600 dark:text-purple-400">{moment.type} • {moment.timestamp}</span>
                  <p className="font-medium text-neutral-900 dark:text-white mt-1">{moment.description}</p>
                </div>
                <span className={`px-2 py-0.5 text-xs rounded ${getImpactColor(moment.impact)}`}>
                  {moment.impact}
                </span>
              </div>
              <div className="grid md:grid-cols-2 gap-3 mt-3">
                <div className="bg-red-50 dark:bg-red-900/20 p-2 rounded">
                  <p className="text-xs font-medium text-red-600 mb-1">O que aconteceu:</p>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">{moment.whatHappened}</p>
                </div>
                <div className="bg-green-50 dark:bg-green-900/20 p-2 rounded">
                  <p className="text-xs font-medium text-green-600 mb-1">O que deveria:</p>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">{moment.whatShouldHappen}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Recommendations Tab Component
function RecommendationsTab({
  recommendations,
}: {
  recommendations: CallStudyAnalysis['recommendations'];
}) {
  return (
    <div className="space-y-6">
      {/* Immediate Actions */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
          <Zap className="w-5 h-5 text-red-500" />
          Ações Imediatas
        </h4>
        <div className="space-y-3">
          {recommendations.immediateActions.map((action, index) => (
            <div key={index} className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
              <div className="flex items-center justify-between mb-2">
                <h5 className="font-medium text-neutral-900 dark:text-white">{action.title}</h5>
                <span className="text-xs text-red-600">{action.priority}</span>
              </div>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-2">{action.description}</p>
              <ul className="text-sm text-neutral-500 space-y-1">
                {action.actionSteps.map((step, i) => (
                  <li key={i}>• {step}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Scripts to Practice */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-blue-500" />
          Scripts para Praticar
        </h4>
        <div className="space-y-4">
          {recommendations.scriptPractice.map((script, index) => (
            <div key={index} className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <h5 className="font-medium text-blue-700 dark:text-blue-400 mb-2">{script.situation}</h5>
              <div className="grid md:grid-cols-2 gap-4 mb-3">
                <div>
                  <p className="text-xs font-medium text-red-600 mb-1">Abordagem atual:</p>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 italic">{script.currentApproach}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-green-600 mb-1">Script recomendado:</p>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400">{script.recommendedScript}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {script.keyPhrases.map((phrase, i) => (
                  <span key={i} className="px-2 py-1 bg-blue-100 dark:bg-blue-800/50 text-blue-700 dark:text-blue-300 rounded text-xs">
                    "{phrase}"
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Training Needs */}
      <div>
        <h4 className="font-medium text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
          <Target className="w-5 h-5 text-purple-500" />
          Foco de Treinamento
        </h4>
        <div className="grid md:grid-cols-2 gap-3">
          {recommendations.trainingNeeds.map((need, index) => (
            <div key={index} className="p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-800">
              <h5 className="font-medium text-purple-700 dark:text-purple-400">{need.title}</h5>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">{need.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Patterns */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
          <h4 className="font-medium text-green-700 dark:text-green-400 mb-2">Padrões Positivos</h4>
          <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
            {recommendations.patternsIdentified.positive.map((p, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3 h-3 text-green-500 mt-1" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4">
          <h4 className="font-medium text-red-700 dark:text-red-400 mb-2">Padrões Negativos</h4>
          <ul className="text-sm text-neutral-600 dark:text-neutral-400 space-y-1">
            {recommendations.patternsIdentified.negative.map((p, i) => (
              <li key={i} className="flex items-start gap-2">
                <XCircle className="w-3 h-3 text-red-500 mt-1" />
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default CallStudyViewer;
