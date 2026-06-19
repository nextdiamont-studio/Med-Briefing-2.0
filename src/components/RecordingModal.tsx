import { useState, useEffect, useRef } from 'react';
import { X, Mic, Square, Loader2, Pause, Play, AlertTriangle, Zap, Database, Download, Shield, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useScalableRecorder, isIOS, isSafari, isRunningAsPWA, downloadBlobLocally, generateLocalFileName } from '../hooks/useScalableRecorder';
import { supabase } from '../lib/supabase';
import { uploadRecording } from '../lib/storage-service';
import { audioChunkStorage } from '../lib/audio-chunk-storage';

interface RecordingModalProps {
  onClose: () => void;
  onSuccess: () => void;
  /** Modo RETOMAR: nome pré-preenchido da consulta. */
  initialName?: string;
  /** Modo RETOMAR: id da gravação principal à qual este trecho será vinculado. */
  parentRecordingId?: string | null;
}

export function RecordingModal({ onClose, onSuccess, initialName, parentRecordingId }: RecordingModalProps) {
  const { user } = useAuth();
  const isResume = !!parentRecordingId;
  const [recordingName, setRecordingName] = useState(initialName ?? '');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [showBackgroundInfo, setShowBackgroundInfo] = useState(false);

  // Estados para proteção contra perda de dados
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [pendingUploadId, setPendingUploadId] = useState<string | null>(null);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [isSavedLocally, setIsSavedLocally] = useState(false);
  const [autoDownloadTriggered, setAutoDownloadTriggered] = useState(false);
  const downloadTriggeredRef = useRef(false);
  // Guarda a duração exata do resultado da gravação (usada no retry de upload)
  const recordedDurationRef = useRef(0);

  // Detecta dispositivo Apple (iOS Safari)
  const isAppleDevice = isIOS() || isSafari();
  const isPWA = isRunningAsPWA();

  // Hook de gravacao escalavel (suporta 3+ horas)
  const {
    startRecording: startSimpleRecording,
    stopRecording: stopSimpleRecording,
    pauseRecording,
    resumeRecording,
    isRecording,
    isPaused,
    isProcessing: isRecorderProcessing,
    duration: recordingDuration,
    error: simpleError,
    savedChunks,
  } = useScalableRecorder({
    onError: (err) => {
      console.error('[RecordingModal] Erro do recorder:', err);
      setError(err.message);
    },
    onFlush: (chunkIndex, totalDuration) => {
      console.log(`[RecordingModal] Flush #${chunkIndex} concluido (${totalDuration}s total)`);
    },
    // STREAMING UPLOAD: chunks vão para Supabase em paralelo à gravação.
    // userId opcional — sem ele, mantém comportamento legado (IndexedDB only).
    userId: user?.id,
    patientName: recordingName,
    // Modo retomar: vincula o trecho à gravação principal desde o início.
    parentRecordingId,
    // Flush a cada 20s (default original é 10min — para gravações de horas
    // queremos backup remoto frequente para recovery em caso de crash/reflash.
    // Combinado com o flush forçado em background, a janela máxima de perda
    // fica em poucos segundos).
    flushIntervalSeconds: 20,
    onChunkUploaded: (chunkIndex) => {
      console.log(`[RecordingModal] Chunk ${chunkIndex} upload OK`);
    },
    onChunkUploadFailed: (chunkIndex, err) => {
      console.warn(`[RecordingModal] Chunk ${chunkIndex} upload falhou (continua local):`, err.message);
    },
  });

  // NOTA: O WakeLock é gerenciado exclusivamente pelo useScalableRecorder.
  // Não solicitar aqui para evitar dois handles concorrentes (alguns dispositivos
  // têm quota por origem e recusariam o segundo silenciosamente).

  // Detectar quando o app vai para background (informativo, não crítico com AudioWorklet)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isRecording && !isPaused) {
        // App foi para background durante gravação
        // Com AudioWorklet, a gravação continua funcionando
        setShowBackgroundInfo(true);
        console.log('[Recording] App em background - AudioWorklet mantém gravação ativa');
      } else if (document.visibilityState === 'visible') {
        // App voltou ao foreground
        if (showBackgroundInfo) {
          setShowBackgroundInfo(false);
          console.log('[Recording] App voltou ao foreground');
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isRecording, isPaused, showBackgroundInfo]);

  // Sincroniza erro do recorder com estado local
  useEffect(() => {
    if (simpleError) {
      setError(simpleError);
    }
  }, [simpleError]);

  // Aviso antes de fechar/recarregar a aba enquanto grava — evita reload
  // acidental que interromperia a captura. (No mobile o SO pode ignorar, mas
  // protege no desktop e em gestos de recarregar.)
  useEffect(() => {
    if (!isRecording) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isRecording]);

  const startRecording = async () => {
    if (!recordingName.trim()) {
      setError('Digite um nome para a gravacao');
      return;
    }

    try {
      // Iniciar gravacao simplificada (o WakeLock é gerenciado pelo hook)
      const success = await startSimpleRecording();

      if (!success) {
        if (!error) {
          setError('Erro ao iniciar gravacao. Verifique as permissoes do navegador.');
        }
        return;
      }

      setError('');

      console.log('[Recording] Gravacao iniciada');
    } catch (err) {
      console.error('Error starting recording:', err);
      setError('Erro ao acessar microfone. Verifique as permissoes do navegador.');
    }
  };

  const stopRecording = async () => {
    if (!isRecording) return;

    try {
      // Para a gravacao e obtem o resultado (o WakeLock é liberado pelo hook)
      const result = await stopSimpleRecording();

      if (result) {
        // PROTEÇÃO: Salva o blob no estado e em IndexedDB antes de tentar upload
        setAudioBlob(result.blob);
        recordedDurationRef.current = result.duration;

        // STREAMING PATH: se o useScalableRecorder já fez finalize-recording
        // (gerou .ogg via edge function), pula o upload legado e fecha.
        if (result.finalRecordingId) {
          console.log(`[RecordingModal] Streaming + finalize OK — recordingId=${result.finalRecordingId}, path=${result.finalAudioPath}`);
          setIsProcessing(false);
          setUploadFailed(false);
          onSuccess();
          onClose();
          return;
        }

        // Fallback legado: upload do blob inteiro via uploadRecording
        try {
          const pendingId = await audioChunkStorage.savePendingUpload(
            `rec_${Date.now()}`,
            result.blob,
            result.blob.type || 'audio/webm',
            result.duration,
            undefined,
            recordingName
          );
          setPendingUploadId(pendingId);
          console.log('[RecordingModal] Áudio salvo em IndexedDB para proteção:', pendingId);
        } catch (saveErr) {
          console.error('[RecordingModal] Erro ao salvar backup em IndexedDB:', saveErr);
        }

        await handleRecordingComplete(result.blob, result.duration);
      } else {
        setError('Nenhum audio foi capturado');
      }
    } catch (err) {
      console.error('Error stopping recording:', err);
      setError('Erro ao parar gravacao');
    }
  };

  const handleRecordingComplete = async (blob: Blob, duration: number) => {
    if (!user) return;

    setIsProcessing(true);
    setError('');
    setUploadFailed(false);

    try {
      console.log('[RecordingModal] Uploading audio...');

      // 1. Upload áudio para Storage
      const { audioUrl, filePath, fileSize } = await uploadRecording(
        user.id,
        recordingName,
        blob
      );

      console.log('[RecordingModal] Audio uploaded:', audioUrl);

      // 2. Criar registro no banco com status 'saved' (salvo, aguardando transcrição manual)
      const insertRow: Record<string, unknown> = {
        user_id: user.id,
        name: recordingName,
        audio_url: audioUrl,
        audio_file_path: filePath,
        duration_seconds: duration,
        file_size_bytes: fileSize,
        status: 'saved', // Salvo, aguardando transcrição manual
      };
      // Caminho legado (sem streaming): vincula o trecho retomado à principal.
      if (parentRecordingId) insertRow.parent_recording_id = parentRecordingId;
      const { error: dbError } = await supabase.from('recordings').insert(insertRow as never);

      if (dbError) throw dbError;

      console.log('[RecordingModal] Recording saved to database');

      // Upload bem-sucedido: remove o pending upload do IndexedDB
      if (pendingUploadId) {
        try {
          await audioChunkStorage.removePendingUpload(pendingUploadId);
          console.log('[RecordingModal] Pending upload removido após sucesso');
        } catch (e) {
          console.warn('[RecordingModal] Erro ao remover pending upload:', e);
        }
      }

      // 3. Notificar sucesso
      onSuccess();
    } catch (err) {
      console.error('[RecordingModal] Error:', err);

      // Marca o pending upload como "failed"
      if (pendingUploadId) {
        try {
          await audioChunkStorage.updatePendingUploadStatus(
            pendingUploadId,
            'failed',
            err instanceof Error ? err.message : 'Erro desconhecido'
          );
        } catch (e) {
          console.warn('[RecordingModal] Erro ao atualizar status failed:', e);
        }
      }

      // DOWNLOAD AUTOMÁTICO para garantir que o usuário não perca os dados
      if (!downloadTriggeredRef.current && blob) {
        downloadTriggeredRef.current = true;
        setAutoDownloadTriggered(true);
        console.log('[RecordingModal] Iniciando download automático de proteção...');
        const fileName = generateLocalFileName(recordingName);
        // Download assíncrono - não bloqueia o fluxo
        downloadBlobLocally(blob, fileName).catch(downloadErr => {
          console.error('[RecordingModal] Erro no download automático:', downloadErr);
        });
      }

      setUploadFailed(true);
      setError(
        `Falha no upload: ${err instanceof Error ? err.message : 'Erro ao salvar gravação'}. O áudio foi baixado automaticamente para seu dispositivo.`
      );
      setIsProcessing(false);
    }
  };

  // Função para download local manual - suporta arquivos de qualquer tamanho
  const handleDownloadLocal = async () => {
    if (audioBlob) {
      const fileName = generateLocalFileName(recordingName);
      await downloadBlobLocally(audioBlob, fileName);
      setIsSavedLocally(true);
    }
  };

  // Função para tentar upload novamente
  const handleRetryUpload = async () => {
    if (audioBlob) {
      downloadTriggeredRef.current = false; // Permite novo download se falhar novamente
      await handleRecordingComplete(audioBlob, recordedDurationRef.current);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-[24px] shadow-xl max-w-2xl w-full p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#414749]">
              {isResume ? 'Retomar Gravação' : 'Nova Gravação'}
            </h2>
            <p className="text-sm text-[#6B7A7D] mt-1">
              {isResume
                ? 'Continue a consulta — este trecho será unido à gravação original na transcrição'
                : 'Grave uma consulta para transcrição automática'}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isRecording || isProcessing}
            className="text-[#6B7A7D] hover:text-[#6B7A7D] disabled:opacity-50"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p>{error}</p>
                  {autoDownloadTriggered && (
                    <p className="mt-2 text-sm flex items-center gap-1 text-green-700">
                      <CheckCircle2 className="w-4 h-4" />
                      Download automático realizado - verifique sua pasta de downloads
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Opções de recuperação quando upload falha */}
          {uploadFailed && audioBlob && (
            <div className="space-y-3">
              {/* Indicador de proteção */}
              <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                <div className="flex items-center gap-2 text-green-700">
                  <Shield className="w-5 h-5" />
                  <div>
                    <p className="text-sm font-medium">Áudio protegido</p>
                    <p className="text-xs text-green-600">Seus dados estão salvos localmente.</p>
                  </div>
                </div>
              </div>

              {/* Botões de ação */}
              <div className="flex gap-3">
                <button
                  onClick={handleDownloadLocal}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-colors ${
                    isSavedLocally
                      ? 'bg-green-600 hover:bg-green-700 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {isSavedLocally ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      Baixar Novamente
                    </>
                  ) : (
                    <>
                      <Download className="w-5 h-5" />
                      Salvar Localmente
                    </>
                  )}
                </button>
                <button
                  onClick={handleRetryUpload}
                  disabled={isProcessing}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    <>
                      <Zap className="w-5 h-5" />
                      Tentar Novamente
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Indicador de gravacao ativa */}
          {isRecording && (
            <div className="bg-green-50 border border-green-300 text-green-800 p-3 rounded-lg flex items-center gap-3">
              <Zap className="w-5 h-5 flex-shrink-0" />
              <div className="flex-1">
                <p className="font-semibold text-sm">Gravacao Ativa</p>
                <p className="text-xs mt-0.5">
                  {isPWA
                    ? 'Voce pode bloquear a tela - a gravacao continuara.'
                    : 'Mantenha o app aberto para gravar.'}
                </p>
              </div>
              {savedChunks > 0 && (
                <div className="flex items-center gap-1 bg-green-100 px-2 py-1 rounded text-xs font-medium">
                  <Database className="w-3 h-3" />
                  {savedChunks} salvos
                </div>
              )}
            </div>
          )}

          {/* Indicador de processamento */}
          {isRecorderProcessing && (
            <div className="bg-blue-50 border border-blue-300 text-blue-800 p-3 rounded-lg flex items-center gap-3">
              <Loader2 className="w-5 h-5 flex-shrink-0 animate-spin" />
              <div>
                <p className="font-semibold text-sm">Processando Audio</p>
                <p className="text-xs mt-0.5">
                  Convertendo e concatenando {savedChunks} segmentos de audio...
                </p>
              </div>
            </div>
          )}

          {/* Info quando app está em background */}
          {showBackgroundInfo && isRecording && (
            <div className="bg-blue-50 border border-blue-300 text-blue-800 p-3 rounded-lg flex items-center gap-3">
              <Zap className="w-5 h-5 flex-shrink-0 animate-pulse" />
              <p className="text-sm">
                <strong>Gravando em background...</strong> A gravação continua mesmo com a tela minimizada.
              </p>
            </div>
          )}

          {/* Name Input */}
          {!isRecording && !isProcessing && (
            <div>
              <label className="block text-sm font-medium text-[#414749] mb-2">
                Nome da Gravação <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={recordingName}
                onChange={(e) => setRecordingName(e.target.value)}
                className="w-full px-4 py-2.5 border border-[#DCFCE7] rounded-lg focus:ring-2 focus:ring-[#22C55E] focus:border-[#22C55E] text-[#414749] bg-white placeholder:text-[#6B7A7D]"
                placeholder="Ex: Consulta Dr. João - 08/11/2025"
                autoFocus
              />
              <p className="text-xs text-[#6B7A7D] mt-1">
                Digite um nome descritivo para identificar esta gravação
              </p>
            </div>
          )}

          {/* Recording Status */}
          {isRecording && (
            <div className={`p-6 bg-gradient-to-br ${
              isPaused
                ? 'from-yellow-50 to-yellow-100 border-2 border-yellow-300'
                : 'from-red-50 to-red-100 border-2 border-red-300'
            } rounded-xl`}>
              <div className="flex items-center justify-center gap-3 mb-4">
                <div className={`w-4 h-4 ${
                  isPaused ? 'bg-yellow-600' : 'bg-red-600 animate-pulse'
                } rounded-full`}></div>
                <span className={`text-lg font-semibold ${
                  isPaused ? 'text-yellow-900' : 'text-red-900'
                }`}>
                  {isPaused ? 'PAUSADO' : 'GRAVANDO'}
                </span>
              </div>
              <div className="text-center">
                <p className={`text-3xl font-bold ${
                  isPaused ? 'text-yellow-900' : 'text-red-900'
                } mb-2`}>
                  {formatDuration(recordingDuration)}
                </p>
                <p className={`text-sm ${
                  isPaused ? 'text-yellow-700' : 'text-red-700'
                }`}>
                  {recordingName}
                </p>
              </div>
            </div>
          )}

          {/* Processing Status */}
          {isProcessing && (
            <div className="p-6 bg-blue-50 border border-blue-200 rounded-xl text-center">
              <Loader2 className="w-12 h-12 text-blue-600 animate-spin mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-blue-900 mb-2">
                Salvando gravação...
              </h3>
              <p className="text-sm text-blue-700">
                Fazendo upload do áudio para o servidor
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-[#DCFCE7]">
            {!isRecording && !isProcessing && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2.5 border-2 border-[#DCFCE7] text-[#414749] rounded-lg hover:bg-[#F0FDF4] transition-colors font-medium"
                >
                  Cancelar
                </button>
                <button
                  onClick={startRecording}
                  disabled={!recordingName.trim()}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-lg shadow-red-600/30"
                >
                  <Mic className="w-5 h-5" />
                  Iniciar Gravação
                </button>
              </>
            )}

            {isRecording && (
              <>
                {/* Botão Pausar/Retomar */}
                {!isPaused ? (
                  <button
                    onClick={pauseRecording}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-yellow-600 hover:bg-yellow-700 text-white rounded-lg transition-colors font-medium shadow-lg shadow-yellow-600/30"
                  >
                    <Pause className="w-5 h-5" />
                    Pausar
                  </button>
                ) : (
                  <button
                    onClick={resumeRecording}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-medium shadow-lg shadow-green-600/30"
                  >
                    <Play className="w-5 h-5" />
                    Retomar
                  </button>
                )}

                {/* Botão Parar */}
                <button
                  onClick={stopRecording}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-800 hover:bg-[#414749] text-white rounded-lg transition-colors font-medium shadow-lg"
                >
                  <Square className="w-5 h-5" />
                  Parar
                </button>
              </>
            )}
          </div>

          {/* Aviso para iOS Safari - funciona SEM PWA */}
          {isAppleDevice && !isRecording && !isProcessing && (
            <div className="p-4 bg-blue-50 border border-blue-300 rounded-lg">
              <div className="flex items-start gap-3">
                <Zap className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-blue-900 mb-2">
                    Gravacao no iPhone/Safari
                  </p>
                  <div className="text-sm text-blue-800 space-y-2">
                    <p>
                      <strong>A gravacao funciona mesmo trocando de aba!</strong> A tela sera mantida ligada automaticamente.
                    </p>
                    <p className="text-blue-700">
                      <strong>Dica:</strong> Para melhor experiencia, mantenha o Safari aberto durante a gravacao.
                      Voce pode usar outras abas normalmente.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Instructions */}
          {!isRecording && !isProcessing && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800 mb-2">
                <strong>Dica:</strong> Durante a gravacao, voce pode pausar e retomar quando quiser.
                Apos parar, o audio sera salvo com seguranca.
              </p>
              {isPWA ? (
                <p className="text-sm text-green-700">
                  <strong>App instalado!</strong> Voce pode bloquear a tela durante a gravacao.
                </p>
              ) : (
                <p className="text-sm text-amber-700">
                  <strong>Importante:</strong> Mantenha o app aberto durante toda a gravacao.
                  Adicione a Tela de Inicio para gravar com a tela bloqueada.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
