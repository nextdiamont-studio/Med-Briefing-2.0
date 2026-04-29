// Modal de Upload para Mapeamento de Perfil do Paciente
// Salva automaticamente no banco de dados Supabase
// CSV é processado como arquivo único (texto completo)
import React, { useState, useCallback } from 'react';
import { X, Upload, FileText, AlertCircle, Loader2, CheckCircle2, Database, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractTextFromFile, validateFile, formatFileSize, isCSVFile } from '../../lib/file-extraction-service';
import { generatePatientProfileMapping, calculateConfidenceScore, normalizeDISCProfile } from '../../lib/patient-profile-mapping-service';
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

  // Flag para indicar se é CSV (apenas visual)
  const [isCSV, setIsCSV] = useState(false);

  // Reset form
  const resetForm = useCallback(() => {
    setPatientName('');
    setPatientAge('');
    setSelectedFile(null);
    setModalState('idle');
    setErrorMessage('');
    setProgress(0);
    setIsCSV(false);
  }, []);

  // Handle file selection
  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateFile(file);
    if (!validation.valid) {
      setErrorMessage(validation.error!.message);
      return;
    }

    setSelectedFile(file);
    setErrorMessage('');

    // Check if CSV (apenas visual)
    if (isCSVFile(file)) {
      setIsCSV(true);
      console.log('[Profile Upload] Arquivo CSV detectado:', file.name);
    } else {
      setIsCSV(false);
    }
  }, []);

  // Handle drag and drop
  const handleDrop = useCallback(async (e: React.DragEvent) => {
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

    // Check if CSV (apenas visual)
    if (isCSVFile(file)) {
      setIsCSV(true);
    } else {
      setIsCSV(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  // Remove selected file
  const removeFile = useCallback(() => {
    setSelectedFile(null);
    setIsCSV(false);
  }, []);

  // Process the uploaded file
  const handleProcess = async () => {
    if (!selectedFile || !user?.id) return;

    const age = parseInt(patientAge);
    if (isNaN(age) || age <= 0 || age > 150) {
      setErrorMessage('Por favor, informe uma idade válida (1-150)');
      return;
    }

    if (!patientName.trim()) {
      setErrorMessage('Por favor, informe o nome do paciente');
      return;
    }

    try {
      setErrorMessage('');

      let fileContent: string;
      let fileType: string;
      let fileWarnings: string[] = [];

      // 1. Extract text from file
      setModalState('extracting');
      setProgress(20);

      const extraction = await extractTextFromFile(selectedFile);
      fileContent = extraction.text;
      fileType = extraction.type;
      fileWarnings = extraction.warnings || [];
      console.log('[Modal] Texto extraído, tamanho:', fileContent.length);
      setProgress(40);

      if (fileContent.length < 50) {
        throw new Error('Arquivo com pouco conteúdo. Adicione mais informações do paciente.');
      }

      // 2. Process with AI
      setModalState('processing');
      setProgress(50);

      const mapping = await generatePatientProfileMapping({
        patientName: patientName.trim(),
        patientAge: age,
        fileContent: fileContent,
        fileName: selectedFile.name,
        fileType: fileType,
      });

      setProgress(80);

      // Calculate confidence score
      const confidenceScore = calculateConfidenceScore(mapping);

      // 3. Save to database
      setModalState('saving');
      setProgress(85);

      // Defesa redundante: garante que disc_profile/disc_profile_secondary
      // sempre cabem em VARCHAR(20) e respeitam o CHECK constraint do banco,
      // mesmo se validateAndCompleteMapping for alterado no futuro.
      const safeDiscProfile = normalizeDISCProfile(
        mapping.perfilComportamental.perfilIdentificado,
        'INFLUENTE'
      );
      const safeDiscSecondary = normalizeDISCProfile(
        mapping.perfilComportamental.perfilSecundario,
        null
      );

      const dbInsert: PatientProfileMappingInsert = {
        user_id: user.id,
        patient_name: patientName.trim(),
        patient_age: age,
        disc_profile: safeDiscProfile,
        disc_profile_secondary: safeDiscSecondary && safeDiscSecondary !== safeDiscProfile ? safeDiscSecondary : null,
        source_file_name: selectedFile.name,
        source_file_type: fileType as 'pdf' | 'txt' | 'csv',
        source_file_size: selectedFile.size,
        mapping_data: mapping,
        confidence_score: Math.round(confidenceScore),
        warnings: fileWarnings,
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
        fileType: fileType,
        fileSize: selectedFile.size,
        confidenceScore,
        warnings: fileWarnings,
      };

      setModalState('success');

      // Callback with result
      setTimeout(() => {
        onSuccess(result);
        resetForm();
        onClose();
      }, 1500);

    } catch (error) {
      console.error('[Modal] Erro no processamento:', error);
      setModalState('error');
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Erro desconhecido ao processar arquivo'
      );
    }
  };

  // Handle close
  const handleClose = () => {
    if (modalState === 'idle' || modalState === 'success' || modalState === 'error') {
      resetForm();
      onClose();
    }
  };

  if (!isOpen) return null;

  const isProcessing = ['extracting', 'processing', 'saving'].includes(modalState);
  const canProcess = selectedFile && patientName.trim() && patientAge && !isProcessing;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
              <Database className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Mapeamento de Perfil
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Upload de arquivo com dados do paciente
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isProcessing}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {/* Error Message */}
          {errorMessage && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-red-800 dark:text-red-200">{errorMessage}</p>
              </div>
              <button onClick={() => setErrorMessage('')}>
                <X className="w-4 h-4 text-red-600 dark:text-red-400" />
              </button>
            </div>
          )}

          {/* Processing State */}
          {isProcessing && (
            <div className="space-y-4">
              <div className="flex items-center justify-center py-8">
                <div className="text-center">
                  <Loader2 className="w-12 h-12 text-purple-600 animate-spin mx-auto mb-4" />
                  <p className="text-lg font-medium text-gray-900 dark:text-white mb-1">
                    {modalState === 'extracting' && 'Extraindo texto do arquivo...'}
                    {modalState === 'processing' && 'Analisando perfil comportamental...'}
                    {modalState === 'saving' && 'Salvando no banco de dados...'}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    Isso pode levar alguns segundos
                  </p>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Progresso</span>
                  <span className="text-gray-900 dark:text-white font-medium">{progress}%</span>
                </div>
                <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-600 transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Success State */}
          {modalState === 'success' && (
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className="w-16 h-16 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-8 h-8 text-green-600" />
                </div>
                <p className="text-lg font-medium text-gray-900 dark:text-white mb-1">
                  Perfil mapeado com sucesso!
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Os dados foram salvos automaticamente
                </p>
              </div>
            </div>
          )}

          {/* Idle State - Form */}
          {modalState === 'idle' && (
            <div className="space-y-6">
              {/* Patient Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 dark:bg-gray-900 dark:text-white"
                />
              </div>

              {/* Patient Age */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Idade do Paciente *
                </label>
                <input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder="Ex: 35"
                  min="1"
                  max="150"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 dark:bg-gray-900 dark:text-white"
                />
              </div>

              {/* File Upload */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Arquivo com Informações do Paciente *
                </label>

                {!selectedFile ? (
                  <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-8 text-center hover:border-purple-400 dark:hover:border-purple-500 transition-colors cursor-pointer"
                  >
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="file-upload"
                    />
                    <label htmlFor="file-upload" className="cursor-pointer">
                      <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                        Arraste um arquivo ou clique para selecionar
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        PDF, TXT ou CSV (máx. 10MB)
                      </p>
                    </label>
                  </div>
                ) : (
                  <div className="border border-gray-200 dark:border-gray-700 rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {isCSV ? (
                          <div className="w-10 h-10 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
                            <FileSpreadsheet className="w-5 h-5 text-green-600" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                            <FileText className="w-5 h-5 text-blue-600" />
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-medium text-gray-900 dark:text-white">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {formatFileSize(selectedFile.size)}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={removeFile}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                      >
                        <X className="w-4 h-4 text-gray-500" />
                      </button>
                    </div>
                    {/* CSV Info Badge */}
                    {isCSV && (
                      <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="w-5 h-5 text-green-600" />
                          <div>
                            <p className="text-sm font-medium text-green-800 dark:text-green-200">
                              Arquivo CSV detectado
                            </p>
                            <p className="text-xs text-green-600 dark:text-green-400">
                              O conteúdo completo será usado para análise
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Error State */}
          {modalState === 'error' && (
            <div className="space-y-4">
              <div className="flex items-center justify-center py-4">
                <div className="text-center">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900 rounded-full flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-8 h-8 text-red-600" />
                  </div>
                  <p className="text-lg font-medium text-gray-900 dark:text-white mb-1">
                    Erro no processamento
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 max-w-xs mx-auto">
                    {errorMessage}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalState('idle')}
                className="w-full py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                Tentar novamente
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        {modalState === 'idle' && (
          <div className="flex items-center justify-between p-6 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
            <button
              onClick={handleClose}
              className="px-6 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors font-medium"
            >
              Cancelar
            </button>

            <button
              onClick={handleProcess}
              disabled={!canProcess}
              className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              Gerar Mapeamento
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
