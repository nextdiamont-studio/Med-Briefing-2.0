// Analysis Upload Modal - UI Only (No backend logic)
// Suporta processamento em lote de arquivos CSV

import { useState, useCallback, useEffect, useRef } from 'react';
import { X, Upload, FileText, TrendingDown, TrendingUp, Brain, Loader2, AlertCircle, ClipboardList, FileSpreadsheet } from 'lucide-react';
import { BriefingSpin } from '../../lib/types';
import { generateBriefingSpin } from '../../lib/briefing-spin-service';
import { analyzePerformance } from '../../lib/performance-analysis-service';
import { generateSecretaryReport } from '../../lib/secretary-report-service';
import { PerformanceLostSaleAnalysis } from '../performance-analysis/types';
import { SecretaryReport } from '../../lib/secretary-report-types';
import { extractTextFromFile } from '../../lib/pdf-utils';
import { isCSVFile } from '../../lib/file-extraction-service';
import { saveAnalysis, type AnalysisType as SavedAnalysisType } from '../../lib/saved-analyses-service';
import { savePerformanceAnalysis } from '../../lib/dashboard-service';
import { useAuth } from '../../hooks/useAuth';
import { parseCSV, CSVColumnMapping, CSVParseResult, extractRowData, combineRowDataForAnalysis } from '../../lib/csv-service';
import { CsvPreviewModal, CsvBatchProgress, BatchItem } from '../csv';

interface AnalysisUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBriefingGenerated?: (briefing: BriefingSpin) => void;
  onPerformanceAnalysisGenerated?: (analysis: PerformanceLostSaleAnalysis, patientName: string, outcome: 'Venda Realizada' | 'Venda Perdida', ticketValue?: string) => void;
  onSecretaryReportGenerated?: (report: SecretaryReport) => void;
}

type AnalysisType = 'performance' | 'briefing' | 'secretary';
type SourceType = 'upload';
type Outcome = 'Venda Realizada' | 'Venda Perdida';
type UploadStep = 'type' | 'source' | 'csv-mode' | 'performance-details' | 'briefing-details' | 'csv-preview' | 'csv-processing';

export function AnalysisUploadModal({ isOpen, onClose, onBriefingGenerated, onPerformanceAnalysisGenerated, onSecretaryReportGenerated }: AnalysisUploadModalProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<UploadStep>('type');
  const [analysisType, setAnalysisType] = useState<AnalysisType | null>(null);
  const [sourceType, setSourceType] = useState<SourceType | null>(null);

  // Performance analysis fields
  const [patientName, setPatientName] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [ticketValue, setTicketValue] = useState('');
  const [transcript, setTranscript] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  // Briefing fields
  const [patientAge, setPatientAge] = useState('');

  // Loading and error states
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // CSV Processing States
  const [isCSV, setIsCSV] = useState(false);
  const [csvParseResult, setCsvParseResult] = useState<CSVParseResult | null>(null);
  const [csvRawText, setCsvRawText] = useState(''); // Texto bruto do CSV para modo único
  const [csvProcessMode, setCsvProcessMode] = useState<'single' | 'batch' | null>(null); // Modo de processamento
  const [csvMapping, setCsvMapping] = useState<CSVColumnMapping>({});
  const [csvSelectedRows, setCsvSelectedRows] = useState<number[]>([]);
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [currentBatchIndex, setCurrentBatchIndex] = useState(0);
  const [isBatchComplete, setIsBatchComplete] = useState(false);
  const [cancelBatch, setCancelBatch] = useState(false);

  // Referência para armazenar dados do batch para processamento
  const pendingBatchRef = useRef<{items: BatchItem[], mapping: CSVColumnMapping, selectedRows: number[]} | null>(null);

  // Handler para confirmação do mapeamento CSV - DEVE ficar antes do early return
  const handleCsvConfirm = useCallback((mapping: CSVColumnMapping, selectedRows: number[]) => {
    setCsvMapping(mapping);
    setCsvSelectedRows(selectedRows);

    // Inicializar batch items
    const items: BatchItem[] = selectedRows.map(rowIndex => {
      const row = csvParseResult?.rows.find(r => r.index === rowIndex);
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

    // Guardar dados para processamento (será iniciado pelo useEffect)
    pendingBatchRef.current = { items, mapping, selectedRows };

    // Ir para processamento
    setStep('csv-processing');
  }, [csvParseResult]);

  // Cancelar processamento em lote - DEVE ficar antes do early return
  const handleCancelBatch = useCallback(() => {
    setCancelBatch(true);
  }, []);

  // Effect para iniciar processamento em lote quando step mudar para csv-processing
  useEffect(() => {
    if (step === 'csv-processing' && pendingBatchRef.current && !isGenerating) {
      const { items, mapping, selectedRows } = pendingBatchRef.current;
      pendingBatchRef.current = null; // Limpar para não processar novamente

      // Iniciar processamento
      const runBatch = async () => {
        if (!user || !csvParseResult || !analysisType) return;

        setIsGenerating(true);

        for (let i = 0; i < items.length; i++) {
          // Verificar se foi cancelado
          if (cancelBatch) {
            console.log('[CSV Batch] Processamento cancelado pelo usuário');
            break;
          }

          const rowIndex = selectedRows[i];
          const row = csvParseResult.rows.find(r => r.index === rowIndex);
          if (!row) continue;

          // Atualizar status para processing
          setBatchItems(prev => prev.map((item, idx) =>
            idx === i ? { ...item, status: 'processing' as const } : item
          ));
          setCurrentBatchIndex(i);

          try {
            const rowData = extractRowData(row, mapping);
            const combinedText = combineRowDataForAnalysis(rowData);

            if (analysisType === 'briefing') {
              const briefing = await generateBriefingSpin({
                patientName: rowData.patientName,
                patientAge: rowData.patientAge,
                patientConcern: combinedText || 'Informações do paciente',
                additionalInfo: rowData.additionalInfo,
              });

              await saveAnalysis({
                userId: user.id,
                recordingId: null,
                patientName: briefing.pacienteNome,
                analysisType: 'briefing_spin',
                analysisData: briefing,
              });

              if (onBriefingGenerated) {
                onBriefingGenerated(briefing);
              }
            } else if (analysisType === 'performance') {
              const outcomeValue = rowData.outcome || outcome || 'Venda Perdida';

              const analysis = await analyzePerformance({
                patientName: rowData.patientName,
                outcome: outcomeValue,
                transcript: rowData.transcript || combinedText,
                ticketValue: rowData.ticketValue,
              });

              await savePerformanceAnalysis(
                user.id,
                null,
                rowData.patientName,
                outcomeValue,
                analysis,
                rowData.ticketValue
              );

              const savedType: SavedAnalysisType = outcomeValue === 'Venda Realizada'
                ? 'performance_venda_realizada'
                : 'performance_venda_perdida';

              await saveAnalysis({
                userId: user.id,
                recordingId: null,
                patientName: rowData.patientName,
                analysisType: savedType,
                analysisData: analysis,
              });

              if (onPerformanceAnalysisGenerated) {
                onPerformanceAnalysisGenerated(analysis, rowData.patientName, outcomeValue, rowData.ticketValue);
              }
            } else if (analysisType === 'secretary') {
              const report = await generateSecretaryReport({
                patientName: rowData.patientName,
                transcript: rowData.transcript || combinedText,
              });

              await saveAnalysis({
                userId: user.id,
                recordingId: null,
                patientName: report.pacienteNome,
                analysisType: 'secretary_report',
                analysisData: report,
              });

              if (onSecretaryReportGenerated) {
                onSecretaryReportGenerated(report);
              }
            }

            setBatchItems(prev => prev.map((item, idx) =>
              idx === i ? { ...item, status: 'completed' as const } : item
            ));

          } catch (err: any) {
            console.error(`[CSV Batch] Erro no registro ${rowIndex}:`, err);
            setBatchItems(prev => prev.map((item, idx) =>
              idx === i ? { ...item, status: 'error' as const, error: err.message || 'Erro desconhecido' } : item
            ));
          }

          if (i < items.length - 1) {
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        }

        setIsGenerating(false);
        setIsBatchComplete(true);
      };

      runBatch();
    }
  }, [step, isGenerating, user, csvParseResult, analysisType, cancelBatch, outcome, onBriefingGenerated, onPerformanceAnalysisGenerated, onSecretaryReportGenerated]);

  // Early return DEPOIS de todos os hooks
  if (!isOpen) return null;

  const resetModal = () => {
    setStep('type');
    setAnalysisType(null);
    setSourceType(null);
    setPatientName('');
    setOutcome(null);
    setTicketValue('');
    setTranscript('');
    setUploadedFile(null);
    setPatientAge('');
    setIsGenerating(false);
    setError(null);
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
  };

  const handleClose = () => {
    if (!isGenerating) {
      resetModal();
      onClose();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFile(file);
    setError(null);

    try {
      // Verificar se é CSV
      if (isCSVFile(file)) {
        console.log('[Upload] Arquivo CSV detectado:', file.name);
        setIsCSV(true);

        // Extrair texto do CSV (pdf-utils retorna string)
        const csvText = await extractTextFromFile(file);
        const parsed = parseCSV(csvText);

        if (parsed.totalRows === 0) {
          throw new Error('Arquivo CSV não contém registros válidos');
        }

        setCsvParseResult(parsed);
        setCsvRawText(csvText); // Guardar texto bruto para modo único
        setCsvProcessMode(null); // Resetar modo de processamento
        console.log(`[Upload] CSV parseado: ${parsed.totalRows} registros, ${parsed.headers.length} colunas`);

        // Para CSV, não definir transcript ainda - será configurado no preview
        setTranscript('');
      } else {
        // Arquivo normal (PDF ou TXT) - pdf-utils retorna string diretamente
        setIsCSV(false);
        setCsvParseResult(null);

        const extractedText = await extractTextFromFile(file);
        setTranscript(extractedText);
        console.log(`[Upload] Texto extraído de ${file.name}: ${extractedText.length} caracteres`);
      }
    } catch (err) {
      console.error('[Upload] Erro ao extrair texto do arquivo:', err);
      setError(err instanceof Error ? err.message : 'Erro ao processar arquivo');
      setUploadedFile(null);
      setTranscript('');
      setIsCSV(false);
      setCsvParseResult(null);
    }
  };

  const handleNext = () => {
    if (step === 'type' && analysisType) {
      setStep('source');
    } else if (step === 'source' && sourceType) {
      // Se é CSV e ainda não escolheu o modo, ir para seleção de modo
      if (isCSV && csvParseResult && !csvProcessMode) {
        setStep('csv-mode');
      } else if (isCSV && csvProcessMode === 'batch') {
        setStep('csv-preview');
      } else if (analysisType === 'performance') {
        setStep('performance-details');
      } else if (analysisType === 'secretary') {
        // Secretary usa o mesmo step de briefing (só nome do paciente)
        setStep('briefing-details');
      } else {
        setStep('briefing-details');
      }
    }
  };

  // Escolher modo de processamento do CSV
  const handleCsvModeSelect = (mode: 'single' | 'batch') => {
    setCsvProcessMode(mode);
    if (mode === 'single') {
      // Modo único: usar o texto bruto do CSV como transcript
      setTranscript(csvRawText);
      // Ir para o próximo passo normal (detalhes)
      if (analysisType === 'performance') {
        setStep('performance-details');
      } else {
        setStep('briefing-details');
      }
    } else {
      // Modo em lote: ir para preview do CSV
      setStep('csv-preview');
    }
  };

  const handleSubmit = async () => {
    setError(null);

    if (!user) {
      setError('Você precisa estar autenticado para gerar análises');
      return;
    }

    // Se for Briefing SPIN, gerar usando Gemini
    if (analysisType === 'briefing') {
      setIsGenerating(true);

      try {
        const briefing = await generateBriefingSpin({
          patientName,
          patientAge: patientAge ? parseInt(patientAge) : undefined,
          patientConcern: transcript || 'Informações do paciente',
          additionalInfo: undefined,
        });

        // Auto-save: Salvar análise automaticamente
        console.log('💾 Salvando Briefing SPIN automaticamente...');
        await saveAnalysis({
          userId: user.id,
          recordingId: null,
          patientName: briefing.pacienteNome,
          analysisType: 'briefing_spin',
          analysisData: briefing,
        });
        console.log('✅ Briefing SPIN salvo automaticamente');

        // Chamar callback com o briefing gerado
        if (onBriefingGenerated) {
          onBriefingGenerated(briefing);
        }

        resetModal();
        onClose();
      } catch (err) {
        console.error('Erro ao gerar briefing:', err);
        setError(err instanceof Error ? err.message : 'Erro desconhecido ao gerar briefing');
      } finally {
        setIsGenerating(false);
      }
    } else if (analysisType === 'performance') {
      // Performance analysis - Chamada local ao Gemini
      setIsGenerating(true);

      try {
        if (!outcome) {
          throw new Error('Outcome não selecionado');
        }

        // Chamar serviço local
        const analysis = await analyzePerformance({
          patientName,
          outcome,
          transcript,
          ticketValue: ticketValue || undefined,
        });

        // Auto-save: Salvar análise automaticamente
        console.log(`💾 Salvando análise Performance (${outcome}) automaticamente...`);

        // Salvar no dashboard (para métricas)
        await savePerformanceAnalysis(
          user.id,
          null,
          patientName,
          outcome,
          analysis,
          ticketValue || undefined
        );

        // Salvar no histórico de análises (para visualização)
        const savedAnalysisType: SavedAnalysisType =
          outcome === 'Venda Realizada'
            ? 'performance_venda_realizada'
            : 'performance_venda_perdida';

        await saveAnalysis({
          userId: user.id,
          recordingId: null,
          patientName,
          analysisType: savedAnalysisType,
          analysisData: analysis,
        });
        console.log(`✅ Análise Performance (${outcome}) salva automaticamente`);

        // Chamar callback com a análise gerada
        if (onPerformanceAnalysisGenerated) {
          onPerformanceAnalysisGenerated(analysis, patientName, outcome, ticketValue || undefined);
        }

        resetModal();
        onClose();
      } catch (err) {
        console.error('Erro ao gerar análise de performance:', err);
        setError(err instanceof Error ? err.message : 'Erro desconhecido ao gerar análise');
      } finally {
        setIsGenerating(false);
      }
    } else if (analysisType === 'secretary') {
      // Secretary Report - Relatório para Secretária (análise direta)
      setIsGenerating(true);

      console.log('[Secretary] ========================================');
      console.log('[Secretary] Iniciando geração do relatório...');
      console.log('[Secretary] Nome do Paciente:', patientName);
      console.log('[Secretary] Transcrição:', transcript ? `${transcript.length} caracteres` : 'VAZIA!');
      console.log('[Secretary] ========================================');

      try {
        const report = await generateSecretaryReport({
          patientName,
          transcript,
        });

        // Auto-save: Salvar análise automaticamente
        console.log('💾 Salvando Relatório Secretária automaticamente...');
        await saveAnalysis({
          userId: user.id,
          recordingId: null,
          patientName: report.pacienteNome,
          analysisType: 'secretary_report',
          analysisData: report,
        });
        console.log('✅ Relatório Secretária salvo automaticamente');

        // Chamar callback com o relatório gerado
        if (onSecretaryReportGenerated) {
          onSecretaryReportGenerated(report);
        }

        resetModal();
        onClose();
      } catch (err) {
        console.error('Erro ao gerar relatório para secretária:', err);
        setError(err instanceof Error ? err.message : 'Erro desconhecido ao gerar relatório');
      } finally {
        setIsGenerating(false);
      }
    }
  };

  const canProceed = () => {
    if (step === 'type') return analysisType !== null;
    if (step === 'source') return sourceType !== null && uploadedFile !== null;
    if (step === 'csv-mode') return false; // Botões dentro do step fazem a navegação
    if (step === 'performance-details') return patientName.trim() !== '' && outcome !== null;
    if (step === 'briefing-details') return patientName.trim() !== '';
    if (step === 'csv-preview') return csvParseResult !== null;
    if (step === 'csv-processing') return isBatchComplete;
    return false;
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            {step === 'type' && 'Escolha o Tipo de Análise'}
            {step === 'source' && 'Como deseja fornecer os dados?'}
            {step === 'csv-mode' && 'Como deseja processar o CSV?'}
            {step === 'performance-details' && 'Detalhes da Consulta'}
            {step === 'briefing-details' && (analysisType === 'secretary' ? 'Informações para Relatório' : 'Informações do Paciente')}
            {step === 'csv-preview' && 'Configurar Importação CSV'}
            {step === 'csv-processing' && 'Processando em Lote'}
          </h2>
          <button
            onClick={handleClose}
            disabled={step === 'csv-processing' && isGenerating}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-6 h-6 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-180px)]">
          {/* Error Display */}
          {error && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-sm font-medium text-red-800 dark:text-red-200">
                  Erro ao gerar análise
                </p>
                <p className="text-sm text-red-600 dark:text-red-300 mt-1">
                  {error}
                </p>
              </div>
              <button
                onClick={() => setError(null)}
                className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Step 1: Type Selection */}
          {step === 'type' && (
            <div className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Selecione o tipo de análise que deseja realizar
              </p>

              <button
                onClick={() => setAnalysisType('performance')}
                className={`w-full p-6 rounded-xl border-2 transition-all ${
                  analysisType === 'performance'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                    : 'border-gray-200 dark:border-gray-700 hover:border-blue-300'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                    <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="flex-1 text-left">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                      Análise de Performance
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Analise uma consulta já realizada para identificar pontos fortes, erros críticos e oportunidades de melhoria
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setAnalysisType('briefing')}
                className={`w-full p-6 rounded-xl border-2 transition-all ${
                  analysisType === 'briefing'
                    ? 'border-purple-500 bg-purple-50 dark:bg-purple-950'
                    : 'border-gray-200 dark:border-gray-700 hover:border-purple-300'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
                    <Brain className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="flex-1 text-left">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                      Briefing Pré-Consulta (SPIN)
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Gere um guia estratégico antes da consulta com perfil comportamental, gatilhos emocionais e scripts personalizados
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => setAnalysisType('secretary')}
                className={`w-full p-6 rounded-xl border-2 transition-all ${
                  analysisType === 'secretary'
                    ? 'border-green-500 bg-green-50 dark:bg-green-950'
                    : 'border-gray-200 dark:border-gray-700 hover:border-green-300'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
                    <ClipboardList className="w-6 h-6 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="flex-1 text-left">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                      Relatório para Secretária
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Gere um resumo estratégico para a secretária usar no fechamento rápido de vendas após a consulta
                    </p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Step 2: Source Selection */}
          {step === 'source' && (
            <div className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Escolha como deseja fornecer os dados da {analysisType === 'performance' ? 'consulta' : analysisType === 'secretary' ? 'consulta (transcrição)' : 'pré-consulta'}
              </p>

              <button
                onClick={() => setSourceType('upload')}
                className={`w-full p-6 rounded-xl border-2 transition-all ${
                  sourceType === 'upload'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950'
                    : 'border-gray-200 dark:border-gray-700 hover:border-blue-300'
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                    <Upload className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="flex-1 text-left">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                      Upload de Arquivo
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Faça upload de um arquivo TXT, PDF ou CSV com {analysisType === 'briefing' ? 'as informações do paciente' : analysisType === 'secretary' ? 'a transcrição da consulta realizada' : 'a transcrição da consulta'}
                    </p>
                  </div>
                </div>
              </button>

              {sourceType === 'upload' && (
                <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                  <label className="flex flex-col items-center gap-3 cursor-pointer">
                    <input
                      type="file"
                      accept=".txt,.pdf,.csv"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center ${
                      isCSV
                        ? 'bg-green-100 dark:bg-green-900'
                        : 'bg-blue-100 dark:bg-blue-900'
                    }`}>
                      {isCSV ? (
                        <FileSpreadsheet className="w-8 h-8 text-green-600 dark:text-green-400" />
                      ) : (
                        <Upload className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                      )}
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-medium text-gray-900 dark:text-white">
                        {uploadedFile ? uploadedFile.name : 'Clique para selecionar arquivo'}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        TXT, PDF ou CSV (máx. 10MB)
                      </p>
                    </div>
                  </label>
                  {/* CSV Info Badge */}
                  {isCSV && csvParseResult && (
                    <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-5 h-5 text-green-600" />
                        <div>
                          <p className="text-sm font-medium text-green-800 dark:text-green-200">
                            Arquivo CSV detectado
                          </p>
                          <p className="text-xs text-green-600 dark:text-green-400">
                            {csvParseResult.totalRows} registros encontrados - Processamento em lote disponível
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step: CSV Mode Selection */}
          {step === 'csv-mode' && csvParseResult && (
            <div className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400 mb-6">
                Seu arquivo CSV contém <strong>{csvParseResult.totalRows} registros</strong>. Como deseja processar?
              </p>

              <button
                onClick={() => handleCsvModeSelect('single')}
                className="w-full p-6 rounded-xl border-2 border-gray-200 dark:border-gray-700 hover:border-blue-300 transition-all text-left"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
                    <FileText className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                      Processar como Arquivo Único
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Todo o conteúdo do CSV será usado como entrada para <strong>uma única análise</strong>.
                      Ideal quando o CSV contém uma transcrição completa ou dados de um único paciente.
                    </p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => handleCsvModeSelect('batch')}
                className="w-full p-6 rounded-xl border-2 border-gray-200 dark:border-gray-700 hover:border-green-300 transition-all text-left"
              >
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
                    <FileSpreadsheet className="w-6 h-6 text-green-600 dark:text-green-400" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">
                      Processar em Lote ({csvParseResult.totalRows} análises)
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Cada linha do CSV será processada como uma análise separada.
                      Ideal quando cada linha representa um paciente diferente.
                    </p>
                  </div>
                </div>
              </button>
            </div>
          )}

          {/* Step 3: Performance Details */}
          {step === 'performance-details' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Resultado da Consulta *
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setOutcome('Venda Realizada')}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      outcome === 'Venda Realizada'
                        ? 'border-green-500 bg-green-50 dark:bg-green-950'
                        : 'border-gray-200 dark:border-gray-700 hover:border-green-300'
                    }`}
                  >
                    <TrendingUp className="w-8 h-8 text-green-600 dark:text-green-400 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900 dark:text-white">Venda Realizada</p>
                  </button>

                  <button
                    onClick={() => setOutcome('Venda Perdida')}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      outcome === 'Venda Perdida'
                        ? 'border-red-500 bg-red-50 dark:bg-red-950'
                        : 'border-gray-200 dark:border-gray-700 hover:border-red-300'
                    }`}
                  >
                    <TrendingDown className="w-8 h-8 text-red-600 dark:text-red-400 mx-auto mb-2" />
                    <p className="font-semibold text-gray-900 dark:text-white">Venda Perdida</p>
                  </button>
                </div>
              </div>

              {outcome === 'Venda Realizada' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Valor do Ticket (Opcional)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400">
                      R$
                    </span>
                    <input
                      type="text"
                      value={ticketValue}
                      onChange={(e) => setTicketValue(e.target.value)}
                      placeholder="0,00"
                      className="w-full pl-12 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Briefing Details */}
          {step === 'briefing-details' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Nome do Paciente *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Ex: Maria Silva"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Idade (Opcional)
                </label>
                <input
                  type="text"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  placeholder="Ex: 35"
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {/* Step 5: CSV Processing */}
          {step === 'csv-processing' && (
            <div className="space-y-4">
              <CsvBatchProgress
                items={batchItems}
                currentIndex={currentBatchIndex}
                totalItems={csvSelectedRows.length}
                analysisType={analysisType || 'briefing'}
                onCancel={handleCancelBatch}
                isComplete={isBatchComplete}
              />
            </div>
          )}

        </div>

        {/* CSV Preview Modal */}
        {step === 'csv-preview' && csvParseResult && (
          <CsvPreviewModal
            isOpen={true}
            onClose={() => setStep('csv-mode')}
            onConfirm={handleCsvConfirm}
            parseResult={csvParseResult}
            analysisType={analysisType || 'briefing'}
            fileName={uploadedFile?.name || 'arquivo.csv'}
          />
        )}

        {/* Footer - Hidden during CSV preview since it has its own */}
        {step !== 'csv-preview' && (
        <div className="flex items-center justify-between p-6 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
          <button
            onClick={() => {
              if (step === 'type') {
                handleClose();
              } else if (step === 'csv-processing' && isBatchComplete) {
                handleClose();
              } else if (step === 'csv-processing') {
                // Can't go back during processing
              } else if (step === 'source') {
                setStep('type');
              } else if (step === 'csv-mode') {
                setStep('source');
              } else if (step === 'performance-details' || step === 'briefing-details') {
                // Se veio do modo único do CSV, voltar para csv-mode
                if (isCSV && csvProcessMode === 'single') {
                  setCsvProcessMode(null);
                  setStep('csv-mode');
                } else {
                  setStep('source');
                }
              } else {
                setStep('source');
              }
            }}
            disabled={step === 'csv-processing' && isGenerating}
            className="px-6 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors font-medium disabled:opacity-50"
          >
            {step === 'type' ? 'Cancelar' : step === 'csv-processing' && isBatchComplete ? 'Fechar' : 'Voltar'}
          </button>

          {/* Hide next button on csv-mode step since internal buttons handle navigation */}
          {step !== 'csv-mode' && (
          <button
            onClick={() => {
              if (step === 'csv-processing' && isBatchComplete) {
                resetModal();
                onClose();
              } else if (step === 'performance-details' || step === 'briefing-details') {
                handleSubmit();
              } else {
                handleNext();
              }
            }}
            disabled={!canProceed() || (isGenerating && step !== 'csv-processing')}
            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isGenerating && step !== 'csv-processing' && <Loader2 className="w-4 h-4 animate-spin" />}
            {isGenerating && step !== 'csv-processing'
              ? 'Gerando...'
              : step === 'csv-processing' && isBatchComplete
              ? 'Concluir'
              : step === 'csv-processing'
              ? 'Processando...'
              : (step === 'performance-details' || step === 'briefing-details' ? 'Gerar Análise' : 'Próximo')
            }
          </button>
          )}
        </div>
        )}
      </div>
    </div>
  );
}
