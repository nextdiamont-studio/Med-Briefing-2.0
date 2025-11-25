/**
 * AudioRecorder.tsx
 * Componente de gravacao de audio simples (sem selecao de paciente)
 *
 * ARQUITETURA iOS Safari:
 * - Usa useRobustRecorder com AudioWorklet (thread separada)
 * - GainNode com volume 0 para manter thread de audio viva
 * - BackgroundAudioService para gravacao em background
 * - MediaSession API para controles na lock screen
 * - Conversao manual para WAV (evita problemas com MediaRecorder)
 */

import { useState, useEffect } from 'react'
import { Mic, Square, Pause, Play, Upload, Loader2, Zap, AlertTriangle } from 'lucide-react'
import { uploadRecording } from '../lib/storage-service'
import { useAuth } from '../hooks/useAuth'
import { useRobustRecorder } from '../hooks/useRobustRecorder'
import { isIOS, isSafari, isRunningAsPWA } from '../lib/background-audio-service'

interface AudioRecorderProps {
  onRecordingComplete: (audioUrl: string, duration: number, fileSize: number) => void
  onCancel: () => void
}

export default function AudioRecorder({ onRecordingComplete, onCancel }: AudioRecorderProps) {
  const { user } = useAuth()

  // Detecta dispositivo Apple
  const isAppleDevice = isIOS() || isSafari()
  const isPWA = isRunningAsPWA()

  // Estado de upload
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const MAX_DURATION = 5 * 60 * 60 // 5 horas em segundos
  const MIN_DURATION = 2.5 * 60 * 60 // 2h30 em segundos

  // Hook de gravacao robusta com AudioWorklet
  // IMPORTANTE: Sample rate automatico baseado no dispositivo
  // - Safari/iOS: 44100 Hz (exigencia do sistema)
  // - Chrome/Firefox: 16000 Hz (otimizado para transcricao IA)
  const {
    startRecording: startWorkletRecording,
    stopRecording: stopWorkletRecording,
    pauseRecording,
    resumeRecording,
    isRecording,
    isPaused,
    duration: recordingTime,
    error: workletError,
    isWorkletSupported,
  } = useRobustRecorder({
    enableBackgroundRecording: true,
    onError: (err) => {
      console.error('[AudioRecorder] Erro do recorder:', err)
      setError(err.message)
    }
  })

  // Sincroniza erro do worklet
  useEffect(() => {
    if (workletError) {
      setError(workletError)
    }
  }, [workletError])

  // Auto-stop quando atinge duracao maxima
  useEffect(() => {
    if (isRecording && recordingTime >= MAX_DURATION) {
      stopRecording()
    }
  }, [recordingTime, isRecording])

  const startRecording = async () => {
    setError(null)

    try {
      const success = await startWorkletRecording()

      if (!success) {
        if (!error) {
          setError('Erro ao iniciar gravacao. Verifique as permissoes do navegador.')
        }
        return
      }

      console.log('[AudioRecorder] Gravacao iniciada com AudioWorklet')
    } catch (err) {
      console.error('Erro ao iniciar gravacao:', err)
      setError('Erro ao acessar microfone. Verifique as permissoes do navegador.')
    }
  }

  const stopRecording = async () => {
    if (!isRecording) return

    try {
      const result = await stopWorkletRecording()

      if (result) {
        setAudioBlob(result.blob)
        setAudioUrl(URL.createObjectURL(result.blob))
        console.log('[AudioRecorder] Gravacao finalizada:', {
          size: (result.blob.size / 1024).toFixed(2) + 'KB',
          type: result.blob.type,
          duration: result.duration
        })
      } else {
        setError('Nenhum audio foi capturado')
      }
    } catch (err) {
      console.error('Erro ao parar gravacao:', err)
      setError('Erro ao finalizar gravacao')
    }
  }

  const uploadAudio = async () => {
    if (!audioBlob || !user) {
      setError('Erro: audio ou usuario nao identificado')
      return
    }

    setIsUploading(true)
    setUploadProgress(0)

    try {
      console.log('[AudioRecorder] Starting upload...')

      // Simular progresso de upload
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 10, 90))
      }, 200)

      // Upload usando storage-service centralizado
      const { audioUrl, fileSize } = await uploadRecording(
        user.id,
        `gravacao-${Date.now()}`,
        audioBlob
      )

      clearInterval(progressInterval)
      setUploadProgress(100)

      console.log('[AudioRecorder] Upload successful:', audioUrl)

      // Retornar URL e metadados
      onRecordingComplete(audioUrl, recordingTime, fileSize)
    } catch (err: any) {
      console.error('[AudioRecorder] Upload error:', err)
      setError(`Erro ao fazer upload: ${err.message}`)
      setIsUploading(false)
    }
  }

  const resetRecording = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
    }
    setAudioBlob(null)
    setAudioUrl(null)
    setError(null)
  }

  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = seconds % 60
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const formatFileSize = (bytes: number): string => {
    const mb = bytes / (1024 * 1024)
    return `${mb.toFixed(2)} MB`
  }

  // Estimar tamanho baseado na duracao (WAV ~176KB/s para 44100Hz mono 16-bit)
  const estimatedSize = recordingTime * 88200 // bytes por segundo

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
    }
  }, [audioUrl])

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-8">
        <h2 className="text-2xl font-bold text-neutral-900 mb-6">Gravar Consulta</h2>

        {/* Erro */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
            {error}
          </div>
        )}

        {/* Indicador de AudioWorklet ativo */}
        {isWorkletSupported && isRecording && (
          <div className="mb-6 bg-green-50 border border-green-300 text-green-800 p-3 rounded-lg flex items-center gap-3">
            <Zap className="w-5 h-5 flex-shrink-0" />
            <div>
              <p className="font-semibold text-sm">Gravacao Robusta Ativa</p>
              <p className="text-xs mt-0.5">
                Voce pode trocar de aba ou minimizar - a gravacao continuara funcionando.
              </p>
            </div>
          </div>
        )}

        {/* Aviso quando nao suporta AudioWorklet */}
        {!isWorkletSupported && isRecording && (
          <div className="mb-6 bg-amber-50 border border-amber-300 text-amber-800 p-4 rounded-lg flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Modo de Compatibilidade</p>
              <p className="text-sm mt-1">
                Seu navegador nao suporta gravacao em background.
                Mantenha esta tela aberta para nao interromper a gravacao.
              </p>
            </div>
          </div>
        )}

        {/* Status Visual */}
        <div className="bg-gradient-to-br from-primary-50 to-primary-100 rounded-xl p-8 mb-6">
          <div className="flex items-center justify-center mb-4">
            {isRecording && !isPaused && (
              <div className="relative">
                <div className="absolute inset-0 bg-red-500 rounded-full animate-ping opacity-75"></div>
                <div className="relative bg-red-500 rounded-full w-20 h-20 flex items-center justify-center">
                  <Mic className="w-10 h-10 text-white" />
                </div>
              </div>
            )}
            {isPaused && (
              <div className="bg-yellow-500 rounded-full w-20 h-20 flex items-center justify-center">
                <Pause className="w-10 h-10 text-white" />
              </div>
            )}
            {!isRecording && audioBlob && (
              <div className="bg-green-500 rounded-full w-20 h-20 flex items-center justify-center">
                <Square className="w-10 h-10 text-white" />
              </div>
            )}
            {!isRecording && !audioBlob && (
              <div className="bg-neutral-400 rounded-full w-20 h-20 flex items-center justify-center">
                <Mic className="w-10 h-10 text-white" />
              </div>
            )}
          </div>

          <div className="text-center">
            <div className="text-5xl font-mono font-bold text-neutral-900 mb-2">
              {formatTime(recordingTime)}
            </div>
            <div className="text-sm text-neutral-600">
              {isRecording && !isPaused && 'Gravando...'}
              {isPaused && 'Pausado'}
              {!isRecording && audioBlob && 'Gravacao Concluida'}
              {!isRecording && !audioBlob && 'Pronto para gravar'}
            </div>
          </div>
        </div>

        {/* Informacoes */}
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-neutral-50 rounded-lg p-4">
            <p className="text-xs text-neutral-600 mb-1">Tamanho Estimado</p>
            <p className="text-lg font-semibold text-neutral-900">
              {formatFileSize(audioBlob?.size || estimatedSize)}
            </p>
          </div>
          <div className="bg-neutral-50 rounded-lg p-4">
            <p className="text-xs text-neutral-600 mb-1">Duracao Maxima</p>
            <p className="text-lg font-semibold text-neutral-900">{formatTime(MAX_DURATION)}</p>
          </div>
        </div>

        {/* Barra de Progresso de Upload */}
        {isUploading && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-neutral-700">Fazendo upload...</p>
              <p className="text-sm font-medium text-neutral-700">{uploadProgress}%</p>
            </div>
            <div className="w-full bg-neutral-200 rounded-full h-2">
              <div
                className="bg-primary-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* Controles */}
        <div className="flex gap-3">
          {!isRecording && !audioBlob && (
            <>
              <button
                onClick={startRecording}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors font-medium"
              >
                <Mic className="w-5 h-5" />
                Iniciar Gravacao
              </button>
              <button
                onClick={onCancel}
                className="px-6 py-3 border border-neutral-300 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors"
              >
                Cancelar
              </button>
            </>
          )}

          {isRecording && !isPaused && (
            <>
              <button
                onClick={pauseRecording}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg transition-colors font-medium"
              >
                <Pause className="w-5 h-5" />
                Pausar
              </button>
              <button
                onClick={stopRecording}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium"
              >
                <Square className="w-5 h-5" />
                Parar
              </button>
            </>
          )}

          {isPaused && (
            <>
              <button
                onClick={resumeRecording}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors font-medium"
              >
                <Play className="w-5 h-5" />
                Continuar
              </button>
              <button
                onClick={stopRecording}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors font-medium"
              >
                <Square className="w-5 h-5" />
                Finalizar
              </button>
            </>
          )}

          {!isRecording && audioBlob && (
            <>
              <button
                onClick={uploadAudio}
                disabled={isUploading}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    Enviar Gravacao
                  </>
                )}
              </button>
              <button
                onClick={resetRecording}
                disabled={isUploading}
                className="px-6 py-3 border border-neutral-300 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors disabled:opacity-50"
              >
                Regravar
              </button>
            </>
          )}
        </div>

        {/* Preview do audio */}
        {audioUrl && (
          <div className="mt-6 p-4 bg-neutral-50 rounded-lg">
            <p className="text-sm font-medium text-neutral-700 mb-2">Preview do Audio</p>
            <audio src={audioUrl} controls className="w-full" />
          </div>
        )}

        {/* Informacoes sobre gravacao em background */}
        {isAppleDevice && !isPWA && !isRecording && !audioBlob && (
          <div className="mt-6 p-4 bg-orange-50 border border-orange-200 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-orange-900 text-sm">Dica para iPhone</p>
                <p className="text-sm text-orange-800 mt-1">
                  Para gravar com a tela bloqueada, adicione este app a Tela de Inicio.
                </p>
              </div>
            </div>
          </div>
        )}

        {isAppleDevice && isPWA && !isRecording && !audioBlob && (
          <div className="mt-6 p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
            <Zap className="w-5 h-5 text-green-600" />
            <p className="text-sm text-green-800">
              <strong>App instalado!</strong> Gravacao em background habilitada.
            </p>
          </div>
        )}

        {/* Avisos */}
        <div className="mt-6 space-y-2 text-xs text-neutral-600">
          <p>Duracao minima recomendada: {formatTime(MIN_DURATION)}</p>
          <p>Duracao maxima: {formatTime(MAX_DURATION)}</p>
          <p>Formato: WAV (alta qualidade para transcricao)</p>
          <p>Tamanho maximo: 500MB</p>
        </div>
      </div>
    </div>
  )
}
