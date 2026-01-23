// Modal de Upload para Mapeamento de Perfil do Paciente
// Salva automaticamente no banco de dados Supabase
// Suporta processamento em lote de arquivos CSV
import React, { useState, useCallback } from 'react';
import { X, Upload, FileText, AlertCircle, Loader2, CheckCircle2, Database, FileSpreadsheet } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { extractTextFromFile, validateFile, formatFileSize, isCSVFile } from '../../lib/file-extraction-service';
import { generatePatientProfileMapping, calculateConfidenceScore } from '../../lib/patient-profile-mapping-service';
import { createPatientProfileMapping } from '../../lib/patient-profile-mapping-db-service';
import type { PatientProfileMapping, PatientProfileMappingInsert } from '../../lib/patient-profile-mapping-types';
import { parseCSV, CSVColumnMapping, CSVParseResult, extractRowData, combineRowDataForAnalysis } from '../../lib/csv-service';
import { CsvPreviewModal, CsvBatchProgress, BatchItem } from '../csv';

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

type ModalState = 'idle' | 'extracting' | 'processing' | 'saving' | 'success' | 'error' | 'csv-mode' | 'csv-preview' | 'csv-processing';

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

  // CSV Processing States
  const [isCSV, setIsCSV] = useState(false);
  const [csvParseResult, setCsvParseResult] = useState<CSVParseResult | null>(null);
  const [csvRawText, setCsvRawText] = useState(''); // Texto bruto para modo único
  const [csvProcessMode, setCsvProcessMode] = useState<'single' | 'batch' | null>(null);
  const [csvMapping, setCsvMapping] = useState<CSVColumnMapping>({});
  const [csvSelectedRows, setCsvSelectedRows] = useState<number[]>([]);
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [currentBatchIndex, setCurrentBatchIndex] = useState(0);
  const [isBatchComplete, setIsBatchComplete] = useState(false);
  const [cancelBatch, setCancelBatch] = useState(false);

  // Reset form
  const resetForm = useCallback(() => {
    setPatientName('');
    setPatientAge('');
    setSelectedFile(null);
    setModalState('idle');
    setErrorMessage('');
    setProgress(0);
    // Reset CSV states
    setIsCSV(false);
    setCsvParseResult(null);
    setCsvRawText('');
    setCsvProcessMode(null);
    setCsvMapping({});
    setCsvSelectedRows([]);
    setBatchItems([]);
    setCurrentBatchIndex(0);
    setIsBatchComplete(false);
    setCancelBatch(false);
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

    // Check if CSV
    if (isCSVFile(file)) {
      try {
        setIsCSV(true);
        const extractedResult = await extractTextFromFile(file);
        const parsed = parseCSV(extractedResult.text);

        if (parsed.totalRows === 0) {
          throw new Error('Arquivo CSV não contém registros válidos');
        }

        setCsvParseResult(parsed);
        setCsvRawText(extractedResult.text); // Guardar texto bruto
        setCsvProcessMode(null);
        console.log(`[Profile Upload] CSV parseado: ${parsed.totalRows} registros`);
      } catch (err) {
        console.error('[Profile Upload] Erro ao parsear CSV:', err);
        setErrorMessage(err instanceof Error ? err.message : 'Erro ao processar CSV');
        setSelectedFile(null);
        setIsCSV(false);
        setCsvParseResult(null);
        setCsvRawText('');
      }
    } else {
      setIsCSV(false);
      setCsvParseResult(null);
      setCsvRawText('');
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

    // Check if CSV
    if (isCSVFile(file)) {
      try {
        setIsCSV(true);
        const extractedResult = await extractTextFromFile(file);
        const parsed = parseCSV(extractedResult.text);

        if (parsed.totalRows === 0) {
          throw new Error('Arquivo CSV não contém registros válidos');
        }

        setCsvParseResult(parsed);
        setCsvRawText(extractedResult.text);
        setCsvProcessMode(null);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Erro ao processar CSV');
        setSelectedFile(null);
        setIsCSV(false);
        setCsvParseResult(null);
        setCsvRawText('');
      }
    } else {
      setIsCSV(false);
      setCsvParseResult(null);
      setCsvRawText('');
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
  }, []);

  // Remove selected file
  const removeFile = useCallback(() => {
    setSelectedFile(null);
    setIsCSV(false);
    setCsvParseResult(null);
  }, []);

  // Handler para abrir seleção de modo CSV
  const handleOpenCsvMode = useCallback(() => {
    if (isCSV && csvParseResult) {
      setModalState('csv-mode');
    }
  }, [isCSV, csvParseResult]);

  // Handler para selecionar modo de processamento CSV
  const handleCsvModeSelect = useCallback((mode: 'single' | 'batch') => {
    setCsvProcessMode(mode);
    if (mode === 'single') {
      // Modo único: voltar para idle e usar o CSV como texto do arquivo
      // O usuário ainda precisa preencher nome e idade
      setModalState('idle');
    } else {
      // Modo em lote: ir para preview do CSV
      setModalState('csv-preview');
    }
  }, []);

  // Handler para confirmação do mapeamento CSV
  const handleCsvConfirm = useCallback(async (mapping: CSVColumnMapping, selectedRows: number[]) => {
    if (!user?.id || !csvParseResult) return;

    setCsvMapping(mapping);
    setCsvSelectedRows(selectedRows);

    // Inicializar batch items
    const items: BatchItem[] = selectedRows.map(rowIndex => {
      const row = csvParseResult.rows.find(r => r.index === rowIndex);
      const rowData = row ? extractRowData(row, mapping) : null;
      return {
        index: rowIndex,
        patientName: rowData?.patientName || `Registro #${rowIndex}`,
        status: 'pending' as const,
      };
    });

    setBatchItems(items);
    setCurrentBatchIndex(0);
    setIsBatchComplete(false);
    setCancelBatch(false);
    setModalState('csv-processing');

    // Processar em lote
    await processCsvBatch(items, mapping, selectedRows);
  }, [csvParseResult, user]);

  // Função de processamento em lote para perfis
  const processCsvBatch = async (
    items: BatchItem[],
    mapping: CSVColumnMapping,
    selectedRows: number[]
  ) => {
    if (!user?.id || !csvParseResult || !selectedFile) return;

    for (let i = 0; i < items.length; i++) {
      if (cancelBatch) {
        console.log('[CSV Profile Batch] Processamento cancelado');
        break;
      }

      const rowIndex = selectedRows[i];
      const row = csvParseResult.rows.find(r => r.index === rowIndex);
      if (!row) continue;

      // Atualizar status
      setBatchItems(prev => prev.map((item, idx) =>
        idx === i ? { ...item, status: 'processing' as const } : item
      ));
      setCurrentBatchIndex(i);

      try {
        const rowData = extractRowData(row, mapping);

        if (!rowData.patientName) {
          throw new Error('Nome do paciente não encontrado');
        }

        const age = rowData.patientAge || 30; // Default age if not provided
        const combinedText = combineRowDataForAnalysis(rowData);

        if (!combinedText || combinedText.length < 10) {
          throw new Error('Informações insuficientes do paciente');
        }

        // Gerar mapeamento de perfil
        const profileMapping = await generatePatientProfileMapping({
          patientName: rowData.patientName,
          patientAge: age,
          fileContent: combinedText,
          fileName: selectedFile.name,
          fileType: 'csv',
        });

        // Calcular score
        const confidenceScore = calculateConfidenceScore(profileMapping);

        // Salvar no banco
        const dbInsert: PatientProfileMappingInsert = {
          user_id: user.id,
          patient_name: rowData.patientName,
          patient_age: age,
          disc_profile: profileMapping.perfilComportamental.perfilIdentificado,
          disc_profile_secondary: profileMapping.perfilComportamental.perfilSecundario || null,
          source_file_name: selectedFile.name,
          source_file_type: 'csv',
          source_file_size: selectedFile.size,
          mapping_data: profileMapping,
          confidence_score: Math.round(confidenceScore),
          warnings: [],
          status: 'completed',
        };

        const savedRecord = await createPatientProfileMapping(dbInsert);

        // Chamar callback de sucesso para cada registro
        onSuccess({
          id: savedRecord.id,
          mapping: profileMapping,
          patientName: rowData.patientName,
          patientAge: age,
          fileName: selectedFile.name,
          fileType: 'csv',
          fileSize: selectedFile.size,
          confidenceScore,
          warnings: [],
        });

        // Marcar como completo
        setBatchItems(prev => prev.map((item, idx) =>
          idx === i ? { ...item, status: 'completed' as const } : item
        ));

      } catch (err: any) {
        console.error(`[CSV Profile Batch] Erro no registro ${rowIndex}:`, err);
        setBatchItems(prev => prev.map((item, idx) =>
          idx === i ? { ...item, status: 'error' as const, error: err.message || 'Erro desconhecido' } : item
        ));
      }

      // Delay entre requisições
      if (i < items.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    setIsBatchComplete(true);
  };

  // Cancelar processamento em lote
  const handleCancelBatch = useCallback(() => {
    setCancelBatch(true);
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

      let fileContent: string;
      let fileType: string;
      let fileWarnings: string[] = [];

      // Se é CSV no modo single, usar o texto bruto já extraído
      if (isCSV && csvProcessMode === 'single' && csvRawText) {
        fileContent = csvRawText;
        fileType = 'csv';
        setModalState('processing');
        setProgress(40);
        console.log('[Modal] Usando texto CSV já extraído, tamanho:', fileContent.length);
      } else {
        // 1. Extract text from file
        setModalState('extracting');
        setProgress(20);

        const extraction = await extractTextFromFile(selectedFile);
        fileContent = extraction.text;
        fileType = extraction.type;
        fileWarnings = extraction.warnings || [];
        console.log('[Modal] Texto extraído, tamanho:', fileContent.length);
        setProgress(40);
      }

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

      const dbInsert: PatientProfileMappingInsert = {
        user_id: user.id,
        patient_name: patientName.trim(),
        patient_age: age,
        disc_profile: mapping.perfilComportamental.perfilIdentificado,
        disc_profile_secondary: mapping.perfilComportamental.perfilSecundario || null,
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
      case 'csv-processing':
        return 'Processando mapeamentos em lote...';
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

          {/* CSV Mode Selection */}
          {modalState === 'csv-mode' && csvParseResult && (
            <div className="space-y-4">
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Seu arquivo CSV contém <strong>{csvParseResult.totalRows} registros</strong>. Como deseja processar?
              </p>

              <button
                onClick={() => handleCsvModeSelect('single')}
                className="w-full p-4 rounded-lg border-2 border-neutral-200 dark:border-neutral-600 hover:border-purple-400 transition-all text-left"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-neutral-900 dark:text-white">
                      Processar como Arquivo Único
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                      Todo o CSV será usado como entrada para um único mapeamento de perfil.
                      Você precisará informar nome e idade do paciente.
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => handleCsvModeSelect('batch')}
                className="w-full p-4 rounded-lg border-2 border-neutral-200 dark:border-neutral-600 hover:border-green-400 transition-all text-left"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center flex-shrink-0">
                    <FileSpreadsheet className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-neutral-900 dark:text-white">
                      Processar em Lote ({csvParseResult.totalRows} perfis)
                    </h3>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                      Cada linha do CSV será mapeada como um perfil separado.
                      Você vai configurar quais colunas usar.
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setModalState('idle')}
                className="w-full text-sm text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
              >
                Voltar
              </button>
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
                      accept=".pdf,.txt,.csv"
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
                        Formatos: PDF, TXT ou CSV (máx 10MB)
                      </p>
                    </label>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 bg-neutral-50 dark:bg-neutral-700 rounded-lg">
                      <div className="flex items-center gap-3">
                        {isCSV ? (
                          <FileSpreadsheet className="w-5 h-5 text-green-600" />
                        ) : (
                          <FileText className="w-5 h-5 text-primary-600" />
                        )}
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

                    {/* CSV Info Badge */}
                    {isCSV && csvParseResult && (
                      <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                        <div className="flex items-center gap-2">
                          <FileSpreadsheet className="w-5 h-5 text-green-600" />
                          <div>
                            <p className="text-sm font-medium text-green-800 dark:text-green-200">
                              Arquivo CSV detectado
                            </p>
                            <p className="text-xs text-green-600 dark:text-green-400">
                              {csvParseResult.totalRows} pacientes encontrados - Processamento em lote disponível
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

            </>
          )}

          {/* CSV Batch Processing */}
          {modalState === 'csv-processing' && (
            <CsvBatchProgress
              items={batchItems}
              currentIndex={currentBatchIndex}
              totalItems={csvSelectedRows.length}
              analysisType="profile"
              onCancel={handleCancelBatch}
              isComplete={isBatchComplete}
            />
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-4 border-t border-neutral-200 dark:border-neutral-700">
          <button
            onClick={() => {
              if (modalState === 'csv-processing' && isBatchComplete) {
                resetForm();
                onClose();
              } else if (modalState !== 'csv-processing') {
                resetForm();
                onClose();
              }
            }}
            disabled={modalState === 'extracting' || modalState === 'processing' || modalState === 'saving' || (modalState === 'csv-processing' && !isBatchComplete)}
            className="px-4 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50"
          >
            {modalState === 'csv-processing' && isBatchComplete ? 'Fechar' : 'Cancelar'}
          </button>

          {(modalState === 'idle' || modalState === 'error') && (
            <>
              {/* Botão para processar CSV */}
              {isCSV && csvParseResult && !csvProcessMode ? (
                <button
                  onClick={handleOpenCsvMode}
                  className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors flex items-center gap-2"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Configurar CSV ({csvParseResult.totalRows} registros)
                </button>
              ) : (
                <button
                  onClick={handleProcess}
                  disabled={!patientName.trim() || !patientAge || !selectedFile}
                  className="px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Processar Arquivo
                </button>
              )}
            </>
          )}

          {modalState === 'csv-processing' && isBatchComplete && (
            <button
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors"
            >
              Concluir
            </button>
          )}
        </div>
      </div>

      {/* CSV Preview Modal */}
      {modalState === 'csv-preview' && csvParseResult && (
        <CsvPreviewModal
          isOpen={true}
          onClose={() => setModalState('csv-mode')}
          onConfirm={handleCsvConfirm}
          parseResult={csvParseResult}
          analysisType="profile"
          fileName={selectedFile?.name || 'arquivo.csv'}
        />
      )}
    </div>
  );
}

export default PatientProfileUploadModal;
