// Visualizador de Análise de Aderência Salva
// Versão simplificada para exibição em SavedAnalysesPage

import React from 'react';
import {
  TrendingUp,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MessageSquare,
  Target,
  Users,
  Lightbulb,
  Brain,
  BarChart3,
} from 'lucide-react';
import type { ProfileAdherenceAnalysis } from '../../lib/profile-adherence-types';
import { getAdherenceLevelDisplay } from '../../lib/profile-adherence-types';

interface ProfileAdherenceSavedViewerProps {
  analysis: ProfileAdherenceAnalysis;
  patientName: string;
}

export function ProfileAdherenceSavedViewer({
  analysis,
  patientName,
}: ProfileAdherenceSavedViewerProps) {
  const levelDisplay = getAdherenceLevelDisplay(analysis.executiveSummary.adherenceLevel);

  // Score gauge component
  const ScoreGauge = ({ score, label, color }: { score: number; label: string; color: string }) => (
    <div className="text-center">
      <div className="relative w-20 h-20 mx-auto">
        <svg className="w-20 h-20 transform -rotate-90">
          <circle
            cx="40"
            cy="40"
            r="35"
            stroke="currentColor"
            strokeWidth="6"
            fill="none"
            className="text-neutral-200"
          />
          <circle
            cx="40"
            cy="40"
            r="35"
            stroke="currentColor"
            strokeWidth="6"
            fill="none"
            strokeDasharray={`${(score / 100) * 220} 220`}
            className={color}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-lg font-bold text-[#414749]">{score}%</span>
        </div>
      </div>
      <p className="text-xs text-[#6B7A7D] mt-1">{label}</p>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-teal-100 rounded-[14px]">
            <TrendingUp className="w-6 h-6 text-teal-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#414749]">
              Análise de Aderência ao Perfil
            </h2>
            <p className="text-sm text-[#6B7A7D]">
              Paciente: {patientName}
              {analysis.metadata?.discProfile && (
                <span className="ml-2 px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full text-xs">
                  {analysis.metadata.discProfile}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Overall Score Badge */}
        <div className={`px-4 py-2 rounded-[14px] ${levelDisplay.bgColor} ${levelDisplay.color}`}>
          <div className="text-center">
            <p className="text-2xl font-bold">{analysis.overallAdherenceScore}%</p>
            <p className="text-xs font-medium">{levelDisplay.label}</p>
          </div>
        </div>
      </div>

      {/* Score Gauges */}
      <div className="bg-white rounded-[14px] border border-[#E0F7FB] p-4">
        <h3 className="text-sm font-semibold text-[#414749] mb-4">Scores por Categoria</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <ScoreGauge
            score={analysis.overallAdherenceScore}
            label="Geral"
            color="text-teal-500"
          />
          <ScoreGauge
            score={analysis.informationUsageScore}
            label="Informações"
            color="text-blue-500"
          />
          <ScoreGauge
            score={analysis.questionsUsageScore}
            label="Perguntas"
            color="text-purple-500"
          />
          <ScoreGauge
            score={analysis.objectionHandlingScore}
            label="Objeções"
            color="text-orange-500"
          />
          <ScoreGauge
            score={analysis.communicationAlignmentScore}
            label="Comunicação"
            color="text-green-500"
          />
        </div>
      </div>

      {/* Executive Summary */}
      <div className="bg-white rounded-[14px] border border-[#E0F7FB] p-4">
        <h3 className="text-sm font-semibold text-[#414749] mb-3 flex items-center gap-2">
          <BarChart3 className="w-4 h-4" />
          Resumo Executivo
        </h3>

        <p className="text-[#414749] mb-4">{analysis.executiveSummary.overallAssessment}</p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div className="text-center p-3 bg-[#F0F8FA] rounded-[14px]">
            <p className="text-2xl font-bold text-[#414749]">
              {analysis.executiveSummary.totalItemsFromBriefing}
            </p>
            <p className="text-xs text-[#6B7A7D]">Itens no Briefing</p>
          </div>
          <div className="text-center p-3 bg-green-50 rounded-[14px]">
            <p className="text-2xl font-bold text-green-600">
              {analysis.executiveSummary.totalItemsUsed}
            </p>
            <p className="text-xs text-[#6B7A7D]">Itens Usados</p>
          </div>
          <div className="text-center p-3 bg-red-50 rounded-[14px]">
            <p className="text-2xl font-bold text-red-600">
              {analysis.executiveSummary.totalItemsMissed}
            </p>
            <p className="text-xs text-[#6B7A7D]">Itens Perdidos</p>
          </div>
        </div>

        {/* Achievements and Misses */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Key Achievements */}
          <div>
            <h4 className="text-xs font-semibold text-green-700 mb-2 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              Conquistas Principais
            </h4>
            <ul className="space-y-1">
              {analysis.executiveSummary.keyAchievements.map((item, idx) => (
                <li key={idx} className="text-xs text-[#6B7A7D] flex items-start gap-1">
                  <span className="text-green-500 mt-0.5">•</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Critical Misses */}
          <div>
            <h4 className="text-xs font-semibold text-red-700 mb-2 flex items-center gap-1">
              <XCircle className="w-3 h-3" />
              Pontos Críticos
            </h4>
            <ul className="space-y-1">
              {analysis.executiveSummary.criticalMisses.map((item, idx) => (
                <li key={idx} className="text-xs text-[#6B7A7D] flex items-start gap-1">
                  <span className="text-red-500 mt-0.5">•</span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Section Analysis Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Behavioral Profile */}
        <div className="bg-white rounded-[14px] border border-[#E0F7FB] p-4">
          <h4 className="text-sm font-semibold text-[#414749] mb-2 flex items-center gap-2">
            <Brain className="w-4 h-4 text-purple-500" />
            Perfil Comportamental
          </h4>
          <div className="flex items-center gap-2 mb-2">
            {analysis.sectionAnalysis.behavioralProfile.wasUsed ? (
              <CheckCircle2 className="w-4 h-4 text-green-500" />
            ) : (
              <XCircle className="w-4 h-4 text-red-500" />
            )}
            <span className="text-sm text-[#6B7A7D]">
              {analysis.sectionAnalysis.behavioralProfile.wasUsed
                ? 'Perfil utilizado'
                : 'Perfil não utilizado'}
            </span>
          </div>
          <p className="text-xs text-[#6B7A7D]">
            {analysis.sectionAnalysis.behavioralProfile.feedback}
          </p>
        </div>

        {/* Strategic Questions */}
        <div className="bg-white rounded-[14px] border border-[#E0F7FB] p-4">
          <h4 className="text-sm font-semibold text-[#414749] mb-2 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-500" />
            Perguntas Estratégicas
          </h4>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#6B7A7D]">Usadas</span>
            <span className="text-lg font-bold text-blue-600">
              {analysis.sectionAnalysis.strategicQuestions.totalUsed}/
              {analysis.sectionAnalysis.strategicQuestions.totalPlanned}
            </span>
          </div>
          <div className="h-2 bg-[#E0F7FB] rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500"
              style={{ width: `${analysis.sectionAnalysis.strategicQuestions.usagePercentage}%` }}
            />
          </div>
        </div>

        {/* Objections */}
        <div className="bg-white rounded-[14px] border border-[#E0F7FB] p-4">
          <h4 className="text-sm font-semibold text-[#414749] mb-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500" />
            Objeções Tratadas
          </h4>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#6B7A7D]">Tratadas</span>
            <span className="text-lg font-bold text-orange-600">
              {analysis.sectionAnalysis.objections.addressedObjections}/
              {analysis.sectionAnalysis.objections.predictedObjections}
            </span>
          </div>
          <div className="h-2 bg-[#E0F7FB] rounded-full overflow-hidden">
            <div
              className="h-full bg-orange-500"
              style={{ width: `${analysis.sectionAnalysis.objections.handlingPercentage}%` }}
            />
          </div>
        </div>

        {/* Treatment Opportunities */}
        <div className="bg-white rounded-[14px] border border-[#E0F7FB] p-4">
          <h4 className="text-sm font-semibold text-[#414749] mb-2 flex items-center gap-2">
            <Target className="w-4 h-4 text-green-500" />
            Oportunidades de Tratamento
          </h4>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#6B7A7D]">Apresentadas</span>
            <span className="text-lg font-bold text-green-600">
              {analysis.sectionAnalysis.treatmentOpportunities.totalPresented}/
              {analysis.sectionAnalysis.treatmentOpportunities.totalIdentified}
            </span>
          </div>
          <div className="h-2 bg-[#E0F7FB] rounded-full overflow-hidden">
            <div
              className="h-full bg-green-500"
              style={{ width: `${analysis.sectionAnalysis.treatmentOpportunities.presentationPercentage}%` }}
            />
          </div>
        </div>
      </div>

      {/* Recommendations */}
      <div className="bg-white rounded-[14px] border border-[#E0F7FB] p-4">
        <h3 className="text-sm font-semibold text-[#414749] mb-3 flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-yellow-500" />
          Recomendações
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* For Next Consultation */}
          {analysis.recommendations.forNextConsultation.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[#6B7A7D] mb-2">Próxima Consulta</h4>
              <ul className="space-y-1">
                {analysis.recommendations.forNextConsultation.slice(0, 3).map((item, idx) => (
                  <li key={idx} className="text-xs text-[#6B7A7D] flex items-start gap-1">
                    <span className="text-yellow-500 mt-0.5">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Strengths */}
          {analysis.recommendations.strengths.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[#6B7A7D] mb-2">Pontos Fortes</h4>
              <ul className="space-y-1">
                {analysis.recommendations.strengths.slice(0, 3).map((item, idx) => (
                  <li key={idx} className="text-xs text-[#6B7A7D] flex items-start gap-1">
                    <span className="text-green-500 mt-0.5">•</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Metadata */}
      {analysis.metadata && (
        <div className="text-xs text-[#6B7A7D] text-center">
          Análise realizada em {new Date(analysis.metadata.analysisDate).toLocaleDateString('pt-BR')}
          {analysis.metadata.recordingName && ` | Gravação: ${analysis.metadata.recordingName}`}
        </div>
      )}
    </div>
  );
}

export default ProfileAdherenceSavedViewer;
