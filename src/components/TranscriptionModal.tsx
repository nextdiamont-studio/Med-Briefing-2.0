import { useState, useEffect } from 'react';
import { X, Download, FileText, Loader2, Copy, CheckCircle2, Brain } from 'lucide-react';
import type { Recording } from '../lib/types';
import { downloadTranscription } from '../lib/transcription-service';

interface TranscriptionModalProps {
  recording: Recording;
  onClose: () => void;
  onAnalyze?: () => void;
}

export function TranscriptionModal({ recording, onClose, onAnalyze }: TranscriptionModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [transcriptionText, setTranscriptionText] = useState(recording.transcription_text || '');
  const [copied, setCopied] = useState(false);

  const loadTranscription = async () => {
    if (transcriptionText || !recording.transcription_url) return;
    setIsLoading(true);
    try {
      const text = await downloadTranscription(recording.audio_file_path.replace('.webm', '.txt'));
      setTranscriptionText(text);
    } catch (error) {
      console.error('Erro ao carregar transcrição:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = () => {
    if (!transcriptionText) return;
    const blob = new Blob([transcriptionText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${recording.name.replace(/[^a-z0-9]/gi, '-')}-transcricao.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (!transcriptionText) return;
    try {
      await navigator.clipboard.writeText(transcriptionText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Erro ao copiar:', error);
    }
  };

  useEffect(() => { loadTranscription(); }, []);

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const wordCount = transcriptionText.split(/\s+/).filter(Boolean).length;
  const charCount = transcriptionText.length;

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl max-w-5xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between p-6 border-b border-[#F0FDF4]">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-[4px] bg-[#DCFCE7] flex items-center justify-center flex-shrink-0">
                <FileText className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
              </div>
              <div>
                <h2 className="text-[18px] font-bold text-[#414749]">Transcrição</h2>
                <p className="text-[13px] text-[#6B7A7D]">{recording.name}</p>
              </div>
            </div>

            <div className="flex items-center gap-5 text-[12px] font-mono text-[#6B7A7D] mt-3">
              <div className="flex items-center gap-1.5">
                <span className="uppercase tracking-wider">Duração:</span>
                <span className="tabular-nums text-[#414749]">{formatDuration(recording.duration_seconds)}</span>
              </div>
              {transcriptionText && (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="uppercase tracking-wider">Palavras:</span>
                    <span className="tabular-nums text-[#414749]">{wordCount.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="uppercase tracking-wider">Caracteres:</span>
                    <span className="tabular-nums text-[#414749]">{charCount.toLocaleString()}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="w-10 h-10 text-[#22C55E] animate-spin mb-4" strokeWidth={1.75} />
              <p className="text-[13.5px] text-[#6B7A7D]">Carregando transcrição...</p>
            </div>
          ) : transcriptionText ? (
            <div className="bg-[#F0FDF4] rounded-[14px] p-6 border border-[#DCFCE7]">
              <pre className="whitespace-pre-wrap font-sans text-[14px] text-[#414749] leading-relaxed">
                {transcriptionText}
              </pre>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-16">
              <FileText className="w-14 h-14 text-[#6B7A7D] mb-4" strokeWidth={1.5} />
              <p className="text-[13.5px] text-[#6B7A7D]">Nenhuma transcrição disponível</p>
            </div>
          )}
        </div>

        <div className="border-t border-[#F0FDF4] p-6">
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={onClose}
              className="px-4 py-2.5 border-[1.5px] border-[#DCFCE7] text-[#6B7A7D] hover:bg-[#F0FDF4] rounded-[14px] transition-colors font-semibold text-[13px]"
            >
              Fechar
            </button>

            {transcriptionText && (
              <button
                onClick={handleCopy}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#414749] rounded-[14px] transition-colors font-semibold text-[13px]"
              >
                {copied ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E]" strokeWidth={2} />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" strokeWidth={1.75} />
                    Copiar
                  </>
                )}
              </button>
            )}

            {transcriptionText && (
              <button
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[13px]"
              >
                <Download className="w-4 h-4" strokeWidth={2} />
                Baixar TXT
              </button>
            )}

            {transcriptionText && onAnalyze && (
              <button
                onClick={onAnalyze}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[14px] transition-colors font-semibold text-[13px]"
              >
                <Brain className="w-4 h-4" strokeWidth={2} />
                Analisar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
