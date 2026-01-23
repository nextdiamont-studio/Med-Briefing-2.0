// Modal de Preview e Configuração de CSV
// Permite visualizar dados e mapear colunas antes do processamento

import React, { useState, useEffect, useMemo } from 'react';
import { X, FileSpreadsheet, ChevronRight, AlertTriangle, CheckCircle2, Settings2, Table, ArrowRight } from 'lucide-react';
import {
  CSVParseResult,
  CSVColumnMapping,
  CSVRow,
  autoMapColumns,
  validateMapping,
  getPreviewRows,
} from '../../lib/csv-service';

// ==================================
// TIPOS
// ==================================

type AnalysisType = 'briefing' | 'performance' | 'secretary' | 'profile';

interface CsvPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (mapping: CSVColumnMapping, selectedRows: number[]) => void;
  parseResult: CSVParseResult;
  analysisType: AnalysisType;
  fileName: string;
}

interface ColumnConfig {
  key: keyof CSVColumnMapping;
  label: string;
  required: boolean;
  description: string;
}

// ==================================
// CONFIGURAÇÃO DE COLUNAS POR TIPO
// ==================================

const COLUMN_CONFIGS: Record<AnalysisType, ColumnConfig[]> = {
  briefing: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo do paciente' },
    { key: 'patientAge', label: 'Idade', required: false, description: 'Idade do paciente (opcional)' },
    { key: 'patientConcern', label: 'Queixa/Preocupação', required: false, description: 'Motivo da consulta ou preocupação principal' },
    { key: 'additionalInfo', label: 'Info Adicional', required: false, description: 'Informações extras sobre o paciente' },
  ],
  performance: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo do paciente' },
    { key: 'transcript', label: 'Transcrição', required: true, description: 'Texto da consulta realizada' },
    { key: 'outcome', label: 'Resultado', required: false, description: 'Venda Realizada ou Perdida' },
    { key: 'ticketValue', label: 'Valor do Ticket', required: false, description: 'Valor da venda (se realizada)' },
  ],
  secretary: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo do paciente' },
    { key: 'transcript', label: 'Transcrição', required: true, description: 'Texto da consulta realizada' },
  ],
  profile: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo do paciente' },
    { key: 'patientAge', label: 'Idade', required: true, description: 'Idade do paciente' },
    { key: 'patientConcern', label: 'Informações do Paciente', required: true, description: 'Dados para mapeamento de perfil' },
    { key: 'additionalInfo', label: 'Info Adicional', required: false, description: 'Informações extras' },
  ],
};

// ==================================
// COMPONENTE
// ==================================

export function CsvPreviewModal({
  isOpen,
  onClose,
  onConfirm,
  parseResult,
  analysisType,
  fileName,
}: CsvPreviewModalProps) {
  const [mapping, setMapping] = useState<CSVColumnMapping>({});
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<'preview' | 'mapping'>('mapping');

  // Auto-mapear colunas quando o modal abre
  useEffect(() => {
    if (isOpen && parseResult.headers.length > 0) {
      const autoMapping = autoMapColumns(parseResult.headers);
      setMapping(autoMapping);
      // Selecionar todas as linhas por padrão
      setSelectedRows(parseResult.rows.map(r => r.index));
    }
  }, [isOpen, parseResult]);

  // Validar mapeamento
  const validation = useMemo(() => {
    return validateMapping(mapping, analysisType);
  }, [mapping, analysisType]);

  // Linhas de preview
  const previewRows = useMemo(() => {
    return getPreviewRows(parseResult);
  }, [parseResult]);

  // Configuração de colunas para o tipo de análise
  const columnConfigs = COLUMN_CONFIGS[analysisType];

  // Handlers
  const handleMappingChange = (key: keyof CSVColumnMapping, value: string) => {
    setMapping(prev => ({
      ...prev,
      [key]: value || undefined,
    }));
  };

  const handleRowToggle = (index: number) => {
    setSelectedRows(prev => {
      if (prev.includes(index)) {
        return prev.filter(i => i !== index);
      } else {
        return [...prev, index];
      }
    });
  };

  const handleSelectAll = () => {
    if (selectedRows.length === parseResult.rows.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(parseResult.rows.map(r => r.index));
    }
  };

  const handleConfirm = () => {
    if (validation.valid && selectedRows.length > 0) {
      onConfirm(mapping, selectedRows);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">
                Configurar Importação CSV
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {fileName} - {parseResult.totalRows} registros
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setActiveTab('mapping')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'mapping'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50 dark:bg-blue-950'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Settings2 className="w-4 h-4 inline-block mr-2" />
            Mapeamento de Colunas
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'preview'
                ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50 dark:bg-blue-950'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            <Table className="w-4 h-4 inline-block mr-2" />
            Preview dos Dados ({parseResult.totalRows})
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* Warnings do parse */}
          {parseResult.warnings.length > 0 && (
            <div className="mb-4 p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                    Avisos do arquivo:
                  </p>
                  <ul className="text-xs text-yellow-700 dark:text-yellow-300 mt-1 space-y-1">
                    {parseResult.warnings.map((w, i) => (
                      <li key={i}>- {w}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Mapping Tab */}
          {activeTab === 'mapping' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Selecione qual coluna do CSV corresponde a cada campo. Campos obrigatórios estão marcados com *.
              </p>

              {/* Validation Status */}
              <div className={`p-3 rounded-lg ${
                validation.valid
                  ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
                  : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
              }`}>
                <div className="flex items-center gap-2">
                  {validation.valid ? (
                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                  ) : (
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                  )}
                  <span className={`text-sm font-medium ${
                    validation.valid ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'
                  }`}>
                    {validation.valid ? 'Mapeamento válido' : 'Mapeamento incompleto'}
                  </span>
                </div>
                {(validation.errors.length > 0 || validation.warnings.length > 0) && (
                  <ul className="mt-2 text-xs space-y-1">
                    {validation.errors.map((e, i) => (
                      <li key={`e-${i}`} className="text-red-600 dark:text-red-400">- {e}</li>
                    ))}
                    {validation.warnings.map((w, i) => (
                      <li key={`w-${i}`} className="text-yellow-600 dark:text-yellow-400">- {w}</li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Column Mapping Grid */}
              <div className="grid gap-4">
                {columnConfigs.map((config) => (
                  <div key={config.key} className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        {config.label} {config.required && <span className="text-red-500">*</span>}
                      </label>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                        {config.description}
                      </p>
                    </div>
                    <ArrowRight className="w-5 h-5 text-gray-400 flex-shrink-0" />
                    <div className="w-64">
                      <select
                        value={mapping[config.key] || ''}
                        onChange={(e) => handleMappingChange(config.key, e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">-- Não mapear --</option>
                        {parseResult.headers.map((header, i) => (
                          <option key={i} value={header}>
                            {header || `Coluna ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Preview Tab */}
          {activeTab === 'preview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  Selecione os registros que deseja processar. Mostrando {previewRows.length} de {parseResult.totalRows}.
                </p>
                <button
                  onClick={handleSelectAll}
                  className="text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  {selectedRows.length === parseResult.rows.length ? 'Desmarcar todos' : 'Selecionar todos'}
                </button>
              </div>

              {/* Selected count */}
              <div className="text-sm text-gray-700 dark:text-gray-300 p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <span className="font-medium">{selectedRows.length}</span> de {parseResult.totalRows} registros selecionados para processamento
              </div>

              {/* Preview Table */}
              <div className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-900">
                    <tr>
                      <th className="px-3 py-2 text-left w-12">
                        <input
                          type="checkbox"
                          checked={selectedRows.length === parseResult.rows.length}
                          onChange={handleSelectAll}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase w-12">
                        #
                      </th>
                      {parseResult.headers.map((header, i) => (
                        <th
                          key={i}
                          className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase"
                        >
                          {header || `Col ${i + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {previewRows.map((row) => (
                      <tr
                        key={row.index}
                        className={`${
                          selectedRows.includes(row.index)
                            ? 'bg-blue-50 dark:bg-blue-900/20'
                            : 'bg-white dark:bg-gray-800'
                        } hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors`}
                      >
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={selectedRows.includes(row.index)}
                            onChange={() => handleRowToggle(row.index)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                          />
                        </td>
                        <td className="px-3 py-2 text-gray-500 dark:text-gray-400">
                          {row.index}
                        </td>
                        {row.raw.map((value, i) => (
                          <td
                            key={i}
                            className="px-3 py-2 text-gray-900 dark:text-white max-w-xs truncate"
                            title={value}
                          >
                            {value || <span className="text-gray-400 italic">vazio</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {parseResult.totalRows > MAX_PREVIEW_ROWS && (
                <p className="text-xs text-center text-gray-500 dark:text-gray-400">
                  ... e mais {parseResult.totalRows - MAX_PREVIEW_ROWS} registros
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
          <div className="text-sm text-gray-600 dark:text-gray-400">
            {selectedRows.length > 0 ? (
              <span>
                <span className="font-medium text-blue-600">{selectedRows.length}</span> registros serão processados
              </span>
            ) : (
              <span className="text-red-500">Selecione pelo menos um registro</span>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors font-medium"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={!validation.valid || selectedRows.length === 0}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              Continuar
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const MAX_PREVIEW_ROWS = 5;

export default CsvPreviewModal;
