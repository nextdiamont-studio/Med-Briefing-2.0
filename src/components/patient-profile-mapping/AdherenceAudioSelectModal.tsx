// Modal de Seleção de Áudio para Análise de Aderência — Pabau

import { useState, useEffect, useCallback } from 'react';
import { X, Mic, Search, Loader2, AlertCircle, Clock, FileText, CheckCircle2, TrendingUp } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getCompletedRecordings, type Recording } from '../../lib/recordings-service';
import { analyzeProfileAdherence } from '../../lib/profile-adherence-service';
import type { PatientProfileMappingRow } from '../../lib/patient-profile-mapping-types';
import type { ProfileAdherenceAnalysis } from '../../lib/profile-adherence-types';

interface AdherenceAudioSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientMapping: PatientProfileMappingRow;
  onAnalysisComplete: (analysis: ProfileAdherenceAnalysis, recording: Recording) => void;
}

type ModalState = 'loading' | 'idle' | 'analyzing' | 'success' | 'error';

function formatDuration(seconds: number | null): string {
  if (!seconds) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function truncateText(text: string, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

export function AdherenceAudioSelectModal({
  isOpen, onClose, patientMapping, onAnalysisComplete,
}: AdherenceAudioSelectModalProps) {
  const { user } = useAuth();
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [filteredRecordings, setFilteredRecordings] = useState<Recording[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalState, setModalState] = useState<ModalState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!isOpen || !user?.id) return;
    const loadRecordings = async () => {
      try {
        setModalState('loading');
        const data = await getCompletedRecordings(user.id);
        setRecordings(data);
        setFilteredRecordings(data);
        setModalState('idle');
      } catch (error: any) {
        setErrorMessage('Erro ao carregar gravações');
        setModalState('error');
      }
    };
    loadRecordings();
  }, [isOpen, user?.id]);

  useEffect(() => {
    if (!searchTerm.trim()) { setFilteredRecordings(recordings); return; }
    const term = searchTerm.toLowerCase();
    const filtered = recordings.filter(
      (r) => r.name.toLowerCase().includes(term) || r.transcription_text?.toLowerCase().includes(term)
    );
    setFilteredRecordings(filtered);
  }, [searchTerm, recordings]);

  const handleClose = useCallback(() => {
    setSearchTerm(''); setSelectedRecording(null); setModalState('loading');
    setErrorMessage(''); setProgress(0); onClose();
  }, [onClose]);

  const handleAnalyze = async (recording: Recording) => {
    if (!user?.id || !recording.transcription_text) return;
    try {
      setSelectedRecording(recording);
      setModalState('analyzing');
      setProgress(10);
      setErrorMessage('');

      const progressInterval = setInterval(() => { setProgress((p) => Math.min(p + 5, 90)); }, 500);

      const analysis = await analyzeProfileAdherence({
        mappingData: patientMapping.mapping_data,
        transcription: recording.transcription_text,
        patientName: patientMapping.patient_name,
        patientAge: patientMapping.patient_age,
        discProfile: patientMapping.disc_profile,
        mappingId: patientMapping.id,
        recordingId: recording.id,
        recordingName: recording.name,
      });

      clearInterval(progressInterval);
      setProgress(100);
      setModalState('success');

      setTimeout(() => { onAnalysisComplete(analysis, recording); handleClose(); }, 1000);
    } catch (error: any) {
      setErrorMessage(error.message || 'Erro ao analisar aderência');
      setModalState('error');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#414749]/45 backdrop-blur-sm">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-[#F0F8FA] flex-shrink-0">
          <div>
            <h2 className="text-[16px] font-bold text-[#414749] flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-[#8B5CF6]" strokeWidth={1.75} />
              Analisar Aderência
            </h2>
            <p className="text-[12.5px] text-[#6B7A7D] mt-1">
              Paciente: <span className="font-semibold text-[#414749]">{patientMapping.patient_name}</span>
              {' · '}
              Perfil: <span className="font-semibold text-[#414749]">{patientMapping.disc_profile}</span>
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={modalState === 'analyzing'}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {modalState === 'analyzing' && selectedRecording && (
            <div className="bg-[#EDE9FE] rounded-[14px] p-4 space-y-3 mb-4">
              <div className="flex items-center gap-3">
                <Loader2 className="w-4 h-4 text-[#8B5CF6] animate-spin" strokeWidth={1.75} />
                <span className="text-[13px] font-semibold text-[#7C3AED]">
                  Analisando aderência ao perfil...
                </span>
              </div>
              <div className="h-2 bg-white rounded-full overflow-hidden">
                <div className="h-full bg-[#8B5CF6] transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
              <p className="text-[11.5px] text-[#7C3AED]">
                Comparando mapeamento com transcrição
              </p>
              <div className="text-[11.5px] font-mono text-[#6B7A7D] truncate">
                {selectedRecording.name}
              </div>
            </div>
          )}

          {modalState === 'success' && (
            <div className="bg-[#DCFCE7] border-l-[3px] border-[#22C55E] rounded-[14px] p-4 mb-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#22C55E]" strokeWidth={2} />
                <span className="text-[13px] font-semibold text-[#16A34A]">
                  Análise de aderência concluída!
                </span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-start gap-2.5 p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] mb-4">
              <AlertCircle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
              <p className="text-[13px] text-[#DC2626]">{errorMessage}</p>
            </div>
          )}

          {modalState === 'loading' && (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-7 h-7 text-[#8B5CF6] animate-spin" strokeWidth={1.75} />
            </div>
          )}

          {(modalState === 'idle' || modalState === 'error') && (
            <>
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7A7D]" strokeWidth={1.75} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar gravação..."
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#E0F7FB] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#8B5CF6] focus:ring-[3px] focus:ring-[#8B5CF6]/[0.12]"
                />
              </div>

              {filteredRecordings.length === 0 && (
                <div className="text-center py-8">
                  <Mic className="w-12 h-12 text-[#6B7A7D] mx-auto mb-3" strokeWidth={1.5} />
                  <p className="text-[13.5px] text-[#6B7A7D]">
                    {recordings.length === 0
                      ? 'Nenhuma gravação transcrita disponível'
                      : 'Nenhuma gravação encontrada'}
                  </p>
                  {recordings.length === 0 && (
                    <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mt-2">
                      Grave e transcreva uma consulta primeiro
                    </p>
                  )}
                </div>
              )}

              {filteredRecordings.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">
                    {filteredRecordings.length} gravação(ões) disponível(is)
                  </p>

                  {filteredRecordings.map((recording) => (
                    <div
                      key={recording.id}
                      className="border-[1.5px] border-[#E0F7FB] rounded-[14px] p-3.5 hover:border-[#8B5CF6] hover:bg-[#F0F8FA] transition-colors cursor-pointer"
                      onClick={() => handleAnalyze(recording)}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-[#8B5CF6] flex-shrink-0" strokeWidth={1.75} />
                            <h4 className="text-[13.5px] font-semibold text-[#414749] truncate">{recording.name}</h4>
                          </div>
                          <div className="flex items-center gap-3 mt-1 text-[11.5px] font-mono text-[#6B7A7D]">
                            <span className="flex items-center gap-1 tabular-nums">
                              <Clock className="w-3 h-3" strokeWidth={2} />
                              {formatDuration(recording.duration_seconds)}
                            </span>
                            <span>{formatDate(recording.created_at)}</span>
                          </div>
                          {recording.transcription_text && (
                            <p className="mt-2 text-[11.5px] text-[#6B7A7D] line-clamp-2">
                              "{truncateText(recording.transcription_text, 120)}"
                            </p>
                          )}
                        </div>

                        <button
                          onClick={(e) => { e.stopPropagation(); handleAnalyze(recording); }}
                          className="px-3 py-1.5 text-[12px] font-semibold text-white bg-[#8B5CF6] hover:bg-[#7C3AED] rounded-[14px] transition-colors flex-shrink-0"
                        >
                          Analisar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-3 p-5 border-t border-[#F0F8FA] flex-shrink-0">
          <button
            onClick={handleClose}
            disabled={modalState === 'analyzing'}
            className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0F8FA] rounded-[14px] transition-colors font-semibold text-[13px] disabled:opacity-50"
          >
            {modalState === 'success' ? 'Fechar' : 'Cancelar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdherenceAudioSelectModal;
