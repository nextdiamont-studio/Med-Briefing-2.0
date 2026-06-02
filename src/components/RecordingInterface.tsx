/**
 * RecordingInterface.tsx
 * Interface profissional de gravacao com suporte a iOS/Safari
 * e MULTI-TRANSFERENCIA (local + Supabase)
 *
 * Funcionalidades:
 * - Gravacao de audio WAV de alta qualidade (modo async)
 * - Transcricao ao vivo usando Speech Recognition (modo live)
 * - Biblioteca de gravacoes salvas com sincronizacao
 * - Status de sincronizacao em tempo real
 * - Retry automatico para falhas
 *
 * NOVA ARQUITETURA (minimal-ui):
 * - Usa useSimpleRecorder com MediaRecorder nativo
 * - Depende de display: "minimal-ui" no manifest.json
 * - iOS trata como aba do Safari, permitindo audio em background
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useAnalysisManager, SyncStatus } from '../hooks/useAnalysisManager';
import { useSimpleRecorder, isIOS, isSafari, isRunningAsPWA } from '../hooks/useSimpleRecorder';
import {
  MicrophoneIcon,
  TrashIcon,
  BrainIcon,
  FileTextIcon,
  LoaderIcon,
} from './icons';
import {
  Zap,
  AlertTriangle,
  Download,
  Copy,
  Check,
  Cloud,
  CloudOff,
  RefreshCw,
  Loader2,
  CheckCircle2,
  WifiOff,
} from 'lucide-react';

// Declaracao global para Speech Recognition API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

// Converte Blob para Base64
const blobToBase64 = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(blob);
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = reject;
  });

// Formata segundos para MM:SS
const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`;

// Componente de status de sincronizacao
const SyncStatusBadge: React.FC<{ status: SyncStatus; error?: string; onRetry?: () => void }> = ({
  status,
  error,
  onRetry,
}) => {
  const statusConfig = {
    local: {
      icon: <WifiOff className="w-3 h-3" />,
      text: 'Local',
      className: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    },
    syncing: {
      icon: <Loader2 className="w-3 h-3 animate-spin" />,
      text: 'Sincronizando',
      className: 'bg-blue-100 text-blue-700 border-blue-200',
    },
    synced: {
      icon: <CheckCircle2 className="w-3 h-3" />,
      text: 'Na nuvem',
      className: 'bg-green-100 text-green-700 border-green-200',
    },
    error: {
      icon: <CloudOff className="w-3 h-3" />,
      text: 'Erro',
      className: 'bg-red-100 text-red-700 border-red-200',
    },
  };

  const config = statusConfig[status];

  return (
    <div className="flex items-center gap-1">
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full border ${config.className}`}
        title={error || config.text}
      >
        {config.icon}
        {config.text}
      </span>
      {status === 'error' && onRetry && (
        <button
          onClick={onRetry}
          className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
          title="Tentar novamente"
        >
          <RefreshCw className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};

const RecordingInterface: React.FC = () => {
  const {
    state,
    saveRecording,
    deleteRecording,
    startAnalysisFromRecording,
    transcribeRecording,
    retrySyncRecording,
    getSyncStats,
  } = useAnalysisManager();
  const { savedRecordings } = state;

  // Estados de fluxo
  const [flow, setFlow] = useState<'async' | 'live'>('async');
  const [patientName, setPatientName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [transcribingIds, setTranscribingIds] = useState<number[]>([]);
  const [expandedTranscriptId, setExpandedTranscriptId] = useState<number | null>(null);
  const [copySuccessId, setCopySuccessId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Detecta dispositivo Apple
  const isAppleDevice = isIOS() || isSafari();
  const isPWA = isRunningAsPWA();

  // Estatisticas de sincronizacao
  const syncStats = getSyncStats();

  // Hook de gravacao simplificado
  const {
    startRecording: startSimpleRecording,
    stopRecording: stopSimpleRecording,
    discardRecording: discardSimpleRecording,
    isRecording: isSimpleRecording,
    recordingTime: simpleTime,
    error: simpleError,
  } = useSimpleRecorder();

  // Estados para transcricao ao vivo
  const [isLiveRecording, setIsLiveRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const recognitionRef = useRef<any | null>(null);

  // Estados para gravacao finalizada
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [finalDuration, setFinalDuration] = useState(0);
  // Ref espelha recordedUrl para o cleanup de desmontagem revogar a URL atual
  // (o useEffect com deps [] capturaria o valor inicial null, vazando a URL).
  const recordedUrlRef = useRef<string | null>(null);

  // Sincroniza erros do hook de gravacao
  useEffect(() => {
    if (simpleError) setError(simpleError);
  }, [simpleError]);

  // Sincroniza erros do manager
  useEffect(() => {
    if (state.error) setError(state.error);
  }, [state.error]);

  // ====================================================
  // TRANSCRICAO AO VIVO (Speech Recognition)
  // ====================================================

  const handleToggleLiveRecording = useCallback(() => {
    if (isLiveRecording) {
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Navegador sem suporte a Speech API. Use Chrome ou Safari.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setIsLiveRecording(true);
      setLiveTranscript('');
      setError(null);
    };

    recognition.onend = () => {
      setIsLiveRecording(false);
      recognitionRef.current = null;
    };

    recognition.onerror = (e: any) => {
      console.error('[RecordingInterface] Speech error:', e);
      setError(`Erro Speech API: ${e.error}`);
      setIsLiveRecording(false);
    };

    recognition.onresult = (e: any) => {
      let transcript = '';
      for (let i = 0; i < e.results.length; i++) {
        transcript += e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          transcript += '. ';
        }
      }
      setLiveTranscript(transcript);
    };

    recognition.start();
    recognitionRef.current = recognition;
  }, [isLiveRecording]);

  const handleSaveLiveTranscript = () => {
    if (patientName.trim() && liveTranscript.trim()) {
      saveRecording({
        patientName,
        transcript: liveTranscript.trim(),
      });
      setPatientName('');
      setLiveTranscript('');
    }
  };

  // ====================================================
  // GRAVACAO DE AUDIO (AudioWorklet)
  // ====================================================

  const handleStartAsyncRecording = async () => {
    setError(null);
    await startSimpleRecording();
  };

  const handleStopAsyncRecording = async () => {
    const res = await stopSimpleRecording();
    if (res) {
      setRecordedBlob(res.blob);
      setRecordedUrl(URL.createObjectURL(res.blob));
      setFinalDuration(res.duration);
    }
  };

  const handleDiscardAsyncRecording = useCallback(() => {
    discardSimpleRecording();
    setRecordedBlob(null);
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
    setFinalDuration(0);
    setPatientName('');
    setError(null);
  }, [recordedUrl, discardSimpleRecording]);

  const handleSaveAsyncRecording = async () => {
    if (!recordedBlob || !patientName.trim()) return;

    setIsSaving(true);
    try {
      const base64 = await blobToBase64(recordedBlob);
      // Usa o tipo real do blob — a conversão para WAV pode ter falhado e
      // retornado o WebM original; hardcodar 'audio/wav' quebraria a transcrição.
      const blobMimeType = recordedBlob.type || 'audio/webm';
      saveRecording({
        patientName,
        audioBase64: base64,
        mimeType: blobMimeType,
        duration: finalDuration,
      });
      handleDiscardAsyncRecording();
    } catch (e) {
      setError('Falha ao salvar gravacao.');
    } finally {
      setIsSaving(false);
    }
  };

  // ====================================================
  // TRANSCRICAO E ANALISE
  // ====================================================

  const handleTranscribe = async (id: number) => {
    setTranscribingIds((p) => [...p, id]);
    await transcribeRecording(id);
    setTranscribingIds((p) => p.filter((tid) => tid !== id));
  };

  const handleCopyTranscript = (t: string, id: number) => {
    navigator.clipboard.writeText(t);
    setCopySuccessId(id);
    setTimeout(() => setCopySuccessId(null), 2000);
  };

  const handleDownloadTranscript = (text: string, name: string) => {
    const element = document.createElement('a');
    const file = new Blob([text], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `${name.replace(/\s+/g, '_')}_transcript.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  // Mantém o ref sincronizado com a URL atual
  useEffect(() => {
    recordedUrlRef.current = recordedUrl;
  }, [recordedUrl]);

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      if (recognitionRef.current) recognitionRef.current.stop();
      if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
    };
  }, []);

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#414749]">Gravacao Profissional</h1>
          <p className="text-[#6B7A7D]">
            Capture audio de alta qualidade ou transcreva em tempo real.
          </p>
        </div>

        {/* Status de Sincronizacao Global */}
        {syncStats.total > 0 && (
          <div className="flex items-center gap-3 text-sm flex-wrap">
            {syncStats.syncing > 0 && (
              <span className="flex items-center gap-1 text-blue-600">
                <Loader2 className="w-4 h-4 animate-spin" />
                {syncStats.syncing} sincronizando
              </span>
            )}
            {syncStats.pending > 0 && (
              <span className="flex items-center gap-1 text-yellow-600">
                <WifiOff className="w-4 h-4" />
                {syncStats.pending} local
              </span>
            )}
            {syncStats.error > 0 && (
              <span className="flex items-center gap-1 text-red-600">
                <CloudOff className="w-4 h-4" />
                {syncStats.error} erro
              </span>
            )}
            {syncStats.synced > 0 && syncStats.pending === 0 && syncStats.error === 0 && syncStats.syncing === 0 && (
              <span className="flex items-center gap-1 text-green-600">
                <Cloud className="w-4 h-4" />
                {syncStats.synced} na nuvem
              </span>
            )}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Painel de Controle de Gravacao */}
        <div className="bg-white rounded-2xl shadow-lg p-8 flex flex-col items-center text-center space-y-6">
          {/* Tabs */}
          <div className="bg-[#DCFCE7] p-1 rounded-xl inline-flex w-full max-w-sm mb-4">
            <button
              onClick={() => setFlow('async')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
                flow === 'async'
                  ? 'bg-white shadow-sm text-[#414749]'
                  : 'text-[#6B7A7D] hover:text-[#414749]'
              }`}
            >
              Audio (WAV)
            </button>
            <button
              onClick={() => setFlow('live')}
              className={`flex-1 py-2 text-sm font-semibold rounded-lg transition-all ${
                flow === 'live'
                  ? 'bg-white shadow-sm text-[#414749]'
                  : 'text-[#6B7A7D] hover:text-[#414749]'
              }`}
            >
              Ao Vivo (Texto)
            </button>
          </div>

          {/* Campo de Nome do Paciente */}
          <div className="w-full max-w-sm text-left">
            <label className="block text-xs font-bold text-[#6B7A7D] uppercase tracking-wider mb-2 ml-1">
              Paciente
            </label>
            <input
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              className="w-full bg-white border border-[#DCFCE7] rounded-xl px-4 py-3 text-[#414749] focus:ring-2 focus:ring-[#22C55E] outline-none shadow-sm"
              placeholder="Nome completo..."
            />
          </div>

          {/* Indicador de gravacao ativa */}
          {isSimpleRecording && flow === 'async' && (
            <div className="w-full max-w-sm bg-green-50 border border-green-300 text-green-800 p-3 rounded-lg flex items-center gap-3">
              <Zap className="w-5 h-5 flex-shrink-0" />
              <div className="text-left">
                <p className="font-semibold text-sm">Gravacao Ativa</p>
                <p className="text-xs mt-0.5">
                  {isPWA
                    ? 'Voce pode bloquear a tela - a gravacao continuara.'
                    : 'Mantenha o app aberto para gravar.'}
                </p>
              </div>
            </div>
          )}

          {/* Aviso iOS nao PWA */}
          {isAppleDevice && !isPWA && flow === 'async' && !isSimpleRecording && !recordedUrl && (
            <div className="w-full max-w-sm p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
                <div className="text-left">
                  <p className="font-semibold text-orange-900 text-sm">Dica para iPhone</p>
                  <p className="text-sm text-orange-800 mt-1">
                    Para gravar com a tela bloqueada, adicione este app a Tela de Inicio.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* PWA ativo */}
          {isAppleDevice && isPWA && flow === 'async' && !isSimpleRecording && !recordedUrl && (
            <div className="w-full max-w-sm p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
              <Zap className="w-5 h-5 text-green-600" />
              <p className="text-sm text-green-800">
                <strong>App instalado!</strong> Gravacao em background habilitada.
              </p>
            </div>
          )}

          {/* Modo Assincrono (Audio) */}
          {flow === 'async' ? (
            <>
              {!recordedUrl ? (
                <div className="py-8 w-full flex flex-col items-center">
                  <button
                    onClick={isSimpleRecording ? handleStopAsyncRecording : handleStartAsyncRecording}
                    disabled={!patientName.trim() && !isSimpleRecording}
                    className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-300 shadow-2xl ${
                      isSimpleRecording
                        ? 'bg-red-500 hover:bg-red-600 scale-110 ring-4 ring-red-200 animate-pulse'
                        : 'bg-[#22C55E] hover:bg-[#16A34A] hover:scale-105 ring-8 ring-primary-50 disabled:bg-[#DCFCE7] disabled:ring-transparent disabled:cursor-not-allowed'
                    }`}
                  >
                    {isSimpleRecording ? (
                      <div className="w-10 h-10 bg-white rounded-md" />
                    ) : (
                      <MicrophoneIcon className="w-12 h-12 text-white" />
                    )}
                  </button>
                  <p
                    className={`mt-6 font-mono text-2xl font-bold ${
                      isSimpleRecording ? 'text-red-500' : 'text-[#6B7A7D]'
                    }`}
                  >
                    {isSimpleRecording ? formatTime(simpleTime) : '00:00'}
                  </p>
                  <p className="text-sm text-[#6B7A7D] mt-2">
                    {isSimpleRecording ? 'Gravando audio...' : 'Toque para iniciar'}
                  </p>
                </div>
              ) : (
                <div className="w-full max-w-sm space-y-4 animate-fade-in">
                  <div className="bg-white border border-[#DCFCE7] rounded-xl p-4 shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded">
                        Gravado
                      </span>
                      <span className="font-mono text-sm text-[#6B7A7D]">
                        {formatTime(finalDuration)}
                      </span>
                    </div>
                    <audio src={recordedUrl} controls className="w-full h-8" />
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={handleSaveAsyncRecording}
                      disabled={!patientName.trim() || isSaving}
                      className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#22C55E] text-white font-semibold rounded-lg hover:bg-[#16A34A] disabled:bg-[#DCFCE7] disabled:cursor-not-allowed transition-colors"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Salvando...
                        </>
                      ) : (
                        'Salvar Gravacao'
                      )}
                    </button>
                    <button
                      onClick={handleDiscardAsyncRecording}
                      disabled={isSaving}
                      className="px-4 py-3 text-[#6B7A7D] hover:text-red-500 font-medium bg-white border border-[#DCFCE7] rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50"
                    >
                      Lixeira
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Modo Ao Vivo (Transcricao) */
            <div className="w-full space-y-4">
              <button
                onClick={handleToggleLiveRecording}
                disabled={!patientName.trim()}
                className={`w-full py-4 rounded-xl font-bold text-white shadow-lg transition-all ${
                  isLiveRecording
                    ? 'bg-red-500 hover:bg-red-600 animate-pulse'
                    : 'bg-[#22C55E] hover:bg-[#16A34A] disabled:bg-[#DCFCE7]'
                }`}
              >
                {isLiveRecording ? 'Parar Transcricao' : 'Iniciar Transcricao'}
              </button>
              {liveTranscript && (
                <div className="animate-fade-in text-left">
                  <textarea
                    readOnly
                    value={liveTranscript}
                    className="w-full h-48 bg-[#F0FDF4] border border-[#DCFCE7] rounded-xl p-4 text-sm text-[#414749] resize-none focus:ring-2 focus:ring-primary-200 outline-none"
                  />
                  <button
                    onClick={handleSaveLiveTranscript}
                    className="w-full mt-3 py-3 bg-green-500 text-white font-bold rounded-xl hover:bg-green-600 shadow-lg shadow-green-200 transition-all"
                  >
                    Salvar Texto
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Erro */}
          {error && (
            <p className="text-red-500 text-sm bg-red-50 px-4 py-2 rounded-lg w-full max-w-sm">
              {error}
            </p>
          )}
        </div>

        {/* Biblioteca de Gravacoes */}
        <div className="bg-white rounded-2xl shadow-lg h-full flex flex-col">
          <div className="p-6 border-b border-neutral-100 bg-[#F0FDF4]/50 rounded-t-2xl flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#414749]">Biblioteca de Gravacoes</h2>
            {state.isLoading && <Loader2 className="w-5 h-5 animate-spin text-[#6B7A7D]" />}
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[600px]">
            {savedRecordings.length > 0 ? (
              savedRecordings.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-white border border-neutral-100 hover:border-[#DCFCE7] p-4 rounded-xl shadow-sm transition-all group"
                >
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <p className="font-bold text-[#414749] truncate">{rec.patientName}</p>
                        <SyncStatusBadge
                          status={rec.syncStatus}
                          error={rec.syncError}
                          onRetry={() => retrySyncRecording(rec.id)}
                        />
                      </div>
                      <p className="text-xs text-[#6B7A7D]">
                        {new Date(rec.createdAt).toLocaleDateString('pt-BR')} •{' '}
                        {rec.duration ? formatTime(rec.duration) : 'Texto'}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteRecording(rec.id)}
                      className="text-[#6B7A7D] hover:text-red-500 p-1 flex-shrink-0"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex gap-2 flex-wrap">
                    {/* Botao transcrever - audio local */}
                    {rec.audioBase64 && !rec.transcript && (
                      <button
                        onClick={() => handleTranscribe(rec.id)}
                        disabled={transcribingIds.includes(rec.id)}
                        className="flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {transcribingIds.includes(rec.id) ? (
                          <LoaderIcon className="w-3 h-3 animate-spin" />
                        ) : (
                          <BrainIcon className="w-3 h-3" />
                        )}
                        {transcribingIds.includes(rec.id) ? 'Processando...' : 'Transcrever'}
                      </button>
                    )}
                    {/* Botao transcrever - audio na nuvem */}
                    {rec.syncStatus === 'synced' && rec.audioFilePath && !rec.transcript && !rec.audioBase64 && (
                      <button
                        onClick={() => handleTranscribe(rec.id)}
                        disabled={transcribingIds.includes(rec.id)}
                        className="flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {transcribingIds.includes(rec.id) ? (
                          <LoaderIcon className="w-3 h-3 animate-spin" />
                        ) : (
                          <BrainIcon className="w-3 h-3" />
                        )}
                        {transcribingIds.includes(rec.id) ? 'Baixando...' : 'Transcrever'}
                      </button>
                    )}
                    {rec.transcript && (
                      <>
                        <button
                          onClick={() => startAnalysisFromRecording(rec)}
                          className="flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold text-white bg-[#22C55E] hover:bg-[#16A34A] rounded-lg shadow-sm shadow-primary-200"
                        >
                          <BrainIcon className="w-3 h-3" /> Analisar
                        </button>
                        <button
                          onClick={() =>
                            setExpandedTranscriptId((prev) =>
                              prev === rec.id ? null : rec.id
                            )
                          }
                          className="px-3 py-2 text-xs font-bold text-[#6B7A7D] bg-[#DCFCE7] hover:bg-[#DCFCE7] rounded-lg"
                        >
                          <FileTextIcon className="w-3 h-3" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Transcricao Expandida */}
                  {expandedTranscriptId === rec.id && rec.transcript && (
                    <div className="mt-3 pt-3 border-t border-neutral-100 animate-fade-in">
                      <div className="bg-[#F0FDF4] p-3 rounded-lg text-xs text-[#6B7A7D] max-h-32 overflow-y-auto mb-2">
                        {rec.transcript}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleCopyTranscript(rec.transcript!, rec.id)}
                          className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-semibold text-[#6B7A7D] bg-white border border-[#DCFCE7] rounded hover:bg-[#F0FDF4]"
                        >
                          {copySuccessId === rec.id ? (
                            <>
                              <Check className="w-3 h-3" /> Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copiar
                            </>
                          )}
                        </button>
                        <button
                          onClick={() =>
                            handleDownloadTranscript(rec.transcript!, rec.patientName)
                          }
                          className="flex-1 flex items-center justify-center gap-1 py-1.5 text-xs font-semibold text-[#6B7A7D] bg-white border border-[#DCFCE7] rounded hover:bg-[#F0FDF4]"
                        >
                          <Download className="w-3 h-3" /> Baixar TXT
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center h-48 text-[#6B7A7D]">
                <MicrophoneIcon className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-sm">Nenhuma gravacao salva.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default RecordingInterface;
