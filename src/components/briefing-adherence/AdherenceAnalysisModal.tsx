import { useState, useEffect } from 'react';
import { X, Target, FileText, Mic, ChevronRight, Loader2, AlertCircle, CheckCircle2, Calendar } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getSavedAnalyses, type SavedAnalysis } from '../../lib/saved-analyses-service';
import { getCompletedRecordings, type Recording } from '../../lib/recordings-service';
import { analyzeBriefingAdherence } from '../../lib/briefing-adherence-service';
import type { BriefingAdherenceAnalysis } from '../../lib/briefing-adherence-types';

interface AdherenceAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAnalysisComplete: (analysis: BriefingAdherenceAnalysis) => void;
  preselectedBriefingId?: string;
  preselectedRecordingId?: string;
  patientId?: string;
  patientName?: string;
}

type Step = 'select-briefing' | 'select-recording' | 'analyzing' | 'complete';

export function AdherenceAnalysisModal({
  isOpen, onClose, onAnalysisComplete, preselectedBriefingId, preselectedRecordingId, patientId, patientName,
}: AdherenceAnalysisModalProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<Step>('select-briefing');
  const [briefings, setBriefings] = useState<SavedAnalysis[]>([]);
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [_allRecordings, setAllRecordings] = useState<Recording[]>([]);
  const [selectedBriefing, setSelectedBriefing] = useState<SavedAnalysis | null>(null);
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (isOpen && user) loadData(); }, [isOpen, user]);

  useEffect(() => {
    if (preselectedBriefingId && briefings.length > 0) {
      const briefing = briefings.find((b) => b.id === preselectedBriefingId);
      if (briefing) { setSelectedBriefing(briefing); setStep('select-recording'); }
    }
  }, [preselectedBriefingId, briefings]);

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
      setAllRecordings(recordingsData);
    } catch (err: any) {
      setError('Erro ao carregar dados. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectBriefing = (b: SavedAnalysis) => { setSelectedBriefing(b); setStep('select-recording'); };
  const handleSelectRecording = (r: Recording) => setSelectedRecording(r);

  const handleStartAnalysis = async () => {
    if (!selectedBriefing || !selectedRecording || !user) return;
    setStep('analyzing');
    setError(null);
    try {
      const analysis = await analyzeBriefingAdherence({
        briefingData: selectedBriefing.analysis_data,
        transcription: selectedRecording.transcription_text || '',
        patientName: patientName || selectedBriefing.patient_name || 'Paciente',
        briefingId: selectedBriefing.id,
        recordingId: selectedRecording.id,
      });
      setStep('complete');
      onAnalysisComplete(analysis);
    } catch (err: any) {
      setError('Erro ao analisar aderência. Tente novamente.');
      setStep('select-recording');
    }
  };

  const handleBack = () => {
    if (step === 'select-recording') { setStep('select-briefing'); setSelectedBriefing(null); }
  };

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  if (!isOpen) return null;

  const stepBadge = (active: boolean, done: boolean) => {
    if (active) return 'bg-[#EDE9FE] text-[#7C3AED]';
    if (done) return 'bg-[#DCFCE7] text-[#16A34A]';
    return 'bg-[#F0FDF4] text-[#6B7A7D]';
  };

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b border-[#F0FDF4] flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#EDE9FE] rounded-[4px] flex items-center justify-center">
                <Target className="w-5 h-5 text-[#8B5CF6]" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-[18px] font-bold text-[#414749]">Análise de Aderência</h2>
                <p className="text-[12.5px] text-[#6B7A7D]">
                  {patientName ? `Paciente: ${patientName}` : 'Compare o briefing com a consulta real'}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors">
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex items-center gap-2 mt-4">
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-mono font-semibold ${stepBadge(step === 'select-briefing', !!selectedBriefing && step !== 'select-briefing')}`}>
              <span>1</span><span>BRIEFING</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#6B7A7D]" />
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-mono font-semibold ${stepBadge(step === 'select-recording', !!selectedRecording)}`}>
              <span>2</span><span>GRAVAÇÃO</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-[#6B7A7D]" />
            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-mono font-semibold ${stepBadge(step === 'analyzing' || step === 'complete', false)}`}>
              <span>3</span><span>ANÁLISE</span>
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
              <Loader2 className="w-8 h-8 text-[#8B5CF6] animate-spin mb-3" strokeWidth={1.75} />
              <p className="text-[13.5px] text-[#6B7A7D]">Carregando...</p>
            </div>
          ) : step === 'select-briefing' ? (
            <div>
              <h3 className="text-[14px] font-semibold text-[#414749] mb-3">Selecione o Briefing SPIN</h3>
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
                          ? 'border-[#8B5CF6] bg-[#EDE9FE]'
                          : 'border-[#DCFCE7] hover:border-[#8B5CF6] hover:bg-[#F0FDF4]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <FileText className="w-4 h-4 text-[#8B5CF6]" strokeWidth={1.75} />
                          <div>
                            <p className="font-semibold text-[#414749] text-[13.5px]">{b.patient_name || 'Briefing sem nome'}</p>
                            <p className="text-[11.5px] font-mono text-[#6B7A7D] flex items-center gap-1 mt-0.5">
                              <Calendar className="w-3 h-3" strokeWidth={2} />
                              {formatDate(b.created_at)}
                            </p>
                          </div>
                        </div>
                        {selectedBriefing?.id === b.id && <CheckCircle2 className="w-4 h-4 text-[#8B5CF6]" strokeWidth={2} />}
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
                <button onClick={handleBack} className="text-[12.5px] text-[#8B5CF6] hover:text-[#7C3AED] font-medium">Voltar</button>
              </div>

              {selectedBriefing && (
                <div className="p-3 bg-[#EDE9FE] border-l-[3px] border-[#8B5CF6] rounded-[14px] mb-3">
                  <p className="text-[12.5px] text-[#7C3AED]">
                    Briefing selecionado: <span className="font-semibold">{selectedBriefing.patient_name}</span>
                  </p>
                </div>
              )}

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
                          ? 'opacity-50 cursor-not-allowed border-[#DCFCE7]'
                          : selectedRecording?.id === r.id
                          ? 'border-[#8B5CF6] bg-[#EDE9FE]'
                          : 'border-[#DCFCE7] hover:border-[#8B5CF6] hover:bg-[#F0FDF4]'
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
                        {selectedRecording?.id === r.id && <CheckCircle2 className="w-4 h-4 text-[#8B5CF6]" strokeWidth={2} />}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : step === 'analyzing' ? (
            <div className="flex flex-col items-center justify-center py-10">
              <div className="w-16 h-16 bg-[#EDE9FE] rounded-[14px] flex items-center justify-center mb-4">
                <Loader2 className="w-8 h-8 text-[#8B5CF6] animate-spin" strokeWidth={1.75} />
              </div>
              <p className="text-[16px] font-bold text-[#414749]">Analisando Aderência...</p>
              <p className="text-[13px] text-[#6B7A7D] mt-1.5 text-center">
                Comparando o briefing com a consulta real.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10">
              <div className="w-14 h-14 bg-[#DCFCE7] rounded-[14px] flex items-center justify-center mb-4">
                <CheckCircle2 className="w-7 h-7 text-[#22C55E]" strokeWidth={1.75} />
              </div>
              <p className="text-[16px] font-bold text-[#414749]">Análise Concluída!</p>
              <p className="text-[13px] text-[#6B7A7D] mt-1.5">Os resultados estão prontos.</p>
            </div>
          )}
        </div>

        <div className="p-5 border-t border-[#F0FDF4] flex justify-end gap-3 flex-shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors font-semibold text-[13px]"
          >
            {step === 'complete' ? 'Fechar' : 'Cancelar'}
          </button>
          {step === 'select-recording' && selectedRecording && (
            <button
              onClick={handleStartAnalysis}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[14px] transition-colors font-semibold text-[13px]"
            >
              <Target className="w-4 h-4" strokeWidth={2} />
              Analisar Aderência
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdherenceAnalysisModal;
