import { useState, useRef, useCallback } from 'react';
import { X, Upload, FileAudio, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { uploadRecording } from '../lib/storage-service';

interface UploadRecordingModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

const SUPPORTED_FORMATS = [
  'audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/wave', 'audio/x-wav',
  'audio/ogg', 'audio/flac', 'audio/aac', 'audio/mp4', 'audio/m4a', 'audio/x-m4a',
  'video/webm', 'video/mp4',
];

const SUPPORTED_EXTENSIONS = ['.webm', '.mp3', '.wav', '.ogg', '.flac', '.aac', '.m4a', '.mp4', '.wma', '.opus'];

export function UploadRecordingModal({ onClose, onSuccess }: UploadRecordingModalProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [recordingName, setRecordingName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const isValidAudioFile = (file: File): boolean => {
    if (SUPPORTED_FORMATS.some(format => file.type.includes(format.split('/')[1]))) return true;
    const extension = '.' + file.name.split('.').pop()?.toLowerCase();
    return SUPPORTED_EXTENSIONS.includes(extension);
  };

  const handleFileSelect = (file: File) => {
    setError('');
    if (!isValidAudioFile(file)) {
      setError(`Formato não suportado. Use: ${SUPPORTED_EXTENSIONS.join(', ')}`);
      return;
    }
    setSelectedFile(file);
    if (!recordingName) {
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
      setRecordingName(nameWithoutExt);
    }
  };

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }, []);
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) handleFileSelect(files[0]);
  }, [recordingName]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) handleFileSelect(files[0]);
  };

  const handleUpload = async () => {
    if (!selectedFile || !recordingName.trim() || !user) {
      setError('Preencha o nome e selecione um arquivo');
      return;
    }
    setIsUploading(true);
    setUploadProgress(0);
    setError('');

    try {
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 500);

      let estimatedDuration = 0;
      if (selectedFile.type.includes('wav')) {
        estimatedDuration = Math.round(selectedFile.size / (176 * 1024));
      } else {
        estimatedDuration = Math.round(selectedFile.size / (16 * 1024));
      }

      const { audioUrl, filePath, fileSize } = await uploadRecording(user.id, recordingName, selectedFile);
      clearInterval(progressInterval);
      setUploadProgress(95);

      const { error: dbError } = await supabase.from('recordings').insert({
        user_id: user.id, name: recordingName, audio_url: audioUrl, audio_file_path: filePath,
        duration_seconds: estimatedDuration, file_size_bytes: fileSize, status: 'saved',
      });

      if (dbError) throw dbError;
      setUploadProgress(100);
      setTimeout(() => { onSuccess(); }, 500);
    } catch (err: any) {
      setError(err.message || 'Erro ao fazer upload do arquivo');
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#414749]/45 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-[24px] shadow-xl max-w-2xl w-full p-7">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-[20px] font-bold text-[#414749]">Subir Gravação</h2>
            <p className="text-[13.5px] text-[#6B7A7D] mt-0.5">
              Faça upload de um arquivo de áudio para transcrição
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isUploading}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-4">
          {error && (
            <div className="bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] p-3.5 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
              <p className="text-[13px] text-[#DC2626]">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
              Nome da Gravação <span className="text-[#EF4444]">*</span>
            </label>
            <input
              type="text"
              value={recordingName}
              onChange={(e) => setRecordingName(e.target.value)}
              disabled={isUploading}
              className="w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#E0F7FB] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#1AB4D7] focus:ring-[3px] focus:ring-[#1AB4D7]/[0.12] disabled:opacity-50"
              placeholder="Ex: Consulta Dr. João - 08/11/2025"
            />
          </div>

          <div>
            <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
              Arquivo de Áudio <span className="text-[#EF4444]">*</span>
            </label>

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isUploading && fileInputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-[14px] p-7 text-center cursor-pointer transition-colors ${
                isDragging
                  ? 'border-[#1AB4D7] bg-[#E0F7FB]'
                  : selectedFile
                    ? 'border-[#22C55E] bg-[#DCFCE7]'
                    : 'border-[#1AB4D7]/40 hover:border-[#1AB4D7] bg-[#F0F8FA] hover:bg-[#E0F7FB]'
              } ${isUploading ? 'pointer-events-none opacity-60' : ''}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={SUPPORTED_EXTENSIONS.join(',')}
                onChange={handleInputChange}
                disabled={isUploading}
                className="hidden"
              />

              {selectedFile ? (
                <div className="space-y-2.5">
                  <div className="w-14 h-14 mx-auto bg-[#DCFCE7] rounded-[14px] flex items-center justify-center">
                    <FileAudio className="w-7 h-7 text-[#22C55E]" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="font-semibold text-[#414749] text-[14px]">{selectedFile.name}</p>
                    <p className="text-[12px] font-mono text-[#6B7A7D] tabular-nums">{formatFileSize(selectedFile.size)}</p>
                  </div>
                  {!isUploading && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setSelectedFile(null); }}
                      className="text-[12px] text-[#EF4444] hover:text-[#DC2626] font-semibold"
                    >
                      Remover arquivo
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="w-14 h-14 mx-auto bg-[#E0F7FB] rounded-[14px] flex items-center justify-center">
                    <Upload className="w-7 h-7 text-[#1AB4D7]" strokeWidth={1.75} />
                  </div>
                  <div>
                    <p className="font-semibold text-[#414749] text-[14px]">
                      Arraste um arquivo ou clique para selecionar
                    </p>
                    <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-1">
                      MP3 · WAV · WebM · M4A · OGG · FLAC · AAC
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-[12px]">
                <span className="text-[#6B7A7D] flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Enviando arquivo...
                </span>
                <span className="text-[#414749] font-mono font-semibold tabular-nums">{uploadProgress}%</span>
              </div>
              <div className="h-2 bg-[#E0F7FB] rounded-full overflow-hidden">
                <div className="h-full bg-[#1AB4D7] transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
              </div>
              {uploadProgress === 100 && (
                <p className="text-[12px] text-[#22C55E] flex items-center gap-1 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2} />
                  Upload concluído!
                </p>
              )}
            </div>
          )}

          <div className="bg-[#E0F7FB] border-l-[3px] border-[#1AB4D7] rounded-[14px] p-3.5">
            <p className="text-[12.5px] text-[#0D8FAD]">
              <strong className="font-semibold">Dica:</strong> Após o upload, você poderá transcrever o áudio com IA e gerar análises.
            </p>
          </div>

          <div className="flex gap-3 pt-3 border-t border-[#F0F8FA]">
            <button
              onClick={onClose}
              disabled={isUploading}
              className="flex-1 px-4 py-2.5 border-[1.5px] border-[#E0F7FB] text-[#6B7A7D] hover:bg-[#F0F8FA] rounded-[14px] transition-colors font-semibold text-[13.5px] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleUpload}
              disabled={!selectedFile || !recordingName.trim() || isUploading}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1AB4D7] hover:bg-[#0D8FAD] text-white rounded-[14px] transition-colors font-semibold text-[13.5px] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUploading ? (
                <><Loader2 className="w-4 h-4 animate-spin" />Enviando...</>
              ) : (
                <><Upload className="w-4 h-4" strokeWidth={2} />Fazer Upload</>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
