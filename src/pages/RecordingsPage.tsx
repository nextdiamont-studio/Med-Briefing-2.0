import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import {
  Mic,
  Plus,
  Play,
  Download,
  FileText,
  Loader2,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  Eye,
  Trash2,
  RefreshCw,
  Upload
} from 'lucide-react';
import type { Recording } from '../lib/types';
import { getTranscriptionDownloadUrl, deleteRecording } from '../lib/storage-service';
import { RecordingModal } from '../components/RecordingModal';
import { RecordingRecoveryBanner } from '../components/RecordingRecoveryBanner';
import { UploadRecordingModal } from '../components/UploadRecordingModal';
import { TranscriptionModal } from '../components/TranscriptionModal';
import { transcribeAudioAuto, type TranscriptionProgress } from '../lib/transcription-service';
import { getRecordingSegments } from '../lib/recordings-service';
import { isResumable, pickPrincipals, planFinalize, resolveServerFinalize } from '../lib/recording-lifecycle';
import { consolidateRecording } from '../lib/recording-consolidation';
import { AnalysisTypeModal, type AnalysisTypeOption } from '../components/analysis/AnalysisTypeModal';
import { SecretaryTypeModal, type SecretaryTypeOption } from '../components/analysis/SecretaryTypeModal';
import { OutcomeModal, type OutcomeType } from '../components/analysis/OutcomeModal';
import { analyzePerformance } from '../lib/performance-analysis-service';
import { PerformanceLostSaleViewer } from '../components/performance-analysis/PerformanceLostSaleViewer';
import { generateBriefingSpin } from '../lib/briefing-spin-service';
import { BriefingSpinViewer } from '../components/briefing-spin/BriefingSpinViewer';
import { generateSecretaryReport } from '../lib/secretary-report-service';
import { generateSecretaryClosing } from '../lib/secretary-closing-service';
import { SecretaryReportViewer } from '../components/secretary-report/SecretaryReportViewer';
import { SecretaryClosingViewer } from '../components/secretary-report/SecretaryClosingViewer';
import type { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';
import type { BriefingSpin } from '../lib/types';
import type { SecretaryReport } from '../lib/secretary-report-types';
import type { SecretaryClosingReport } from '../lib/secretary-closing-types';
import AudioPlayer from '../components/AudioPlayer';
import { savePerformanceAnalysis } from '../lib/dashboard-service';
import { saveAnalysis, type AnalysisType } from '../lib/saved-analyses-service';

export default function RecordingsPage() {
  const { user, profile, effectiveUserId, isImpersonating } = useAuth();
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [filteredRecordings, setFilteredRecordings] = useState<Recording[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showRecordModal, setShowRecordModal] = useState(false);
  // Modo retomar: gravação principal à qual o novo trecho será vinculado
  const [resumeTarget, setResumeTarget] = useState<{ parentId: string; name: string } | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [playingAudio, setPlayingAudio] = useState<string | null>(null);
  const [transcribingId, setTranscribingId] = useState<string | null>(null);
  const [transcriptionProgress, setTranscriptionProgress] = useState<TranscriptionProgress | null>(null);
  const [viewingTranscription, setViewingTranscription] = useState<Recording | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Recording | null>(null);
  const [showAnalysisTypeModal, setShowAnalysisTypeModal] = useState(false);
  const [showOutcomeModal, setShowOutcomeModal] = useState(false);
  const [currentRecordingForAnalysis, setCurrentRecordingForAnalysis] = useState<Recording | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStep, setAnalysisStep] = useState<string>('');
  const [performanceAnalysisResult, setPerformanceAnalysisResult] = useState<PerformanceLostSaleAnalysis | null>(null);
  const [performanceAnalysisOutcome, setPerformanceAnalysisOutcome] = useState<'Venda Realizada' | 'Venda Perdida' | null>(null);
  const [performanceAnalysisPatientName, setPerformanceAnalysisPatientName] = useState<string>('');
  const [performanceAnalysisRecordingId, setPerformanceAnalysisRecordingId] = useState<string | null>(null);
  const [briefingAnalysisResult, setBriefingAnalysisResult] = useState<BriefingSpin | null>(null);
  const [briefingAnalysisRecordingId, setBriefingAnalysisRecordingId] = useState<string | null>(null);
  const [secretaryReportResult, setSecretaryReportResult] = useState<SecretaryReport | null>(null);
  const [secretaryReportRecordingId, setSecretaryReportRecordingId] = useState<string | null>(null);
  const [showSecretaryTypeModal, setShowSecretaryTypeModal] = useState(false);
  const [secretaryClosingResult, setSecretaryClosingResult] = useState<SecretaryClosingReport | null>(null);
  const [secretaryClosingRecordingId, setSecretaryClosingRecordingId] = useState<string | null>(null);

  useEffect(() => {
    if (effectiveUserId) {
      loadRecordings();
    }
  }, [effectiveUserId]);

  useEffect(() => {
    if (searchTerm) {
      const filtered = recordings.filter((r) =>
        r.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.transcription_text?.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredRecordings(filtered);
    } else {
      setFilteredRecordings(recordings);
    }
  }, [searchTerm, recordings]);

  const loadRecordings = async () => {
    try {
      const { data, error } = await supabase
        .from('recordings')
        .select('*')
        .eq('user_id', effectiveUserId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      // Esconde os TRECHOS retomados da lista (aparecem só na gravação principal).
      // Filtro no cliente para degradar se a coluna ainda não existir (undefined → mostra).
      const onlyPrincipals = pickPrincipals((data || []) as Recording[]);
      setRecordings(onlyPrincipals);
      setFilteredRecordings(onlyPrincipals);
    } catch (error) {
      console.error('Erro ao carregar gravações:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadTranscription = (recording: Recording) => {
    if (!recording.transcription_url) return;

    const url = getTranscriptionDownloadUrl(recording.transcription_url);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${recording.name}-transcricao.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadAudio = async (recording: Recording) => {
    try {
      const response = await fetch(recording.audio_url);
      if (!response.ok) throw new Error('Falha ao baixar arquivo de áudio');
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const ext = recording.audio_file_path.split('.').pop() || 'webm';
      link.download = `${recording.name}.${ext}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error: any) {
      console.error('Erro ao baixar áudio:', error);
      alert(`Erro ao baixar áudio: ${error.message}`);
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number | null) => {
    if (!bytes) return '--';
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  };

  const handleTranscribe = async (recordingId: string) => {
    setTranscribingId(recordingId);
    setTranscriptionProgress(null);

    try {
      // Atualizar status para processing e limpar erro anterior (caso seja retry)
      await supabase
        .from('recordings')
        .update({
          status: 'processing',
          error_message: null
        })
        .eq('id', recordingId);

      // Iniciar transcrição com callback de progresso
      // Usa backend Python se disponível, senão fallback para Gemini
      await transcribeAudioAuto(recordingId, (progress) => {
        setTranscriptionProgress(progress);
      });

      // Recarregar gravações para mostrar novo status
      await loadRecordings();

      alert('✅ Transcrição concluída com sucesso!');
    } catch (error: any) {
      console.error('Erro ao transcrever:', error);
      alert(`❌ Erro ao transcrever: ${error.message}`);
      await loadRecordings(); // Recarregar para mostrar status de erro
    } finally {
      setTranscribingId(null);
      setTranscriptionProgress(null);
    }
  };

  // RETOMAR: continua a consulta como um novo TRECHO vinculado à gravação
  // principal. Se o trecho atual ainda não foi consolidado (interrompido),
  // finaliza-o primeiro para não perder o áudio já gravado. A junção dos
  // trechos acontece na transcrição (por texto).
  const handleResume = async (recording: Recording) => {
    const parentId = recording.parent_recording_id || recording.id;

    // Consolida o trecho atual ANTES de abrir o gravador — de forma robusta
    // (servidor + fallback local), para não PERDER a primeira faixa. Verifica
    // o resultado: se não conseguiu salvar, confirma com o usuário antes de seguir.
    if (recording.session_id && !['saved', 'completed'].includes(recording.status) && effectiveUserId) {
      setTranscribingId(recording.id); // reaproveita o spinner do card
      let consolidated = { ok: false, error: 'sem áudio' } as { ok: boolean; error?: string };
      try {
        consolidated = await consolidateRecording({
          recordingId: recording.id,
          userId: effectiveUserId,
          sessionId: recording.session_id,
          name: recording.name,
          durationSeconds: recording.duration_seconds,
        });
      } catch (e: any) {
        console.warn('[RecordingsPage] erro ao consolidar trecho atual:', e);
        consolidated = { ok: false, error: e?.message };
      } finally {
        setTranscribingId(null);
        await loadRecordings();
      }

      if (!consolidated.ok) {
        const proceed = window.confirm(
          `Não foi possível salvar o trecho atual (${consolidated.error ?? 'sem áudio'}).\n\n` +
          'Se continuar, este trecho pode ser perdido. Deseja gravar o próximo trecho mesmo assim?'
        );
        if (!proceed) return;
      }
    }

    setResumeTarget({ parentId, name: recording.name });
    setShowRecordModal(true);
  };

  // FINALIZAR: encerra de vez uma gravação ainda não consolidada (em andamento/
  // interrompida) — consolida os chunks via finalize-recording e marca 'saved',
  // tirando-a do estado "retomável". É a saída do loop de retomar.
  const handleFinalize = async (recording: Recording) => {
    setTranscribingId(recording.id); // reaproveita o spinner do card
    try {
      const plan = planFinalize(recording);

      // Já tem áudio próprio: o status só ficou "preso" → corrige direto (sem 404).
      if (plan === 'fix-status') {
        await supabase.from('recordings').update({ status: 'saved' } as never).eq('id', recording.id);
        await loadRecordings();
        return;
      }

      if (plan === 'no-session') {
        alert('Esta gravação não pode ser finalizada automaticamente (sem sessão).');
        return;
      }

      // plan === 'try-server': sem áudio próprio mas com sessão → consolida de
      // forma robusta (servidor + fallback local), sem criar duplicata.
      const result = effectiveUserId
        ? await consolidateRecording({
            recordingId: recording.id,
            userId: effectiveUserId,
            sessionId: recording.session_id!,
            name: recording.name,
            durationSeconds: recording.duration_seconds,
          })
        : { ok: false };

      const segments = result.ok ? [] : await getRecordingSegments(recording.id);
      const outcome = resolveServerFinalize({
        ok: result.ok,
        principalId: recording.id,
        segments,
      });

      if (outcome === 'finalized') {
        await loadRecordings();
        return;
      }
      if (outcome === 'promote-principal') {
        // Há trechos retomados com áudio → promove a principal (a transcrição junta).
        await supabase.from('recordings').update({ status: 'saved' } as never).eq('id', recording.id);
        await loadRecordings();
        return;
      }
      // outcome === 'no-audio'
      alert(
        'Não há áudio no servidor para finalizar esta gravação ' +
        '(os trechos podem estar só neste dispositivo). ' +
        'Use "Recuperar" no aviso amarelo, ou exclua a gravação.'
      );
      await loadRecordings();
    } catch (e: any) {
      console.error('[RecordingsPage] Erro ao finalizar gravação:', e);
      alert(`Erro ao finalizar: ${e?.message ?? 'erro desconhecido'}`);
    } finally {
      setTranscribingId(null);
    }
  };

  const handleAnalyzeClick = (recording: Recording) => {
    setCurrentRecordingForAnalysis(recording);
    setViewingTranscription(null); // Close transcription modal
    setShowAnalysisTypeModal(true);
  };

  const handleAnalysisTypeSelect = (type: AnalysisTypeOption) => {
    setShowAnalysisTypeModal(false);

    if (type === 'briefing') {
      // Briefing: Process directly
      handleProcessAnalysis('briefing', null, null);
    } else if (type === 'performance') {
      // Performance: Show outcome modal first
      setShowOutcomeModal(true);
    } else if (type === 'secretary') {
      // Secretary: Show secretary type modal first
      setShowSecretaryTypeModal(true);
    }
  };

  const handleSecretaryTypeSelect = (secretaryType: SecretaryTypeOption) => {
    setShowSecretaryTypeModal(false);
    handleProcessAnalysis('secretary', null, secretaryType);
  };

  const handleOutcomeSelect = (outcome: OutcomeType, ticketValue: string) => {
    setShowOutcomeModal(false);
    handleProcessAnalysis('performance', outcome, null, ticketValue);
  };

  const handleProcessAnalysis = async (type: AnalysisTypeOption, outcome: OutcomeType | null, secretaryType: SecretaryTypeOption | null, ticketValue?: string) => {
    if (!currentRecordingForAnalysis || !currentRecordingForAnalysis.transcription_text || !user) {
      alert('❌ Erro: Transcrição não disponível para análise');
      setCurrentRecordingForAnalysis(null);
      return;
    }

    setIsAnalyzing(true);
    setAnalysisStep('Analisando consulta com IA...');

    try {
      if (type === 'briefing') {
        // Briefing SPIN Analysis
        console.log('🔄 Iniciando análise Briefing SPIN...');

        const result = await generateBriefingSpin({
          patientName: currentRecordingForAnalysis.name || 'Paciente',
          patientConcern: currentRecordingForAnalysis.transcription_text,
          additionalInfo: `Gravação de ${new Date(currentRecordingForAnalysis.created_at).toLocaleDateString('pt-BR')}`,
          doctorSpecialty: profile?.specialty ?? null,
        });

        // Auto-save Briefing SPIN analysis
        setAnalysisStep('Salvando análise...');
        console.log('💾 Salvando análise Briefing SPIN automaticamente...');
        await saveAnalysis({
          userId: user.id,
          recordingId: currentRecordingForAnalysis.id,
          patientName: currentRecordingForAnalysis.name || 'Paciente',
          analysisType: 'briefing_spin',
          analysisData: result,
        });

        setBriefingAnalysisResult(result);
        setBriefingAnalysisRecordingId(currentRecordingForAnalysis.id);
        setAnalysisStep('Análise concluída e salva!');
        console.log('✅ Análise Briefing SPIN concluída e salva');

      } else if (type === 'performance' && outcome) {
        // Performance Analysis
        const outcomeText = outcome === 'won' ? 'Venda Realizada' : 'Venda Perdida';
        console.log(`🔄 Iniciando análise Performance: ${outcomeText}...`);

        const patientName = currentRecordingForAnalysis.name || 'Paciente';
        const doctorName = profile?.full_name || 'Dr(a).';
        const result = await analyzePerformance({
          patientName,
          outcome: outcomeText,
          transcript: currentRecordingForAnalysis.transcription_text,
          ticketValue: ticketValue || undefined,
          doctorName,
          doctorSpecialty: profile?.specialty ?? null,
        });

        // Auto-save Performance analysis
        setAnalysisStep('Salvando análise...');
        console.log(`💾 Salvando análise Performance (${outcomeText}) automaticamente...`);

        // Save to dashboard (for metrics)
        await savePerformanceAnalysis(
          user.id,
          currentRecordingForAnalysis.id,
          patientName,
          outcomeText,
          result,
          ticketValue || null
        );

        // Save to saved analyses (for viewing)
        const analysisType: AnalysisType =
          outcomeText === 'Venda Realizada'
            ? 'performance_venda_realizada'
            : 'performance_venda_perdida';

        await saveAnalysis({
          userId: user.id,
          recordingId: currentRecordingForAnalysis.id,
          patientName,
          analysisType,
          analysisData: result,
        });

        setPerformanceAnalysisResult(result);
        setPerformanceAnalysisOutcome(outcomeText);
        setPerformanceAnalysisPatientName(patientName);
        setPerformanceAnalysisRecordingId(currentRecordingForAnalysis.id);
        setAnalysisStep('Análise concluída e salva!');
        console.log(`✅ Análise Performance (${outcomeText}) concluída e salva`);

      } else if (type === 'secretary' && secretaryType === 'report') {
        // Secretary Report Analysis - Relatório Secretária
        console.log('🔄 Iniciando geração do Relatório para Secretária...');

        const patientName = currentRecordingForAnalysis.name || 'Paciente';
        const result = await generateSecretaryReport({
          patientName,
          transcript: currentRecordingForAnalysis.transcription_text,
        });

        // Auto-save: Salvar análise automaticamente
        setAnalysisStep('Salvando análise...');
        console.log('💾 Salvando Relatório Secretária automaticamente...');
        await saveAnalysis({
          userId: user.id,
          recordingId: currentRecordingForAnalysis.id,
          patientName,
          analysisType: 'secretary_report',
          analysisData: result,
        });
        console.log('✅ Relatório Secretária salvo automaticamente');

        setSecretaryReportResult(result);
        setSecretaryReportRecordingId(currentRecordingForAnalysis.id);
        setAnalysisStep('Análise concluída e salva!');
        console.log('✅ Relatório para Secretária gerado');

      } else if (type === 'secretary' && secretaryType === 'closing') {
        // Secretary Closing Analysis - Fechamento Secretária (Etapas 11-15)
        console.log('🔄 Iniciando geração do Fechamento Secretária (Etapas 11-15)...');

        const patientName = currentRecordingForAnalysis.name || 'Paciente';
        const result = await generateSecretaryClosing({
          patientName,
          transcript: currentRecordingForAnalysis.transcription_text,
        });

        // Auto-save: Salvar análise automaticamente
        setAnalysisStep('Salvando análise...');
        console.log('💾 Salvando Fechamento Secretária automaticamente...');
        await saveAnalysis({
          userId: user.id,
          recordingId: currentRecordingForAnalysis.id,
          patientName,
          analysisType: 'secretary_closing',
          analysisData: result,
        });
        console.log('✅ Fechamento Secretária salvo automaticamente');

        setSecretaryClosingResult(result);
        setSecretaryClosingRecordingId(currentRecordingForAnalysis.id);
        setAnalysisStep('Análise concluída e salva!');
        console.log('✅ Fechamento Secretária gerado');
      }

    } catch (error: any) {
      console.error('❌ Erro na análise:', error);
      alert(`❌ Erro ao processar análise: ${error.message || 'Erro desconhecido'}`);
    } finally {
      setIsAnalyzing(false);
      setAnalysisStep('');
      setCurrentRecordingForAnalysis(null);
    }
  };

  const handleDelete = async (recording: Recording) => {
    setDeletingId(recording.id);

    try {
      console.log('[RecordingsPage] Deleting recording:', recording.id);

      // 1. Deletar arquivos do Storage
      await deleteRecording(
        recording.audio_file_path,
        recording.transcription_url ? recording.audio_file_path.replace('.webm', '.txt') : undefined
      );

      console.log('[RecordingsPage] Files deleted from storage');

      // 2. Deletar registro do banco
      const { error: dbError } = await supabase
        .from('recordings')
        .delete()
        .eq('id', recording.id);

      if (dbError) throw dbError;

      console.log('[RecordingsPage] Recording deleted from database');

      // 3. Fechar modal de confirmação
      setConfirmDelete(null);

      // 4. Recarregar lista
      await loadRecordings();

      alert('✅ Gravação excluída com sucesso!');
    } catch (error: any) {
      console.error('[RecordingsPage] Error deleting recording:', error);
      alert(`❌ Erro ao excluir gravação: ${error.message}`);
    } finally {
      setDeletingId(null);
    }
  };

  const getStatusBadge = (status: Recording['status']) => {
    switch (status) {
      case 'recording':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-full text-xs font-medium">
            <Mic className="w-3 h-3 animate-pulse" />
            Gravando…
          </div>
        );
      case 'uploading':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-full text-xs font-medium">
            <Upload className="w-3 h-3 animate-pulse" />
            Enviando…
          </div>
        );
      case 'finalizing':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-full text-xs font-medium">
            <Loader2 className="w-3 h-3 animate-spin" />
            Finalizando…
          </div>
        );
      case 'interrupted':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-full text-xs font-medium">
            <XCircle className="w-3 h-3" />
            Interrompida
          </div>
        );
      case 'saved':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[#F0FDF4] text-[#6B7A7D] rounded-full text-xs font-medium">
            <CheckCircle2 className="w-3 h-3" />
            Salvo
          </div>
        );
      case 'processing':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-full text-xs font-medium">
            <Loader2 className="w-3 h-3 animate-spin" />
            Transcrevendo
          </div>
        );
      case 'completed':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 rounded-full text-xs font-medium">
            <CheckCircle2 className="w-3 h-3" />
            Transcrito
          </div>
        );
      case 'failed':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-full text-xs font-medium">
            <XCircle className="w-3 h-3" />
            Falhou
          </div>
        );
      default:
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 rounded-full text-xs font-medium">
            <Clock className="w-3 h-3" />
            {status}
          </div>
        );
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#22C55E]"></div>
      </div>
    );
  }

  // Relatório gerado: substitui a listagem (mantém a sidebar à vista, igual /analises)
  if (performanceAnalysisResult && performanceAnalysisOutcome) {
    return (
      <PerformanceLostSaleViewer
        analysis={performanceAnalysisResult}
        patientName={performanceAnalysisPatientName}
        outcome={performanceAnalysisOutcome}
        recordingId={performanceAnalysisRecordingId}
        autoSaved={true}
        onClose={() => {
          setPerformanceAnalysisResult(null);
          setPerformanceAnalysisOutcome(null);
          setPerformanceAnalysisPatientName('');
          setPerformanceAnalysisRecordingId(null);
        }}
      />
    );
  }

  if (briefingAnalysisResult) {
    return (
      <div>
        <button
          onClick={() => {
            setBriefingAnalysisResult(null);
            setBriefingAnalysisRecordingId(null);
          }}
          className="mb-4 px-4 py-2 text-[#414749] hover:bg-[#DCFCE7] rounded-lg transition-colors flex items-center gap-2"
        >
          ← Voltar
        </button>
        <BriefingSpinViewer
          briefing={briefingAnalysisResult}
          recordingId={briefingAnalysisRecordingId}
          autoSaved={true}
          onClose={() => {
            setBriefingAnalysisResult(null);
            setBriefingAnalysisRecordingId(null);
          }}
        />
      </div>
    );
  }

  if (secretaryReportResult) {
    return (
      <div>
        <button
          onClick={() => {
            setSecretaryReportResult(null);
            setSecretaryReportRecordingId(null);
          }}
          className="mb-4 px-4 py-2 text-[#414749] hover:bg-[#DCFCE7] rounded-lg transition-colors flex items-center gap-2"
        >
          ← Voltar
        </button>
        <SecretaryReportViewer
          report={secretaryReportResult}
          recordingId={secretaryReportRecordingId}
          autoSaved={false}
          viewOnly={false}
          onClose={() => {
            setSecretaryReportResult(null);
            setSecretaryReportRecordingId(null);
          }}
        />
      </div>
    );
  }

  if (secretaryClosingResult) {
    return (
      <div>
        <button
          onClick={() => {
            setSecretaryClosingResult(null);
            setSecretaryClosingRecordingId(null);
          }}
          className="mb-4 px-4 py-2 text-[#414749] hover:bg-[#DCFCE7] rounded-lg transition-colors flex items-center gap-2"
        >
          ← Voltar
        </button>
        <SecretaryClosingViewer
          report={secretaryClosingResult}
          recordingId={secretaryClosingRecordingId}
          autoSaved={true}
          onClose={() => {
            setSecretaryClosingResult(null);
            setSecretaryClosingRecordingId(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#414749]">Gravações</h1>
          <p className="text-[#6B7A7D] mt-1">
            Gerencie suas gravações e transcrições de consultas
          </p>
        </div>
        {!isImpersonating && (
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowUploadModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-all font-medium shadow-lg shadow-blue-600/30"
            >
              <Upload className="w-5 h-5" />
              Subir Gravação
            </button>
            <button
              onClick={() => setShowRecordModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-lg transition-all font-medium shadow-lg "
            >
              <Plus className="w-5 h-5" />
              Nova Gravação
            </button>
          </div>
        )}
      </div>

      {/* Banner de recuperação — gravações interrompidas (reflash/crash do PWA) */}
      {!isImpersonating && (
        <RecordingRecoveryBanner
          userId={user?.id}
          onRecovered={loadRecordings}
          onResume={(recordingId, patientName) => {
            loadRecordings();
            setResumeTarget({ parentId: recordingId, name: patientName || 'Gravação' });
            setShowRecordModal(true);
          }}
        />
      )}

      {/* Search Bar — sem wrapper extra (padronizado com outras páginas) */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" strokeWidth={1.75} />
        <input
          type="text"
          placeholder="Buscar por nome ou texto da transcrição..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]"
        />
      </div>

      {/* Recordings Grid */}
      {filteredRecordings.length === 0 ? (
        <div className="stat-card p-12 text-center rounded-xl">
          <div className="w-20 h-20 bg-[#DCFCE7] rounded-full flex items-center justify-center mx-auto mb-4">
            <Mic className="w-10 h-10 text-[#6B7A7D]" />
          </div>
          <h2 className="text-xl font-semibold text-[#414749] mb-2">
            {searchTerm ? 'Nenhuma gravação encontrada' : 'Nenhuma gravação ainda'}
          </h2>
          <p className="text-[#6B7A7D] mb-6">
            {searchTerm
              ? 'Tente buscar com outros termos'
              : 'Crie sua primeira gravação para começar a transcrever consultas'}
          </p>
          {!searchTerm && (
            <button
              onClick={() => setShowRecordModal(true)}
              className="px-6 py-3 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-lg transition-colors font-medium"
            >
              Criar Primeira Gravação
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRecordings.map((recording) => (
            <div
              key={recording.id}
              className="record-card group"
            >
              {/* Card Header */}
              <div className="relative p-6 pb-4 bg-gradient-to-br from-[#F0FDF4] to-white dark:from-transparent dark:to-transparent">
                {/* Status Badge */}
                <div className="absolute top-4 right-4">
                  {getStatusBadge(recording.status)}
                </div>

                {/* Delete Button - Below Status Badge */}
                {!isImpersonating && (
                  <button
                    onClick={() => setConfirmDelete(recording)}
                    className="absolute top-14 right-4 p-2 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg transition-all opacity-0 group-hover:opacity-100 shadow-sm hover:shadow-md"
                    title="Excluir gravação"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}

                {/* Icon */}
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#22C55E] to-[#16A34A] flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Mic className="w-8 h-8 text-white" />
                </div>
              </div>

              {/* Card Body */}
              <div className="p-6 pt-4">
                {/* Name */}
                <h3 className="text-lg font-bold text-[#414749] mb-3 truncate">
                  {recording.name}
                </h3>

                {/* Info */}
                <div className="space-y-2 text-sm text-[#6B7A7D] mb-4">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#6B7A7D]" />
                    <span>
                      Duração: {formatDuration(recording.duration_seconds)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#6B7A7D]" />
                    <span>
                      Tamanho: {formatFileSize(recording.file_size_bytes)}
                    </span>
                  </div>

                  <div className="text-xs text-[#6B7A7D]">
                    {new Date(recording.created_at).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>

                {/* Error Message */}
                {recording.status === 'failed' && recording.error_message && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-xs text-red-600">{recording.error_message}</p>
                  </div>
                )}

                {/* Retry Button for Failed Transcriptions */}
                {!isImpersonating && recording.status === 'failed' && (
                  <button
                    onClick={() => handleTranscribe(recording.id)}
                    disabled={transcribingId === recording.id}
                    className="w-full mb-4 flex items-center justify-center gap-2 px-3 py-2.5 bg-amber-500 text-white hover:bg-amber-600 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 shadow-lg shadow-amber-500/30"
                    title="Tentar transcrever novamente com IA"
                  >
                    {transcribingId === recording.id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {transcriptionProgress ? transcriptionProgress.message : 'Iniciando...'}
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4" />
                        Tentar Novamente
                      </>
                    )}
                  </button>
                )}

                {/* Transcription Preview */}
                {recording.transcription_text && (
                  <div className="mb-4 p-3 bg-[#F0FDF4] dark:bg-white/5 rounded-lg">
                    <p className="text-xs text-[#414749] line-clamp-3">
                      {recording.transcription_text}
                    </p>
                  </div>
                )}

                {/* Actions */}
                <div className="pt-4 border-t border-neutral-100 dark:border-white/10 flex flex-col gap-2">
                  <div className="flex gap-2">
                    {/* Play Audio */}
                    <button
                      onClick={() => setPlayingAudio(recording.id)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#DCFCE7] text-[#22C55E] hover:bg-[#DCFCE7] rounded-lg text-sm font-medium transition-colors"
                      title="Ouvir gravação"
                    >
                      <Play className="w-4 h-4" />
                      Ouvir
                    </button>

                    {/* Download Audio */}
                    <button
                      onClick={() => handleDownloadAudio(recording)}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#F0FDF4] text-[#6B7A7D] hover:bg-[#DCFCE7] dark:hover:bg-neutral-600 rounded-lg text-sm font-medium transition-colors"
                      title="Baixar áudio"
                    >
                      <Download className="w-4 h-4" />
                      Baixar
                    </button>

                    {/* View Transcription - Only show when completed */}
                    {recording.status === 'completed' && recording.transcription_text && (
                      <button
                        onClick={() => setViewingTranscription(recording)}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/30 rounded-lg text-sm font-medium transition-colors"
                        title="Acessar transcrição"
                      >
                        <Eye className="w-4 h-4" />
                        Ver
                      </button>
                    )}
                  </div>

                  {/* Retomar / Finalizar — SÓ para gravações ainda NÃO consolidadas
                      no banco (em andamento / interrompidas). 'saved'/'completed'
                      não mostram estes botões. */}
                  {!isImpersonating && isResumable(recording.status) && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleResume(recording)}
                        disabled={transcribingId === recording.id}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-purple-600 text-white hover:bg-purple-700 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 shadow-lg shadow-purple-600/30"
                        title="Continuar gravando esta consulta (novo trecho)"
                      >
                        <Mic className="w-4 h-4" />
                        Retomar
                      </button>
                      <button
                        onClick={() => handleFinalize(recording)}
                        disabled={transcribingId === recording.id}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#22C55E] text-white hover:bg-[#16A34A] rounded-lg text-sm font-medium transition-colors disabled:opacity-50 shadow-lg shadow-[#22C55E]/30"
                        title="Encerrar e salvar esta gravação"
                      >
                        {transcribingId === recording.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        Finalizar
                      </button>
                    </div>
                  )}

                  {/* Transcribe Button - Only show for saved recordings */}
                  {!isImpersonating && recording.status === 'saved' && (
                    <button
                      onClick={() => handleTranscribe(recording.id)}
                      disabled={transcribingId === recording.id}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 shadow-lg shadow-blue-600/30"
                      title="Transcrever áudio com IA"
                    >
                      {transcribingId === recording.id ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {transcriptionProgress ? transcriptionProgress.message : 'Iniciando...'}
                        </>
                      ) : (
                        <>
                          <FileText className="w-4 h-4" />
                          Transcrever com IA
                        </>
                      )}
                    </button>
                  )}

                  {/* Access Transcription Button - Show when completed */}
                  {recording.status === 'completed' && recording.transcription_text && (
                    <button
                      onClick={() => setViewingTranscription(recording)}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-lg text-sm font-medium transition-all shadow-lg shadow-green-600/30"
                      title="Acessar transcrição completa"
                    >
                      <FileText className="w-4 h-4" />
                      Acessar Transcrição
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Recording Modal */}
      {showRecordModal && (
        <RecordingModal
          initialName={resumeTarget?.name}
          parentRecordingId={resumeTarget?.parentId ?? null}
          onClose={() => {
            setShowRecordModal(false);
            setResumeTarget(null);
          }}
          onSuccess={() => {
            setShowRecordModal(false);
            setResumeTarget(null);
            loadRecordings();
          }}
        />
      )}

      {/* Upload Recording Modal */}
      {showUploadModal && (
        <UploadRecordingModal
          onClose={() => setShowUploadModal(false)}
          onSuccess={() => {
            setShowUploadModal(false);
            loadRecordings();
          }}
        />
      )}

      {/* Audio Player Modal - WaveSurfer com controle total */}
      {playingAudio && (() => {
        const rec = recordings.find((r) => r.id === playingAudio);
        if (!rec) return null;
        return (
          <AudioPlayer
            audioUrl={rec.audio_url!}
            consultationDate={rec.created_at}
            duration={rec.duration_seconds ?? undefined}
            onClose={() => setPlayingAudio(null)}
          />
        );
      })()}

      {/* Transcription Modal */}
      {viewingTranscription && (
        <TranscriptionModal
          recording={viewingTranscription}
          onClose={() => setViewingTranscription(null)}
          onAnalyze={isImpersonating ? undefined : () => handleAnalyzeClick(viewingTranscription)}
        />
      )}

      {/* Analysis Type Modal */}
      {showAnalysisTypeModal && (
        <AnalysisTypeModal
          isOpen={showAnalysisTypeModal}
          onClose={() => {
            setShowAnalysisTypeModal(false);
            setCurrentRecordingForAnalysis(null);
          }}
          onSelect={handleAnalysisTypeSelect}
        />
      )}

      {/* Outcome Modal */}
      {showOutcomeModal && (
        <OutcomeModal
          isOpen={showOutcomeModal}
          onClose={() => {
            setShowOutcomeModal(false);
            setCurrentRecordingForAnalysis(null);
          }}
          onSelect={handleOutcomeSelect}
        />
      )}

      {/* Secretary Type Modal */}
      {showSecretaryTypeModal && (
        <SecretaryTypeModal
          isOpen={showSecretaryTypeModal}
          onClose={() => {
            setShowSecretaryTypeModal(false);
            setCurrentRecordingForAnalysis(null);
          }}
          onSelect={handleSecretaryTypeSelect}
        />
      )}

      {/* Loading Modal - During Analysis */}
      {isAnalyzing && (
        <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-[24px] shadow-xl max-w-md w-full p-8 text-center">
            <Loader2 className="w-16 h-16 text-[#22C55E] animate-spin mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-[#414749] mb-2">
              Processando Análise...
            </h2>
            <p className="text-[#6B7A7D] mb-4">
              A IA está analisando a consulta. Isso pode levar alguns momentos.
            </p>
            {analysisStep && (
              <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-sm text-blue-700 font-medium flex items-center justify-center gap-2">
                  {analysisStep.includes('salva') ? (
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  ) : (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  {analysisStep}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-[24px] shadow-xl max-w-md w-full p-6">
            {/* Header */}
            <div className="flex items-center gap-4 mb-4">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                <Trash2 className="w-6 h-6 text-red-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-[#414749]">
                  Excluir Gravação?
                </h2>
                <p className="text-sm text-[#6B7A7D]">
                  Esta ação não pode ser desfeita
                </p>
              </div>
            </div>

            {/* Content */}
            <div className="mb-6">
              <div className="bg-[#F0FDF4] rounded-lg p-4 border border-[#DCFCE7]">
                <p className="font-semibold text-[#414749] mb-1">
                  {confirmDelete.name}
                </p>
                <div className="text-sm text-[#6B7A7D] space-y-1">
                  <p>Duração: {formatDuration(confirmDelete.duration_seconds)}</p>
                  <p>Criado em: {new Date(confirmDelete.created_at).toLocaleDateString('pt-BR')}</p>
                  {confirmDelete.transcription_text && (
                    <p className="text-amber-600 font-medium mt-2">
                      ⚠️ A transcrição também será excluída
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="text-sm text-red-800">
                  <strong>⚠️ Atenção:</strong> O áudio, transcrição e todos os dados relacionados serão permanentemente excluídos.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                disabled={deletingId === confirmDelete.id}
                className="flex-1 px-4 py-2.5 border-2 border-[#DCFCE7] text-[#414749] rounded-lg hover:bg-[#F0FDF4] transition-colors font-medium disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                disabled={deletingId === confirmDelete.id}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium shadow-lg shadow-red-600/30 disabled:opacity-50"
              >
                {deletingId === confirmDelete.id ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  <>
                    <Trash2 className="w-5 h-5" />
                    Excluir Permanentemente
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

