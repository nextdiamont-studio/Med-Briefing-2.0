// Modal para Geração de Relatório de Venda — Pabau

import { useState, useCallback } from 'react';
import { X, Loader2, CheckCircle2, AlertCircle, TrendingUp, TrendingDown, DollarSign, BarChart3, Database } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import type { ProfileAdherenceAnalysis } from '../../lib/profile-adherence-types';
import type { PatientProfileMappingRow } from '../../lib/patient-profile-mapping-types';
import type { Recording } from '../../lib/recordings-service';
import { analyzePerformance } from '../../lib/performance-analysis-service';
import { saveAnalysis, type SavedAnalysis } from '../../lib/saved-analyses-service';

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

const inputBase = 'w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#E0F7FB] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#8B5CF6] focus:ring-[3px] focus:ring-[#8B5CF6]/[0.12]';

export function SaleReportModal({
  isOpen, onClose, adherenceAnalysis, patientMapping, recording, onReportGenerated,
}: SaleReportModalProps) {
  const { user, profile } = useAuth();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [ticketValue, setTicketValue] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [modalState, setModalState] = useState<ModalState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [progress, setProgress] = useState(0);

  const resetForm = useCallback(() => {
    setOutcome(null); setTicketValue(''); setDoctorName('');
    setModalState('idle'); setErrorMessage(''); setProgress(0);
  }, []);

  const handleClose = useCallback(() => { resetForm(); onClose(); }, [resetForm, onClose]);

  const generateCorrelationNotes = (analysis: ProfileAdherenceAnalysis, outcomeResult: Outcome): string[] => {
    const notes: string[] = [];
    const score = analysis.overallAdherenceScore;
    if (outcomeResult === 'Venda Realizada') {
      if (score >= 70) notes.push('Alta aderência ao perfil contribuiu positivamente para o fechamento');
      if (analysis.sectionAnalysis.objections.handlingPercentage >= 80) notes.push('Excelente tratamento de objeções foi crucial para a conversão');
      if (analysis.sectionAnalysis.behavioralProfile.wasUsed) notes.push('Comunicação adaptada ao perfil DISC do paciente');
    } else {
      if (score < 50) notes.push('Baixa aderência ao perfil pode ter impactado negativamente');
      if (analysis.sectionAnalysis.objections.handlingPercentage < 50) notes.push('Objeções não tratadas podem ter sido determinantes');
      analysis.executiveSummary.criticalMisses.forEach((miss) => { notes.push(`Ponto crítico não abordado: ${miss}`); });
    }
    return notes;
  };

  const handleGenerate = async () => {
    if (!user?.id || !outcome) return;
    try {
      setErrorMessage('');
      setModalState('generating');
      setProgress(10);

      const progressInterval = setInterval(() => { setProgress((p) => Math.min(p + 5, 80)); }, 500);

      const performanceAnalysis = await analyzePerformance({
        patientName: patientMapping.patient_name,
        outcome,
        transcript: recording.transcription_text || '',
        ticketValue: ticketValue ? parseFloat(ticketValue) : undefined,
        doctorName: doctorName || undefined,
        doctorSpecialty: profile?.specialty ?? null,
      });

      clearInterval(progressInterval);
      setProgress(85);
      setModalState('saving');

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

      setTimeout(() => { onReportGenerated(savedAnalysis); handleClose(); }, 1200);
    } catch (error: any) {
      setErrorMessage(error.message || 'Erro ao gerar relatório de venda');
      setModalState('error');
    }
  };

  if (!isOpen) return null;

  const processing = modalState === 'generating' || modalState === 'saving';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#414749]/45 backdrop-blur-sm">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-[#F0F8FA]">
          <div>
            <h2 className="text-[16px] font-bold text-[#414749] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#8B5CF6]" strokeWidth={1.75} />
              Gerar Relatório de Venda
            </h2>
            <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-1 flex items-center gap-1">
              <Database className="w-3 h-3" strokeWidth={2} />
              Via Mapeamento de Perfil
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={processing}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {(processing || modalState === 'success') && (
            <div className={`rounded-[14px] p-4 space-y-3 ${
              modalState === 'success' ? 'bg-[#DCFCE7]' : 'bg-[#EDE9FE]'
            }`}>
              <div className="flex items-center gap-3">
                {modalState === 'success'
                  ? <CheckCircle2 className="w-4 h-4 text-[#22C55E]" strokeWidth={2} />
                  : <Loader2 className="w-4 h-4 text-[#8B5CF6] animate-spin" strokeWidth={1.75} />}
                <span className={`text-[13px] font-semibold ${modalState === 'success' ? 'text-[#16A34A]' : 'text-[#7C3AED]'}`}>
                  {modalState === 'generating' && 'Gerando análise de performance...'}
                  {modalState === 'saving' && 'Salvando relatório...'}
                  {modalState === 'success' && 'Relatório salvo com sucesso!'}
                </span>
              </div>
              <div className="h-2 bg-white rounded-full overflow-hidden">
                <div className={`h-full transition-all duration-300 ${modalState === 'success' ? 'bg-[#22C55E]' : 'bg-[#8B5CF6]'}`} style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px]">
              <AlertCircle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
              <p className="text-[13px] text-[#DC2626]">{errorMessage}</p>
            </div>
          )}

          {(modalState === 'idle' || modalState === 'error') && (
            <>
              <div className="bg-[#F0F8FA] rounded-[14px] p-3.5 border border-[#E0F7FB]">
                <div className="flex items-center justify-between">
                  <span className="text-[12.5px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                    Score de Aderência
                  </span>
                  <span className="text-[20px] font-bold text-[#414749] tabular-nums">
                    {adherenceAnalysis.overallAdherenceScore}%
                  </span>
                </div>
                <p className="text-[11.5px] font-mono text-[#6B7A7D] mt-1.5">
                  {patientMapping.patient_name} · {recording.name}
                </p>
              </div>

              <div>
                <label className="block text-[13.5px] font-medium text-[#414749] mb-2.5">
                  Qual foi o resultado da consulta? *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setOutcome('Venda Realizada')}
                    className={`flex flex-col items-center p-4 rounded-[14px] border-[1.5px] transition-colors ${
                      outcome === 'Venda Realizada'
                        ? 'border-[#22C55E] bg-[#DCFCE7]'
                        : 'border-[#E0F7FB] hover:border-[#22C55E] hover:bg-[#F0F8FA]'
                    }`}
                  >
                    <TrendingUp className={`w-7 h-7 ${outcome === 'Venda Realizada' ? 'text-[#22C55E]' : 'text-[#6B7A7D]'}`} strokeWidth={1.75} />
                    <span className={`mt-2 font-semibold text-[13px] ${outcome === 'Venda Realizada' ? 'text-[#16A34A]' : 'text-[#414749]'}`}>
                      Venda Realizada
                    </span>
                  </button>

                  <button
                    onClick={() => setOutcome('Venda Perdida')}
                    className={`flex flex-col items-center p-4 rounded-[14px] border-[1.5px] transition-colors ${
                      outcome === 'Venda Perdida'
                        ? 'border-[#EF4444] bg-[#FEE2E2]'
                        : 'border-[#E0F7FB] hover:border-[#EF4444] hover:bg-[#F0F8FA]'
                    }`}
                  >
                    <TrendingDown className={`w-7 h-7 ${outcome === 'Venda Perdida' ? 'text-[#EF4444]' : 'text-[#6B7A7D]'}`} strokeWidth={1.75} />
                    <span className={`mt-2 font-semibold text-[13px] ${outcome === 'Venda Perdida' ? 'text-[#DC2626]' : 'text-[#414749]'}`}>
                      Venda Perdida
                    </span>
                  </button>
                </div>
              </div>

              {outcome === 'Venda Realizada' && (
                <div>
                  <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                    Valor do Ticket (opcional)
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" strokeWidth={1.75} />
                    <input
                      type="number"
                      value={ticketValue}
                      onChange={(e) => setTicketValue(e.target.value)}
                      placeholder="0,00"
                      min="0"
                      step="0.01"
                      className={`${inputBase} pl-10`}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                  Nome do Médico (opcional)
                </label>
                <input
                  type="text"
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="Ex: Dr. João Silva"
                  className={inputBase}
                />
              </div>

              <div className="bg-[#EDE9FE] border-l-[3px] border-[#8B5CF6] rounded-[14px] p-3.5">
                <p className="text-[12.5px] text-[#7C3AED]">
                  <strong className="font-semibold">Origem rastreada:</strong> Este relatório será vinculado ao mapeamento e incluirá dados da análise de aderência.
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-3 p-5 border-t border-[#F0F8FA]">
          <button
            onClick={handleClose}
            disabled={processing}
            className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors font-semibold text-[13px] disabled:opacity-50"
          >
            Cancelar
          </button>

          {(modalState === 'idle' || modalState === 'error') && (
            <button
              onClick={handleGenerate}
              disabled={!outcome}
              className={`px-4 py-2.5 text-white rounded-[14px] transition-colors font-semibold text-[13px] disabled:opacity-50 disabled:cursor-not-allowed ${
                outcome === 'Venda Realizada'
                  ? 'bg-[#22C55E] hover:bg-[#16A34A]'
                  : outcome === 'Venda Perdida'
                  ? 'bg-[#EF4444] hover:bg-[#DC2626]'
                  : 'bg-[#8B5CF6] hover:bg-[#7C3AED]'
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
