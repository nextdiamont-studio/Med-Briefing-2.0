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
          waveColor: '#E0F7FB',
          progressColor: '#1AB4D7',
          cursorColor: '#0D8FAD',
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
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[24px] shadow-xl max-w-4xl w-full p-7">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-[20px] font-bold text-[#414749]">Reprodução de Áudio</h2>
            <p className="text-[13px] text-[#6B7A7D] mt-0.5 font-mono">
              {new Date(consultationDate).toLocaleDateString('pt-BR', {
                day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
              })}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            {!isLoading && !error && (
              <button
                onClick={handleDownload}
                className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors"
                title="Baixar áudio"
              >
                <Download className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </button>
            )}
            <button
              onClick={handleClose}
              className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] p-3.5 mb-5 flex items-start gap-2.5">
            <X className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
            <p className="text-[13px] text-[#DC2626]">{error}</p>
          </div>
        )}

        {isLoading && !error && (
          <div className="flex flex-col items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-[#1AB4D7] mb-4" strokeWidth={1.75} />
            {downloadPhase === 'downloading' && (
              <>
                <p className="text-[13.5px] text-[#414749] mb-3">
                  Baixando áudio do servidor
                  {fileSizeMB !== null && <span className="font-mono ml-1 text-[#6B7A7D]">({fileSizeMB} MB)</span>}
                </p>
                <div className="w-64 h-2 bg-[#E0F7FB] rounded-full overflow-hidden mb-2">
                  <div
                    className="h-full bg-[#1AB4D7] rounded-full transition-all duration-300"
                    style={{ width: `${downloadProgress}%` }}
                  />
                </div>
                <p className="text-[11.5px] font-mono text-[#6B7A7D] tabular-nums">
                  {downloadProgress}% concluído
                </p>
              </>
            )}
            {downloadPhase === 'decoding' && (
              <>
                <p className="text-[13.5px] text-[#414749]">Decodificando waveform</p>
                <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-1">
                  Preparando controles
                </p>
              </>
            )}
          </div>
        )}

        <div style={{ display: isLoading || error ? 'none' : 'block' }}>
          <div className="space-y-5">
            <div className="bg-[#F0F8FA] rounded-[14px] p-4 border border-[#E0F7FB]">
              <div ref={waveformRef} className="w-full" />
              <p className="text-[11.5px] font-mono text-[#6B7A7D] text-center mt-3">
                Clique na onda para navegar
              </p>
            </div>

            <div className="flex items-center justify-between px-2">
              <div className="text-center">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">Tempo Atual</p>
                <p className="text-[24px] font-mono font-bold text-[#1AB4D7] tabular-nums">
                  {formatTime(currentTime)}
                </p>
              </div>
              <div className="text-center px-4">
                <div className="w-px h-12 bg-[#E0F7FB] mx-auto" />
              </div>
              <div className="text-center">
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-1">Duração Total</p>
                <p className="text-[24px] font-mono font-bold text-[#414749] tabular-nums">
                  {formatTime(totalDuration)}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                onClick={() => skip(-15)}
                className="p-3 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-full transition-colors"
                title="Retroceder 15s"
              >
                <SkipBack className="w-6 h-6" strokeWidth={1.75} />
              </button>

              <button
                onClick={togglePlay}
                className="p-5 bg-[#1AB4D7] hover:bg-[#0D8FAD] text-white rounded-full transition-colors shadow-md"
              >
                {isPlaying ? <Pause className="w-9 h-9" strokeWidth={1.75} /> : <Play className="w-9 h-9 ml-1" strokeWidth={1.75} />}
              </button>

              <button
                onClick={() => skip(15)}
                className="p-3 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-full transition-colors"
                title="Avançar 15s"
              >
                <SkipForward className="w-6 h-6" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#F0F8FA]">
              <div className="flex items-center gap-2.5">
                <button
                  onClick={toggleMute}
                  className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors"
                >
                  {isMuted || volume === 0 ? <VolumeX className="w-[18px] h-[18px]" strokeWidth={1.75} /> : <Volume2 className="w-[18px] h-[18px]" strokeWidth={1.75} />}
                </button>
                <input
                  type="range"
                  min="0" max="1" step="0.01"
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  className="w-28 h-2 bg-[#E0F7FB] rounded-full appearance-none cursor-pointer"
                  style={{
                    background: `linear-gradient(to right, #1AB4D7 0%, #1AB4D7 ${(isMuted ? 0 : volume) * 100}%, #E0F7FB ${(isMuted ? 0 : volume) * 100}%, #E0F7FB 100%)`
                  }}
                />
                <span className="text-[11px] font-mono font-medium text-[#6B7A7D] tabular-nums w-10">
                  {Math.round((isMuted ? 0 : volume) * 100)}%
                </span>
              </div>

              <div className="relative">
                <button
                  onClick={() => setShowSpeedMenu(!showSpeedMenu)}
                  className="px-3.5 py-2 text-[12.5px] font-semibold text-[#414749] bg-[#F0F8FA] hover:bg-[#E0F7FB] rounded-[14px] transition-colors border border-[#E0F7FB]"
                >
                  <span className="font-mono">{playbackRate}x</span>
                </button>
                {showSpeedMenu && (
                  <div className="absolute bottom-full right-0 mb-2 bg-white rounded-[14px] shadow-md border border-[#E0F7FB] py-1 min-w-[110px] z-10">
                    {PLAYBACK_RATES.map((rate) => (
                      <button
                        key={rate}
                        onClick={() => selectPlaybackRate(rate)}
                        className={`w-full px-3.5 py-2 text-[12.5px] text-left transition-colors ${
                          rate === playbackRate
                            ? 'bg-[#E0F7FB] text-[#1AB4D7] font-bold'
                            : 'text-[#414749] hover:bg-[#F0F8FA]'
                        }`}
                      >
                        <span className="font-mono">{rate}x</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
