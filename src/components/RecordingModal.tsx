import { useState, useEffect, useRef } from 'react';
import { X, Mic, Square, Loader2, Pause, Play, AlertTriangle, Zap, Share, Plus } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useRobustRecorder } from '../hooks/useRobustRecorder';
import { supabase } from '../lib/supabase';
import { uploadRecording } from '../lib/storage-service';
import { isIOS, isSafari, isRunningAsPWA } from '../lib/background-audio-service';

interface RecordingModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function RecordingModal({ onClose, onSuccess }: RecordingModalProps) {
  const { user } = useAuth();
  const [recordingName, setRecordingName] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [showBackgroundInfo, setShowBackgroundInfo] = useState(false);
  const [showPWAInstructions, setShowPWAInstructions] = useState(false);

  // Detecta se precisa mostrar instruções de PWA no iOS
  const isAppleDevice = isIOS() || isSafari();
  const isPWA = isRunningAsPWA();
  const needsPWAInstall = isAppleDevice && !isPWA;

  // Hook de gravação robusta com AudioWorklet
  // IMPORTANTE: Não forçar sampleRate - deixar o hook escolher automaticamente:
  // - Safari/iOS: 44100 Hz (exigência do sistema)
  // - Chrome/Firefox: 16000 Hz (otimizado para transcrição IA)
  const {
    startRecording: startWorkletRecording,
    stopRecording: stopWorkletRecording,
    pauseRecording,
    resumeRecording,
    isRecording,
    isPaused,
    duration: recordingDuration,
    error: workletError,
    isWorkletSupported,
  } = useRobustRecorder({
    // sampleRate automático baseado no dispositivo
    enableBackgroundRecording: true, // Mantém gravação ativa em background no iOS
    onError: (err) => {
      console.error('[RecordingModal] Erro do recorder:', err);
      setError(err.message);
    }
  });

  // Ref para manter o WakeLock ativo (evita que a tela desligue)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  // Solicitar WakeLock para manter o dispositivo acordado durante a gravação
  const requestWakeLock = async () => {
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        console.log('[WakeLock] Tela mantida ativa durante gravação');

        wakeLockRef.current.addEventListener('release', () => {
          console.log('[WakeLock] WakeLock liberado');
        });
      }
    } catch (err) {
      console.warn('[WakeLock] Não foi possível manter tela ativa:', err);
    }
  };

  // Liberar WakeLock
  const releaseWakeLock = async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        console.log('[WakeLock] Liberado com sucesso');
      } catch (err) {
        console.warn('[WakeLock] Erro ao liberar:', err);
      }
    }
  };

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

  // Limpar recursos ao desmontar
  useEffect(() => {
    return () => {
      releaseWakeLock();
    };
  }, []);

  // Sincroniza erro do worklet com estado local
  useEffect(() => {
    if (workletError) {
      setError(workletError);
    }
  }, [workletError]);

  const startRecording = async () => {
    if (!recordingName.trim()) {
      setError('Digite um nome para a gravação');
      return;
    }

    try {
      // Solicitar WakeLock para manter tela ativa
      await requestWakeLock();

      // Iniciar gravação com AudioWorklet
      const success = await startWorkletRecording();

      if (!success) {
        await releaseWakeLock();
        if (!error) {
          setError('Erro ao iniciar gravação. Verifique as permissões do navegador.');
        }
        return;
      }

      setError('');

      console.log('[Recording] Gravação iniciada com AudioWorklet');
    } catch (err) {
      console.error('Error starting recording:', err);
      await releaseWakeLock();
      setError('Erro ao acessar microfone. Verifique as permissões do navegador.');
    }
  };

  const stopRecording = async () => {
    if (!isRecording) return;

    try {
      // Para a gravação e obtém o blob
      const audioBlob = await stopWorkletRecording();

      // Liberar WakeLock ao parar
      await releaseWakeLock();

      if (audioBlob) {
        await handleRecordingComplete(audioBlob);
      } else {
        setError('Nenhum áudio foi capturado');
      }
    } catch (err) {
      console.error('Error stopping recording:', err);
      await releaseWakeLock();
      setError('Erro ao parar gravação');
    }
  };

  const handleRecordingComplete = async (audioBlob: Blob) => {
    if (!user) return;

    setIsProcessing(true);
    setError('');

    try {
      console.log('[RecordingModal] Uploading audio...');

      // 1. Upload áudio para Storage
      const { audioUrl, filePath, fileSize } = await uploadRecording(
        user.id,
        recordingName,
        audioBlob
      );

      console.log('[RecordingModal] Audio uploaded:', audioUrl);

      // 2. Criar registro no banco com status 'saved' (salvo, aguardando transcrição manual)
      const { error: dbError } = await supabase.from('recordings').insert({
        user_id: user.id,
        name: recordingName,
        audio_url: audioUrl,
        audio_file_path: filePath,
        duration_seconds: recordingDuration,
        file_size_bytes: fileSize,
        status: 'saved', // Salvo, aguardando transcrição manual
      });

      if (dbError) throw dbError;

      console.log('[RecordingModal] Recording saved to database');

      // 3. Notificar sucesso
      onSuccess();
    } catch (err) {
      console.error('[RecordingModal] Error:', err);
      setError(
        err instanceof Error ? err.message : 'Erro ao salvar gravação'
      );
      setIsProcessing(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">
              Nova Gravação
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              Grave uma consulta para transcrição automática
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isRecording || isProcessing}
            className="text-neutral-400 hover:text-neutral-600 disabled:opacity-50"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-5">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
              {error}
            </div>
          )}

          {/* Indicador de AudioWorklet ativo */}
          {isWorkletSupported && isRecording && (
            <div className="bg-green-50 border border-green-300 text-green-800 p-3 rounded-lg flex items-center gap-3">
              <Zap className="w-5 h-5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-sm">Gravação Robusta Ativa</p>
                <p className="text-xs mt-0.5">
                  Você pode trocar de aba ou minimizar - a gravação continuará funcionando.
                </p>
              </div>
            </div>
          )}

          {/* Aviso quando não suporta AudioWorklet */}
          {!isWorkletSupported && isRecording && (
            <div className="bg-amber-50 border border-amber-300 text-amber-800 p-4 rounded-lg flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Modo de Compatibilidade</p>
                <p className="text-sm mt-1">
                  Seu navegador não suporta gravação em background.
                  Mantenha esta tela aberta para não interromper a gravação.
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
              <label className="block text-sm font-medium text-neutral-700 mb-2">
                Nome da Gravação <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={recordingName}
                onChange={(e) => setRecordingName(e.target.value)}
                className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-neutral-900 bg-white placeholder:text-neutral-400"
                placeholder="Ex: Consulta Dr. João - 08/11/2025"
                autoFocus
              />
              <p className="text-xs text-neutral-500 mt-1">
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
          <div className="flex gap-3 pt-4 border-t border-neutral-200">
            {!isRecording && !isProcessing && (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 px-4 py-2.5 border-2 border-neutral-300 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors font-medium"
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
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-800 hover:bg-neutral-900 text-white rounded-lg transition-colors font-medium shadow-lg"
                >
                  <Square className="w-5 h-5" />
                  Parar
                </button>
              </>
            )}
          </div>

          {/* Instruções de instalação PWA para iOS */}
          {needsPWAInstall && !isRecording && !isProcessing && (
            <div className="p-4 bg-orange-50 border-2 border-orange-300 rounded-lg">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-6 h-6 text-orange-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-orange-900 mb-2">
                    Para gravação em background no iPhone
                  </p>
                  <p className="text-sm text-orange-800 mb-3">
                    Instale o app na tela inicial para gravar mesmo com a tela bloqueada.
                  </p>
                  <button
                    onClick={() => setShowPWAInstructions(!showPWAInstructions)}
                    className="text-sm font-medium text-orange-700 hover:text-orange-900 underline"
                  >
                    {showPWAInstructions ? 'Ocultar instruções' : 'Ver como instalar'}
                  </button>

                  {showPWAInstructions && (
                    <div className="mt-3 p-3 bg-white rounded-lg border border-orange-200">
                      <ol className="text-sm text-orange-900 space-y-2">
                        <li className="flex items-start gap-2">
                          <span className="bg-orange-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0">1</span>
                          <span>Toque no botão <Share className="w-4 h-4 inline text-blue-600" /> <strong>Compartilhar</strong> na barra do Safari</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="bg-orange-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0">2</span>
                          <span>Role para baixo e toque em <Plus className="w-4 h-4 inline" /> <strong>"Adicionar à Tela de Início"</strong></span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="bg-orange-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0">3</span>
                          <span>Toque em <strong>"Adicionar"</strong> no canto superior direito</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <span className="bg-orange-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs flex-shrink-0">4</span>
                          <span>Abra o app pela tela inicial do iPhone</span>
                        </li>
                      </ol>
                      <p className="text-xs text-orange-700 mt-3 pt-2 border-t border-orange-200">
                        Após instalar, você verá o indicador de microfone (laranja) na barra de status quando gravar em background.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Badge PWA instalado */}
          {isAppleDevice && isPWA && !isRecording && !isProcessing && (
            <div className="p-3 bg-green-50 border border-green-300 rounded-lg flex items-center gap-2">
              <Zap className="w-5 h-5 text-green-600" />
              <p className="text-sm text-green-800">
                <strong>App instalado!</strong> Gravação em background habilitada.
              </p>
            </div>
          )}

          {/* Instructions */}
          {!isRecording && !isProcessing && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800 mb-2">
                <strong>💡 Dica:</strong> Durante a gravação, você pode pausar e retomar quando quiser.
                Após parar, o áudio será salvo com segurança.
              </p>
              {isWorkletSupported ? (
                <p className="text-sm text-green-700">
                  <strong>⚡ Gravação Robusta:</strong> Você pode trocar de aba ou minimizar o navegador.
                  A gravação continuará funcionando em background enquanto o navegador estiver aberto.
                </p>
              ) : (
                <p className="text-sm text-amber-700">
                  <strong>📱 Importante:</strong> Mantenha o app aberto durante toda a gravação.
                  A tela será mantida ativa automaticamente para não interromper a captura do áudio.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
