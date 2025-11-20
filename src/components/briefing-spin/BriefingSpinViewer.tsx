// Briefing SPIN Viewer - Visualização completa do briefing pré-consulta
// Design baseado EXATAMENTE nas imagens de referência

import { useState } from 'react';
import { Printer, AlertTriangle, CheckSquare, Save, Check, FileDown, Loader2 } from 'lucide-react';
import { BriefingSpin } from '../../lib/types';
import { saveAnalysis } from '../../lib/saved-analyses-service';
import { useAuth } from '../../hooks/useAuth';
import { exportBriefingSpinToPDF } from '../../lib/pdf-export-service';
import { BriefingSpinResumoExecutivo } from './BriefingSpinResumoExecutivo';
import { BriefingSpinMedos } from './BriefingSpinMedos';
import { AnalisePerfilComportamental } from '../performance-analysis/AnalisePerfilComportamental';

interface BriefingSpinViewerProps {
  briefing: BriefingSpin;
  recordingId?: string | null;
  autoSaved?: boolean; // Flag to indicate if analysis was auto-saved from audio
  viewOnly?: boolean; // Flag to hide save actions (for viewing saved analyses)
  onClose?: () => void;
}

export function BriefingSpinViewer({ briefing, recordingId, autoSaved = false, viewOnly = false }: BriefingSpinViewerProps) {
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
      await exportBriefingSpinToPDF(briefing);
      alert('✅ PDF exportado com sucesso!');
    } catch (error) {
      console.error('Erro ao exportar PDF:', error);
      alert('❌ Erro ao exportar PDF. Tente novamente.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveAnalysis = async () => {
    if (!user) {
      alert('Você precisa estar autenticado para salvar a análise');
      return;
    }

    setIsSaving(true);
    try {
      await saveAnalysis({
        userId: user.id,
        recordingId: recordingId || null,
        patientName: briefing.pacienteNome,
        analysisType: 'briefing_spin',
        analysisData: briefing,
      });
      setIsSaved(true);
      alert('✅ Briefing SPIN salvo com sucesso!');
    } catch (error: any) {
      console.error('Erro ao salvar briefing:', error);
      alert(`❌ Erro ao salvar briefing: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  // Cores para cada fase
  const getFaseColor = (faseNumero: number): string => {
    const colors = {
      1: 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800',
      2: 'bg-purple-50 dark:bg-purple-950 border-purple-200 dark:border-purple-800',
      3: 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800',
      4: 'bg-orange-50 dark:bg-orange-950 border-orange-200 dark:border-orange-800',
    };
    return colors[faseNumero as keyof typeof colors] || colors[1];
  };

  return (
    <div className="w-full max-w-7xl mx-auto">
      {/* Header com botão de impressão */}
      <div className="mb-6 flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Briefing Pré-Consulta - {briefing.pacienteNome}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Perfil: {briefing.perfilComportamental}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {!viewOnly && (
            <>
              {autoSaved ? (
                <div className="flex items-center gap-2 px-4 py-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-lg">
                  <Check className="w-4 h-4" />
                  <span className="font-medium">Análise Salva Automaticamente</span>
                </div>
              ) : (
                <button
                  onClick={handleSaveAnalysis}
                  disabled={isSaving || isSaved}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                    isSaved
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 cursor-default'
                      : 'bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50'
                  }`}
                >
                  {isSaving ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
                  Salvar Análise
                </>
              )}
            </button>
              )}
            </>
          )}
          <button
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Gerando PDF...
              </>
            ) : (
              <>
                <FileDown className="w-4 h-4" />
                Exportar PDF
              </>
            )}
          </button>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      </div>

      {/* Resumo Executivo (NOVO - Fase 2) */}
      {briefing.resumoExecutivo && (
        <BriefingSpinResumoExecutivo
          resumo={briefing.resumoExecutivo}
          pacienteNome={briefing.pacienteNome}
          perfilComportamental={briefing.perfilComportamental}
        />
      )}

      {/* Medos Identificados e Estratégia de Abordagem */}
      {briefing.medos && (
        <BriefingSpinMedos
          medos={briefing.medos}
          pacienteNome={briefing.pacienteNome}
          perfilComportamental={briefing.perfilComportamental}
        />
      )}

      {/* Análise de Perfil Comportamental Detalhada */}
      {briefing.analisePerfilDetalhada && (
        <AnalisePerfilComportamental data={briefing.analisePerfilDetalhada} />
      )}

      {/* Fases e Etapas */}
      <div className="space-y-8">
        {briefing.fases.map((fase) => (
          <div key={fase.numero} className="space-y-6">
            {/* Título da Fase */}
            <div className={`p-4 rounded-lg border-2 ${getFaseColor(fase.numero)}`}>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center">
                FASE {fase.numero} - {fase.titulo.toUpperCase()} <span className="text-lg font-normal">{fase.duracaoTotal}</span>
              </h2>
            </div>

            {/* Etapas da Fase */}
            {fase.etapas.map((etapa) => (
              <div
                key={etapa.numero}
                className="bg-white dark:bg-gray-800 rounded-xl shadow-md border border-gray-200 dark:border-gray-700 overflow-hidden"
              >
                {/* Cabeçalho da Etapa */}
                <div className="border-b-2 border-gray-200 dark:border-gray-700 p-6">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white text-center mb-6">
                    ETAPA {etapa.numero} - {etapa.titulo.toUpperCase()}
                  </h3>

                  {/* Grid: Duração, Tom de Voz, Objetivo */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Duração */}
                    <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg text-center">
                      <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase mb-2">
                        Duração
                      </h4>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">
                        {etapa.duracao}
                      </p>
                    </div>

                    {/* Tom de Voz */}
                    <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg text-center">
                      <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase mb-2">
                        Tom de Voz
                      </h4>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">
                        {etapa.tomDeVoz}
                      </p>
                    </div>

                    {/* Objetivo */}
                    <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg text-center">
                      <h4 className="text-sm font-bold text-gray-700 dark:text-gray-300 uppercase mb-2">
                        Objetivo
                      </h4>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">
                        {etapa.objetivo}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Corpo da Etapa */}
                <div className="p-6 space-y-4">
                  {/* Dica Importante para este Perfil (Box Azul) */}
                  <div className="bg-blue-100 dark:bg-blue-900/30 border-l-4 border-blue-500 p-4 rounded">
                    <div className="flex items-start gap-2">
                      <span className="text-blue-600 dark:text-blue-400 text-xl">💡</span>
                      <div className="flex-1">
                        <h5 className="text-sm font-bold text-blue-800 dark:text-blue-300 uppercase mb-1">
                          Dica de Uso Importante para este Perfil
                        </h5>
                        <p className="text-blue-700 dark:text-blue-200 text-sm leading-relaxed">
                          {etapa.dicaImportante}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Script Exato */}
                  <div>
                    <h5 className="text-center text-sm font-bold text-gray-700 dark:text-gray-300 uppercase mb-3 tracking-wider">
                      Script Exato - Usar Palavra por Palavra
                    </h5>
                    <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                      <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed whitespace-pre-line">
                        {etapa.scriptExato}
                      </p>
                    </div>
                  </div>

                  {/* Erros Fatais - Nunca Fazer (Box Vermelho/Rosa) */}
                  <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 p-4 rounded">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h5 className="text-sm font-bold text-red-800 dark:text-red-300 uppercase mb-2">
                          Erros Fatais - Nunca Fazer
                        </h5>
                        <ul className="space-y-1">
                          {etapa.errosFatais.map((erro, index) => (
                            <li key={index} className="text-red-700 dark:text-red-200 text-sm flex items-start gap-2">
                              <span className="text-red-500 mt-1">•</span>
                              <span>{erro}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Checklist de Validação (Verde) */}
                  <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-500 p-4 rounded">
                    <div className="flex items-start gap-2">
                      <CheckSquare className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h5 className="text-sm font-bold text-green-800 dark:text-green-300 uppercase mb-2">
                          ✅ Checklist de Validação
                        </h5>
                        <ul className="space-y-1">
                          {etapa.checklistValidacao.map((item, index) => (
                            <li key={index} className="text-green-700 dark:text-green-200 text-sm flex items-start gap-2">
                              <span className="text-green-500">□</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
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
        }
      `}</style>
    </div>
  );
}
