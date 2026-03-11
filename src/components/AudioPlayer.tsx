import { useState, useRef, useEffect, useCallback } from 'react'
import { Play, Pause, Volume2, VolumeX, X, Loader2, SkipForward, SkipBack, Download } from 'lucide-react'
import WaveSurfer from 'wavesurfer.js'

interface AudioPlayerProps {
  audioUrl: string
  consultationDate: string
  duration?: number
  onClose: () => void
}

// Cache em memoria para evitar re-download ao reabrir o mesmo audio
const blobCache = new Map<string, string>()

export default function AudioPlayer({
  audioUrl,
  consultationDate,
  duration,
  onClose,
}: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [totalDuration, setTotalDuration] = useState(duration || 0)
  const [volume, setVolume] = useState(1)
  const [isMuted, setIsMuted] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [showSpeedMenu, setShowSpeedMenu] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Progresso de download
  const [downloadProgress, setDownloadProgress] = useState(0)
  const [downloadPhase, setDownloadPhase] = useState<'downloading' | 'decoding' | 'ready'>('downloading')
  const [fileSizeMB, setFileSizeMB] = useState<number | null>(null)

  const waveformRef = useRef<HTMLDivElement>(null)
  const wavesurferRef = useRef<WaveSurfer | null>(null)
  const blobUrlRef = useRef<string | null>(null)

  // Fetch com progresso e cache
  const fetchAudioWithProgress = useCallback(async (url: string): Promise<string> => {
    // Verificar cache primeiro
    const cached = blobCache.get(url)
    if (cached) {
      setDownloadProgress(100)
      setDownloadPhase('decoding')
      return cached
    }

    const response = await fetch(url)
    if (!response.ok) throw new Error(`Falha ao baixar audio: ${response.status}`)

    const contentLength = response.headers.get('content-length')
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0

    if (totalBytes > 0) {
      setFileSizeMB(Math.round(totalBytes / (1024 * 1024) * 10) / 10)
    }

    // Se nao tiver content-length (Supabase nem sempre retorna), faz fetch simples
    if (!totalBytes || !response.body) {
      const blob = await response.blob()
      if (blob.size > 0) {
        setFileSizeMB(Math.round(blob.size / (1024 * 1024) * 10) / 10)
      }
      setDownloadProgress(100)
      setDownloadPhase('decoding')
      const blobUrl = URL.createObjectURL(blob)
      blobCache.set(url, blobUrl)
      return blobUrl
    }

    // Fetch com progresso via ReadableStream
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let receivedBytes = 0

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      chunks.push(value)
      receivedBytes += value.length

      const progress = Math.round((receivedBytes / totalBytes) * 100)
      setDownloadProgress(progress)
    }

    // Montar blob a partir dos chunks
    const blob = new Blob(chunks)
    setDownloadProgress(100)
    setDownloadPhase('decoding')

    const blobUrl = URL.createObjectURL(blob)
    blobCache.set(url, blobUrl)
    return blobUrl
  }, [])

  useEffect(() => {
    if (!waveformRef.current) return

    let cancelled = false

    const init = async () => {
      try {
        // 1. Baixar audio com progresso
        const localBlobUrl = await fetchAudioWithProgress(audioUrl)
        if (cancelled) return

        blobUrlRef.current = localBlobUrl

        // 2. Inicializar WaveSurfer com blob local (muito mais rapido)
        const wavesurfer = WaveSurfer.create({
          container: waveformRef.current!,
          waveColor: '#D1D9E0',
          progressColor: '#4ECDC4',
          cursorColor: '#4ECDC4',
          barWidth: 2,
          barRadius: 3,
          cursorWidth: 2,
          height: 120,
          barGap: 1,
          normalize: true,
          dragToSeek: true,
        })

        if (cancelled) {
          wavesurfer.destroy()
          return
        }

        wavesurferRef.current = wavesurfer

        wavesurfer.on('ready', () => {
          if (cancelled) return
          setTotalDuration(wavesurfer.getDuration())
          setDownloadPhase('ready')
          setIsLoading(false)
        })

        wavesurfer.on('audioprocess', () => {
          setCurrentTime(wavesurfer.getCurrentTime())
        })

        wavesurfer.on('interaction', () => {
          setCurrentTime(wavesurfer.getCurrentTime())
        })

        wavesurfer.on('play', () => setIsPlaying(true))
        wavesurfer.on('pause', () => setIsPlaying(false))

        wavesurfer.on('finish', () => {
          setIsPlaying(false)
          setCurrentTime(0)
          wavesurfer.seekTo(0)
        })

        wavesurfer.on('error', (err) => {
          console.error('WaveSurfer error:', err)
          if (!cancelled) {
            setError('Erro ao decodificar audio. Tente novamente.')
            setIsLoading(false)
          }
        })

        // Carregar do blob local (sem re-download)
        wavesurfer.load(localBlobUrl)
      } catch (err: any) {
        console.error('Erro ao carregar audio:', err)
        if (!cancelled) {
          setError(err.message || 'Erro ao carregar audio.')
          setIsLoading(false)
        }
      }
    }

    init()

    return () => {
      cancelled = true
      if (wavesurferRef.current) {
        wavesurferRef.current.destroy()
        wavesurferRef.current = null
      }
    }
  }, [audioUrl, fetchAudioWithProgress])

  const togglePlay = () => {
    if (!wavesurferRef.current) return
    wavesurferRef.current.playPause()
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!wavesurferRef.current) return
    const newVolume = parseFloat(e.target.value)
    wavesurferRef.current.setVolume(newVolume)
    setVolume(newVolume)
    setIsMuted(newVolume === 0)
  }

  const toggleMute = () => {
    if (!wavesurferRef.current) return
    if (isMuted) {
      wavesurferRef.current.setVolume(volume)
      setIsMuted(false)
    } else {
      wavesurferRef.current.setVolume(0)
      setIsMuted(true)
    }
  }

  const skip = (seconds: number) => {
    if (!wavesurferRef.current) return
    const dur = wavesurferRef.current.getDuration()
    const cur = wavesurferRef.current.getCurrentTime()
    const newTime = Math.max(0, Math.min(dur, cur + seconds))
    wavesurferRef.current.seekTo(newTime / dur)
  }

  const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]

  const selectPlaybackRate = (rate: number) => {
    if (!wavesurferRef.current) return
    wavesurferRef.current.setPlaybackRate(rate)
    setPlaybackRate(rate)
    setShowSpeedMenu(false)
  }

  const formatTime = (seconds: number): string => {
    if (!seconds || isNaN(seconds)) return '00:00:00'
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const handleClose = () => {
    if (wavesurferRef.current) {
      wavesurferRef.current.stop()
    }
    onClose()
  }

  const handleDownload = async () => {
    try {
      const cachedUrl = blobCache.get(audioUrl)
      if (cachedUrl) {
        const link = document.createElement('a')
        link.href = cachedUrl
        link.download = `audio_consulta_${new Date(consultationDate).toISOString().split('T')[0]}.webm`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
      }
    } catch {
      // fallback silencioso
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">Reproducao de Audio</h2>
            <p className="text-sm text-neutral-600 mt-1">
              Consulta: {new Date(consultationDate).toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isLoading && !error && (
              <button
                onClick={handleDownload}
                className="p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
                title="Baixar audio"
              >
                <Download className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={handleClose}
              className="p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {/* Loading State com progresso */}
        {isLoading && !error && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-10 h-10 animate-spin text-primary-600 mb-4" />

            {downloadPhase === 'downloading' && (
              <>
                <p className="text-neutral-600 mb-3">
                  Baixando audio do servidor...
                  {fileSizeMB !== null && ` (${fileSizeMB} MB)`}
                </p>
                {/* Barra de progresso */}
                <div className="w-64 h-2 bg-neutral-200 rounded-full overflow-hidden mb-2">
                  <div
                    className="h-full bg-primary-500 rounded-full transition-all duration-300"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
                <p className="text-xs text-neutral-500">
                  {downloadProgress}% concluido
                </p>
              </>
            )}

            {downloadPhase === 'decoding' && (
              <>
                <p className="text-neutral-600">Decodificando waveform do audio...</p>
                <p className="text-xs text-neutral-500 mt-2">
                  Preparando visualizacao e controles
                </p>
              </>
            )}
          </div>
        )}

        {/* Waveform - sempre renderizado (hidden quando loading) para o WaveSurfer ter o container */}
        <div style={{ display: isLoading || error ? 'none' : 'block' }}>
          <div className="space-y-6">
            {/* Waveform Visualization */}
            <div className="bg-gradient-to-b from-neutral-50 to-white rounded-xl p-4 border border-neutral-200">
              <div ref={waveformRef} className="w-full" />
              <p className="text-xs text-neutral-500 text-center mt-3">
                Clique ou arraste na forma de onda para navegar livremente | Zonas escuras = fala intensa | Zonas claras = silencio/pausas
              </p>
            </div>

            {/* Time Display */}
            <div className="flex items-center justify-between px-2">
              <div className="text-center">
                <p className="text-xs text-neutral-500 mb-1">Tempo Atual</p>
                <p className="text-2xl font-mono font-bold text-primary-600">
                  {formatTime(currentTime)}
                </p>
              </div>
              <div className="text-center px-4">
                <div className="w-px h-12 bg-neutral-200 mx-auto" />
              </div>
              <div className="text-center">
                <p className="text-xs text-neutral-500 mb-1">Duracao Total</p>
                <p className="text-2xl font-mono font-bold text-neutral-700">
                  {formatTime(totalDuration)}
                </p>
              </div>
            </div>

            {/* Main Controls */}
            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                onClick={() => skip(-15)}
                className="p-3 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-full transition-colors"
                title="Retroceder 15s"
              >
                <SkipBack className="w-6 h-6" />
              </button>

              <button
                onClick={togglePlay}
                className="p-5 bg-primary-600 hover:bg-primary-700 text-white rounded-full transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
              >
                {isPlaying ? (
                  <Pause className="w-10 h-10" />
                ) : (
                  <Play className="w-10 h-10 ml-1" />
                )}
              </button>

              <button
                onClick={() => skip(15)}
                className="p-3 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-full transition-colors"
                title="Avancar 15s"
              >
                <SkipForward className="w-6 h-6" />
              </button>
            </div>

            {/* Secondary Controls */}
            <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
              {/* Volume Control */}
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleMute}
                  className="p-2 text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-5 h-5" />
                  ) : (
                    <Volume2 className="w-5 h-5" />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="w-32 h-2 bg-neutral-200 rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, #4f46e5 0%, #4f46e5 ${(isMuted ? 0 : volume) * 100}%, #e5e7eb ${(isMuted ? 0 : volume) * 100}%, #e5e7eb 100%)`
                  }}
                />
                <span className="text-xs font-medium text-neutral-600 w-10">
                  {Math.round((isMuted ? 0 : volume) * 100)}%
                </span>
              </div>

              {/* Playback Speed */}
              <div className="relative">
                <button
                  onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                  className="px-4 py-2 text-sm font-semibold text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors border border-neutral-300"
                  title="Ajustar velocidade de reproducao"
                >
                  Velocidade: {playbackRate}x
                </button>
                {showSpeedMenu && (
                  <div className="absolute bottom-full right-0 mb-2 bg-white rounded-lg shadow-xl border border-neutral-200 py-1 min-w-[120px] z-10">
                    {PLAYBACK_RATES.map((rate) => (
                      <button
                        key={rate}
                        onClick={() => selectPlaybackRate(rate)}
                        className={`w-full px-4 py-2 text-sm text-left transition-colors ${
                          rate === playbackRate
                            ? 'bg-primary-50 text-primary-700 font-bold'
                            : 'text-neutral-700 hover:bg-neutral-100'
                        }`}
                      >
                        {rate}x {rate === 1 ? '(normal)' : rate < 1 ? '(lento)' : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Info */}
            <div className="text-xs text-neutral-500 text-center pt-2">
              <p className="text-primary-600 font-medium">
                Use a visualizacao de onda para identificar momentos importantes da consulta
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
