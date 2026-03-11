// SecretaryClosingViewer - Visualizador do Relatorio de Fechamento para Secretaria
// Layout estatico (nao modal) - Etapas 11-15

import { useState } from 'react';
import {
  DollarSign,
  Target,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Users,
  TrendingUp,
  Clock,
  FileText,
  FileDown,
  Printer,
  Save,
  Loader2,
} from 'lucide-react';
import type { SecretaryClosingReport } from '../../lib/secretary-closing-types';
import { saveAnalysis } from '../../lib/saved-analyses-service';
import { exportSecretaryClosingToPDF } from '../../lib/pdf-export-service';
import { useAuth } from '../../hooks/useAuth';

interface SecretaryClosingViewerProps {
  report: SecretaryClosingReport;
  recordingId?: string | null;
  autoSaved?: boolean;
  viewOnly?: boolean;
  onClose?: () => void;
}

export function SecretaryClosingViewer({
  report,
  recordingId,
  autoSaved = false,
  viewOnly = false,
}: SecretaryClosingViewerProps) {
  const { user } = useAuth();
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(autoSaved);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    resumo: true,
    etapa11: true,
    etapa12: true,
    etapa13: true,
    etapa14: true,
    etapa15: true,
    script: true,
  });

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const copyToClipboard = async (text: string, sectionId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSection(sectionId);
      setTimeout(() => setCopiedSection(null), 2000);
    } catch (err) {
      console.error('Erro ao copiar:', err);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      await exportSecretaryClosingToPDF(report);
    } catch (error) {
      console.error('Erro ao exportar PDF:', error);
      alert('Erro ao exportar PDF. Tente novamente.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveAnalysis = async () => {
    if (!user) {
      alert('Voce precisa estar autenticado para salvar o relatorio');
      return;
    }

    setIsSaving(true);
    try {
      await saveAnalysis({
        userId: user.id,
        recordingId: recordingId || null,
        patientName: report.pacienteNome,
        analysisType: 'secretary_closing',
        analysisData: report,
      });
      setIsSaved(true);
      alert('Relatorio salvo com sucesso!');
    } catch (error: any) {
      console.error('Erro ao salvar relatorio:', error);
      alert(`Erro ao salvar relatorio: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const CopyButton = ({ text, sectionId }: { text: string; sectionId: string }) => (
    <button
      onClick={() => copyToClipboard(text, sectionId)}
      className="p-1.5 text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded transition-colors print:hidden"
      title="Copiar"
    >
      {copiedSection === sectionId ? (
        <Check className="w-4 h-4 text-green-500" />
      ) : (
        <Copy className="w-4 h-4" />
      )}
    </button>
  );

  const SectionHeader = ({
    title,
    icon: Icon,
    section,
    color,
  }: {
    title: string;
    icon: any;
    section: string;
    color: string;
  }) => (
    <button
      onClick={() => toggleSection(section)}
      className={`w-full flex items-center justify-between p-4 ${color} rounded-t-xl transition-colors print:rounded-none`}
    >
      <div className="flex items-center gap-3">
        <Icon className="w-5 h-5" />
        <h3 className="font-bold text-lg">{title}</h3>
      </div>
      <span className="print:hidden">
        {expandedSections[section] ? (
          <ChevronUp className="w-5 h-5" />
        ) : (
          <ChevronDown className="w-5 h-5" />
        )}
      </span>
    </button>
  );

  return (
    <div className="w-full max-w-4xl mx-auto">
      {/* Header com acoes */}
      <div className="mb-4 flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Fechamento Secretaria
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm">
            Etapas 11-15 - {report.pacienteNome}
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

      {/* Relatorio */}
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-lg border border-gray-200 dark:border-neutral-700 overflow-hidden print:shadow-none print:border-0">
        {/* Cabecalho Principal */}
        <div className="bg-gradient-to-r from-amber-500 to-orange-500 text-white p-4 print:p-3">
          <div className="text-center">
            <h2 className="text-lg font-bold uppercase tracking-wide flex items-center justify-center gap-2">
              <DollarSign className="w-6 h-6" />
              Fechamento Secretaria - Etapas 11-15
            </h2>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-xs text-amber-100 uppercase">Paciente</p>
              <p className="font-bold">{report.pacienteNome}</p>
            </div>
            <div>
              <p className="text-xs text-amber-100 uppercase">Protocolo</p>
              <p className="font-bold text-sm">{report.protocolo}</p>
            </div>
            <div>
              <p className="text-xs text-amber-100 uppercase">Data</p>
              <p className="font-bold">{report.dataConsulta}</p>
            </div>
          </div>
        </div>

        {/* Conteudo */}
        <div className="p-6 space-y-6 print:p-4 print:space-y-4">
          {/* Resumo Executivo */}
          <div className="bg-white dark:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-600 overflow-hidden">
            <SectionHeader
              title="Resumo Executivo"
              icon={Target}
              section="resumo"
              color="bg-blue-50 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200"
            />
            {expandedSections.resumo && (
              <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-3">
                <div className="bg-neutral-50 dark:bg-neutral-600 p-3 rounded-lg">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Perfil</p>
                  <p className="font-medium text-neutral-900 dark:text-white text-sm">
                    {report.resumoExecutivo.perfilPaciente}
                  </p>
                </div>
                <div className="bg-neutral-50 dark:bg-neutral-600 p-3 rounded-lg">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Principal Dor</p>
                  <p className="font-medium text-neutral-900 dark:text-white text-sm">
                    {report.resumoExecutivo.principalDor}
                  </p>
                </div>
                <div className="bg-neutral-50 dark:bg-neutral-600 p-3 rounded-lg">
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Principal Desejo</p>
                  <p className="font-medium text-neutral-900 dark:text-white text-sm">
                    {report.resumoExecutivo.principalDesejo}
                  </p>
                </div>
                <div className="bg-green-50 dark:bg-green-900/30 p-3 rounded-lg">
                  <p className="text-xs text-green-600 dark:text-green-400 mb-1">Urgencia</p>
                  <p className="font-bold text-green-700 dark:text-green-300">
                    {report.resumoExecutivo.nivelUrgencia}
                  </p>
                </div>
                <div className="bg-amber-50 dark:bg-amber-900/30 p-3 rounded-lg col-span-2 md:col-span-1">
                  <p className="text-xs text-amber-600 dark:text-amber-400 mb-1">Probabilidade de Fechamento</p>
                  <p className="font-bold text-amber-700 dark:text-amber-300">
                    {report.resumoExecutivo.probabilidadeFechamento}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Etapa 11 - Casos e Resultados */}
          <div className="bg-white dark:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-600 overflow-hidden">
            <SectionHeader
              title="Etapa 11: Casos e Resultados"
              icon={Users}
              section="etapa11"
              color="bg-purple-50 dark:bg-purple-900/30 text-purple-800 dark:text-purple-200"
            />
            {expandedSections.etapa11 && (
              <div className="p-4 space-y-4">
                <div>
                  <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Casos Relevantes para Mostrar
                  </h4>
                  <ul className="space-y-2">
                    {report.etapa11_casosResultados.casosRelevantes.map((caso, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-neutral-600 dark:text-neutral-300">
                        <CheckCircle2 className="w-4 h-4 text-purple-500 mt-0.5 flex-shrink-0" />
                        {caso}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Historias Emocionais</h4>
                  <ul className="space-y-2">
                    {report.etapa11_casosResultados.historiasEmocionais.map((historia, i) => (
                      <li key={i} className="bg-purple-50 dark:bg-purple-900/20 p-3 rounded-lg text-sm text-neutral-700 dark:text-neutral-300">
                        "{historia}"
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="bg-purple-100 dark:bg-purple-900/40 p-4 rounded-lg">
                  <h4 className="font-semibold text-purple-800 dark:text-purple-200 mb-2">Conexao com a Paciente</h4>
                  <p className="text-sm text-purple-700 dark:text-purple-300">
                    {report.etapa11_casosResultados.conexaoComPaciente}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Etapa 12 - Ancoragem de Valor */}
          <div className="bg-white dark:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-600 overflow-hidden">
            <SectionHeader
              title="Etapa 12: Ancoragem de Valor"
              icon={TrendingUp}
              section="etapa12"
              color="bg-green-50 dark:bg-green-900/30 text-green-800 dark:text-green-200"
            />
            {expandedSections.etapa12 && (
              <div className="p-4 space-y-4">
                <div className="bg-green-50 dark:bg-green-900/20 p-4 rounded-lg">
                  <h4 className="font-semibold text-green-800 dark:text-green-200 mb-2">Valor Percebido</h4>
                  <p className="text-sm text-green-700 dark:text-green-300">
                    {report.etapa12_ancoragemValor.valorPercebido}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Argumentos de ROI Emocional</h4>
                  <ul className="space-y-2">
                    {report.etapa12_ancoragemValor.argumentosROI.map((arg, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-neutral-600 dark:text-neutral-300">
                        <CheckCircle2 className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        {arg}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Quebra de Objecoes</h4>
                  <div className="space-y-2">
                    {report.etapa12_ancoragemValor.quebraObjecoes.map((item, i) => (
                      <div key={i} className="bg-neutral-50 dark:bg-neutral-600 p-3 rounded-lg">
                        <p className="text-xs text-red-500 font-medium mb-1">Objecao: {item.objecao}</p>
                        <p className="text-sm text-neutral-700 dark:text-neutral-300">
                          <span className="text-green-600 font-medium">Argumento:</span> {item.argumento}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border-l-4 border-amber-500">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold text-amber-800 dark:text-amber-200 mb-2">"Barato que Sai Caro"</h4>
                    <CopyButton text={report.etapa12_ancoragemValor.baratoSaiCaro} sectionId="barato" />
                  </div>
                  <p className="text-sm text-amber-700 dark:text-amber-300 italic">
                    "{report.etapa12_ancoragemValor.baratoSaiCaro}"
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Etapa 13 - Condicao Especial */}
          <div className="bg-white dark:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-600 overflow-hidden">
            <SectionHeader
              title="Etapa 13: Condicao Especial"
              icon={DollarSign}
              section="etapa13"
              color="bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200"
            />
            {expandedSections.etapa13 && (
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-neutral-100 dark:bg-neutral-600 p-4 rounded-lg text-center">
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Valor Cheio</p>
                    <p className="font-bold text-lg text-neutral-400 line-through">
                      {report.etapa13_condicaoEspecial.valorCheio}
                    </p>
                  </div>
                  <div className="bg-green-100 dark:bg-green-900/30 p-4 rounded-lg text-center">
                    <p className="text-xs text-green-600 dark:text-green-400 mb-1">Com Desconto</p>
                    <p className="font-bold text-lg text-green-700 dark:text-green-300">
                      {report.etapa13_condicaoEspecial.valorComDesconto}
                    </p>
                  </div>
                  <div className="bg-blue-100 dark:bg-blue-900/30 p-4 rounded-lg text-center">
                    <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Abatimento Consulta</p>
                    <p className="font-bold text-lg text-blue-700 dark:text-blue-300">
                      {report.etapa13_condicaoEspecial.abatimentoConsulta}
                    </p>
                  </div>
                  <div className="bg-amber-100 dark:bg-amber-900/30 p-4 rounded-lg text-center border-2 border-amber-400">
                    <p className="text-xs text-amber-600 dark:text-amber-400 mb-1">VALOR FINAL</p>
                    <p className="font-bold text-xl text-amber-700 dark:text-amber-300">
                      {report.etapa13_condicaoEspecial.valorFinal}
                    </p>
                  </div>
                </div>
                <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg border-l-4 border-red-500">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="w-5 h-5 text-red-500" />
                    <h4 className="font-semibold text-red-800 dark:text-red-200">Urgencia para Fechar HOJE</h4>
                  </div>
                  <p className="text-sm text-red-700 dark:text-red-300">
                    {report.etapa13_condicaoEspecial.urgencia}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Condicoes Especiais</h4>
                  <ul className="space-y-1">
                    {report.etapa13_condicaoEspecial.condicoes.map((cond, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-300">
                        <CheckCircle2 className="w-4 h-4 text-amber-500" />
                        {cond}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>

          {/* Etapa 14 - Pergunta de Fechamento */}
          <div className="bg-white dark:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-600 overflow-hidden">
            <SectionHeader
              title="Etapa 14: Pergunta de Fechamento"
              icon={MessageSquare}
              section="etapa14"
              color="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-800 dark:text-indigo-200"
            />
            {expandedSections.etapa14 && (
              <div className="p-4 space-y-4">
                <div className="bg-indigo-100 dark:bg-indigo-900/40 p-6 rounded-lg text-center">
                  <p className="text-2xl font-bold text-indigo-800 dark:text-indigo-200 mb-2">
                    "{report.etapa14_perguntaFechamento.perguntaPrincipal}"
                  </p>
                  <p className="text-sm text-indigo-600 dark:text-indigo-300">
                    Faca essa pergunta e FIQUE EM SILENCIO
                  </p>
                  <div className="mt-2 print:hidden">
                    <CopyButton text={report.etapa14_perguntaFechamento.perguntaPrincipal} sectionId="pergunta" />
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">O que Observar</h4>
                    <ul className="space-y-2">
                      {report.etapa14_perguntaFechamento.observacoesLinguagemCorporal.map((obs, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-neutral-600 dark:text-neutral-300">
                          <Target className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                          {obs}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Dicas de Silencio</h4>
                    <ul className="space-y-2">
                      {report.etapa14_perguntaFechamento.dicasSilencio.map((dica, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-neutral-600 dark:text-neutral-300">
                          <Lightbulb className="w-4 h-4 text-yellow-500 mt-0.5 flex-shrink-0" />
                          {dica}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Etapa 15 - Fechamento Assumptivo */}
          <div className="bg-white dark:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-600 overflow-hidden">
            <SectionHeader
              title="Etapa 15: Fechamento Assumptivo"
              icon={CheckCircle2}
              section="etapa15"
              color="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-800 dark:text-emerald-200"
            />
            {expandedSections.etapa15 && (
              <div className="p-4 space-y-4">
                <div>
                  <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Proximos Passos</h4>
                  <ol className="space-y-2">
                    {report.etapa15_fechamentoAssumptivo.proximosPassos.map((passo, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm text-neutral-600 dark:text-neutral-300">
                        <span className="w-6 h-6 bg-emerald-500 text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {i + 1}
                        </span>
                        {passo}
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-lg">
                  <h4 className="font-semibold text-emerald-800 dark:text-emerald-200 mb-2">Agendamento</h4>
                  <p className="text-sm text-emerald-700 dark:text-emerald-300">
                    {report.etapa15_fechamentoAssumptivo.agendamentoProximaEtapa}
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Frases de Reforco</h4>
                  <div className="space-y-2">
                    {report.etapa15_fechamentoAssumptivo.frasesReforco.map((frase, i) => (
                      <div key={i} className="flex items-center justify-between bg-neutral-50 dark:bg-neutral-600 p-3 rounded-lg">
                        <p className="text-sm text-neutral-700 dark:text-neutral-300 italic">"{frase}"</p>
                        <CopyButton text={frase} sectionId={`frase-${i}`} />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-gradient-to-r from-emerald-500 to-green-500 p-4 rounded-lg text-white">
                  <h4 className="font-semibold mb-2">Expectativa Positiva</h4>
                  <p className="text-sm">
                    {report.etapa15_fechamentoAssumptivo.expectativaPositiva}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Script de Fechamento */}
          <div className="bg-white dark:bg-neutral-700 rounded-xl border border-neutral-200 dark:border-neutral-600 overflow-hidden">
            <SectionHeader
              title="Script de Fechamento Completo"
              icon={FileText}
              section="script"
              color="bg-orange-50 dark:bg-orange-900/30 text-orange-800 dark:text-orange-200"
            />
            {expandedSections.script && (
              <div className="p-4 space-y-4">
                <div className="space-y-4">
                  <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-orange-800 dark:text-orange-200">1. Abertura</h4>
                      <CopyButton text={report.scriptFechamento.abertura} sectionId="abertura" />
                    </div>
                    <p className="text-sm text-orange-700 dark:text-orange-300">
                      {report.scriptFechamento.abertura}
                    </p>
                  </div>
                  <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-orange-800 dark:text-orange-200">2. Transicao para Preco</h4>
                      <CopyButton text={report.scriptFechamento.transicaoParaPreco} sectionId="transicao" />
                    </div>
                    <p className="text-sm text-orange-700 dark:text-orange-300">
                      {report.scriptFechamento.transicaoParaPreco}
                    </p>
                  </div>
                  <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold text-orange-800 dark:text-orange-200">3. Apresentacao de Valores</h4>
                      <CopyButton text={report.scriptFechamento.apresentacaoValores} sectionId="valores" />
                    </div>
                    <p className="text-sm text-orange-700 dark:text-orange-300 whitespace-pre-line">
                      {report.scriptFechamento.apresentacaoValores}
                    </p>
                  </div>
                  <div>
                    <h4 className="font-semibold text-neutral-700 dark:text-neutral-200 mb-3">4. Respostas para Objecoes</h4>
                    <div className="space-y-3">
                      {report.scriptFechamento.respostaObjecoes.map((item, i) => (
                        <div key={i} className="bg-neutral-50 dark:bg-neutral-600 p-4 rounded-lg">
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-red-500 mb-2">
                              Se disser: "{item.objecao}"
                            </p>
                            <CopyButton text={item.resposta} sectionId={`objecao-${i}`} />
                          </div>
                          <p className="text-sm text-neutral-700 dark:text-neutral-300">
                            <span className="text-green-600 font-medium">Responda:</span> {item.resposta}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-4 rounded-lg text-white">
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="font-semibold">5. Fechamento Final</h4>
                      <button
                        onClick={() => copyToClipboard(report.scriptFechamento.fechamento, 'fechamento')}
                        className="p-1.5 text-white/80 hover:text-white hover:bg-white/20 rounded transition-colors print:hidden"
                      >
                        {copiedSection === 'fechamento' ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <p className="text-sm">
                      {report.scriptFechamento.fechamento}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Alertas e Dicas */}
          <div className="grid md:grid-cols-2 gap-4">
            <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-xl border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <h4 className="font-bold text-red-800 dark:text-red-200">Alertas</h4>
              </div>
              <ul className="space-y-2">
                {report.alertas.map((alerta, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300">
                    <span className="text-red-500">!</span>
                    {alerta}
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-xl border border-blue-200 dark:border-blue-800">
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb className="w-5 h-5 text-blue-500" />
                <h4 className="font-bold text-blue-800 dark:text-blue-200">Dicas Finais</h4>
              </div>
              <ul className="space-y-2">
                {report.dicasFinais.map((dica, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-blue-700 dark:text-blue-300">
                    <Lightbulb className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                    {dica}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
