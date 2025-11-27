// Secretary Report Viewer - Visualização do relatório para secretária
// Design compacto e otimizado para impressão em 1 página A4

import { useState } from 'react';
import { Printer, Save, Check, FileDown, Loader2, AlertCircle, Target, Heart, Shield, User, Clock, Zap } from 'lucide-react';
import { SecretaryReport } from '../../lib/secretary-report-types';
import { saveAnalysis } from '../../lib/saved-analyses-service';
import { useAuth } from '../../hooks/useAuth';

interface SecretaryReportViewerProps {
  report: SecretaryReport;
  recordingId?: string | null;
  autoSaved?: boolean;
  viewOnly?: boolean;
  onClose?: () => void;
}

export function SecretaryReportViewer({ report, recordingId, autoSaved = false, viewOnly = false }: SecretaryReportViewerProps) {
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(autoSaved);
  const [isExporting, setIsExporting] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      // Por enquanto, usa print como fallback
      window.print();
      alert('Use Ctrl+P ou Cmd+P para salvar como PDF');
    } catch (error) {
      console.error('Erro ao exportar PDF:', error);
      alert('Erro ao exportar PDF. Tente novamente.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveAnalysis = async () => {
    if (!user) {
      alert('Você precisa estar autenticado para salvar o relatório');
      return;
    }

    setIsSaving(true);
    try {
      await saveAnalysis({
        userId: user.id,
        recordingId: recordingId || null,
        patientName: report.pacienteNome,
        analysisType: 'secretary_report',
        analysisData: report,
      });
      setIsSaved(true);
      alert('Relatório salvo com sucesso!');
    } catch (error: any) {
      console.error('Erro ao salvar relatório:', error);
      alert(`Erro ao salvar relatório: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Mapeamento de perfil para checkbox visual
  const perfilOptions = ['Analítica', 'Emocional', 'Dominante', 'Estável'] as const;
  const tomadorOptions = ['Ela mesma', 'Ele mesmo', 'Cônjuge', 'Família'] as const;
  const urgenciaOptions = ['Alta', 'Média', 'Baixa'] as const;

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Header com ações */}
      <div className="mb-4 flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Relatório para Secretária
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            Fechamento Rápido - {report.pacienteNome}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!viewOnly && (
            <>
              {autoSaved ? (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-lg text-sm">
                  <Check className="w-4 h-4" />
                  <span className="font-medium">Salvo</span>
                </div>
              ) : (
                <button
                  onClick={handleSaveAnalysis}
                  disabled={isSaving || isSaved}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg font-medium text-sm transition-colors ${
                    isSaved
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 cursor-default'
                      : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50'
                  }`}
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : isSaved ? (
                    <>
                      <Check className="w-4 h-4" />
                      Salvo
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Salvar
                    </>
                  )}
                </button>
              )}
            </>
          )}
          <button
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-sm transition-colors"
          >
            <FileDown className="w-4 h-4" />
            PDF
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm transition-colors"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      </div>

      {/* Relatório - Otimizado para 1 página A4 */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden print:shadow-none print:border-0">
        {/* Cabeçalho Principal */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 print:p-3">
          <div className="text-center">
            <h2 className="text-lg font-bold uppercase tracking-wide">
              Relatório para Secretária - Fechamento Rápido
            </h2>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-blue-200 text-xs uppercase">Paciente</p>
              <p className="font-bold text-base">{report.pacienteNome}</p>
            </div>
            <div>
              <p className="text-blue-200 text-xs uppercase">Protocolo</p>
              <p className="font-bold text-base">{report.protocolo}</p>
            </div>
            <div>
              <p className="text-blue-200 text-xs uppercase">Valor</p>
              <p className="font-bold text-base">{report.valor}</p>
            </div>
          </div>
        </div>

        <div className="p-4 print:p-3 space-y-4 print:space-y-3">
          {/* Grid de 2 colunas para Dor e Desejo */}
          <div className="grid grid-cols-2 gap-4">
            {/* Dor Principal */}
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-2">
                <Heart className="w-4 h-4 text-red-600 dark:text-red-400" />
                <h3 className="font-bold text-red-800 dark:text-red-300 text-sm uppercase">
                  Dor Principal
                </h3>
              </div>
              <p className="text-gray-800 dark:text-gray-200 text-sm font-medium mb-1">
                {report.dorPrincipal.oQueMaisIncomoda}
              </p>
              <p className="text-gray-600 dark:text-gray-400 text-xs italic">
                Impacto: {report.dorPrincipal.impactoEmocional}
              </p>
            </div>

            {/* Desejo/Sonho */}
            <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-3">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-4 h-4 text-green-600 dark:text-green-400" />
                <h3 className="font-bold text-green-800 dark:text-green-300 text-sm uppercase">
                  Desejo/Sonho
                </h3>
              </div>
              <p className="text-gray-800 dark:text-gray-200 text-sm font-medium mb-1">
                {report.desejoSonho.oQueElaQuer}
              </p>
              <p className="text-gray-600 dark:text-gray-400 text-xs italic">
                Motivação: {report.desejoSonho.motivacao}
              </p>
            </div>
          </div>

          {/* Objeções */}
          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
              <h3 className="font-bold text-yellow-800 dark:text-yellow-300 text-sm uppercase">
                Objeções Identificadas
              </h3>
            </div>

            {/* Principal Preocupação */}
            <div className="bg-white dark:bg-gray-800 rounded p-2 mb-2">
              <p className="text-xs text-gray-500 dark:text-gray-400 uppercase font-semibold">
                Principal Preocupação:
              </p>
              <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
                <span className="text-yellow-700 dark:text-yellow-400">[{report.objecoes.principalPreocupacao.tipo}]</span>{' '}
                {report.objecoes.principalPreocupacao.descricao}
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-400 mt-1">
                <span className="font-semibold">Como contornar:</span> {report.objecoes.principalPreocupacao.comoContornar}
              </p>
            </div>

            {/* Objeções Secundárias */}
            {report.objecoes.objecoesSecundarias.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs text-gray-500 dark:text-gray-400 uppercase font-semibold">
                  Objeções Secundárias:
                </p>
                {report.objecoes.objecoesSecundarias.map((obj, index) => (
                  <div key={index} className="flex items-start gap-2 text-xs">
                    <span className="text-yellow-600">•</span>
                    <span className="text-gray-700 dark:text-gray-300">
                      <strong>{obj.objecao}:</strong> {obj.argumento}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Perfil do Paciente */}
          <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <User className="w-4 h-4 text-purple-600 dark:text-purple-400" />
              <h3 className="font-bold text-purple-800 dark:text-purple-300 text-sm uppercase">
                Perfil do Paciente
              </h3>
            </div>

            <div className="grid grid-cols-3 gap-4">
              {/* Tipo */}
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-semibold">Tipo:</p>
                <div className="flex flex-wrap gap-1">
                  {perfilOptions.map((option) => (
                    <span
                      key={option}
                      className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded ${
                        report.perfilPaciente.tipo === option
                          ? 'bg-purple-600 text-white font-semibold'
                          : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {report.perfilPaciente.tipo === option ? '✓' : '○'} {option}
                    </span>
                  ))}
                </div>
              </div>

              {/* Tomador de Decisão */}
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-semibold">Tomador de decisão:</p>
                <div className="flex flex-wrap gap-1">
                  {tomadorOptions.map((option) => (
                    <span
                      key={option}
                      className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded ${
                        report.perfilPaciente.tomadorDecisao === option
                          ? 'bg-purple-600 text-white font-semibold'
                          : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {report.perfilPaciente.tomadorDecisao === option ? '✓' : '○'} {option}
                    </span>
                  ))}
                </div>
              </div>

              {/* Urgência */}
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-semibold">Urgência:</p>
                <div className="flex flex-wrap gap-1">
                  {urgenciaOptions.map((option) => (
                    <span
                      key={option}
                      className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded ${
                        report.perfilPaciente.urgencia === option
                          ? option === 'Alta'
                            ? 'bg-red-600 text-white font-semibold'
                            : option === 'Média'
                            ? 'bg-yellow-600 text-white font-semibold'
                            : 'bg-green-600 text-white font-semibold'
                          : 'bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                      }`}
                    >
                      {report.perfilPaciente.urgencia === option ? '✓' : '○'} {option}
                    </span>
                  ))}
                </div>
                {report.perfilPaciente.motivoUrgencia && report.perfilPaciente.urgencia === 'Alta' && (
                  <p className="text-xs text-red-600 dark:text-red-400 mt-1 font-medium">
                    {report.perfilPaciente.motivoUrgencia}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Estratégia de Fechamento */}
          <div className="bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-300 dark:border-blue-700 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h3 className="font-bold text-blue-800 dark:text-blue-300 text-sm uppercase">
                Estratégia de Fechamento
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {/* O que foi aceito */}
              <div>
                <p className="text-xs text-gray-500 dark:text-gray-400 uppercase font-semibold mb-1">
                  O que foi aceito na consulta:
                </p>
                <ul className="space-y-0.5">
                  {report.estrategiaFechamento.oQueFoiAceito.map((item, index) => (
                    <li key={index} className="text-xs text-gray-700 dark:text-gray-300 flex items-start gap-1">
                      <span className="text-green-600">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Condição Especial */}
              <div className="bg-gradient-to-r from-green-100 to-green-50 dark:from-green-900/40 dark:to-green-900/20 rounded p-2 border border-green-300 dark:border-green-700">
                <p className="text-xs text-gray-500 dark:text-gray-400 uppercase font-semibold mb-1">
                  Condição Especial:
                </p>
                <div className="text-center">
                  <p className="text-xs text-gray-500 line-through">
                    De {report.estrategiaFechamento.condicaoEspecial.valorCheio}
                  </p>
                  <p className="text-lg font-bold text-green-700 dark:text-green-400">
                    por {report.estrategiaFechamento.condicaoEspecial.valorDesconto}
                  </p>
                  <p className="text-xs text-gray-600 dark:text-gray-400">
                    {report.estrategiaFechamento.condicaoEspecial.detalhes}
                  </p>
                </div>
              </div>
            </div>

            {/* Urgência para Fechar */}
            <div className="mt-2 bg-red-100 dark:bg-red-900/30 rounded p-2 border border-red-300 dark:border-red-700">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-red-600 dark:text-red-400" />
                <p className="text-xs font-bold text-red-800 dark:text-red-300 uppercase">
                  Urgência:
                </p>
              </div>
              <p className="text-sm text-red-700 dark:text-red-300 font-medium">
                {report.estrategiaFechamento.urgenciaFechamento}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }
          .print\\:hidden {
            display: none !important;
          }
          .print\\:shadow-none {
            box-shadow: none !important;
          }
          .print\\:border-0 {
            border: none !important;
          }
          .print\\:p-3 {
            padding: 0.75rem !important;
          }
          .print\\:space-y-3 > * + * {
            margin-top: 0.75rem !important;
          }
          @page {
            size: A4;
            margin: 1cm;
          }
        }
      `}</style>
    </div>
  );
}
