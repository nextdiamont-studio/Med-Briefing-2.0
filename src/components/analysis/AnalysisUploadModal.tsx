// Analysis Upload Modal - Pabau

import { useState } from 'react';
import { X, Upload, FileText, TrendingDown, TrendingUp, Brain, Loader2, AlertCircle, ClipboardList, FileSpreadsheet } from 'lucide-react';
import { BriefingSpin } from '../../lib/types';
import { generateBriefingSpin } from '../../lib/briefing-spin-service';
import { analyzePerformance } from '../../lib/performance-analysis-service';
import { generateSecretaryReport } from '../../lib/secretary-report-service';
import { generateSecretaryClosing } from '../../lib/secretary-closing-service';
import { PerformanceLostSaleAnalysis } from '../performance-analysis/types';
import { SecretaryReport } from '../../lib/secretary-report-types';
import { SecretaryClosingReport } from '../../lib/secretary-closing-types';
import { extractTextFromFile } from '../../lib/pdf-utils';
import { isCSVFile } from '../../lib/file-extraction-service';
import { saveAnalysis, type AnalysisType as SavedAnalysisType } from '../../lib/saved-analyses-service';
import { savePerformanceAnalysis } from '../../lib/dashboard-service';
import { useAuth } from '../../hooks/useAuth';

interface AnalysisUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBriefingGenerated?: (briefing: BriefingSpin) => void;
  onPerformanceAnalysisGenerated?: (analysis: PerformanceLostSaleAnalysis, patientName: string, outcome: 'Venda Realizada' | 'Venda Perdida', ticketValue?: string) => void;
  onSecretaryReportGenerated?: (report: SecretaryReport) => void;
  onSecretaryClosingGenerated?: (report: SecretaryClosingReport) => void;
}

type AnalysisType = 'performance' | 'briefing' | 'secretary';
type SourceType = 'upload';
type Outcome = 'Venda Realizada' | 'Venda Perdida';
type SecretaryType = 'report' | 'closing';
type UploadStep = 'type' | 'source' | 'secretary-type' | 'performance-details' | 'briefing-details';

const cardBase =
  'w-full p-5 rounded-[14px] border-[1.5px] transition-colors text-left';

const inputBase =
  'w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]';

export function AnalysisUploadModal({ isOpen, onClose, onBriefingGenerated, onPerformanceAnalysisGenerated, onSecretaryReportGenerated, onSecretaryClosingGenerated }: AnalysisUploadModalProps) {
  const { user, profile } = useAuth();
  const [step, setStep] = useState<UploadStep>('type');
  const [analysisType, setAnalysisType] = useState<AnalysisType | null>(null);
  const [sourceType, setSourceType] = useState<SourceType | null>(null);
  const [secretaryType, setSecretaryType] = useState<SecretaryType | null>(null);

  const [patientName, setPatientName] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [ticketValue, setTicketValue] = useState('');
  const [transcript, setTranscript] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [patientAge, setPatientAge] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCSV, setIsCSV] = useState(false);

  if (!isOpen) return null;

  const resetModal = () => {
    setStep('type');
    setAnalysisType(null);
    setSourceType(null);
    setSecretaryType(null);
    setPatientName('');
    setOutcome(null);
    setTicketValue('');
    setTranscript('');
    setUploadedFile(null);
    setPatientAge('');
    setIsGenerating(false);
    setError(null);
    setIsCSV(false);
  };

  const handleClose = () => {
    if (!isGenerating) {
      resetModal();
      onClose();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFile(file);
    setError(null);
    try {
      const isCsvFile = isCSVFile(file);
      setIsCSV(isCsvFile);
      const extractedText = await extractTextFromFile(file);
      setTranscript(extractedText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar arquivo');
      setUploadedFile(null);
      setTranscript('');
      setIsCSV(false);
    }
  };

  const handleNext = () => {
    if (step === 'type' && analysisType) {
      setStep('source');
    } else if (step === 'source' && sourceType) {
      if (analysisType === 'performance') setStep('performance-details');
      else if (analysisType === 'secretary') setStep('secretary-type');
      else setStep('briefing-details');
    } else if (step === 'secretary-type' && secretaryType) {
      setStep('briefing-details');
    }
  };

  const handleSubmit = async () => {
    setError(null);
    if (!user) {
      setError('Você precisa estar autenticado para gerar análises');
      return;
    }

    if (analysisType === 'briefing') {
      setIsGenerating(true);
      try {
        const briefing = await generateBriefingSpin({
          patientName,
          patientAge: patientAge ? parseInt(patientAge) : undefined,
          patientConcern: transcript || 'Informações do paciente',
          additionalInfo: undefined,
          doctorSpecialty: profile?.specialty ?? null,
        });
        await saveAnalysis({
          userId: user.id, recordingId: null, patientName: briefing.pacienteNome,
          analysisType: 'briefing_spin', analysisData: briefing,
        });
        if (onBriefingGenerated) onBriefingGenerated(briefing);
        resetModal();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro desconhecido ao gerar briefing');
      } finally {
        setIsGenerating(false);
      }
    } else if (analysisType === 'performance') {
      setIsGenerating(true);
      try {
        if (!outcome) throw new Error('Outcome não selecionado');
        const analysis = await analyzePerformance({
          patientName,
          outcome,
          transcript,
          ticketValue: ticketValue || undefined,
          doctorName: profile?.full_name,
          doctorSpecialty: profile?.specialty ?? null,
        });
        await savePerformanceAnalysis(user.id, null, patientName, outcome, analysis, ticketValue || undefined);
        const savedAnalysisType: SavedAnalysisType =
          outcome === 'Venda Realizada' ? 'performance_venda_realizada' : 'performance_venda_perdida';
        await saveAnalysis({
          userId: user.id, recordingId: null, patientName,
          analysisType: savedAnalysisType, analysisData: analysis,
        });
        if (onPerformanceAnalysisGenerated) onPerformanceAnalysisGenerated(analysis, patientName, outcome, ticketValue || undefined);
        resetModal();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro desconhecido ao gerar análise');
      } finally {
        setIsGenerating(false);
      }
    } else if (analysisType === 'secretary') {
      setIsGenerating(true);
      if (secretaryType === 'closing') {
        try {
          const report = await generateSecretaryClosing({ patientName, transcript });
          await saveAnalysis({
            userId: user.id, recordingId: null, patientName: report.pacienteNome,
            analysisType: 'secretary_closing', analysisData: report,
          });
          if (onSecretaryClosingGenerated) onSecretaryClosingGenerated(report);
          resetModal();
          onClose();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Erro desconhecido ao gerar fechamento');
        } finally {
          setIsGenerating(false);
        }
      } else {
        try {
          const report = await generateSecretaryReport({ patientName, transcript });
          await saveAnalysis({
            userId: user.id, recordingId: null, patientName: report.pacienteNome,
            analysisType: 'secretary_report', analysisData: report,
          });
          if (onSecretaryReportGenerated) onSecretaryReportGenerated(report);
          resetModal();
          onClose();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Erro desconhecido ao gerar relatório');
        } finally {
          setIsGenerating(false);
        }
      }
    }
  };

  const canProceed = () => {
    if (step === 'type') return analysisType !== null;
    if (step === 'source') return sourceType !== null && uploadedFile !== null;
    if (step === 'secretary-type') return secretaryType !== null;
    if (step === 'performance-details') return patientName.trim() !== '' && outcome !== null;
    if (step === 'briefing-details') return patientName.trim() !== '';
    return false;
  };

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-[#F0FDF4] flex-shrink-0">
          <h2 className="text-[18px] font-bold text-[#414749]">
            {step === 'type' && 'Escolha o Tipo de Análise'}
            {step === 'source' && 'Como deseja fornecer os dados?'}
            {step === 'secretary-type' && 'Tipo de Relatório'}
            {step === 'performance-details' && 'Detalhes da Consulta'}
            {step === 'briefing-details' && (analysisType === 'secretary' ? 'Informações para Relatório' : 'Informações do Paciente')}
          </h2>
          <button
            onClick={handleClose}
            disabled={isGenerating}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {error && (
            <div className="mb-4 p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
              <div className="flex-1">
                <p className="text-[13px] font-semibold text-[#DC2626]">Erro ao gerar análise</p>
                <p className="text-[12.5px] text-[#DC2626] mt-0.5">{error}</p>
              </div>
              <button onClick={() => setError(null)} className="text-[#DC2626]">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {step === 'type' && (
            <div className="space-y-3.5">
              <p className="text-[13.5px] text-[#6B7A7D] mb-4">
                Selecione o tipo de análise que deseja realizar
              </p>

              <button
                onClick={() => setAnalysisType('performance')}
                className={`${cardBase} ${
                  analysisType === 'performance'
                    ? 'border-[#22C55E] bg-[#DCFCE7]'
                    : 'border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#F0FDF4]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-[#414749] mb-1">Análise de Performance</h3>
                    <p className="text-[12.5px] text-[#6B7A7D]">
                      Identifique pontos fortes, erros críticos e oportunidades de melhoria
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setAnalysisType('briefing')}
                className={`${cardBase} ${
                  analysisType === 'briefing'
                    ? 'border-[#8B5CF6] bg-[#EDE9FE]'
                    : 'border-[#DCFCE7] hover:border-[#8B5CF6] hover:bg-[#F0FDF4]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 bg-[#EDE9FE] rounded-[4px] flex items-center justify-center flex-shrink-0">
                    <Brain className="w-5 h-5 text-[#8B5CF6]" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-[#414749] mb-1">Briefing Pré-Consulta (SPIN)</h3>
                    <p className="text-[12.5px] text-[#6B7A7D]">
                      Guia estratégico com perfil comportamental e gatilhos
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setAnalysisType('secretary')}
                className={`${cardBase} ${
                  analysisType === 'secretary'
                    ? 'border-[#22C55E] bg-[#DCFCE7]'
                    : 'border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#F0FDF4]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center flex-shrink-0">
                    <ClipboardList className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-[#414749] mb-1">Relatório para Secretária</h3>
                    <p className="text-[12.5px] text-[#6B7A7D]">
                      Resumo estratégico para fechamento rápido pós-consulta
                    </p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {step === 'source' && (
            <div className="space-y-3.5">
              <p className="text-[13.5px] text-[#6B7A7D] mb-4">
                Escolha como deseja fornecer os dados
              </p>

              <button
                onClick={() => setSourceType('upload')}
                className={`${cardBase} ${
                  sourceType === 'upload'
                    ? 'border-[#22C55E] bg-[#DCFCE7]'
                    : 'border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#F0FDF4]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center flex-shrink-0">
                    <Upload className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-[#414749] mb-1">Upload de Arquivo</h3>
                    <p className="text-[12.5px] text-[#6B7A7D]">
                      Faça upload de um arquivo TXT, PDF ou CSV
                    </p>
                  </div>
                </div>
              </button>

              {sourceType === 'upload' && (
                <div className="mt-2 p-5 bg-[#F0FDF4] rounded-[14px]">
                  <label className="flex flex-col items-center gap-3 cursor-pointer border-2 border-dashed border-[#22C55E]/40 hover:border-[#22C55E] rounded-[14px] py-6 px-4 bg-white transition-colors">
                    <input
                      type="file"
                      accept=".txt,.pdf,.csv"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <div
                      className={`w-12 h-12 rounded-[14px] flex items-center justify-center ${
                        isCSV ? 'bg-[#DCFCE7]' : 'bg-[#DCFCE7]'
                      }`}
                    >
                      {isCSV ? (
                        <FileSpreadsheet className="w-6 h-6 text-[#22C55E]" strokeWidth={1.75} />
                      ) : (
                        <Upload className="w-6 h-6 text-[#22C55E]" strokeWidth={1.75} />
                      )}
                    </div>
                    <div className="text-center">
                      <p className="text-[13.5px] font-semibold text-[#414749]">
                        {uploadedFile ? uploadedFile.name : 'Clique para selecionar arquivo'}
                      </p>
                      <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-1">
                        TXT · PDF · CSV — máx. 10MB
                      </p>
                    </div>
                  </label>
                  {isCSV && uploadedFile && (
                    <div className="mt-3 p-3 bg-[#DCFCE7] border-l-[3px] border-[#22C55E] rounded-[14px] flex items-center gap-2.5">
                      <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" strokeWidth={2} />
                      <div>
                        <p className="text-[12.5px] font-semibold text-[#16A34A]">CSV detectado</p>
                        <p className="text-[11.5px] text-[#16A34A]">
                          O conteúdo completo será usado para análise
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 'secretary-type' && (
            <div className="space-y-3.5">
              <p className="text-[13.5px] text-[#6B7A7D] mb-4">
                Escolha o tipo de relatório que deseja gerar
              </p>

              <button
                onClick={() => setSecretaryType('report')}
                className={`${cardBase} ${
                  secretaryType === 'report'
                    ? 'border-[#22C55E] bg-[#DCFCE7]'
                    : 'border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#F0FDF4]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center flex-shrink-0">
                    <ClipboardList className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-[#414749] mb-1">Relatório Secretária</h3>
                    <p className="text-[12.5px] text-[#6B7A7D]">
                      Resumo completo com perfil, objeções e atenção
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setSecretaryType('closing')}
                className={`${cardBase} ${
                  secretaryType === 'closing'
                    ? 'border-[#F59E0B] bg-[#FEF3C7]'
                    : 'border-[#DCFCE7] hover:border-[#F59E0B] hover:bg-[#F0FDF4]'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 bg-[#FEF3C7] rounded-[4px] flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-5 h-5 text-[#F59E0B]" strokeWidth={1.75} />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-[15px] font-bold text-[#414749] mb-1">Fechamento Secretária</h3>
                    <p className="text-[12.5px] text-[#6B7A7D]">
                      Etapas 11-15 (Negociação) com scripts prontos
                    </p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {step === 'performance-details' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-[13.5px] font-medium text-[#414749] mb-2">
                  Resultado da Consulta *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => setOutcome('Venda Realizada')}
                    className={`p-4 rounded-[14px] border-[1.5px] transition-colors ${
                      outcome === 'Venda Realizada'
                        ? 'border-[#22C55E] bg-[#DCFCE7]'
                        : 'border-[#DCFCE7] hover:border-[#22C55E] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    <TrendingUp className="w-7 h-7 text-[#22C55E] mx-auto mb-1.5" strokeWidth={1.75} />
                    <p className="font-semibold text-[#414749] text-[13px]">Venda Realizada</p>
                  </button>

                  <button
                    onClick={() => setOutcome('Venda Perdida')}
                    className={`p-4 rounded-[14px] border-[1.5px] transition-colors ${
                      outcome === 'Venda Perdida'
                        ? 'border-[#EF4444] bg-[#FEE2E2]'
                        : 'border-[#DCFCE7] hover:border-[#EF4444] hover:bg-[#F0FDF4]'
                    }`}
                  >
                    <TrendingDown className="w-7 h-7 text-[#EF4444] mx-auto mb-1.5" strokeWidth={1.75} />
                    <p className="font-semibold text-[#414749] text-[13px]">Venda Perdida</p>
                  </button>
                </div>
              </div>

              {outcome && (
                <div>
                  <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                    {outcome === 'Venda Realizada' ? 'Valor do Ticket (Opcional)' : 'Valor Perdido (Opcional)'}
                  </label>
                  <p className="text-[11.5px] text-[#6B7A7D] mb-2">
                    {outcome === 'Venda Realizada'
                      ? 'Valor faturado nesta venda'
                      : 'Valor que poderia ter sido faturado'}
                  </p>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B7A7D] text-[14px] font-mono">R$</span>
                    <input
                      type="text"
                      value={ticketValue}
                      onChange={(e) => setTicketValue(e.target.value)}
                      placeholder="0,00"
                      className={`${inputBase} pl-10`}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 'briefing-details' && (
            <div className="space-y-5">
              <div>
                <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className={inputBase}
                />
              </div>

              {analysisType === 'briefing' && (
                <div>
                  <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                    Idade (Opcional)
                  </label>
                  <input
                    type="text"
                    value={patientAge}
                    onChange={(e) => setPatientAge(e.target.value)}
                    placeholder="Ex: 35"
                    className={inputBase}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between p-6 border-t border-[#F0FDF4] bg-[#F0FDF4] flex-shrink-0">
          <button
            onClick={() => {
              if (step === 'type') handleClose();
              else if (step === 'source') setStep('type');
              else if (step === 'secretary-type') setStep('source');
              else if (step === 'performance-details') setStep('source');
              else if (step === 'briefing-details') {
                if (analysisType === 'secretary') setStep('secretary-type');
                else setStep('source');
              }
            }}
            disabled={isGenerating}
            className="px-5 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-white rounded-[14px] transition-colors font-semibold text-[13.5px] disabled:opacity-50"
          >
            {step === 'type' ? 'Cancelar' : 'Voltar'}
          </button>

          <button
            onClick={() => {
              if (step === 'performance-details' || step === 'briefing-details') handleSubmit();
              else handleNext();
            }}
            disabled={!canProceed() || isGenerating}
            className="px-5 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[13.5px] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isGenerating && <Loader2 className="w-4 h-4 animate-spin" />}
            {isGenerating ? 'Gerando...' : (step === 'performance-details' || step === 'briefing-details' ? 'Gerar Análise' : 'Próximo')}
          </button>
        </div>
      </div>
    </div>
  );
}
