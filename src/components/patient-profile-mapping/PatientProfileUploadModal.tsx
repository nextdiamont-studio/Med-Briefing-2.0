// Modal de Upload para Mapeamento de Perfil do Paciente — Pabau

import React, { useState, useCallback } from 'react';
import { X, Upload, FileText, AlertCircle, Loader2, CheckCircle2, Database, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractTextFromFile, validateFile, formatFileSize, isCSVFile } from '../../lib/file-extraction-service';
import { generatePatientProfileMapping, calculateConfidenceScore, normalizeDISCProfile } from '../../lib/patient-profile-mapping-service';
import { createPatientProfileMapping } from '../../lib/patient-profile-mapping-db-service';
import type { PatientProfileMapping, PatientProfileMappingInsert } from '../../lib/patient-profile-mapping-types';
import { DISC_LABELS } from '../../lib/patient-profile-mapping-types';
import { upsertPatientFromMapping } from '../../lib/forms-service';
import { linkReportToPatient } from '../../lib/supabase/gestao-service';

export interface ProcessingResult {
  id: string;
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

const inputBase = 'w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#8B5CF6] focus:ring-[3px] focus:ring-[#8B5CF6]/[0.12]';

export function PatientProfileUploadModal({ isOpen, onClose, onSuccess }: PatientProfileUploadModalProps) {
  const { user } = useAuth();
  const [patientName, setPatientName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [modalState, setModalState] = useState<ModalState>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [progress, setProgress] = useState(0);
  const [isCSV, setIsCSV] = useState(false);

  const resetForm = useCallback(() => {
    setPatientName(''); setSelectedFile(null);
    setModalState('idle'); setErrorMessage(''); setProgress(0); setIsCSV(false);
  }, []);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validation = validateFile(file);
    if (!validation.valid) { setErrorMessage(validation.error!.message); return; }
    setSelectedFile(file);
    setErrorMessage('');
    setIsCSV(isCSVFile(file));
  }, []);

  const handleDrop = useCallback(async (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const validation = validateFile(file);
    if (!validation.valid) { setErrorMessage(validation.error!.message); return; }
    setSelectedFile(file);
    setErrorMessage('');
    setIsCSV(isCSVFile(file));
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); }, []);

  const removeFile = useCallback(() => { setSelectedFile(null); setIsCSV(false); }, []);

  const handleProcess = async () => {
    if (!selectedFile || !user?.id) return;
    if (!patientName.trim()) {
      setErrorMessage('Por favor, informe o nome do paciente');
      return;
    }

    try {
      setErrorMessage('');
      setModalState('extracting');
      setProgress(20);

      const extraction = await extractTextFromFile(selectedFile);
      const fileContent = extraction.text;
      const fileType = extraction.type;
      const fileWarnings = extraction.warnings || [];
      setProgress(40);

      if (fileContent.length < 50) {
        throw new Error('Arquivo com pouco conteúdo. Adicione mais informações do paciente.');
      }

      setModalState('processing');
      setProgress(50);

      const mapping = await generatePatientProfileMapping({
        patientName: patientName.trim(),
        patientAge: 0, // idade não é mais solicitada no upload (opcional)
        fileContent,
        fileName: selectedFile.name,
        fileType: fileType === 'pdf' ? 'pdf' : 'txt', // csv é tratado como texto
      });

      setProgress(80);
      const confidenceScore = calculateConfidenceScore(mapping);

      setModalState('saving');
      setProgress(85);

      const safeDiscProfile = normalizeDISCProfile(mapping.perfilComportamental.perfilIdentificado, 'INFLUENTE');
      const safeDiscSecondary = normalizeDISCProfile(mapping.perfilComportamental.perfilSecundario, null);

      const dbInsert: PatientProfileMappingInsert = {
        user_id: user.id,
        patient_name: patientName.trim(),
        patient_age: null,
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

      const savedRecord = await createPatientProfileMapping(dbInsert);

      // Envia automaticamente para o CRM de Pacientes (cria ou atualiza)
      try {
        const behavioralName = DISC_LABELS[safeDiscProfile]?.name;
        const behavioral = ['Dominante', 'Influente', 'Estável', 'Analítico'].includes(behavioralName)
          ? behavioralName
          : null;
        const up = await upsertPatientFromMapping(user.id, {
          name: patientName.trim(),
          age: 0,
          phone: null,
          email: null,
          mainComplaint: null,
          behavioralProfile: behavioral,
          sourceTitle: selectedFile.name,
        });
        // Vincula o mapeamento ao paciente no CRM (aba "Mapeamento" do painel).
        await linkReportToPatient(up.id, savedRecord.id);
      } catch (crmError) {
        console.error('[Upload] Mapeamento salvo, mas falhou ao enviar ao CRM:', crmError);
      }

      setProgress(100);

      const result: ProcessingResult = {
        id: savedRecord.id, mapping,
        patientName: patientName.trim(), patientAge: 0,
        fileName: selectedFile.name, fileType,
        fileSize: selectedFile.size, confidenceScore, warnings: fileWarnings,
      };

      setModalState('success');
      setTimeout(() => { onSuccess(result); resetForm(); onClose(); }, 1200);
    } catch (error) {
      setModalState('error');
      setErrorMessage(error instanceof Error ? error.message : 'Erro desconhecido ao processar arquivo');
    }
  };

  const handleClose = () => {
    if (modalState === 'idle' || modalState === 'success' || modalState === 'error') {
      resetForm();
      onClose();
    }
  };

  if (!isOpen) return null;

  const isProcessing = ['extracting', 'processing', 'saving'].includes(modalState);
  const canProcess = selectedFile && patientName.trim() && !isProcessing;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#414749]/45 backdrop-blur-sm p-4">
      <div className="bg-white rounded-[24px] shadow-xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-5 border-b border-[#F0FDF4] flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#EDE9FE] rounded-[4px] flex items-center justify-center">
              <Database className="w-5 h-5 text-[#8B5CF6]" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-[#414749]">Mapeamento de Perfil</h2>
              <p className="text-[12.5px] text-[#6B7A7D]">Upload de arquivo com dados do paciente</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={isProcessing}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="mb-4 p-3.5 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[#DC2626] flex-shrink-0 mt-0.5" strokeWidth={2} />
              <p className="text-[13px] text-[#DC2626] flex-1">{errorMessage}</p>
              <button onClick={() => setErrorMessage('')}>
                <X className="w-3.5 h-3.5 text-[#DC2626]" />
              </button>
            </div>
          )}

          {isProcessing && (
            <div className="space-y-4">
              <div className="flex items-center justify-center py-6">
                <div className="text-center">
                  <Loader2 className="w-10 h-10 text-[#8B5CF6] animate-spin mx-auto mb-3" strokeWidth={1.75} />
                  <p className="text-[16px] font-bold text-[#414749] mb-1">
                    {modalState === 'extracting' && 'Extraindo texto do arquivo...'}
                    {modalState === 'processing' && 'Analisando perfil comportamental...'}
                    {modalState === 'saving' && 'Salvando no banco de dados...'}
                  </p>
                  <p className="text-[12.5px] text-[#6B7A7D]">Isso pode levar alguns segundos</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11.5px] font-mono">
                  <span className="text-[#6B7A7D] uppercase tracking-wider">Progresso</span>
                  <span className="text-[#414749] font-semibold tabular-nums">{progress}%</span>
                </div>
                <div className="h-2 bg-[#DCFCE7] rounded-full overflow-hidden">
                  <div className="h-full bg-[#8B5CF6] transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
              </div>
            </div>
          )}

          {modalState === 'success' && (
            <div className="flex items-center justify-center py-6">
              <div className="text-center">
                <div className="w-14 h-14 bg-[#DCFCE7] rounded-[14px] flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-7 h-7 text-[#22C55E]" strokeWidth={1.75} />
                </div>
                <p className="text-[16px] font-bold text-[#414749] mb-0.5">Perfil mapeado com sucesso!</p>
                <p className="text-[12.5px] text-[#6B7A7D]">Os dados foram salvos automaticamente</p>
              </div>
            </div>
          )}

          {modalState === 'idle' && (
            <div className="space-y-4">
              <div>
                <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
                  Arquivo com Informações do Paciente *
                </label>

                {!selectedFile ? (
                  <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    className="border-2 border-dashed border-[#8B5CF6]/40 hover:border-[#8B5CF6] bg-[#F0FDF4] hover:bg-[#EDE9FE] rounded-[14px] p-7 text-center transition-colors cursor-pointer"
                  >
                    <input
                      type="file"
                      accept=".pdf,.txt,.csv"
                      onChange={handleFileSelect}
                      className="hidden"
                      id="profile-file-upload"
                    />
                    <label htmlFor="profile-file-upload" className="cursor-pointer block">
                      <div className="w-12 h-12 bg-[#EDE9FE] rounded-[14px] flex items-center justify-center mx-auto mb-3">
                        <Upload className="w-6 h-6 text-[#8B5CF6]" strokeWidth={1.75} />
                      </div>
                      <p className="text-[13.5px] font-semibold text-[#414749] mb-1">
                        Arraste um arquivo ou clique para selecionar
                      </p>
                      <p className="text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D]">
                        PDF · TXT · CSV — máx. 10MB
                      </p>
                    </label>
                  </div>
                ) : (
                  <div className="border-[1.5px] border-[#DCFCE7] rounded-[14px] p-3.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-[4px] flex items-center justify-center ${isCSV ? 'bg-[#DCFCE7]' : 'bg-[#DCFCE7]'}`}>
                          {isCSV ? <FileSpreadsheet className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} /> : <FileText className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />}
                        </div>
                        <div>
                          <p className="text-[13.5px] font-semibold text-[#414749]">{selectedFile.name}</p>
                          <p className="text-[11.5px] font-mono text-[#6B7A7D] tabular-nums">{formatFileSize(selectedFile.size)}</p>
                        </div>
                      </div>
                      <button
                        onClick={removeFile}
                        className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
                      >
                        <X className="w-3.5 h-3.5" strokeWidth={2} />
                      </button>
                    </div>
                    {isCSV && (
                      <div className="mt-3 p-3 bg-[#DCFCE7] border-l-[3px] border-[#22C55E] rounded-[14px] flex items-center gap-2.5">
                        <FileSpreadsheet className="w-4 h-4 text-[#16A34A]" strokeWidth={2} />
                        <div>
                          <p className="text-[12.5px] font-semibold text-[#16A34A]">CSV detectado</p>
                          <p className="text-[11.5px] text-[#16A34A]">O conteúdo completo será usado</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {modalState === 'error' && (
            <div className="space-y-4">
              <div className="flex items-center justify-center py-4">
                <div className="text-center">
                  <div className="w-14 h-14 bg-[#FEE2E2] rounded-[14px] flex items-center justify-center mx-auto mb-3">
                    <AlertCircle className="w-7 h-7 text-[#EF4444]" strokeWidth={1.75} />
                  </div>
                  <p className="text-[16px] font-bold text-[#414749] mb-1">Erro no processamento</p>
                  <p className="text-[12.5px] text-[#6B7A7D] max-w-xs mx-auto">{errorMessage}</p>
                </div>
              </div>
              <button
                onClick={() => setModalState('idle')}
                className="w-full py-2.5 bg-[#F0FDF4] text-[#414749] hover:bg-[#DCFCE7] rounded-[14px] font-semibold text-[13.5px] transition-colors"
              >
                Tentar novamente
              </button>
            </div>
          )}
        </div>

        {modalState === 'idle' && (
          <div className="flex items-center justify-between p-5 border-t border-[#F0FDF4] bg-[#F0FDF4] flex-shrink-0">
            <button
              onClick={handleClose}
              className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-white rounded-[14px] transition-colors font-semibold text-[13.5px]"
            >
              Cancelar
            </button>
            <button
              onClick={handleProcess}
              disabled={!canProcess}
              className="px-5 py-2.5 bg-[#8B5CF6] hover:bg-[#7C3AED] text-white rounded-[14px] transition-colors font-semibold text-[13.5px] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Gerar Mapeamento
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
