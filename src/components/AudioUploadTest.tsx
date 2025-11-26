/**
 * AudioUploadTest.tsx
 * Componente para upload de arquivos de audio externos
 * Usado para testar limites de upload (ate 100GB)
 */

import { useState, useRef } from 'react'
import { Upload, FileAudio, Loader2, CheckCircle, XCircle, HardDrive, Clock } from 'lucide-react'
import { uploadConsultationRecording } from '../lib/storage-service'
import { useAuth } from '../hooks/useAuth'

interface UploadStatus {
  status: 'idle' | 'uploading' | 'success' | 'error'
  message: string
  progress: number
  url?: string
  duration?: number
}

export default function AudioUploadTest() {
  const { user } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>({
    status: 'idle',
    message: '',
    progress: 0
  })
  const [startTime, setStartTime] = useState<number | null>(null)

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000)
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`
    }
    return `${seconds}s`
  }

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      setUploadStatus({ status: 'idle', message: '', progress: 0 })
    }
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const file = event.dataTransfer.files?.[0]
    if (file) {
      setSelectedFile(file)
      setUploadStatus({ status: 'idle', message: '', progress: 0 })
    }
  }

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
  }

  const handleUpload = async () => {
    if (!selectedFile || !user) {
      setUploadStatus({
        status: 'error',
        message: 'Selecione um arquivo e faca login',
        progress: 0
      })
      return
    }

    setStartTime(Date.now())
    setUploadStatus({
      status: 'uploading',
      message: 'Iniciando upload...',
      progress: 0
    })

    // Simular progresso (o Supabase SDK nao tem callback de progresso nativo)
    const progressInterval = setInterval(() => {
      setUploadStatus(prev => ({
        ...prev,
        progress: Math.min(prev.progress + 2, 90)
      }))
    }, 500)

    try {
      console.log('[AudioUploadTest] Iniciando upload:', {
        name: selectedFile.name,
        size: formatFileSize(selectedFile.size),
        type: selectedFile.type
      })

      // Converter File para Blob
      const audioBlob = new Blob([selectedFile], { type: selectedFile.type || 'audio/webm' })

      const result = await uploadConsultationRecording(
        user.id,
        `teste_${selectedFile.name.replace(/\.[^/.]+$/, '')}`,
        audioBlob,
        {
          onRetry: (attempt, error) => {
            console.log(`[AudioUploadTest] Retry ${attempt}:`, error.message)
            setUploadStatus(prev => ({
              ...prev,
              message: `Tentativa ${attempt + 1}...`,
              progress: 10
            }))
          }
        }
      )

      clearInterval(progressInterval)
      const duration = Date.now() - (startTime || Date.now())

      setUploadStatus({
        status: 'success',
        message: `Upload concluido! ${formatFileSize(selectedFile.size)} em ${formatDuration(duration)}`,
        progress: 100,
        url: result.audioUrl,
        duration
      })

      console.log('[AudioUploadTest] Upload bem-sucedido:', result)
    } catch (error: any) {
      clearInterval(progressInterval)
      console.error('[AudioUploadTest] Erro no upload:', error)

      setUploadStatus({
        status: 'error',
        message: error.message || 'Erro desconhecido no upload',
        progress: 0
      })
    }
  }

  const resetUpload = () => {
    setSelectedFile(null)
    setUploadStatus({ status: 'idle', message: '', progress: 0 })
    setStartTime(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-neutral-900 mb-2">
          Teste de Upload de Audio
        </h2>
        <p className="text-neutral-600">
          Envie arquivos de audio para testar o limite de upload (ate 100GB)
        </p>
      </div>

      {/* Area de Drop */}
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onClick={() => fileInputRef.current?.click()}
        className={`
          border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all
          ${selectedFile
            ? 'border-primary-500 bg-primary-50'
            : 'border-neutral-300 hover:border-primary-400 hover:bg-neutral-50'
          }
        `}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,video/mp4,.webm,.wav,.mp3,.m4a,.ogg,.aac"
          onChange={handleFileSelect}
          className="hidden"
        />

        {selectedFile ? (
          <div className="space-y-3">
            <FileAudio className="w-16 h-16 text-primary-500 mx-auto" />
            <div>
              <p className="font-semibold text-neutral-900 text-lg">
                {selectedFile.name}
              </p>
              <div className="flex items-center justify-center gap-4 mt-2 text-sm text-neutral-600">
                <span className="flex items-center gap-1">
                  <HardDrive className="w-4 h-4" />
                  {formatFileSize(selectedFile.size)}
                </span>
                <span className="text-neutral-400">|</span>
                <span>{selectedFile.type || 'Tipo desconhecido'}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <Upload className="w-16 h-16 text-neutral-400 mx-auto" />
            <div>
              <p className="font-semibold text-neutral-700">
                Arraste um arquivo de audio aqui
              </p>
              <p className="text-sm text-neutral-500 mt-1">
                ou clique para selecionar
              </p>
            </div>
            <p className="text-xs text-neutral-400">
              Formatos: WebM, WAV, MP3, M4A, OGG, AAC, MP4
            </p>
          </div>
        )}
      </div>

      {/* Status do Upload */}
      {uploadStatus.status !== 'idle' && (
        <div className={`
          mt-4 p-4 rounded-xl
          ${uploadStatus.status === 'uploading' ? 'bg-blue-50 border border-blue-200' : ''}
          ${uploadStatus.status === 'success' ? 'bg-green-50 border border-green-200' : ''}
          ${uploadStatus.status === 'error' ? 'bg-red-50 border border-red-200' : ''}
        `}>
          <div className="flex items-center gap-3">
            {uploadStatus.status === 'uploading' && (
              <Loader2 className="w-5 h-5 text-blue-600 animate-spin" />
            )}
            {uploadStatus.status === 'success' && (
              <CheckCircle className="w-5 h-5 text-green-600" />
            )}
            {uploadStatus.status === 'error' && (
              <XCircle className="w-5 h-5 text-red-600" />
            )}
            <span className={`
              font-medium
              ${uploadStatus.status === 'uploading' ? 'text-blue-800' : ''}
              ${uploadStatus.status === 'success' ? 'text-green-800' : ''}
              ${uploadStatus.status === 'error' ? 'text-red-800' : ''}
            `}>
              {uploadStatus.message}
            </span>
          </div>

          {/* Barra de Progresso */}
          {uploadStatus.status === 'uploading' && (
            <div className="mt-3">
              <div className="flex justify-between text-sm text-blue-700 mb-1">
                <span>Progresso</span>
                <span>{uploadStatus.progress}%</span>
              </div>
              <div className="h-2 bg-blue-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${uploadStatus.progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Link do arquivo */}
          {uploadStatus.status === 'success' && uploadStatus.url && (
            <div className="mt-3">
              <p className="text-sm text-green-700 mb-2">URL do arquivo:</p>
              <a
                href={uploadStatus.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-600 hover:underline break-all"
              >
                {uploadStatus.url}
              </a>
              {uploadStatus.duration && (
                <p className="text-xs text-green-600 mt-2 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  Tempo de upload: {formatDuration(uploadStatus.duration)}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Botoes de Acao */}
      <div className="mt-6 flex gap-3">
        {selectedFile && uploadStatus.status !== 'uploading' && (
          <button
            onClick={resetUpload}
            className="flex-1 px-4 py-3 border-2 border-neutral-300 text-neutral-700 rounded-xl hover:bg-neutral-50 transition-colors font-medium"
          >
            Limpar
          </button>
        )}
        <button
          onClick={handleUpload}
          disabled={!selectedFile || uploadStatus.status === 'uploading'}
          className={`
            flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-medium transition-colors
            ${!selectedFile || uploadStatus.status === 'uploading'
              ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
              : 'bg-primary-600 hover:bg-primary-700 text-white shadow-lg shadow-primary-600/30'
            }
          `}
        >
          {uploadStatus.status === 'uploading' ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Enviando...
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              Fazer Upload
            </>
          )}
        </button>
      </div>

      {/* Info sobre limites */}
      <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
        <p className="text-sm text-amber-800">
          <strong>Limites configurados:</strong>
        </p>
        <ul className="text-sm text-amber-700 mt-2 space-y-1">
          <li>• Tamanho maximo: 100GB</li>
          <li>• Formatos aceitos: WebM, WAV, MP3, M4A, OGG, AAC, MP4</li>
          <li>• O upload vai direto para o Supabase Storage (sem passar pelo backend)</li>
        </ul>
      </div>
    </div>
  )
}
