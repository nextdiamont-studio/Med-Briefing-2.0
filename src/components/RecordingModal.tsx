import { useState, useEffect, useRef } from 'react';
import { X, Mic, Square, Loader2, Pause, Play, AlertTriangle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { uploadRecording } from '../lib/storage-service';

interface RecordingModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function RecordingModal({ onClose, onSuccess }: RecordingModalProps) {
  const { user } = useAuth();
  const [recordingName, setRecordingName] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [audioChunks, setAudioChunks] = useState<Blob[]>([]);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [durationInterval, setDurationInterval] = useState<NodeJS.Timeout | null>(null);
  const [showBackgroundWarning, setShowBackgroundWarning] = useState(false);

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

  // Detectar quando o app vai para background e alertar o usuário
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && isRecording && !isPaused) {
        // App foi para background durante gravação
        setShowBackgroundWarning(true);
        console.warn('[Recording] App foi para background durante gravação');
      } else if (document.visibilityState === 'visible' && showBackgroundWarning) {
        // App voltou ao foreground
        console.log('[Recording] App voltou ao foreground');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isRecording, isPaused, showBackgroundWarning]);

  // Limpar recursos ao desmontar
  useEffect(() => {
    return () => {
      releaseWakeLock();
      if (durationInterval) {
        clearInterval(durationInterval);
      }
    };
  }, [durationInterval]);

  const startRecording = async () => {
    if (!recordingName.trim()) {
      setError('Digite um nome para a gravação');
      return;
    }

    try {
      // Solicitar WakeLock para manter tela ativa
      await requestWakeLock();

      // Solicitar permissão de microfone com configurações otimizadas para background
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      });

      // Tentar usar codecs mais compatíveis
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/mp4';
        }
      }

      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 128000,
      });

      const chunks: Blob[] = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onstop = async () => {
        // Liberar WakeLock ao parar
        await releaseWakeLock();
        const audioBlob = new Blob(chunks, { type: mimeType.split(';')[0] });
        await handleRecordingComplete(audioBlob);
      };

      // Iniciar gravação com timeslice para capturar dados periodicamente
      // Isso ajuda a manter a gravação mesmo em background
      recorder.start(1000); // Captura a cada 1 segundo
      setMediaRecorder(recorder);
      setAudioChunks(chunks);
      setIsRecording(true);
      setShowBackgroundWarning(false);
      setError('');

      // Start duration counter
      const interval = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
      setDurationInterval(interval);

      console.log('[Recording] Gravação iniciada com sucesso');
    } catch (err) {
      console.error('Error starting recording:', err);
      await releaseWakeLock();
      setError('Erro ao acessar microfone. Verifique as permissões do navegador.');
    }
  };

  const pauseRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.pause();
      setIsPaused(true);

      if (durationInterval) {
        clearInterval(durationInterval);
        setDurationInterval(null);
      }
    }
  };

  const resumeRecording = () => {
    if (mediaRecorder && mediaRecorder.state === 'paused') {
      mediaRecorder.resume();
      setIsPaused(false);

      // Retomar contador de duração
      const interval = setInterval(() => {
        setRecordingDuration((prev) => prev + 1);
      }, 1000);
      setDurationInterval(interval);
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      mediaRecorder.stream.getTracks().forEach((track) => track.stop());
      setIsRecording(false);
      setIsPaused(false);

      if (durationInterval) {
        clearInterval(durationInterval);
        setDurationInterval(null);
      }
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

          {/* Aviso de background */}
          {showBackgroundWarning && isRecording && (
            <div className="bg-amber-50 border border-amber-300 text-amber-800 p-4 rounded-lg flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Mantenha o app aberto!</p>
                <p className="text-sm mt-1">
                  Para garantir a gravação contínua, mantenha esta tela aberta e não bloqueie o celular.
                  A gravação pode ser interrompida se você sair do app.
                </p>
              </div>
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

          {/* Instructions */}
          {!isRecording && !isProcessing && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-800 mb-2">
                <strong>💡 Dica:</strong> Durante a gravação, você pode pausar e retomar quando quiser.
                Após parar, o áudio será salvo com segurança.
              </p>
              <p className="text-sm text-blue-800">
                <strong>📱 Importante:</strong> Mantenha o app aberto durante toda a gravação.
                A tela será mantida ativa automaticamente para não interromper a captura do áudio.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
