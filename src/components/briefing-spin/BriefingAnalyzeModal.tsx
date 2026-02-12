// Modal para selecionar um áudio e gerar análise de performance com aderência ao briefing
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
  const [selectedOutcome, setSelectedOutcome] = useState<'won' | 'lost' | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState('');
  const [error, setError] = useState('');

  // Carregar gravações com transcrição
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
        console.error('Erro ao carregar gravações:', err);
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

      // Extrair dados do briefing para análise de aderência
      const briefingData = {
        perfilComportamental: briefing.perfilComportamental,
        palavrasGatilho: briefing.resumoExecutivo?.palavrasGatilho || [],
        objetivosConsulta: briefing.resumoExecutivo?.objetivoConsulta || [],
        errosObjecoes: briefing.resumoExecutivo?.errosObjecoes || [],
      };

      setAnalysisProgress('Analisando transcrição com IA...');

      // Gerar análise de performance com dados do briefing
      const result = await analyzePerformance({
        patientName: briefing.pacienteNome,
        outcome: outcomeText,
        transcript: selectedRecording.transcription_text!,
        doctorName: profile?.full_name || 'Dr(a).',
        briefingData,
      });

      setAnalysisProgress('Salvando análise...');

      // Salvar no dashboard
      await savePerformanceAnalysis(
        user.id,
        selectedRecording.id,
        briefing.pacienteNome,
        outcomeText,
        result
      );

      // Salvar no histórico com tag "from_briefing"
      const analysisType = outcomeText === 'Venda Realizada'
        ? 'performance_venda_realizada'
        : 'performance_venda_perdida';

      await saveAnalysis({
        userId: user.id,
        recordingId: selectedRecording.id,
        patientName: briefing.pacienteNome,
        analysisType: analysisType as any,
        analysisData: {
          ...result,
          fromBriefing: true, // Tag para identificar que veio do briefing
          briefingPatientName: briefing.pacienteNome,
          briefingProfile: briefing.perfilComportamental,
        },
      });

      setStep('complete');

      // Notificar componente pai
      onAnalysisComplete(result, outcomeText);

    } catch (err: any) {
      console.error('Erro na análise:', err);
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
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 dark:border-gray-700 bg-gradient-to-r from-primary-50 to-primary-100 dark:from-primary-900/20 dark:to-primary-800/20">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Analisar Consulta
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Paciente: <strong>{briefing.pacienteNome}</strong> | Perfil: <strong>{briefing.perfilComportamental}</strong>
              </p>
            </div>
            <button
              onClick={onClose}
              disabled={step === 'analyzing'}
              className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[60vh]">
          {/* Step 1: Selecionar Áudio */}
          {step === 'select-audio' && (
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-primary-100 dark:bg-primary-900/30 rounded-lg flex items-center justify-center">
                  <FileAudio className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    Selecione uma Gravação
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Escolha o áudio da consulta para análise
                  </p>
                </div>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 text-primary-600 animate-spin" />
                </div>
              ) : recordings.length === 0 ? (
                <div className="text-center py-12 bg-gray-50 dark:bg-gray-900/50 rounded-xl">
                  <Mic className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                  <p className="text-gray-600 dark:text-gray-400 font-medium">
                    Nenhuma gravação com transcrição encontrada
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">
                    Grave e transcreva uma consulta primeiro
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {recordings.map((recording) => (
                    <button
                      key={recording.id}
                      onClick={() => handleSelectRecording(recording)}
                      className="w-full p-4 bg-gray-50 dark:bg-gray-900/50 hover:bg-primary-50 dark:hover:bg-primary-900/20 border-2 border-transparent hover:border-primary-300 dark:hover:border-primary-600 rounded-xl text-left transition-all group"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center flex-shrink-0">
                          <Mic className="w-6 h-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-gray-900 dark:text-white truncate group-hover:text-primary-700 dark:group-hover:text-primary-300">
                            {recording.name}
                          </h4>
                          <div className="flex items-center gap-4 mt-1 text-sm text-gray-500 dark:text-gray-400">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {formatDuration(recording.duration_seconds)}
                            </span>
                            <span>{formatDate(recording.created_at)}</span>
                          </div>
                        </div>
                        <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 2: Selecionar Outcome */}
          {step === 'select-outcome' && selectedRecording && (
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                  <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900 dark:text-white">
                    Qual foi o resultado?
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Gravação: {selectedRecording.name}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={() => handleSelectOutcome('won')}
                  className="p-6 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 hover:from-green-100 hover:to-emerald-100 dark:hover:from-green-900/30 dark:hover:to-emerald-900/30 border-2 border-green-200 dark:border-green-700 hover:border-green-400 dark:hover:border-green-500 rounded-xl text-center transition-all group"
                >
                  <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg group-hover:scale-110 transition-transform">
                    <TrendingUp className="w-8 h-8 text-white" />
                  </div>
                  <h4 className="font-bold text-green-800 dark:text-green-200 text-lg">
                    Venda Realizada
                  </h4>
                  <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                    Paciente fechou o protocolo
                  </p>
                </button>

                <button
                  onClick={() => handleSelectOutcome('lost')}
                  className="p-6 bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-900/20 dark:to-rose-900/20 hover:from-red-100 hover:to-rose-100 dark:hover:from-red-900/30 dark:hover:to-rose-900/30 border-2 border-red-200 dark:border-red-700 hover:border-red-400 dark:hover:border-red-500 rounded-xl text-center transition-all group"
                >
                  <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg group-hover:scale-110 transition-transform">
                    <TrendingDown className="w-8 h-8 text-white" />
                  </div>
                  <h4 className="font-bold text-red-800 dark:text-red-200 text-lg">
                    Venda Perdida
                  </h4>
                  <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                    Paciente não fechou
                  </p>
                </button>
              </div>

              <button
                onClick={() => {
                  setSelectedRecording(null);
                  setStep('select-audio');
                }}
                className="mt-6 text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                Voltar e escolher outro áudio
              </button>
            </div>
          )}

          {/* Step 3: Analisando */}
          {step === 'analyzing' && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl">
                <Loader2 className="w-10 h-10 text-white animate-spin" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Gerando Análise com IA
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                {analysisProgress}
              </p>
              <div className="max-w-xs mx-auto">
                <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-primary-500 to-primary-600 animate-pulse" style={{ width: '70%' }}></div>
                </div>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-500 mt-4">
                Isso pode levar alguns segundos...
              </p>
            </div>
          )}

          {/* Step 4: Completo */}
          {step === 'complete' && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl">
                <CheckCircle className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Análise Concluída!
              </h3>
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                A análise foi gerada e salva com sucesso.
              </p>
              <button
                onClick={onClose}
                className="px-6 py-3 bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white rounded-xl font-medium transition-all shadow-lg hover:shadow-xl"
              >
                Ver Resultado
              </button>
            </div>
          )}

          {/* Step 5: Erro */}
          {step === 'error' && (
            <div className="text-center py-12">
              <div className="w-20 h-20 bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl">
                <AlertCircle className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                Erro na Análise
              </h3>
              <p className="text-red-600 dark:text-red-400 mb-6">
                {error}
              </p>
              <button
                onClick={() => {
                  setStep('select-outcome');
                  setError('');
                }}
                className="px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-xl font-medium transition-all"
              >
                Tentar Novamente
              </button>
            </div>
          )}
        </div>

        {/* Footer Info */}
        {step === 'select-audio' && recordings.length > 0 && (
          <div className="px-6 py-4 bg-primary-50 dark:bg-primary-900/20 border-t border-primary-100 dark:border-primary-800">
            <p className="text-sm text-primary-700 dark:text-primary-300 text-center">
              A análise incluirá o <strong>Relatório de Aderência</strong> baseado no plano do Briefing SPIN
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
