import { useState, useEffect } from 'react';
import { X, BookOpen, FileText, Mic, ChevronRight, Loader2, AlertCircle, CheckCircle2, Calendar, Trophy, XCircle } from 'lucide-react';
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
  isOpen, onClose, onAnalysisComplete, preselectedBriefingId, preselectedRecordingId, patientId, patientName, defaultOutcome,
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

  useEffect(() => { if (isOpen && user) loadData(); }, [isOpen, user]);

  useEffect(() => {
    if (preselectedBriefingId && briefings.length > 0) {
      const briefing = briefings.find((b) => b.id === preselectedBriefingId);
      if (briefing) {
        setSelectedBriefing(briefing);
        if (selectedOutcome) setStep('select-recording');
      }
    }
  }, [preselectedBriefingId, briefings, selectedOutcome]);

  useEffect(() => {
    if (preselectedRecordingId && recordings.length > 0) {
      const recording = recordings.find((r) => r.id === preselectedRecordingId);
      if (recording) setSelectedRecording(recording);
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
      let filteredBriefings = briefingsData.filter((b) => b.analysis_type === 'briefing_spin');
      let filteredRecordings = recordingsData;
      if (patientId) {
        filteredBriefings = filteredBriefings.filter((b) => b.patient_id === patientId || !b.patient_id);
        filteredRecordings = filteredRecordings.filter((r) => r.patient_id === patientId || !r.patient_id);
      }
      setBriefings(filteredBriefings);
      setRecordings(filteredRecordings);
    } catch (err: any) {
      setError('Erro ao carregar dados. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectOutcome = (o: 'won' | 'lost') => { setSelectedOutcome(o); setStep('select-briefing'); };
  const handleSelectBriefing = (b: SavedAnalysis) => { setSelectedBriefing(b); setStep('select-recording'); };
  const handleSelectRecording = (r: Recording) => setSelectedRecording(r);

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
      setError('Erro ao analisar a call. Tente novamente.');
      setStep('select-recording');
    }
  };

  const handleBack = () => {
    if (step === 'select-briefing') {
      if (!defaultOutcome) { setStep('select-outcome'); setSelectedOutcome(null); }
    } else if (step === 'select-recording') {
      setStep('select-briefing'); setSelectedBriefing(null);
    }
  };

  const formatDate = (s: string) =>
    new Date(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  if (!isOpen) return null;

  const stepBadge = (active: boolean, done: boolean) => {
    if (active) return 'bg-[#E0F7FB] text-[#0D8FAD]';
    if (done) return 'bg-[#DCFCE7] text-[#16A34A]';
    return 'bg-[#F0F8FA] text-[#6B7A7D]';
  };

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b border-[#F0F8FA] flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#E0F7FB] rounded-[4px] flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-[#1AB4D7]" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-[18px] font-bold text-[#414749]">Estudo de Call</h2>
                <p className="text-[12.5px] text-[#6B7A7D]">{patientName ? `Paciente: ${patientName}` : 'Analise em profundidade'}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors">
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex items-center gap-1.5 mt-4 overflow-x-auto pb-1">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono font-semibold whitespace-nowrap ${stepBadge(step === 'select-outcome', !!selectedOutcome && step !== 'select-outcome')}`}>
              <span>1</span><span>RESULTADO</span>
            </div>
            <ChevronRight className="w-3 h-3 text-[#6B7A7D] flex-shrink-0" />
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono font-semibold whitespace-nowrap ${stepBadge(step === 'select-briefing', !!selectedBriefing)}`}>
              <span>2</span><span>BRIEFING</span>
            </div>
            <ChevronRight className="w-3 h-3 text-[#6B7A7D] flex-shrink-0" />
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono font-semibold whitespace-nowrap ${stepBadge(step === 'select-recording', !!selectedRecording)}`}>
              <span>3</span><span>GRAVAÇÃO</span>
            </div>
            <ChevronRight className="w-3 h-3 text-[#6B7A7D] flex-shrink-0" />
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-mono font-semibold whitespace-nowrap ${stepBadge(step === 'analyzing' || step === 'complete', false)}`}>
              <span>4</span><span>ANÁLISE</span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {error && (
            <div className="mb-4 p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#DC2626]" strokeWidth={2} />
              <p className="text-[13px] text-[#DC2626]">{error}</p>
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-10">
              <Loader2 className="w-8 h-8 text-[#1AB4D7] animate-spin mb-3" strokeWidth={1.75} />
              <p className="text-[13.5px] text-[#6B7A7D]">Carregando...</p>
            </div>
          ) : step === 'select-outcome' ? (
            <div>
              <h3 className="text-[14px] font-semibold text-[#414749] mb-4">Qual foi o resultado da consulta?</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => handleSelectOutcome('won')}
                  className={`p-5 rounded-[14px] border-[1.5px] transition-colors text-center ${
                    selectedOutcome === 'won'
                      ? 'border-[#22C55E] bg-[#DCFCE7]'
                      : 'border-[#E0F7FB] hover:border-[#22C55E] hover:bg-[#F0F8FA]'
                  }`}
                >
                  <Trophy className="w-10 h-10 text-[#22C55E] mx-auto mb-2" strokeWidth={1.75} />
                  <h4 className="font-bold text-[14px] text-[#414749]">Venda Realizada</h4>
                  <p className="text-[11.5px] text-[#6B7A7D] mt-0.5">Resultou em fechamento</p>
                </button>
                <button
                  onClick={() => handleSelectOutcome('lost')}
                  className={`p-5 rounded-[14px] border-[1.5px] transition-colors text-center ${
                    selectedOutcome === 'lost'
                      ? 'border-[#EF4444] bg-[#FEE2E2]'
                      : 'border-[#E0F7FB] hover:border-[#EF4444] hover:bg-[#F0F8FA]'
                  }`}
                >
                  <XCircle className="w-10 h-10 text-[#EF4444] mx-auto mb-2" strokeWidth={1.75} />
                  <h4 className="font-bold text-[14px] text-[#414749]">Venda Perdida</h4>
                  <p className="text-[11.5px] text-[#6B7A7D] mt-0.5">Não fechou tratamento</p>
                </button>
              </div>
            </div>
          ) : step === 'select-briefing' ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[14px] font-semibold text-[#414749]">Selecione o Briefing</h3>
                {!defaultOutcome && (
                  <button onClick={handleBack} className="text-[12.5px] text-[#1AB4D7] hover:text-[#0D8FAD] font-medium">Voltar</button>
                )}
              </div>

              {selectedOutcome && (
                <div className={`p-3 rounded-[14px] border-l-[3px] mb-3 ${
                  selectedOutcome === 'won' ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#FEE2E2] border-[#EF4444]'
                }`}>
                  <p className={`text-[12.5px] ${selectedOutcome === 'won' ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                    Resultado: <span className="font-semibold">{selectedOutcome === 'won' ? 'Venda Realizada' : 'Venda Perdida'}</span>
                  </p>
                </div>
              )}

              {briefings.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="w-12 h-12 text-[#6B7A7D] mx-auto mb-3" strokeWidth={1.5} />
                  <p className="text-[13.5px] text-[#6B7A7D]">Nenhum briefing encontrado</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {briefings.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => handleSelectBriefing(b)}
                      className={`w-full p-3.5 text-left rounded-[14px] border-[1.5px] transition-colors ${
                        selectedBriefing?.id === b.id
                          ? 'border-[#1AB4D7] bg-[#E0F7FB]'
                          : 'border-[#E0F7FB] hover:border-[#1AB4D7] hover:bg-[#F0F8FA]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <FileText className="w-4 h-4 text-[#1AB4D7]" strokeWidth={1.75} />
                          <div>
                            <p className="font-semibold text-[#414749] text-[13.5px]">{b.patient_name || 'Briefing sem nome'}</p>
                            <p className="text-[11.5px] font-mono text-[#6B7A7D] flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3" strokeWidth={2} />{formatDate(b.created_at)}
                            </p>
                          </div>
                        </div>
                        {selectedBriefing?.id === b.id && <CheckCircle2 className="w-4 h-4 text-[#1AB4D7]" strokeWidth={2} />}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : step === 'select-recording' ? (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-[14px] font-semibold text-[#414749]">Selecione a Gravação</h3>
                <button onClick={handleBack} className="text-[12.5px] text-[#1AB4D7] hover:text-[#0D8FAD] font-medium">Voltar</button>
              </div>

              <div className="flex gap-2 mb-3">
                {selectedOutcome && (
                  <div className={`px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold ${
                    selectedOutcome === 'won' ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#FEE2E2] text-[#DC2626]'
                  }`}>
                    {selectedOutcome === 'won' ? 'VENDA REALIZADA' : 'VENDA PERDIDA'}
                  </div>
                )}
                {selectedBriefing && (
                  <div className="px-2.5 py-1 rounded-full text-[11px] font-mono font-semibold bg-[#E0F7FB] text-[#0D8FAD]">
                    {selectedBriefing.patient_name?.toUpperCase()}
                  </div>
                )}
              </div>

              {recordings.length === 0 ? (
                <div className="text-center py-8">
                  <Mic className="w-12 h-12 text-[#6B7A7D] mx-auto mb-3" strokeWidth={1.5} />
                  <p className="text-[13.5px] text-[#6B7A7D]">Nenhuma gravação encontrada</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {recordings.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => handleSelectRecording(r)}
                      disabled={!r.transcription_text}
                      className={`w-full p-3.5 text-left rounded-[14px] border-[1.5px] transition-colors ${
                        !r.transcription_text
                          ? 'opacity-50 cursor-not-allowed border-[#E0F7FB]'
                          : selectedRecording?.id === r.id
                          ? 'border-[#1AB4D7] bg-[#E0F7FB]'
                          : 'border-[#E0F7FB] hover:border-[#1AB4D7] hover:bg-[#F0F8FA]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Mic className={`w-4 h-4 ${r.transcription_text ? 'text-[#22C55E]' : 'text-[#6B7A7D]'}`} strokeWidth={1.75} />
                          <div>
                            <p className="font-semibold text-[#414749] text-[13.5px]">{r.name || 'Gravação sem título'}</p>
                            <p className="text-[11.5px] font-mono text-[#6B7A7D] flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3" strokeWidth={2} />
                              {formatDate(r.created_at)}
                              {!r.transcription_text && <span className="text-[#F59E0B] ml-2">(Sem transcrição)</span>}
                            </p>
                          </div>
                        </div>
                        {selectedRecording?.id === r.id && <CheckCircle2 className="w-4 h-4 text-[#1AB4D7]" strokeWidth={2} />}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : step === 'analyzing' ? (
            <div className="flex flex-col items-center justify-center py-10">
              <div className="w-16 h-16 bg-[#E0F7FB] rounded-[14px] flex items-center justify-center mb-4">
                <Loader2 className="w-8 h-8 text-[#1AB4D7] animate-spin" strokeWidth={1.75} />
              </div>
              <p className="text-[16px] font-bold text-[#414749]">Estudando a Call...</p>
              <p className="text-[13px] text-[#6B7A7D] mt-1.5 text-center">Analisando em profundidade.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10">
              <div className="w-14 h-14 bg-[#DCFCE7] rounded-[14px] flex items-center justify-center mb-4">
                <CheckCircle2 className="w-7 h-7 text-[#22C55E]" strokeWidth={1.75} />
              </div>
              <p className="text-[16px] font-bold text-[#414749]">Estudo Concluído!</p>
              <p className="text-[13px] text-[#6B7A7D] mt-1.5">Os resultados estão prontos.</p>
            </div>
          )}
        </div>

        <div className="p-5 border-t border-[#F0F8FA] flex justify-end gap-3 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors font-semibold text-[13px]"
          >
            {step === 'complete' ? 'Fechar' : 'Cancelar'}
          </button>
          {step === 'select-recording' && selectedRecording && (
            <button
              onClick={handleStartAnalysis}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1AB4D7] hover:bg-[#0D8FAD] text-white rounded-[14px] transition-colors font-semibold text-[13px]"
            >
              <BookOpen className="w-4 h-4" strokeWidth={2} />
              Estudar Call
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default CallStudyModal;
