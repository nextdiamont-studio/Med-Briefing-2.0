import { useState, useRef, useCallback } from 'react';
import { X, Upload, FileAudio, Loader2, CheckCircle2, AlertTriangle, File } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import { uploadRecording } from '../lib/storage-service';

interface UploadRecordingModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

// Formatos de áudio suportados
const SUPPORTED_FORMATS = [
  'audio/webm',
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/ogg',
  'audio/flac',
  'audio/aac',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'video/webm', // WebM pode conter apenas áudio
  'video/mp4',  // MP4 pode conter apenas áudio
];

const SUPPORTED_EXTENSIONS = [
  '.webm', '.mp3', '.wav', '.ogg', '.flac', '.aac', '.m4a', '.mp4', '.wma', '.opus'
];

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
    // Verifica pelo tipo MIME
    if (SUPPORTED_FORMATS.some(format => file.type.includes(format.split('/')[1]))) {
      return true;
    }

    // Verifica pela extensão (fallback)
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

    // Auto-preenche o nome se estiver vazio
    if (!recordingName) {
      // Remove extensão do nome do arquivo
      const nameWithoutExt = file.name.replace(/\.[^/.]+$/, '');
      setRecordingName(nameWithoutExt);
    }
  };

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  }, [recordingName]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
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
      console.log('[UploadRecording] Iniciando upload:', {
        name: recordingName,
        file: selectedFile.name,
        size: formatFileSize(selectedFile.size),
        type: selectedFile.type
      });

      // Simular progresso
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => Math.min(prev + 10, 90));
      }, 500);

      // Converter arquivo para Blob se necessário
      const audioBlob = selectedFile;

      // Estimar duração (aproximação baseada no tamanho)
      // Para áudio comprimido: ~128kbps = ~16KB/s
      // Para WAV: ~176KB/s (44.1kHz, 16-bit, stereo)
      let estimatedDuration = 0;
      if (selectedFile.type.includes('wav')) {
        estimatedDuration = Math.round(selectedFile.size / (176 * 1024));
      } else {
        estimatedDuration = Math.round(selectedFile.size / (16 * 1024));
      }

      // Upload para o Storage
      const { audioUrl, filePath, fileSize } = await uploadRecording(
        user.id,
        recordingName,
        audioBlob
      );

      clearInterval(progressInterval);
      setUploadProgress(95);

      console.log('[UploadRecording] Arquivo enviado:', audioUrl);

      // Criar registro no banco
      const { error: dbError } = await supabase.from('recordings').insert({
        user_id: user.id,
        name: recordingName,
        audio_url: audioUrl,
        audio_file_path: filePath,
        duration_seconds: estimatedDuration,
        file_size_bytes: fileSize,
        status: 'saved',
      });

      if (dbError) throw dbError;

      setUploadProgress(100);
      console.log('[UploadRecording] Registro criado no banco');

      // Sucesso
      setTimeout(() => {
        onSuccess();
      }, 500);

    } catch (err: any) {
      console.error('[UploadRecording] Erro:', err);
      setError(err.message || 'Erro ao fazer upload do arquivo');
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">
              Subir Gravação
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              Faça upload de um arquivo de áudio para transcrição
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isUploading}
            className="text-neutral-400 hover:text-neutral-600 disabled:opacity-50"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-5">
          {/* Error */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg flex items-start gap-2">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          {/* Name Input */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Nome da Gravação <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={recordingName}
              onChange={(e) => setRecordingName(e.target.value)}
              disabled={isUploading}
              className="w-full px-4 py-2.5 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-neutral-900 bg-white placeholder:text-neutral-400 disabled:opacity-50"
              placeholder="Ex: Consulta Dr. João - 08/11/2025"
            />
          </div>

          {/* File Drop Zone */}
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-2">
              Arquivo de Áudio <span className="text-red-500">*</span>
            </label>

            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isUploading && fileInputRef.current?.click()}
              className={`
                relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all
                ${isDragging
                  ? 'border-primary-500 bg-primary-50'
                  : selectedFile
                    ? 'border-green-400 bg-green-50'
                    : 'border-neutral-300 hover:border-primary-400 hover:bg-neutral-50'
                }
                ${isUploading ? 'pointer-events-none opacity-60' : ''}
              `}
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
                <div className="space-y-3">
                  <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center">
                    <FileAudio className="w-8 h-8 text-green-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-neutral-900">{selectedFile.name}</p>
                    <p className="text-sm text-neutral-600">{formatFileSize(selectedFile.size)}</p>
                    <p className="text-xs text-neutral-500 mt-1">
                      Tipo: {selectedFile.type || 'Desconhecido'}
                    </p>
                  </div>
                  {!isUploading && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedFile(null);
                      }}
                      className="text-sm text-red-600 hover:text-red-700 font-medium"
                    >
                      Remover arquivo
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="w-16 h-16 mx-auto bg-neutral-100 rounded-full flex items-center justify-center">
                    <Upload className="w-8 h-8 text-neutral-400" />
                  </div>
                  <div>
                    <p className="font-semibold text-neutral-700">
                      Arraste um arquivo ou clique para selecionar
                    </p>
                    <p className="text-sm text-neutral-500 mt-1">
                      Formatos suportados: MP3, WAV, WebM, M4A, OGG, FLAC, AAC
                    </p>
                    <p className="text-xs text-neutral-400 mt-2">
                      Sem limite de tamanho - arquivos grandes são suportados
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-neutral-600 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Enviando arquivo...
                </span>
                <span className="text-neutral-700 font-medium">{uploadProgress}%</span>
              </div>
              <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary-600 transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              {uploadProgress === 100 && (
                <p className="text-sm text-green-600 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" />
                  Upload concluído!
                </p>
              )}
            </div>
          )}

          {/* Info */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Dica:</strong> Após o upload, você poderá transcrever o áudio com IA e
              gerar análises como Briefing SPIN, Análise de Performance e Relatório para Secretária.
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t border-neutral-200">
            <button
              onClick={onClose}
              disabled={isUploading}
              className="flex-1 px-4 py-2.5 border-2 border-neutral-300 text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors font-medium disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              onClick={handleUpload}
              disabled={!selectedFile || !recordingName.trim() || isUploading}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors font-medium shadow-lg shadow-primary-600/30 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUploading ? (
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
        </div>
      </div>
    </div>
  );
}
