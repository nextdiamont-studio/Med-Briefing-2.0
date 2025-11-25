/**
 * EnhancedAudioRecorder.tsx
 * Componente de gravação de áudio com seleção de paciente
 *
 * ARQUITETURA iOS Safari:
 * - Usa useRobustRecorder com AudioWorklet (thread separada)
 * - GainNode com volume 0 para manter thread de áudio viva
 * - BackgroundAudioService para gravação em background
 * - MediaSession API para controles na lock screen
 * - Conversão manual para WAV (evita problemas com MediaRecorder)
 */

import { useState, useEffect } from 'react'
import { Mic, Square, Pause, Play, Upload, Loader2, User, Search, Zap, AlertTriangle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { uploadConsultationRecording } from '../lib/storage-service'
import { useAuth } from '../hooks/useAuth'
import { useRobustRecorder } from '../hooks/useRobustRecorder'
import { isIOS, isSafari, isRunningAsPWA } from '../lib/background-audio-service'
import type { Patient } from '../lib/types'

interface EnhancedAudioRecorderProps {
  onRecordingComplete: (audioUrl: string, duration: number, fileSize: number, patientId: string, patientName: string) => void
  onCancel: () => void
}

export default function EnhancedAudioRecorder({ onRecordingComplete, onCancel }: EnhancedAudioRecorderProps) {
  const { user } = useAuth()

  // Detecta dispositivo Apple
  const isAppleDevice = isIOS() || isSafari()
  const isPWA = isRunningAsPWA()

  // Estado de pacientes
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [showPatientSelector, setShowPatientSelector] = useState(true)

  // Estado de upload
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Hook de gravação robusta com AudioWorklet
  // IMPORTANTE: Sample rate automático baseado no dispositivo
  // - Safari/iOS: 44100 Hz (exigência do sistema)
  // - Chrome/Firefox: 16000 Hz (otimizado para transcrição IA)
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
      console.error('[EnhancedAudioRecorder] Erro do recorder:', err)
      setError(err.message)
    }
  })

  // Carregar pacientes
  useEffect(() => {
    loadPatients()
  }, [user])

  // Sincroniza erro do worklet
  useEffect(() => {
    if (workletError) {
      setError(workletError)
    }
  }, [workletError])

  const loadPatients = async () => {
    try {
      const { data, error } = await supabase
        .from('patients')
        .select('*')
        .eq('user_id', user?.id)
        .order('name')

      if (error) throw error
      setPatients(data || [])
    } catch (error) {
      console.error('Erro ao carregar pacientes:', error)
    }
  }

  // Filtrar pacientes
  const filteredPatients = patients.filter(p =>
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleSelectPatient = (patient: Patient) => {
    setSelectedPatient(patient)
    setShowPatientSelector(false)
  }

  const startRecording = async () => {
    setError(null)

    try {
      const success = await startWorkletRecording()

      if (!success) {
        if (!error) {
          setError('Erro ao iniciar gravação. Verifique as permissões do navegador.')
        }
        return
      }

      console.log('[EnhancedAudioRecorder] Gravação iniciada com AudioWorklet')
    } catch (err) {
      console.error('Erro ao iniciar gravação:', err)
      setError('Erro ao acessar microfone. Verifique as permissões do navegador.')
    }
  }

  const stopRecording = async () => {
    if (!isRecording) return

    try {
      const result = await stopWorkletRecording()

      if (result) {
        setAudioBlob(result.blob)
        setAudioUrl(URL.createObjectURL(result.blob))
        console.log('[EnhancedAudioRecorder] Gravação finalizada:', {
          size: (result.blob.size / 1024).toFixed(2) + 'KB',
          type: result.blob.type,
          duration: result.duration
        })
      } else {
        setError('Nenhum áudio foi capturado')
      }
    } catch (err) {
      console.error('Erro ao parar gravação:', err)
      setError('Erro ao finalizar gravação')
    }
  }

  const handleUpload = async () => {
    if (!audioBlob || !selectedPatient || !user) {
      setError('Erro: áudio, paciente ou usuário não identificado')
      return
    }

    setIsUploading(true)
    setUploadProgress(0)

    try {
      console.log('[EnhancedAudioRecorder] Starting upload for patient:', selectedPatient.name)

      // Simular progresso de upload
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 10, 90))
      }, 200)

      // Upload usando storage-service centralizado
      const { audioUrl, filePath, fileSize } = await uploadConsultationRecording(
        user.id,
        selectedPatient.name,
        audioBlob
      )

      clearInterval(progressInterval)
      setUploadProgress(100)

      console.log('[EnhancedAudioRecorder] Upload successful:', {
        audioUrl,
        filePath,
        fileSize,
      })

      // Notificar componente pai
      onRecordingComplete(
        audioUrl,
        recordingTime,
        fileSize,
        selectedPatient.id,
        selectedPatient.name
      )
    } catch (err: any) {
      console.error('[EnhancedAudioRecorder] Upload error:', err)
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

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // Estimar tamanho baseado na duração (WAV ~176KB/s para 44100Hz mono 16-bit)
  const estimatedSize = recordingTime * 88200 // bytes por segundo

  // Cleanup ao desmontar
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
    }
  }, [audioUrl])

  // Seletor de Paciente
  if (showPatientSelector) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-neutral-900 mb-2">Selecionar Paciente</h2>
            <p className="text-neutral-600">Escolha o paciente para esta gravacao</p>
          </div>

          {/* Busca */}
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
            <input
              type="text"
              placeholder="Buscar por nome ou email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              autoFocus
            />
          </div>

          {/* Lista de Pacientes */}
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {filteredPatients.length === 0 ? (
              <div className="text-center py-12">
                <User className="w-12 h-12 text-neutral-400 mx-auto mb-3" />
                <p className="text-neutral-600">Nenhum paciente encontrado</p>
              </div>
            ) : (
              filteredPatients.map((patient) => (
                <button
                  key={patient.id}
                  onClick={() => handleSelectPatient(patient)}
                  className="w-full flex items-center gap-4 p-4 border-2 border-neutral-200 rounded-lg hover:border-primary-500 hover:bg-primary-50 transition-all text-left"
                >
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-bold text-lg shadow-lg">
                    {patient.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-neutral-900">{patient.name}</p>
                    {patient.email && (
                      <p className="text-sm text-neutral-500">{patient.email}</p>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Acoes */}
          <div className="mt-6 flex gap-3">
            <button
              onClick={onCancel}
              className="flex-1 px-4 py-3 border-2 border-neutral-300 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors font-medium"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Interface de Gravacao
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-8">
        {/* Header com Paciente */}
        <div className="mb-6 flex items-center gap-4 pb-6 border-b border-neutral-200">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
            {selectedPatient?.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">Gravacao de Consulta</h2>
            <p className="text-neutral-600">Paciente: <span className="font-semibold">{selectedPatient?.name}</span></p>
          </div>
        </div>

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

        {/* Area de Gravacao */}
        {!audioBlob ? (
          <div className="space-y-6">
            {/* Timer e Status */}
            <div className="text-center">
              <div className="text-6xl font-mono font-bold text-neutral-900 mb-2">
                {formatTime(recordingTime)}
              </div>
              <div className="flex items-center justify-center gap-2">
                {isRecording && !isPaused && (
                  <div className="flex items-center gap-2 px-4 py-2 bg-error-50 text-error-600 rounded-full">
                    <div className="w-3 h-3 bg-error-500 rounded-full animate-pulse" />
                    <span className="text-sm font-medium">Gravando</span>
                  </div>
                )}
                {isPaused && (
                  <div className="px-4 py-2 bg-warning-50 text-warning-600 rounded-full text-sm font-medium">
                    Pausado
                  </div>
                )}
              </div>
            </div>

            {/* Estimativa de Tamanho */}
            {isRecording && (
              <div className="text-center">
                <p className="text-sm text-neutral-600">
                  Tamanho estimado: <span className="font-semibold">{formatSize(estimatedSize)}</span>
                </p>
              </div>
            )}

            {/* Controles de Gravacao */}
            <div className="flex justify-center gap-4">
              {!isRecording ? (
                <button
                  onClick={startRecording}
                  className="flex items-center gap-3 px-8 py-4 bg-primary-600 hover:bg-primary-700 text-white rounded-xl transition-colors shadow-lg shadow-primary-600/30 font-medium text-lg"
                >
                  <Mic className="w-6 h-6" />
                  Iniciar Gravacao
                </button>
              ) : (
                <>
                  {!isPaused ? (
                    <button
                      onClick={pauseRecording}
                      className="flex items-center gap-2 px-6 py-3 bg-warning-500 hover:bg-warning-600 text-white rounded-xl transition-colors font-medium"
                    >
                      <Pause className="w-5 h-5" />
                      Pausar
                    </button>
                  ) : (
                    <button
                      onClick={resumeRecording}
                      className="flex items-center gap-2 px-6 py-3 bg-success-500 hover:bg-success-600 text-white rounded-xl transition-colors font-medium"
                    >
                      <Play className="w-5 h-5" />
                      Retomar
                    </button>
                  )}
                  <button
                    onClick={stopRecording}
                    className="flex items-center gap-2 px-6 py-3 bg-error-500 hover:bg-error-600 text-white rounded-xl transition-colors font-medium"
                  >
                    <Square className="w-5 h-5" />
                    Parar
                  </button>
                </>
              )}
            </div>

            {/* Botao Cancelar */}
            {!isRecording && (
              <div className="flex justify-center">
                <button
                  onClick={onCancel}
                  className="px-6 py-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        ) : (
          // Preview Pos-Gravacao
          <div className="space-y-6">
            <div className="bg-success-50 border border-success-200 rounded-xl p-4">
              <div className="flex items-center gap-2 text-success-700 mb-2">
                <div className="w-2 h-2 bg-success-500 rounded-full" />
                <span className="font-semibold">Gravacao Concluida</span>
              </div>
              <p className="text-sm text-success-600">
                Duracao: {formatTime(recordingTime)} - Tamanho: {formatSize(audioBlob.size)}
              </p>
            </div>

            {/* Nome do Arquivo */}
            <div className="bg-neutral-50 rounded-xl p-4">
              <p className="text-sm font-medium text-neutral-700 mb-2">Nome do Arquivo:</p>
              <p className="text-sm text-neutral-900 font-mono bg-white px-3 py-2 rounded border border-neutral-200">
                {selectedPatient ? `consulta_${selectedPatient.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}.wav` : 'Selecione um paciente'}
              </p>
            </div>

            {/* Player de Preview */}
            {audioUrl && (
              <div>
                <audio src={audioUrl} controls className="w-full" />
              </div>
            )}

            {/* Upload Progress */}
            {isUploading && (
              <div>
                <div className="flex justify-between text-sm text-neutral-600 mb-2">
                  <span>Fazendo upload...</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-600 transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Acoes */}
            <div className="flex gap-3">
              <button
                onClick={resetRecording}
                className="flex-1 px-6 py-3 border-2 border-neutral-300 text-neutral-700 rounded-xl hover:bg-neutral-50 transition-colors font-medium"
                disabled={isUploading}
              >
                Regravar
              </button>
              <button
                onClick={handleUpload}
                disabled={isUploading}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-xl transition-colors font-medium shadow-lg shadow-primary-600/30 disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    Salvar Gravacao
                  </>
                )}
              </button>
            </div>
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
      </div>
    </div>
  )
}
