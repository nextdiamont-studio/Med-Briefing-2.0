// Briefing SPIN Viewer - Visualização completa do briefing pré-consulta
// Design baseado EXATAMENTE nas imagens de referência

import { useState } from 'react';
import { Printer, Save, Check, FileDown, Loader2 } from 'lucide-react';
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
