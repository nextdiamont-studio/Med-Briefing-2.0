// Modal para selecionar áudio e gerar análise — Pabau

import { useState, useEffect } from 'react';
import { X, Mic, FileAudio, Clock, Loader2, CheckCircle, AlertCircle, TrendingUp, TrendingDown } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { analyzePerformance } from '../../lib/performance-analysis-service';
import { savePerformanceAnalysis } from '../../lib/dashboard-service';
import { saveAnalysis } from '../../lib/saved-analyses-service';
import type { Recording, BriefingSpin } from '../../lib/types';
import type { PerformanceLostSaleAnalysis } from '../performance-analysis/types';

interface BriefingAnalyzeModalProps {
  briefing: BriefingSpin;
  onClose: () => void;
  onAnalysisComplete: (analysis: PerformanceLostSaleAnalysis, outcome: 'Venda Realizada' | 'Venda Perdida') => void;
}

type Step = 'select-audio' | 'select-outcome' | 'analyzing' | 'complete' | 'error';

export function BriefingAnalyzeModal({ briefing, onClose, onAnalysisComplete }: BriefingAnalyzeModalProps) {
  const { user, profile } = useAuth();
  const [step, setStep] = useState<Step>('select-audio');
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);
  const [_selectedOutcome, setSelectedOutcome] = useState<'won' | 'lost' | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadRecordings() {
      if (!user) return;
      try {
        const { data, error } = await supabase
          .from('recordings')
          .select('*')
          .eq('user_id', user.id)
          .eq('status', 'completed')
          .not('transcription_text', 'is', null)
          .order('created_at', { ascending: false });
        if (error) throw error;
        setRecordings(data || []);
      } catch (err) {
        setError('Erro ao carregar gravações');
      } finally {
        setIsLoading(false);
      }
    }
    loadRecordings();
  }, [user]);

  const handleSelectRecording = (recording: Recording) => {
    setSelectedRecording(recording);
    setStep('select-outcome');
  };

  const handleSelectOutcome = (outcome: 'won' | 'lost') => {
    setSelectedOutcome(outcome);
    handleStartAnalysis(outcome);
  };

  const handleStartAnalysis = async (outcome: 'won' | 'lost') => {
    if (!selectedRecording || !user) return;
    setStep('analyzing');
    setError('');

    try {
      const outcomeText = outcome === 'won' ? 'Venda Realizada' : 'Venda Perdida';
      setAnalysisProgress('Preparando dados do briefing...');

      const briefingData = {
        perfilComportamental: briefing.perfilComportamental,
        palavrasGatilho: briefing.resumoExecutivo?.palavrasGatilho || [],
        objetivosConsulta: briefing.resumoExecutivo?.objetivoConsulta || [],
        errosObjecoes: briefing.resumoExecutivo?.errosObjecoes || [],
      };

      setAnalysisProgress('Analisando transcrição com IA...');

      const result = await analyzePerformance({
        patientName: briefing.pacienteNome,
        outcome: outcomeText,
        transcript: selectedRecording.transcription_text!,
        doctorName: profile?.full_name || 'Dr(a).',
        doctorSpecialty: profile?.specialty ?? null,
        briefingData,
      });

      setAnalysisProgress('Salvando análise...');

      await savePerformanceAnalysis(user.id, selectedRecording.id, briefing.pacienteNome, outcomeText, result);

      const analysisType = outcomeText === 'Venda Realizada' ? 'performance_venda_realizada' : 'performance_venda_perdida';

      await saveAnalysis({
        userId: user.id,
        recordingId: selectedRecording.id,
        patientName: briefing.pacienteNome,
        analysisType: analysisType as any,
        analysisData: {
          ...result,
          fromBriefing: true,
          briefingPatientName: briefing.pacienteNome,
          briefingProfile: briefing.perfilComportamental,
        },
      });

      setStep('complete');
      onAnalysisComplete(result, outcomeText);
    } catch (err: any) {
      setError(err.message || 'Erro ao gerar análise');
      setStep('error');
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('pt-BR', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b border-[#F0F8FA] bg-[#F0F8FA] flex-shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-bold text-[#414749]">Analisar Consulta</h2>
              <p className="text-[12.5px] text-[#6B7A7D] mt-0.5">
                Paciente: <strong className="text-[#414749]">{briefing.pacienteNome}</strong> · Perfil: <strong className="text-[#414749]">{briefing.perfilComportamental}</strong>
              </p>
            </div>
            <button
              onClick={onClose}
              disabled={step === 'analyzing'}
              className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-white rounded-[14px] transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {step === 'select-audio' && (
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-[#E0F7FB] rounded-[4px] flex items-center justify-center">
                  <FileAudio className="w-5 h-5 text-[#1AB4D7]" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-semibold text-[#414749] text-[14.5px]">Selecione uma Gravação</h3>
                  <p className="text-[12.5px] text-[#6B7A7D]">Escolha o áudio para análise</p>
                </div>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-7 h-7 text-[#1AB4D7] animate-spin" strokeWidth={1.75} />
                </div>
              ) : recordings.length === 0 ? (
                <div className="text-center py-10 bg-[#F0F8FA] rounded-[14px]">
                  <Mic className="w-10 h-10 text-[#6B7A7D] mx-auto mb-3" strokeWidth={1.5} />
                  <p className="text-[#414749] font-semibold text-[14px]">Nenhuma gravação encontrada</p>
                  <p className="text-[12.5px] text-[#6B7A7D] mt-1">Grave e transcreva uma consulta primeiro</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {recordings.map((recording) => (
                    <button
                      key={recording.id}
                      onClick={() => handleSelectRecording(recording)}
                      className="w-full p-3.5 bg-white hover:bg-[#E0F7FB] border-[1.5px] border-[#E0F7FB] hover:border-[#1AB4D7] rounded-[14px] text-left transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#E0F7FB] rounded-[4px] flex items-center justify-center flex-shrink-0">
                          <Mic className="w-5 h-5 text-[#1AB4D7]" strokeWidth={1.75} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-semibold text-[#414749] text-[13.5px] truncate">{recording.name}</h4>
                          <div className="flex items-center gap-3 mt-0.5 text-[11.5px] font-mono text-[#6B7A7D]">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" strokeWidth={2} />
                              <span className="tabular-nums">{formatDuration(recording.duration_seconds)}</span>
                            </span>
                            <span>{formatDate(recording.created_at)}</span>
                          </div>
                        </div>
                        <CheckCircle className="w-4 h-4 text-[#22C55E] flex-shrink-0" strokeWidth={2} />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 'select-outcome' && selectedRecording && (
            <div>
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 bg-[#E0F7FB] rounded-[4px] flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-[#1AB4D7]" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-semibold text-[#414749] text-[14.5px]">Qual foi o resultado?</h3>
                  <p className="text-[12.5px] text-[#6B7A7D]">{selectedRecording.name}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  onClick={() => handleSelectOutcome('won')}
                  className="p-5 bg-white hover:bg-[#DCFCE7] border-[1.5px] border-[#E0F7FB] hover:border-[#22C55E] rounded-[14px] text-center transition-colors"
                >
                  <div className="w-12 h-12 bg-[#DCFCE7] rounded-[14px] flex items-center justify-center mx-auto mb-3">
                    <TrendingUp className="w-6 h-6 text-[#22C55E]" strokeWidth={1.75} />
                  </div>
                  <h4 className="font-bold text-[#414749] text-[15px]">Venda Realizada</h4>
                  <p className="text-[12px] text-[#6B7A7D] mt-1">Paciente fechou</p>
                </button>

                <button
                  onClick={() => handleSelectOutcome('lost')}
                  className="p-5 bg-white hover:bg-[#FEE2E2] border-[1.5px] border-[#E0F7FB] hover:border-[#EF4444] rounded-[14px] text-center transition-colors"
                >
                  <div className="w-12 h-12 bg-[#FEE2E2] rounded-[14px] flex items-center justify-center mx-auto mb-3">
                    <TrendingDown className="w-6 h-6 text-[#EF4444]" strokeWidth={1.75} />
                  </div>
                  <h4 className="font-bold text-[#414749] text-[15px]">Venda Perdida</h4>
                  <p className="text-[12px] text-[#6B7A7D] mt-1">Paciente não fechou</p>
                </button>
              </div>

              <button
                onClick={() => { setSelectedRecording(null); setStep('select-audio'); }}
                className="mt-5 text-[12.5px] text-[#6B7A7D] hover:text-[#414749] font-medium"
              >
                ← Voltar e escolher outro áudio
              </button>
            </div>
          )}

          {step === 'analyzing' && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-[#E0F7FB] rounded-[14px] flex items-center justify-center mx-auto mb-5">
                <Loader2 className="w-8 h-8 text-[#1AB4D7] animate-spin" strokeWidth={1.75} />
              </div>
              <h3 className="text-[18px] font-bold text-[#414749] mb-1.5">Gerando Análise com IA</h3>
              <p className="text-[13.5px] text-[#6B7A7D] mb-4">{analysisProgress}</p>
              <div className="max-w-xs mx-auto h-1.5 bg-[#E0F7FB] rounded-full overflow-hidden">
                <div className="h-full bg-[#1AB4D7] animate-pulse" style={{ width: '70%' }}></div>
              </div>
              <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-3">
                Isso pode levar alguns segundos
              </p>
            </div>
          )}

          {step === 'complete' && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-[#DCFCE7] rounded-[14px] flex items-center justify-center mx-auto mb-5">
                <CheckCircle className="w-8 h-8 text-[#22C55E]" strokeWidth={1.75} />
              </div>
              <h3 className="text-[18px] font-bold text-[#414749] mb-1.5">Análise Concluída</h3>
              <p className="text-[13.5px] text-[#6B7A7D] mb-5">A análise foi gerada e salva com sucesso.</p>
              <button
                onClick={onClose}
                className="px-5 py-2.5 bg-[#1AB4D7] hover:bg-[#0D8FAD] text-white rounded-[14px] font-semibold text-[13.5px] transition-colors"
              >
                Ver Resultado
              </button>
            </div>
          )}

          {step === 'error' && (
            <div className="text-center py-12">
              <div className="w-16 h-16 bg-[#FEE2E2] rounded-[14px] flex items-center justify-center mx-auto mb-5">
                <AlertCircle className="w-8 h-8 text-[#EF4444]" strokeWidth={1.75} />
              </div>
              <h3 className="text-[18px] font-bold text-[#414749] mb-1.5">Erro na Análise</h3>
              <p className="text-[13.5px] text-[#DC2626] mb-5">{error}</p>
              <button
                onClick={() => { setStep('select-outcome'); setError(''); }}
                className="px-5 py-2.5 bg-[#6B7A7D] hover:bg-[#414749] text-white rounded-[14px] font-semibold text-[13.5px] transition-colors"
              >
                Tentar Novamente
              </button>
            </div>
          )}
        </div>

        {step === 'select-audio' && recordings.length > 0 && (
          <div className="px-6 py-3.5 bg-[#E0F7FB] border-t border-[#E0F7FB] flex-shrink-0">
            <p className="text-[12.5px] text-[#0D8FAD] text-center">
              A análise incluirá o <strong className="font-semibold">Relatório de Aderência</strong> baseado no Briefing SPIN
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
