// Modal de Upload para Mapeamento de Perfil do Paciente
// Salva automaticamente no banco de dados Supabase
import React, { useState, useCallback } from 'react';
import { X, Upload, FileText, AlertCircle, Loader2, CheckCircle2, Database } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractTextFromFile, validateFile, formatFileSize } from '../../lib/file-extraction-service';
import { generatePatientProfileMapping, calculateConfidenceScore } from '../../lib/patient-profile-mapping-service';
import { createPatientProfileMapping } from '../../lib/patient-profile-mapping-db-service';
import type { PatientProfileMapping, PatientProfileMappingInsert } from '../../lib/patient-profile-mapping-types';

// ==================================
// TIPOS
// ==================================

// Resultado do processamento (salvo no banco)
export interface ProcessingResult {
  id: string; // ID do registro salvo no banco
  mapping: PatientProfileMapping;
  patientName: string;
  patientAge: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  confidenceScore: number;
  warnings: string[];
}

interface PatientProfileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: ProcessingResult) => void;
}

type ModalState = 'idle' | 'extracting' | 'processing' | 'saving' | 'success' | 'error';

// ==================================
// COMPONENTE
// ==================================

export function PatientProfileUploadModal({
  isOpen,
  onClose,
  onSuccess,
}: PatientProfileUploadModalProps) {
  const { user } = useAuth();

  // Form state
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Process state
  const [modalState, setModalState] = useState<ModalState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [progress, setProgress] = useState(0);

  // Reset form
  const resetForm = useCallback(() => {
    setPatientName('');
    setPatientAge('');
    setSelectedFile(null);
    setModalState('idle');
    setErrorMessage('');
    setProgress(0);
  }, []);

  // Handle file selection
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateFile(file);
    if (!validation.valid) {
      setErrorMessage(validation.error!.message);
      return;
    }

    setSelectedFile(file);
    setErrorMessage('');
  }, []);

  // Handle drag and drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;

    const validation = validateFile(file);
    if (!validation.valid) {
      setErrorMessage(validation.error!.message);
      return;
    }

    setSelectedFile(file);
    setErrorMessage('');
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  // Remove selected file
  const removeFile = useCallback(() => {
    setSelectedFile(null);
  }, []);

  // Process file (SEM SALVAR NO BANCO)
  const handleProcess = async () => {
    if (!user?.id) {
      setErrorMessage('Usuário não autenticado');
      return;
    }

    if (!patientName.trim()) {
      setErrorMessage('Nome do paciente é obrigatório');
      return;
    }

    const age = parseInt(patientAge);
    if (!age || age < 1 || age > 150) {
      setErrorMessage('Idade inválida (1-150)');
      return;
    }

    if (!selectedFile) {
      setErrorMessage('Selecione um arquivo');
      return;
    }

    try {
      setErrorMessage('');

      // 1. Extract text from file
      setModalState('extracting');
      setProgress(20);

      const extraction = await extractTextFromFile(selectedFile);
      console.log('[Modal] Texto extraído, tamanho:', extraction.text.length);

      if (extraction.text.length < 50) {
        throw new Error('Arquivo com pouco conteúdo. Adicione mais informações do paciente.');
      }

      setProgress(40);

      // 2. Process with AI
      setModalState('processing');
      setProgress(50);

      const mapping = await generatePatientProfileMapping({
        patientName: patientName.trim(),
        patientAge: age,
        fileContent: extraction.text,
        fileName: selectedFile.name,
        fileType: extraction.type,
      });

      setProgress(80);

      // Calculate confidence score
      const confidenceScore = calculateConfidenceScore(mapping);

      // 3. Save to database
      setModalState('saving');
      setProgress(85);

      const dbInsert: PatientProfileMappingInsert = {
        user_id: user.id,
        patient_name: patientName.trim(),
        patient_age: age,
        disc_profile: mapping.perfilComportamental.perfilIdentificado,
        disc_profile_secondary: mapping.perfilComportamental.perfilSecundario || null,
        source_file_name: selectedFile.name,
        source_file_type: extraction.type as 'pdf' | 'txt',
        source_file_size: selectedFile.size,
        mapping_data: mapping,
        confidence_score: Math.round(confidenceScore),
        warnings: extraction.warnings || [],
        status: 'completed',
      };

      console.log('[Modal] Salvando no banco de dados...');
      const savedRecord = await createPatientProfileMapping(dbInsert);
      console.log('[Modal] Registro salvo com ID:', savedRecord.id);

      setProgress(100);

      // 4. Return result with saved ID
      const result: ProcessingResult = {
        id: savedRecord.id,
        mapping,
        patientName: patientName.trim(),
        patientAge: age,
        fileName: selectedFile.name,
        fileType: extraction.type,
        fileSize: selectedFile.size,
        confidenceScore,
        warnings: extraction.warnings || [],
      };

      setModalState('success');

      console.log('[Modal] Processamento concluído e salvo no banco');
      console.log('[Modal] Resultado completo:', result);

      // Wait a bit then call success
      setTimeout(() => {
        onSuccess(result);
        resetForm();
      }, 1000);

    } catch (error: any) {
      console.error('[Modal] Erro no processamento:', error);
      setModalState('error');
      setErrorMessage(error.message || 'Erro ao processar arquivo');
    }
  };

  // Get state message
  const getStateMessage = () => {
    switch (modalState) {
      case 'extracting':
        return 'Extraindo texto do arquivo...';
      case 'processing':
        return 'Analisando perfil do paciente com IA...';
      case 'saving':
        return 'Salvando no banco de dados...';
      case 'success':
        return 'Mapeamento concluído e salvo com sucesso!';
      default:
        return '';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-neutral-200 dark:border-neutral-700">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900 dark:text-white">
              Novo Mapeamento de Perfil
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1 flex items-center gap-1">
              <Database className="w-3 h-3" />
              O resultado será salvo automaticamente
            </p>
          </div>
          <button
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
            disabled={modalState === 'extracting' || modalState === 'processing' || modalState === 'saving'}
          >
            <X className="w-5 h-5 text-neutral-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">
          {/* Processing State */}
          {(modalState === 'extracting' || modalState === 'processing' || modalState === 'saving' || modalState === 'success') && (
            <div className={`rounded-lg p-4 space-y-3 ${
              modalState === 'success'
                ? 'bg-green-50 dark:bg-green-900/20'
                : 'bg-primary-50 dark:bg-primary-900/20'
            }`}>
              <div className="flex items-center gap-3">
                {modalState === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                ) : (
                  <Loader2 className="w-5 h-5 text-primary-600 animate-spin" />
                )}
                <span className={`text-sm font-medium ${
                  modalState === 'success'
                    ? 'text-green-800 dark:text-green-200'
                    : 'text-primary-800 dark:text-primary-200'
                }`}>
                  {getStateMessage()}
                </span>
              </div>

              {/* Progress bar */}
              <div className="h-2 bg-neutral-200 dark:bg-neutral-700 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    modalState === 'success' ? 'bg-green-600' : 'bg-primary-600'
                  }`}
                  style={{ width: `${progress}%` }}
                />
              </div>

              {(modalState === 'processing' || modalState === 'saving') && (
                <p className="text-xs text-primary-600 dark:text-primary-400">
                  {modalState === 'processing'
                    ? 'Este processo pode levar de 30 a 60 segundos...'
                    : 'Finalizando...'}
                </p>
              )}
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 dark:text-red-300">{errorMessage}</p>
            </div>
          )}

          {/* Form Fields */}
          {(modalState === 'idle' || modalState === 'error') && (
            <>
              {/* Patient Name */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              {/* Patient Age */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Idade *
                </label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder="Ex: 42"
                  min="1"
                  max="150"
                  className="w-full px-3 py-2 border border-neutral-300 dark:border-neutral-600 rounded-lg bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white placeholder-neutral-400 focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              {/* File Upload */}
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1">
                  Arquivo do Paciente *
                </label>

                {!selectedFile ? (
                  <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    className="border-2 border-dashed border-neutral-300 dark:border-neutral-600 rounded-lg p-6 text-center cursor-pointer hover:border-primary-500 transition-colors"
                  >
                    <input
                      type="file"
                      accept=".pdf,.txt"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="file-upload"
                    />
                    <label htmlFor="file-upload" className="cursor-pointer">
                      <Upload className="w-8 h-8 text-neutral-400 mx-auto mb-2" />
                      <p className="text-sm text-neutral-600 dark:text-neutral-400">
                        Clique para selecionar ou arraste aqui
                      </p>
                      <p className="text-xs text-neutral-400 mt-1">
                        Formatos: PDF, TXT (máx 10MB)
                      </p>
                    </label>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-3 bg-neutral-50 dark:bg-neutral-700 rounded-lg">
                    <div className="flex items-center gap-3">
                      <FileText className="w-5 h-5 text-primary-600" />
                      <div>
                        <p className="text-sm font-medium text-neutral-900 dark:text-white">
                          {selectedFile.name}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {formatFileSize(selectedFile.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={removeFile}
                      className="p-1 hover:bg-neutral-200 dark:hover:bg-neutral-600 rounded"
                    >
                      <X className="w-4 h-4 text-neutral-500" />
                    </button>
                  </div>
                )}
              </div>

            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-4 border-t border-neutral-200 dark:border-neutral-700">
          <button
            onClick={() => {
              resetForm();
              onClose();
            }}
            disabled={modalState === 'extracting' || modalState === 'processing' || modalState === 'saving'}
            className="px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>

          {(modalState === 'idle' || modalState === 'error') && (
            <button
              onClick={handleProcess}
              disabled={!patientName.trim() || !patientAge || !selectedFile}
              className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Processar Arquivo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default PatientProfileUploadModal;
