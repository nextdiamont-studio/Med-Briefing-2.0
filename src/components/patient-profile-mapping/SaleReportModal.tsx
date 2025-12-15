// Modal para Geração de Relatório de Venda
// Permite definir o outcome (realizada/perdida) e gerar relatório de performance

import React, { useState, useCallback } from 'react';
import {
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart3,
  Database,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import type { ProfileAdherenceAnalysis } from '../../lib/profile-adherence-types';
import type { PatientProfileMappingRow } from '../../lib/patient-profile-mapping-types';
import type { Recording } from '../../lib/recordings-service';
import { analyzePerformance } from '../../lib/performance-analysis-service';
import { saveAnalysis, type SavedAnalysis } from '../../lib/saved-analyses-service';

// ==================================
// TIPOS
// ==================================

interface SaleReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  adherenceAnalysis: ProfileAdherenceAnalysis;
  patientMapping: PatientProfileMappingRow;
  recording: Recording;
  onReportGenerated: (analysis: SavedAnalysis) => void;
}

type ModalState = 'idle' | 'generating' | 'saving' | 'success' | 'error';
type Outcome = 'Venda Realizada' | 'Venda Perdida';

// ==================================
// COMPONENTE
// ==================================

export function SaleReportModal({
  isOpen,
  onClose,
  adherenceAnalysis,
  patientMapping,
  recording,
  onReportGenerated,
}: SaleReportModalProps) {
  const { user } = useAuth();

  // Form state
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [ticketValue, setTicketValue] = useState('');
  const [doctorName, setDoctorName] = useState('');

  // Process state
  const [modalState, setModalState] = useState<ModalState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [progress, setProgress] = useState(0);

  // Reset form
  const resetForm = useCallback(() => {
    setOutcome(null);
    setTicketValue('');
    setDoctorName('');
    setModalState('idle');
    setErrorMessage('');
    setProgress(0);
  }, []);

  // Handle close
  const handleClose = useCallback(() => {
    resetForm();
    onClose();
  }, [resetForm, onClose]);

  // Generate report
  const handleGenerate = async () => {
    if (!user?.id || !outcome) return;

    try {
      setErrorMessage('');
      setModalState('generating');
      setProgress(10);

      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 5, 80));
      }, 500);

      // Generate performance analysis
      const performanceAnalysis = await analyzePerformance({
        patientName: patientMapping.patient_name,
        outcome,
        transcript: recording.transcription_text || '',
        ticketValue: ticketValue ? parseFloat(ticketValue) : undefined,
        doctorName: doctorName || undefined,
      });

      clearInterval(progressInterval);
      setProgress(85);

      // Save to database with source tracking
      setModalState('saving');

      // Combine adherence analysis with performance analysis
      const combinedAnalysis = {
        adherenceAnalysis: {
          overallScore: adherenceAnalysis.overallAdherenceScore,
          level: adherenceAnalysis.executiveSummary.adherenceLevel,
          keyAchievements: adherenceAnalysis.executiveSummary.keyAchievements,
          criticalMisses: adherenceAnalysis.executiveSummary.criticalMisses,
        },
        performanceAnalysis,
        correlationNotes: generateCorrelationNotes(adherenceAnalysis, outcome),
      };

      const savedAnalysis = await saveAnalysis({
        userId: user.id,
        recordingId: recording.id,
        patientName: patientMapping.patient_name,
        analysisType: outcome === 'Venda Realizada' ? 'performance_venda_realizada' : 'performance_venda_perdida',
        analysisData: combinedAnalysis,
        sourceType: 'profile_mapping',
        sourceMappingId: patientMapping.id,
      });

      setProgress(100);
      setModalState('success');

      // Wait a bit then call success callback
      setTimeout(() => {
        onReportGenerated(savedAnalysis);
        handleClose();
      }, 1500);
    } catch (error: any) {
      console.error('Erro ao gerar relatório:', error);
      setErrorMessage(error.message || 'Erro ao gerar relatório de venda');
      setModalState('error');
    }
  };

  // Generate correlation notes between adherence and outcome
  const generateCorrelationNotes = (analysis: ProfileAdherenceAnalysis, outcomeResult: Outcome): string[] => {
    const notes: string[] = [];
    const score = analysis.overallAdherenceScore;

    if (outcomeResult === 'Venda Realizada') {
      if (score >= 70) {
        notes.push('Alta aderência ao perfil contribuiu positivamente para o fechamento');
      }
      if (analysis.sectionAnalysis.objections.handlingPercentage >= 80) {
        notes.push('Excelente tratamento de objeções foi crucial para a conversão');
      }
      if (analysis.sectionAnalysis.behavioralProfile.wasUsed) {
        notes.push('Comunicação adaptada ao perfil DISC do paciente');
      }
    } else {
      if (score < 50) {
        notes.push('Baixa aderência ao perfil pode ter impactado negativamente');
      }
      if (analysis.sectionAnalysis.objections.handlingPercentage < 50) {
        notes.push('Objeções não tratadas podem ter sido determinantes');
      }
      analysis.executiveSummary.criticalMisses.forEach((miss) => {
        notes.push(`Ponto crítico não abordado: ${miss}`);
      });
    }

    return notes;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-700">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-purple-600" />
              Gerar Relatório de Venda
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 flex items-center gap-1">
              <Database className="w-3 h-3" />
              Será salvo com tag "Via Mapeamento de Perfil"
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={modalState === 'generating' || modalState === 'saving'}
            className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-neutral-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Processing State */}
          {(modalState === 'generating' || modalState === 'saving' || modalState === 'success') && (
            <div className={`rounded-lg p-4 space-y-3 ${
              modalState === 'success'
                ? 'bg-green-50 dark:bg-green-900/20'
                : 'bg-purple-50 dark:bg-purple-900/20'
            }`}>
              <div className="flex items-center gap-3">
                {modalState === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                ) : (
                  <Loader2 className="w-5 h-5 text-purple-600 animate-spin" />
                )}
                <span className={`text-sm font-medium ${
                  modalState === 'success'
                    ? 'text-green-800 dark:text-green-200'
                    : 'text-purple-800 dark:text-purple-200'
                }`}>
                  {modalState === 'generating' && 'Gerando análise de performance...'}
                  {modalState === 'saving' && 'Salvando relatório...'}
                  {modalState === 'success' && 'Relatório salvo com sucesso!'}
                </span>
              </div>

              <div className="h-2 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    modalState === 'success' ? 'bg-green-600' : 'bg-purple-600'
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>

              {modalState === 'generating' && (
                <p className="text-xs text-purple-600 dark:text-purple-400">
                  Analisando transcrição e gerando insights...
                </p>
              )}
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 dark:text-red-300">{errorMessage}</p>
            </div>
          )}

          {/* Form */}
          {(modalState === 'idle' || modalState === 'error') && (
            <>
              {/* Adherence Summary */}
              <div className="bg-neutral-50 dark:bg-neutral-700/50 rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-neutral-600 dark:text-neutral-400">
                    Score de Aderência
                  </span>
                  <span className="text-lg font-bold text-neutral-900 dark:text-white">
                    {adherenceAnalysis.overallAdherenceScore}%
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  Paciente: {patientMapping.patient_name} | Gravação: {recording.name}
                </p>
              </div>

              {/* Outcome Selection */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-3">
                  Qual foi o resultado da consulta? *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setOutcome('Venda Realizada')}
                    className={`flex flex-col items-center p-4 rounded-lg border-2 transition-all ${
                      outcome === 'Venda Realizada'
                        ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-green-300'
                    }`}
                  >
                    <TrendingUp className={`w-8 h-8 ${
                      outcome === 'Venda Realizada' ? 'text-green-600' : 'text-neutral-400'
                    }`} />
                    <span className={`mt-2 font-medium ${
                      outcome === 'Venda Realizada' ? 'text-green-700 dark:text-green-400' : 'text-neutral-700 dark:text-neutral-300'
                    }`}>
                      Venda Realizada
                    </span>
                  </button>

                  <button
                    onClick={() => setOutcome('Venda Perdida')}
                    className={`flex flex-col items-center p-4 rounded-lg border-2 transition-all ${
                      outcome === 'Venda Perdida'
                        ? 'border-red-500 bg-red-50 dark:bg-red-900/20'
                        : 'border-neutral-200 dark:border-neutral-700 hover:border-red-300'
                    }`}
                  >
                    <TrendingDown className={`w-8 h-8 ${
                      outcome === 'Venda Perdida' ? 'text-red-600' : 'text-neutral-400'
                    }`} />
                    <span className={`mt-2 font-medium ${
                      outcome === 'Venda Perdida' ? 'text-red-700 dark:text-red-400' : 'text-neutral-700 dark:text-neutral-300'
                    }`}>
                      Venda Perdida
                    </span>
                  </button>
                </div>
              </div>

              {/* Ticket Value (only for successful sale) */}
              {outcome === 'Venda Realizada' && (
                <div>
                  <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                    Valor do Ticket (opcional)
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                    <input
                      type="number"
                      value={ticketValue}
                      onChange={(e) => setTicketValue(e.target.value)}
                      placeholder="0,00"
                      min="0"
                      step="0.01"
                      className="w-full pl-10 pr-4 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    />
                  </div>
                </div>
              )}

              {/* Doctor Name */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nome do Médico (opcional)
                </label>
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Ex: Dr. João Silva"
                  className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>

              {/* Info about source tracking */}
              <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-3 border border-purple-200 dark:border-purple-800">
                <p className="text-sm text-purple-800 dark:text-purple-200">
                  <strong>Origem rastreada:</strong> Este relatório será vinculado ao mapeamento de perfil
                  e incluirá dados da análise de aderência para correlação.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-4 border-t border-neutral-200 dark:border-neutral-700">
          <button
            onClick={handleClose}
            disabled={modalState === 'generating' || modalState === 'saving'}
            className="px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>

          {(modalState === 'idle' || modalState === 'error') && (
            <button
              onClick={handleGenerate}
              disabled={!outcome}
              className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                outcome === 'Venda Realizada'
                  ? 'bg-green-600 hover:bg-green-700'
                  : outcome === 'Venda Perdida'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-purple-600 hover:bg-purple-700'
              }`}
            >
              Gerar Relatório
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default SaleReportModal;
