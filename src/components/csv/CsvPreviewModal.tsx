// Modal de Preview e Configuração de CSV — Pabau

import { useState, useEffect, useMemo } from 'react';
import { X, FileSpreadsheet, ChevronRight, AlertTriangle, CheckCircle2, Settings2, Table, ArrowRight } from 'lucide-react';
import {
  CSVParseResult, CSVColumnMapping,
  autoMapColumns, validateMapping, getPreviewRows,
} from '../../lib/csv-service';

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

const COLUMN_CONFIGS: Record<AnalysisType, ColumnConfig[]> = {
  briefing: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo do paciente' },
    { key: 'patientAge', label: 'Idade', required: false, description: 'Idade do paciente (opcional)' },
    { key: 'patientConcern', label: 'Queixa/Preocupação', required: false, description: 'Motivo da consulta' },
    { key: 'additionalInfo', label: 'Info Adicional', required: false, description: 'Informações extras' },
  ],
  performance: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo do paciente' },
    { key: 'transcript', label: 'Transcrição', required: true, description: 'Texto da consulta' },
    { key: 'outcome', label: 'Resultado', required: false, description: 'Venda Realizada ou Perdida' },
    { key: 'ticketValue', label: 'Valor do Ticket', required: false, description: 'Valor da venda' },
  ],
  secretary: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo' },
    { key: 'transcript', label: 'Transcrição', required: true, description: 'Texto da consulta' },
  ],
  profile: [
    { key: 'patientName', label: 'Nome do Paciente', required: true, description: 'Nome completo' },
    { key: 'patientAge', label: 'Idade', required: true, description: 'Idade do paciente' },
    { key: 'patientConcern', label: 'Informações do Paciente', required: true, description: 'Dados para mapeamento' },
    { key: 'additionalInfo', label: 'Info Adicional', required: false, description: 'Informações extras' },
  ],
};

const MAX_PREVIEW_ROWS = 5;

export function CsvPreviewModal({
  isOpen, onClose, onConfirm, parseResult, analysisType, fileName,
}: CsvPreviewModalProps) {
  const [mapping, setMapping] = useState<CSVColumnMapping>({});
  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<'preview' | 'mapping'>('mapping');

  useEffect(() => {
    if (isOpen && parseResult.headers.length > 0) {
      const autoMapping = autoMapColumns(parseResult.headers);
      setMapping(autoMapping);
      setSelectedRows(parseResult.rows.map(r => r.index));
    }
  }, [isOpen, parseResult]);

  const validation = useMemo(() => validateMapping(mapping, analysisType), [mapping, analysisType]);
  const previewRows = useMemo(() => getPreviewRows(parseResult), [parseResult]);
  const columnConfigs = COLUMN_CONFIGS[analysisType];

  const handleMappingChange = (key: keyof CSVColumnMapping, value: string) => {
    setMapping(prev => ({ ...prev, [key]: value || undefined }));
  };

  const handleRowToggle = (index: number) => {
    setSelectedRows(prev => prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]);
  };

  const handleSelectAll = () => {
    if (selectedRows.length === parseResult.rows.length) setSelectedRows([]);
    else setSelectedRows(parseResult.rows.map(r => r.index));
  };

  const handleConfirm = () => {
    if (validation.valid && selectedRows.length > 0) onConfirm(mapping, selectedRows);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#414749]/45 backdrop-blur-sm">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-[#F0FDF4] flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#DCFCE7] rounded-[4px] flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-[#22C55E]" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-[18px] font-bold text-[#414749]">Configurar Importação CSV</h2>
              <p className="text-[12.5px] font-mono text-[#6B7A7D]">
                {fileName} · <span className="tabular-nums">{parseResult.totalRows}</span> registros
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors">
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex border-b border-[#F0FDF4] bg-[#F0FDF4]">
          <button
            onClick={() => setActiveTab('mapping')}
            className={`flex-1 px-4 py-3 text-[13px] font-medium transition-colors ${
              activeTab === 'mapping'
                ? 'text-[#22C55E] border-b-2 border-[#22C55E] bg-white'
                : 'text-[#6B7A7D] hover:text-[#414749]'
            }`}
          >
            <Settings2 className="w-4 h-4 inline-block mr-2" strokeWidth={1.75} />
            Mapeamento
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`flex-1 px-4 py-3 text-[13px] font-medium transition-colors ${
              activeTab === 'preview'
                ? 'text-[#22C55E] border-b-2 border-[#22C55E] bg-white'
                : 'text-[#6B7A7D] hover:text-[#414749]'
            }`}
          >
            <Table className="w-4 h-4 inline-block mr-2" strokeWidth={1.75} />
            Preview ({parseResult.totalRows})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {parseResult.warnings.length > 0 && (
            <div className="mb-4 p-3 bg-[#FEF3C7] border-l-[3px] border-[#F59E0B] rounded-[14px]">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-[#D97706] flex-shrink-0 mt-0.5" strokeWidth={2} />
                <div>
                  <p className="text-[13px] font-semibold text-[#D97706]">Avisos do arquivo:</p>
                  <ul className="text-[12px] text-[#D97706] mt-1 space-y-0.5">
                    {parseResult.warnings.map((w, i) => <li key={i}>· {w}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'mapping' && (
            <div className="space-y-4">
              <p className="text-[13px] text-[#6B7A7D]">
                Selecione qual coluna do CSV corresponde a cada campo. Campos obrigatórios estão marcados com *.
              </p>

              <div className={`p-3 rounded-[14px] border-l-[3px] ${
                validation.valid ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#FEE2E2] border-[#EF4444]'
              }`}>
                <div className="flex items-center gap-2.5">
                  {validation.valid
                    ? <CheckCircle2 className="w-4 h-4 text-[#22C55E]" strokeWidth={2} />
                    : <AlertTriangle className="w-4 h-4 text-[#EF4444]" strokeWidth={2} />}
                  <span className={`text-[13px] font-semibold ${validation.valid ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                    {validation.valid ? 'Mapeamento válido' : 'Mapeamento incompleto'}
                  </span>
                </div>
                {(validation.errors.length > 0 || validation.warnings.length > 0) && (
                  <ul className="mt-2 text-[12px] space-y-0.5">
                    {validation.errors.map((e, i) => <li key={`e-${i}`} className="text-[#DC2626]">· {e}</li>)}
                    {validation.warnings.map((w, i) => <li key={`w-${i}`} className="text-[#D97706]">· {w}</li>)}
                  </ul>
                )}
              </div>

              <div className="grid gap-3">
                {columnConfigs.map((config) => (
                  <div key={config.key} className="flex items-center gap-3 p-3.5 bg-[#F0FDF4] border border-[#DCFCE7] rounded-[14px]">
                    <div className="flex-1">
                      <label className="block text-[13.5px] font-medium text-[#414749]">
                        {config.label} {config.required && <span className="text-[#EF4444]">*</span>}
                      </label>
                      <p className="text-[11.5px] text-[#6B7A7D] mt-0.5">{config.description}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7A7D] flex-shrink-0" strokeWidth={1.75} />
                    <div className="w-56">
                      <select
                        value={mapping[config.key] || ''}
                        onChange={(e) => handleMappingChange(config.key, e.target.value)}
                        className="w-full px-3 py-2 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[13.5px] text-[#414749] outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]"
                      >
                        <option value="">— Não mapear —</option>
                        {parseResult.headers.map((header, i) => (
                          <option key={i} value={header}>{header || `Coluna ${i + 1}`}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[13px] text-[#6B7A7D]">
                  Selecione os registros para processar. Mostrando <span className="font-mono tabular-nums text-[#414749]">{previewRows.length}</span> de <span className="font-mono tabular-nums text-[#414749]">{parseResult.totalRows}</span>.
                </p>
                <button
                  onClick={handleSelectAll}
                  className="text-[12.5px] text-[#22C55E] hover:text-[#16A34A] font-semibold"
                >
                  {selectedRows.length === parseResult.rows.length ? 'Desmarcar todos' : 'Selecionar todos'}
                </button>
              </div>

              <div className="text-[13px] text-[#16A34A] p-2.5 bg-[#DCFCE7] rounded-[14px]">
                <span className="font-semibold tabular-nums">{selectedRows.length}</span> de <span className="font-mono tabular-nums">{parseResult.totalRows}</span> selecionados para processamento
              </div>

              <div className="overflow-x-auto bg-white rounded-[14px] border border-[#DCFCE7]">
                <table className="w-full text-[13px]">
                  <thead className="bg-[#F0FDF4]">
                    <tr>
                      <th className="px-3 py-3 text-left w-10">
                        <input
                          type="checkbox"
                          checked={selectedRows.length === parseResult.rows.length}
                          onChange={handleSelectAll}
                          className="rounded border-[#DCFCE7] text-[#22C55E] focus:ring-[#22C55E]"
                        />
                      </th>
                      <th className="px-3 py-3 text-left font-mono text-[10.5px] uppercase tracking-wider text-[#6B7A7D] w-12">#</th>
                      {parseResult.headers.map((header, i) => (
                        <th key={i} className="px-3 py-3 text-left font-mono text-[10.5px] uppercase tracking-wider text-[#6B7A7D]">
                          {header || `Col ${i + 1}`}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0FDF4]">
                    {previewRows.map((row) => (
                      <tr
                        key={row.index}
                        className={`${selectedRows.includes(row.index) ? 'bg-[#DCFCE7]' : 'bg-white'} hover:bg-[#F0FDF4] transition-colors`}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={selectedRows.includes(row.index)}
                            onChange={() => handleRowToggle(row.index)}
                            className="rounded border-[#DCFCE7] text-[#22C55E] focus:ring-[#22C55E]"
                          />
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[#6B7A7D] tabular-nums">{row.index}</td>
                        {row.raw.map((value, i) => (
                          <td key={i} className="px-3 py-2.5 text-[#414749] max-w-xs truncate" title={value}>
                            {value || <span className="text-[#6B7A7D] italic">vazio</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {parseResult.totalRows > MAX_PREVIEW_ROWS && (
                <p className="text-[11.5px] font-mono text-center text-[#6B7A7D]">
                  ... e mais <span className="tabular-nums">{parseResult.totalRows - MAX_PREVIEW_ROWS}</span> registros
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between p-5 border-t border-[#F0FDF4] bg-[#F0FDF4] flex-shrink-0">
          <div className="text-[13px] text-[#6B7A7D]">
            {selectedRows.length > 0 ? (
              <span>
                <span className="font-semibold text-[#22C55E] tabular-nums">{selectedRows.length}</span> registros serão processados
              </span>
            ) : (
              <span className="text-[#EF4444]">Selecione pelo menos um registro</span>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-white rounded-[14px] transition-colors font-semibold text-[13.5px]"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={!validation.valid || selectedRows.length === 0}
              className="px-5 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[13.5px] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              Continuar
              <ChevronRight className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CsvPreviewModal;
