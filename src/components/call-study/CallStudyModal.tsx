import { useState, useEffect } from 'react';
import {
  X,
  BookOpen,
  FileText,
  Mic,
  ChevronRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getSavedAnalyses, type SavedAnalysis } from '../../lib/saved-analyses-service';
import { getCompletedRecordings, type Recording } from '../../lib/recordings-service';
import { analyzeCallStudy } from '../../lib/call-study-service';
import type { CallStudyAnalysis } from '../../lib/call-study-types';

interface CallStudyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalysisComplete: (analysis: CallStudyAnalysis) => void;
  preselectedBriefingId?: string;
  preselectedRecordingId?: string;
  patientId?: string;
  patientName?: string;
  defaultOutcome?: 'won' | 'lost';
}

type Step = 'select-outcome' | 'select-briefing' | 'select-recording' | 'analyzing' | 'complete';

export function CallStudyModal({
  isOpen,
  onClose,
  onAnalysisComplete,
  preselectedBriefingId,
  preselectedRecordingId,
  patientId,
  patientName,
  defaultOutcome,
}: CallStudyModalProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>(defaultOutcome ? 'select-briefing' : 'select-outcome');
  const [briefings, setBriefings] = useState<SavedAnalysis[]>([]);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [selectedOutcome, setSelectedOutcome] = useState<'won' | 'lost' | null>(defaultOutcome || null);
  const [selectedBriefing, setSelectedBriefing] = useState<SavedAnalysis | null>(null);
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load briefings and recordings
  useEffect(() => {
    if (isOpen && user) {
      loadData();
    }
  }, [isOpen, user]);

  // Handle preselected values
  useEffect(() => {
    if (preselectedBriefingId && briefings.length > 0) {
      const briefing = briefings.find((b) => b.id === preselectedBriefingId);
      if (briefing) {
        setSelectedBriefing(briefing);
        if (selectedOutcome) {
          setStep('select-recording');
        }
      }
    }
  }, [preselectedBriefingId, briefings, selectedOutcome]);

  useEffect(() => {
    if (preselectedRecordingId && recordings.length > 0) {
      const recording = recordings.find((r) => r.id === preselectedRecordingId);
      if (recording) {
        setSelectedRecording(recording);
      }
    }
  }, [preselectedRecordingId, recordings]);

  const loadData = async () => {
    if (!user) return;

    setIsLoading(true);
    setError(null);

    try {
      const [briefingsData, recordingsData] = await Promise.all([
        getSavedAnalyses(user.id),
        getCompletedRecordings(user.id),
      ]);

      // Filter briefings to only show Briefing SPIN type
      let filteredBriefings = briefingsData.filter((b) => b.analysis_type === 'briefing_spin');
      let filteredRecordings = recordingsData;

      // Filter by patient if provided
      if (patientId) {
        filteredBriefings = filteredBriefings.filter(
          (b) => b.patient_id === patientId || !b.patient_id
        );
        filteredRecordings = filteredRecordings.filter(
          (r) => r.patient_id === patientId || !r.patient_id
        );
      }

      setBriefings(filteredBriefings);
      setRecordings(filteredRecordings);
    } catch (err: any) {
      console.error('Erro ao carregar dados:', err);
      setError('Erro ao carregar dados. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectOutcome = (outcome: 'won' | 'lost') => {
    setSelectedOutcome(outcome);
    setStep('select-briefing');
  };

  const handleSelectBriefing = (briefing: SavedAnalysis) => {
    setSelectedBriefing(briefing);
    setStep('select-recording');
  };

  const handleSelectRecording = (recording: Recording) => {
    setSelectedRecording(recording);
  };

  const handleStartAnalysis = async () => {
    if (!selectedBriefing || !selectedRecording || !selectedOutcome || !user) return;

    setStep('analyzing');
    setError(null);

    try {
      const analysis = await analyzeCallStudy({
        briefingData: selectedBriefing.analysis_data,
        transcription: selectedRecording.transcription_text || '',
        patientName: patientName || selectedBriefing.patient_name || 'Paciente',
        outcome: selectedOutcome,
        briefingId: selectedBriefing.id,
        recordingId: selectedRecording.id,
      });

      setStep('complete');
      onAnalysisComplete(analysis);
    } catch (err: any) {
      console.error('Erro na análise:', err);
      setError('Erro ao analisar a call. Tente novamente.');
      setStep('select-recording');
    }
  };

  const handleBack = () => {
    if (step === 'select-briefing') {
      if (!defaultOutcome) {
        setStep('select-outcome');
        setSelectedOutcome(null);
      }
    } else if (step === 'select-recording') {
      setStep('select-briefing');
      setSelectedBriefing(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-neutral-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-100 dark:bg-indigo-900/30 rounded-lg flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                  Estudo de Call
                </h2>
                <p className="text-sm text-neutral-500 dark:text-neutral-400">
                  {patientName ? `Paciente: ${patientName}` : 'Analise em profundidade uma consulta'}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-neutral-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-neutral-500" />
            </button>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center gap-2 mt-4 overflow-x-auto">
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm whitespace-nowrap ${
              step === 'select-outcome'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                : selectedOutcome
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-neutral-100 text-neutral-500 dark:bg-gray-700 dark:text-neutral-400'
            }`}>
              <span className="font-medium">1</span>
              Resultado
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 flex-shrink-0" />
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm whitespace-nowrap ${
              step === 'select-briefing'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                : selectedBriefing
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-neutral-100 text-neutral-500 dark:bg-gray-700 dark:text-neutral-400'
            }`}>
              <span className="font-medium">2</span>
              Briefing
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 flex-shrink-0" />
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm whitespace-nowrap ${
              step === 'select-recording'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                : selectedRecording
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-neutral-100 text-neutral-500 dark:bg-gray-700 dark:text-neutral-400'
            }`}>
              <span className="font-medium">3</span>
              Gravação
            </div>
            <ChevronRight className="w-4 h-4 text-neutral-400 flex-shrink-0" />
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-sm whitespace-nowrap ${
              step === 'analyzing' || step === 'complete'
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                : 'bg-neutral-100 text-neutral-500 dark:bg-gray-700 dark:text-neutral-400'
            }`}>
              <span className="font-medium">4</span>
              Análise
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-red-500" />
              <p className="text-sm text-red-700 dark:text-red-400">{error}</p>
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="w-10 h-10 text-indigo-600 animate-spin mb-4" />
              <p className="text-neutral-600 dark:text-neutral-400">Carregando...</p>
            </div>
          ) : step === 'select-outcome' ? (
            <div className="space-y-4">
              <h3 className="font-medium text-neutral-900 dark:text-white mb-4">
                Qual foi o resultado da consulta?
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => handleSelectOutcome('won')}
                  className={`p-6 rounded-xl border-2 transition-all text-center ${
                    selectedOutcome === 'won'
                      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
                      : 'border-neutral-200 dark:border-gray-700 hover:border-green-300 hover:bg-green-50/50 dark:hover:bg-green-900/10'
                  }`}
                >
                  <Trophy className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <h4 className="font-bold text-lg text-neutral-900 dark:text-white">Venda Realizada</h4>
                  <p className="text-sm text-neutral-500 mt-1">A consulta resultou em fechamento</p>
                </button>

                <button
                  onClick={() => handleSelectOutcome('lost')}
                  className={`p-6 rounded-xl border-2 transition-all text-center ${
                    selectedOutcome === 'lost'
                      ? 'border-red-500 bg-red-50 dark:bg-red-900/20'
                      : 'border-neutral-200 dark:border-gray-700 hover:border-red-300 hover:bg-red-50/50 dark:hover:bg-red-900/10'
                  }`}
                >
                  <XCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
                  <h4 className="font-bold text-lg text-neutral-900 dark:text-white">Venda Perdida</h4>
                  <p className="text-sm text-neutral-500 mt-1">O paciente não fechou o tratamento</p>
                </button>
              </div>
            </div>
          ) : step === 'select-briefing' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-neutral-900 dark:text-white">
                  Selecione o Briefing SPIN
                </h3>
                {!defaultOutcome && (
                  <button
                    onClick={handleBack}
                    className="text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                  >
                    Voltar
                  </button>
                )}
              </div>

              {/* Selected Outcome Info */}
              {selectedOutcome && (
                <div className={`p-3 rounded-lg border ${
                  selectedOutcome === 'won'
                    ? 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                    : 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800'
                }`}>
                  <p className={`text-sm ${
                    selectedOutcome === 'won'
                      ? 'text-green-700 dark:text-green-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}>
                    Resultado: <span className="font-medium">
                      {selectedOutcome === 'won' ? 'Venda Realizada' : 'Venda Perdida'}
                    </span>
                  </p>
                </div>
              )}

              {briefings.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="w-12 h-12 text-neutral-300 dark:text-neutral-600 mx-auto mb-3" />
                  <p className="text-neutral-500 dark:text-neutral-400">
                    Nenhum briefing encontrado
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {briefings.map((briefing) => (
                    <button
                      key={briefing.id}
                      onClick={() => handleSelectBriefing(briefing)}
                      className={`w-full p-4 text-left rounded-lg border transition-all ${
                        selectedBriefing?.id === briefing.id
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                          : 'border-neutral-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-neutral-50 dark:hover:bg-gray-700/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <FileText className="w-5 h-5 text-indigo-500" />
                          <div>
                            <p className="font-medium text-neutral-900 dark:text-white">
                              {briefing.patient_name || 'Briefing sem nome'}
                            </p>
                            <p className="text-sm text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDate(briefing.created_at)}
                            </p>
                          </div>
                        </div>
                        {selectedBriefing?.id === briefing.id && (
                          <CheckCircle2 className="w-5 h-5 text-indigo-500" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : step === 'select-recording' ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium text-neutral-900 dark:text-white">
                  Selecione a Gravação da Consulta
                </h3>
                <button
                  onClick={handleBack}
                  className="text-sm text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
                >
                  Voltar
                </button>
              </div>

              {/* Selected Info */}
              <div className="flex gap-3">
                {selectedOutcome && (
                  <div className={`px-3 py-1.5 rounded-lg ${
                    selectedOutcome === 'won'
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                  } text-xs font-medium`}>
                    {selectedOutcome === 'won' ? 'Venda Realizada' : 'Venda Perdida'}
                  </div>
                )}
                {selectedBriefing && (
                  <div className="px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 text-xs font-medium">
                    {selectedBriefing.patient_name}
                  </div>
                )}
              </div>

              {recordings.length === 0 ? (
                <div className="text-center py-8">
                  <Mic className="w-12 h-12 text-neutral-300 dark:text-neutral-600 mx-auto mb-3" />
                  <p className="text-neutral-500 dark:text-neutral-400">
                    Nenhuma gravação com transcrição encontrada
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {recordings.map((recording) => (
                    <button
                      key={recording.id}
                      onClick={() => handleSelectRecording(recording)}
                      disabled={!recording.transcription_text}
                      className={`w-full p-4 text-left rounded-lg border transition-all ${
                        !recording.transcription_text
                          ? 'opacity-50 cursor-not-allowed border-neutral-200 dark:border-gray-700'
                          : selectedRecording?.id === recording.id
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                          : 'border-neutral-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-neutral-50 dark:hover:bg-gray-700/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Mic className={`w-5 h-5 ${recording.transcription_text ? 'text-green-500' : 'text-neutral-400'}`} />
                          <div>
                            <p className="font-medium text-neutral-900 dark:text-white">
                              {recording.name || 'Gravação sem título'}
                            </p>
                            <p className="text-sm text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatDate(recording.created_at)}
                              {!recording.transcription_text && (
                                <span className="text-orange-500 ml-2">(Sem transcrição)</span>
                              )}
                            </p>
                          </div>
                        </div>
                        {selectedRecording?.id === recording.id && (
                          <CheckCircle2 className="w-5 h-5 text-indigo-500" />
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : step === 'analyzing' ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="relative">
                <div className="w-20 h-20 border-4 border-indigo-200 dark:border-indigo-800 rounded-full" />
                <div className="absolute inset-0 w-20 h-20 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              </div>
              <p className="mt-6 text-lg font-medium text-neutral-900 dark:text-white">
                Estudando a Call...
              </p>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2 text-center">
                Analisando em profundidade o briefing e a consulta.
                <br />
                Isso pode levar alguns segundos.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
                <CheckCircle2 className="w-8 h-8 text-green-600 dark:text-green-400" />
              </div>
              <p className="text-lg font-medium text-neutral-900 dark:text-white">
                Estudo Concluído!
              </p>
              <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">
                Os resultados estão prontos para visualização.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-neutral-200 dark:border-gray-700 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            {step === 'complete' ? 'Fechar' : 'Cancelar'}
          </button>
          {step === 'select-recording' && selectedRecording && (
            <button
              onClick={handleStartAnalysis}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              Estudar Call
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default CallStudyModal;
