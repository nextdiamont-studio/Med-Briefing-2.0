/**
 * EnhancedAudioRecorder.tsx
 * Componente de gravacao de audio ESCALAVEL com selecao de paciente
 *
 * ARQUITETURA 10.1 (ESCALA + RESILIENTE):
 * - Usa useScalableRecorder com flush periodico para IndexedDB
 * - Suporta gravacoes de 3+ horas sem estourar memoria
 * - A cada 10 minutos, chunks sao salvos em IndexedDB e memoria e liberada
 * - SEM conversao WAV - mantem WebM original (mais eficiente)
 * - Upload com retry automatico e backoff exponencial
 * - Fallback de download local para garantir que audio nunca seja perdido
 * - Mantém compatibilidade com iOS Safari (minimal-ui)
 */

import { useState, useEffect, useRef } from 'react'
import { Mic, Square, Pause, Play, Upload, Loader2, User, Search, Zap, AlertTriangle, Database, Download, RefreshCw, Shield, CheckCircle2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { uploadConsultationRecording } from '../lib/storage-service'
import { useAuth } from '../hooks/useAuth'
import { useScalableRecorder, isIOS, isSafari, isRunningAsPWA } from '../hooks/useScalableRecorder'
import { audioChunkStorage, type PendingUpload } from '../lib/audio-chunk-storage'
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
  const [retryCount, setRetryCount] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploadFailed, setUploadFailed] = useState(false)

  // Estado de proteção contra perda de dados
  const [pendingUploadId, setPendingUploadId] = useState<string | null>(null)
  const [isSavedLocally, setIsSavedLocally] = useState(false)
  const [autoDownloadTriggered, setAutoDownloadTriggered] = useState(false)
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([])
  const downloadTriggeredRef = useRef(false)

  // Hook de gravacao escalavel (suporta 3+ horas)
  const {
    startRecording: startSimpleRecording,
    stopRecording: stopSimpleRecording,
    pauseRecording,
    resumeRecording,
    downloadLocally,
    isRecording,
    isPaused,
    isProcessing,
    duration: recordingTime,
    error: recorderError,
    savedChunks,
  } = useScalableRecorder({
    onError: (err) => {
      console.error('[EnhancedAudioRecorder] Erro do recorder:', err)
      setError(err.message)
    },
    onFlush: (chunkIndex, totalDuration) => {
      console.log(`[EnhancedAudioRecorder] Flush #${chunkIndex} concluido (${totalDuration}s total)`)
    }
  })

  // Carregar pacientes
  useEffect(() => {
    loadPatients()
  }, [user])

  // Verificar uploads pendentes ao carregar
  useEffect(() => {
    checkPendingUploads()
  }, [])

  const checkPendingUploads = async () => {
    try {
      const pending = await audioChunkStorage.getAllPendingUploads()
      setPendingUploads(pending)
      if (pending.length > 0) {
        console.log(`[EnhancedAudioRecorder] ${pending.length} uploads pendentes encontrados`)
      }
    } catch (err) {
      console.error('[EnhancedAudioRecorder] Erro ao verificar uploads pendentes:', err)
    }
  }

  // Sincroniza erro do recorder
  useEffect(() => {
    if (recorderError) {
      setError(recorderError)
    }
  }, [recorderError])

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
      const success = await startSimpleRecording()

      if (!success) {
        if (!error) {
          setError('Erro ao iniciar gravacao. Verifique as permissoes do navegador.')
        }
        return
      }

      console.log('[EnhancedAudioRecorder] Gravacao iniciada')
    } catch (err) {
      console.error('Erro ao iniciar gravacao:', err)
      setError('Erro ao acessar microfone. Verifique as permissoes do navegador.')
    }
  }

  const stopRecording = async () => {
    if (!isRecording) return

    try {
      const result = await stopSimpleRecording()

      if (result) {
        setAudioBlob(result.blob)
        setAudioUrl(URL.createObjectURL(result.blob))

        // PROTEÇÃO: Salva o blob em IndexedDB antes de qualquer coisa
        // Isso garante que mesmo se o upload falhar, o áudio não será perdido
        try {
          const pendingId = await audioChunkStorage.savePendingUpload(
            `rec_${Date.now()}`,
            result.blob,
            result.blob.type || 'audio/webm',
            result.duration,
            selectedPatient?.id,
            selectedPatient?.name
          )
          setPendingUploadId(pendingId)
          console.log('[EnhancedAudioRecorder] Áudio salvo em IndexedDB para proteção:', pendingId)
        } catch (saveErr) {
          console.error('[EnhancedAudioRecorder] Erro ao salvar backup em IndexedDB:', saveErr)
          // Continua mesmo assim - o blob ainda está em memória
        }

        console.log('[EnhancedAudioRecorder] Gravacao finalizada:', {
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

  const handleUpload = async () => {
    if (!audioBlob || !selectedPatient || !user) {
      setError('Erro: audio, paciente ou usuario nao identificado')
      return
    }

    setIsUploading(true)
    setUploadProgress(0)
    setRetryCount(0)
    setUploadFailed(false)
    setError(null)

    // Marca o pending upload como "uploading"
    if (pendingUploadId) {
      try {
        await audioChunkStorage.updatePendingUploadStatus(pendingUploadId, 'uploading')
      } catch (e) {
        console.warn('[EnhancedAudioRecorder] Erro ao atualizar status pending:', e)
      }
    }

    try {
      console.log('[EnhancedAudioRecorder] Starting upload for patient:', selectedPatient.name)

      // Simular progresso de upload
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 5, 85))
      }, 300)

      // Upload usando storage-service centralizado COM RETRY
      const { audioUrl, filePath, fileSize } = await uploadConsultationRecording(
        user.id,
        selectedPatient.name,
        audioBlob,
        {
          onRetry: (attempt, error) => {
            console.log(`[EnhancedAudioRecorder] Retry ${attempt}:`, error.message)
            setRetryCount(attempt)
            setUploadProgress(10) // Reseta progresso no retry
          }
        }
      )

      clearInterval(progressInterval)
      setUploadProgress(100)

      console.log('[EnhancedAudioRecorder] Upload successful:', {
        audioUrl,
        filePath,
        fileSize,
      })

      // Upload bem-sucedido: remove o pending upload do IndexedDB
      if (pendingUploadId) {
        try {
          await audioChunkStorage.removePendingUpload(pendingUploadId)
          console.log('[EnhancedAudioRecorder] Pending upload removido após sucesso')
        } catch (e) {
          console.warn('[EnhancedAudioRecorder] Erro ao remover pending upload:', e)
        }
      }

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

      // Marca o pending upload como "failed"
      if (pendingUploadId) {
        try {
          await audioChunkStorage.updatePendingUploadStatus(pendingUploadId, 'failed', err.message)
        } catch (e) {
          console.warn('[EnhancedAudioRecorder] Erro ao atualizar status failed:', e)
        }
      }

      // DOWNLOAD AUTOMÁTICO para garantir que o usuário não perca os dados
      if (!downloadTriggeredRef.current && audioBlob && selectedPatient) {
        downloadTriggeredRef.current = true
        setAutoDownloadTriggered(true)
        console.log('[EnhancedAudioRecorder] Iniciando download automático de proteção...')
        // Download assíncrono - não bloqueia o fluxo
        downloadLocally(audioBlob, selectedPatient.name).catch(downloadErr => {
          console.error('[EnhancedAudioRecorder] Erro no download automático:', downloadErr)
        })
      }

      setError(`Erro ao fazer upload: ${err.message}. O áudio foi baixado automaticamente para seu dispositivo como proteção.`)
      setUploadFailed(true)
      setIsUploading(false)
    }
  }

  // Função para download local (fallback) - suporta arquivos de qualquer tamanho
  const handleDownloadLocal = async () => {
    if (audioBlob && selectedPatient) {
      await downloadLocally(audioBlob, selectedPatient.name)
      setIsSavedLocally(true)
      setError(null)
    }
  }

  // Função para baixar um upload pendente do IndexedDB
  const handleDownloadPendingUpload = async (upload: PendingUpload) => {
    try {
      downloadLocally(upload.blob, upload.patientName || 'gravacao')
      // Remove da lista de pendentes após download
      await audioChunkStorage.removePendingUpload(upload.id)
      setPendingUploads(prev => prev.filter(u => u.id !== upload.id))
    } catch (err) {
      console.error('[EnhancedAudioRecorder] Erro ao baixar upload pendente:', err)
    }
  }

  const resetRecording = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
    }
    setAudioBlob(null)
    setAudioUrl(null)
    setError(null)
    setUploadFailed(false)
    setRetryCount(0)
    setUploadProgress(0)
    setPendingUploadId(null)
    setIsSavedLocally(false)
    setAutoDownloadTriggered(false)
    downloadTriggeredRef.current = false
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

  // Estimar tamanho baseado na duracao (WAV ~32KB/s para 16kHz mono 16-bit)
  const estimatedSize = recordingTime * 32000 // bytes por segundo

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

        {/* Alerta de uploads pendentes */}
        {pendingUploads.length > 0 && !audioBlob && (
          <div className="mb-6 bg-amber-50 border border-amber-300 rounded-lg p-4">
            <div className="flex items-center gap-2 text-amber-800 mb-3">
              <AlertTriangle className="w-5 h-5" />
              <span className="font-semibold">Gravações não enviadas encontradas</span>
            </div>
            <p className="text-sm text-amber-700 mb-3">
              Existem {pendingUploads.length} gravação(ões) que não foram enviadas. Baixe para não perder os dados.
            </p>
            <div className="space-y-2">
              {pendingUploads.slice(0, 3).map(upload => (
                <div key={upload.id} className="flex items-center justify-between bg-white p-2 rounded border border-amber-200">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">
                      {upload.patientName || 'Paciente desconhecido'}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {Math.floor(upload.duration / 60)}min - {new Date(upload.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDownloadPendingUpload(upload)}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white text-sm rounded-lg transition-colors flex items-center gap-1"
                  >
                    <Download className="w-4 h-4" />
                    Baixar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Erro */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div>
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

        {/* Indicador de gravacao ativa */}
        {isRecording && (
          <div className="mb-6 bg-green-50 border border-green-300 text-green-800 p-3 rounded-lg flex items-center gap-3">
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
        {isProcessing && (
          <div className="mb-6 bg-blue-50 border border-blue-300 text-blue-800 p-3 rounded-lg flex items-center gap-3">
            <Loader2 className="w-5 h-5 flex-shrink-0 animate-spin" />
            <div>
              <p className="font-semibold text-sm">Processando Audio</p>
              <p className="text-xs mt-0.5">
                Convertendo e concatenando {savedChunks} segmentos de audio...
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
                {selectedPatient ? `consulta_${selectedPatient.name.toLowerCase().replace(/[^a-z0-9]/g, '-')}.webm` : 'Selecione um paciente'}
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
                  <span className="flex items-center gap-2">
                    {retryCount > 0 ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Tentativa {retryCount + 1}...
                      </>
                    ) : (
                      'Fazendo upload...'
                    )}
                  </span>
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

            {/* Indicador de proteção automática */}
            {pendingUploadId && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-3">
                <div className="flex items-center gap-2 text-green-700">
                  <Shield className="w-5 h-5" />
                  <div>
                    <p className="text-sm font-medium">Áudio protegido</p>
                    <p className="text-xs text-green-600">Salvo automaticamente no dispositivo. Seus dados estão seguros.</p>
                  </div>
                </div>
              </div>
            )}

            {/* Botao de Download Local (sempre visivel como fallback) */}
            <div className={`rounded-xl p-4 ${isSavedLocally || autoDownloadTriggered ? 'bg-green-50 border border-green-200' : 'bg-blue-50 border border-blue-200'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isSavedLocally || autoDownloadTriggered ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  ) : (
                    <Download className="w-5 h-5 text-blue-600" />
                  )}
                  <div>
                    <p className={`text-sm font-medium ${isSavedLocally || autoDownloadTriggered ? 'text-green-900' : 'text-blue-900'}`}>
                      {isSavedLocally || autoDownloadTriggered ? 'Salvo Localmente' : 'Salvar Localmente'}
                    </p>
                    <p className={`text-xs ${isSavedLocally || autoDownloadTriggered ? 'text-green-700' : 'text-blue-700'}`}>
                      {isSavedLocally || autoDownloadTriggered
                        ? 'O áudio foi baixado para seu dispositivo'
                        : 'Baixe o áudio para seu dispositivo como segurança'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleDownloadLocal}
                  disabled={isUploading}
                  className={`px-4 py-2 text-white text-sm rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2 ${
                    isSavedLocally || autoDownloadTriggered
                      ? 'bg-green-600 hover:bg-green-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  <Download className="w-4 h-4" />
                  {isSavedLocally || autoDownloadTriggered ? 'Baixar Novamente' : 'Baixar'}
                </button>
              </div>
            </div>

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
                    {retryCount > 0 ? `Retry ${retryCount + 1}...` : 'Enviando...'}
                  </>
                ) : uploadFailed ? (
                  <>
                    <RefreshCw className="w-5 h-5" />
                    Tentar Novamente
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
                  Adicione este app a Tela de Inicio para gravar com a tela bloqueada.
                  Toque em Compartilhar → Adicionar a Tela de Inicio.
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
