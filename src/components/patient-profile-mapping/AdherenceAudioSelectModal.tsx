// Modal de Seleção de Áudio para Análise de Aderência
// Permite selecionar uma gravação transcrita para comparar com o mapeamento de perfil

import React, { useState, useEffect, useCallback } from 'react';
import { X, Mic, Search, Loader2, AlertCircle, Clock, FileText, CheckCircle2, TrendingUp } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { getCompletedRecordings, type Recording } from '../../lib/recordings-service';
import { analyzeProfileAdherence } from '../../lib/profile-adherence-service';
import type { PatientProfileMappingRow } from '../../lib/patient-profile-mapping-types';
import type { ProfileAdherenceAnalysis } from '../../lib/profile-adherence-types';

// ==================================
// TIPOS
// ==================================

interface AdherenceAudioSelectModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientMapping: PatientProfileMappingRow;
  onAnalysisComplete: (analysis: ProfileAdherenceAnalysis, recording: Recording) => void;
}

type ModalState = 'loading' | 'idle' | 'analyzing' | 'success' | 'error';

// ==================================
// HELPERS
// ==================================

function formatDuration(seconds: number | null): string {
  if (!seconds) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function truncateText(text: string, maxLength: number): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength) + '...';
}

// ==================================
// COMPONENTE
// ==================================

export function AdherenceAudioSelectModal({
  isOpen,
  onClose,
  patientMapping,
  onAnalysisComplete,
}: AdherenceAudioSelectModalProps) {
  const { user } = useAuth();

  // State
  const [recordings, setRecordings] = useState<Recording[]>([]);
  const [filteredRecordings, setFilteredRecordings] = useState<Recording[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [modalState, setModalState] = useState<ModalState>('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);
  const [progress, setProgress] = useState(0);

  // Load recordings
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
        console.error('Erro ao carregar gravações:', error);
        setErrorMessage('Erro ao carregar gravações');
        setModalState('error');
      }
    };

    loadRecordings();
  }, [isOpen, user?.id]);

  // Filter recordings
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredRecordings(recordings);
      return;
    }

    const term = searchTerm.toLowerCase();
    const filtered = recordings.filter(
      (r) =>
        r.name.toLowerCase().includes(term) ||
        r.transcription_text?.toLowerCase().includes(term)
    );
    setFilteredRecordings(filtered);
  }, [searchTerm, recordings]);

  // Reset on close
  const handleClose = useCallback(() => {
    setSearchTerm('');
    setSelectedRecording(null);
    setModalState('loading');
    setErrorMessage('');
    setProgress(0);
    onClose();
  }, [onClose]);

  // Analyze adherence
  const handleAnalyze = async (recording: Recording) => {
    if (!user?.id || !recording.transcription_text) return;

    try {
      setSelectedRecording(recording);
      setModalState('analyzing');
      setProgress(10);
      setErrorMessage('');

      // Simulate progress
      const progressInterval = setInterval(() => {
        setProgress((prev) => Math.min(prev + 5, 90));
      }, 500);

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

      // Wait a bit then call success callback
      setTimeout(() => {
        onAnalysisComplete(analysis, recording);
        handleClose();
      }, 1000);
    } catch (error: any) {
      console.error('Erro ao analisar aderência:', error);
      setErrorMessage(error.message || 'Erro ao analisar aderência');
      setModalState('error');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-700 flex-shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-purple-600" />
              Analisar Aderência
            </h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Paciente: <span className="font-medium text-neutral-700 dark:text-neutral-300">{patientMapping.patient_name}</span>
              {' | '}
              Perfil: <span className="font-medium text-neutral-700 dark:text-neutral-300">{patientMapping.disc_profile}</span>
            </p>
          </div>
          <button
            onClick={handleClose}
            disabled={modalState === 'analyzing'}
            className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-neutral-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Analyzing State */}
          {modalState === 'analyzing' && selectedRecording && (
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-purple-600 animate-spin" />
                <span className="text-sm font-medium text-purple-800 dark:text-purple-200">
                  Analisando aderência ao perfil...
                </span>
              </div>

              <div className="h-2 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-purple-600 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <p className="text-xs text-purple-600 dark:text-purple-400">
                Comparando informações do mapeamento com a transcrição...
              </p>

              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                Gravação: {selectedRecording.name}
              </div>
            </div>
          )}

          {/* Success State */}
          {modalState === 'success' && (
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                <span className="text-sm font-medium text-green-800 dark:text-green-200">
                  Análise de aderência concluída!
                </span>
              </div>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg mb-4">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 dark:text-red-300">{errorMessage}</p>
            </div>
          )}

          {/* Loading State */}
          {modalState === 'loading' && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
            </div>
          )}

          {/* Idle State - Show recordings */}
          {(modalState === 'idle' || modalState === 'error') && (
            <>
              {/* Search */}
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar gravação..."
                  className="w-full pl-10 pr-4 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                />
              </div>

              {/* No recordings */}
              {filteredRecordings.length === 0 && (
                <div className="text-center py-8">
                  <Mic className="w-12 h-12 text-neutral-300 dark:text-neutral-600 mx-auto mb-3" />
                  <p className="text-neutral-500 dark:text-neutral-400">
                    {recordings.length === 0
                      ? 'Nenhuma gravação transcrita disponível'
                      : 'Nenhuma gravação encontrada'}
                  </p>
                  {recordings.length === 0 && (
                    <p className="text-sm text-neutral-400 dark:text-neutral-500 mt-1">
                      Grave e transcreva uma consulta primeiro
                    </p>
                  )}
                </div>
              )}

              {/* Recordings list */}
              {filteredRecordings.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">
                    {filteredRecordings.length} gravação(ões) disponível(is)
                  </p>

                  {filteredRecordings.map((recording) => (
                    <div
                      key={recording.id}
                      className="border border-neutral-200 dark:border-neutral-700 rounded-lg p-3 hover:border-purple-300 dark:hover:border-purple-700 hover:bg-purple-50/50 dark:hover:bg-purple-900/10 transition-all cursor-pointer"
                      onClick={() => handleAnalyze(recording)}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-purple-600 flex-shrink-0" />
                            <h4 className="text-sm font-medium text-neutral-900 dark:text-white truncate">
                              {recording.name}
                            </h4>
                          </div>

                          <div className="flex items-center gap-3 mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDuration(recording.duration_seconds)}
                            </span>
                            <span>{formatDate(recording.created_at)}</span>
                          </div>

                          {recording.transcription_text && (
                            <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2">
                              "{truncateText(recording.transcription_text, 120)}"
                            </p>
                          )}
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAnalyze(recording);
                          }}
                          className="ml-3 px-3 py-1.5 text-xs font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors flex-shrink-0"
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

        {/* Footer */}
        <div className="flex justify-end gap-3 p-4 border-t border-neutral-200 dark:border-neutral-700 flex-shrink-0">
          <button
            onClick={handleClose}
            disabled={modalState === 'analyzing'}
            className="px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50"
          >
            {modalState === 'success' ? 'Fechar' : 'Cancelar'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdherenceAudioSelectModal;
