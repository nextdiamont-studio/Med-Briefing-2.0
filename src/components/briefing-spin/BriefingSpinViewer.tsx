import { BriefingSpin } from '../../lib/types';
import { User, Target, Heart, DollarSign, MessageSquare, Phone, RotateCcw, CheckSquare, Printer, Copy } from 'lucide-react';
import { useState } from 'react';

interface BriefingSpinViewerProps {
  briefing: BriefingSpin;
}

export function BriefingSpinViewer({ briefing }: BriefingSpinViewerProps) {
  const [copiedSection, setCopiedSection] = useState<string | null>(null);

  const copyToClipboard = (text: string, sectionId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionId);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const getPerfilColor = (perfil: string) => {
    const colors: Record<string, string> = {
      'Dominante': 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
      'Influente': 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
      'Estável': 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
      'Analítico': 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    };
    return colors[perfil] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
              Briefing Pré-Consulta SPIN
            </h1>
            <p className="text-lg text-purple-600 dark:text-purple-400 font-semibold">
              Paciente: {briefing.diagnosticoSpin.situacaoAtual.paciente}
              {briefing.diagnosticoSpin.situacaoAtual.idade && (
                <span className="text-gray-500 dark:text-gray-400 ml-2">
                  ({briefing.diagnosticoSpin.situacaoAtual.idade} anos)
                </span>
              )}
            </p>
          </div>
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2 print:hidden"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
        </div>
      </div>

      {/* 1. Perfil Comportamental */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900 rounded-lg flex items-center justify-center">
            <User className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            1. Perfil Comportamental
          </h2>
        </div>

        <div className="space-y-4">
          <div className="flex gap-2 items-center">
            <span className={`px-4 py-2 rounded-lg font-bold text-lg ${getPerfilColor(briefing.perfilComportamental.perfilPrimario)}`}>
              {briefing.perfilComportamental.perfilPrimario}
            </span>
            {briefing.perfilComportamental.perfilHibrido && (
              <span className="px-3 py-1 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm">
                {briefing.perfilComportamental.perfilHibrido}
              </span>
            )}
          </div>

          <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
              {briefing.perfilComportamental.descricaoCompleta}
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <h3 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Sinais na Linguagem</h3>
              <div className="space-y-2">
                {briefing.perfilComportamental.sinaisIdentificados.linguagem.map((sinal, i) => (
                  <div key={i} className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                    <p className="text-sm text-gray-700 dark:text-gray-300 italic">"{sinal}"</p>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Comportamentos Observados</h3>
              <div className="space-y-2">
                {briefing.perfilComportamental.sinaisIdentificados.comportamentos.map((comp, i) => (
                  <div key={i} className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                    <p className="text-sm text-gray-700 dark:text-gray-300">{comp}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Diagnóstico SPIN */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
            <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            2. Diagnóstico SPIN Completo
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-900">
                <th className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-left font-bold text-gray-700 dark:text-gray-300">SITUAÇÃO</th>
                <th className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-left font-bold text-gray-700 dark:text-gray-300">PROBLEMAS</th>
                <th className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-left font-bold text-gray-700 dark:text-gray-300">IMPLICAÇÃO</th>
                <th className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-left font-bold text-gray-700 dark:text-gray-300">NECESSIDADE</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-gray-300 dark:border-gray-600 px-3 py-3 align-top bg-white dark:bg-gray-800">
                  <div className="space-y-2 text-xs">
                    <p><span className="font-semibold">Queixa:</span> {briefing.diagnosticoSpin.situacaoAtual.queixaPrincipal}</p>
                    <p><span className="font-semibold">Sentimento:</span> {briefing.diagnosticoSpin.situacaoAtual.sentimentoPrincipal}</p>
                    <p><span className="font-semibold">Impacto:</span> {briefing.diagnosticoSpin.situacaoAtual.areaImpacto}</p>
                  </div>
                </td>
                <td className="border border-gray-300 dark:border-gray-600 px-3 py-3 align-top bg-red-50 dark:bg-red-900/10">
                  <div className="space-y-2 text-xs">
                    <p>{briefing.diagnosticoSpin.problemasIdentificados.queixaSuperficial}</p>
                    <p className="text-red-700 dark:text-red-400 font-medium">{briefing.diagnosticoSpin.problemasIdentificados.impactoEmocionalProfundo}</p>
                  </div>
                </td>
                <td className="border border-gray-300 dark:border-gray-600 px-3 py-3 align-top bg-orange-50 dark:bg-orange-900/10">
                  <div className="space-y-2 text-xs">
                    <p>{briefing.diagnosticoSpin.implicacaoEmocional.consequenciaEmocional}</p>
                    <p>{briefing.diagnosticoSpin.implicacaoEmocional.limitacaoAmbicoes}</p>
                  </div>
                </td>
                <td className="border border-gray-300 dark:border-gray-600 px-3 py-3 align-top bg-green-50 dark:bg-green-900/10">
                  <div className="space-y-2 text-xs">
                    <p className="font-medium">{briefing.diagnosticoSpin.necessidadeSolucao.solucaoBuscada}</p>
                    <p>{briefing.diagnosticoSpin.necessidadeSolucao.correcaoEsteticaDesejada}</p>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Gatilhos Emocionais */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-pink-100 dark:bg-pink-900 rounded-lg flex items-center justify-center">
            <Heart className="w-5 h-5 text-pink-600 dark:text-pink-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            3. Gatilhos Emocionais
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-yellow-700 dark:text-yellow-400 mb-2">Motivações Profundas</h3>
            <div className="bg-gradient-to-r from-yellow-50 to-orange-50 dark:from-yellow-900/20 dark:to-orange-900/20 border-l-4 border-yellow-500 rounded-lg p-4">
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                {briefing.gatilhosEmocionais.motivacoesProfundas}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-red-700 dark:text-red-400 mb-2">Medos e Dores Emocionais</h3>
            <div className="bg-gradient-to-r from-red-50 to-pink-50 dark:from-red-900/20 dark:to-pink-900/20 border-l-4 border-red-500 rounded-lg p-4">
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                {briefing.gatilhosEmocionais.medosDoresEmocionais}
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Palavras-Gatilho</h3>
            <div className="flex flex-wrap gap-2">
              {briefing.gatilhosEmocionais.palavrasGatilho.map((palavra, i) => (
                <span key={i} className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-full font-semibold text-sm shadow-md">
                  {palavra}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Estratégia de Fechamento */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-green-100 dark:bg-green-900 rounded-lg flex items-center justify-center">
            <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            4. Estratégia de Fechamento
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-gray-700 dark:text-gray-300">Script de Ancoragem de Valor</h3>
              <button
                onClick={() => copyToClipboard(
                  `Preço Completo: ${briefing.estrategiaFechamento.scriptAncoragemValor.precoCompleto}\n` +
                  `Condição Especial: ${briefing.estrategiaFechamento.scriptAncoragemValor.condicaoEspecial}\n` +
                  `Abatimento Consulta: ${briefing.estrategiaFechamento.scriptAncoragemValor.abatimentoConsulta}\n` +
                  `Preço Final: ${briefing.estrategiaFechamento.scriptAncoragemValor.precoFinal}\n\n` +
                  briefing.estrategiaFechamento.scriptAncoragemValor.perguntaFechamento,
                  'ancoragem'
                )}
                className="text-sm px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                {copiedSection === 'ancoragem' ? 'Copiado!' : 'Copiar'}
              </button>
            </div>
            <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border-l-4 border-green-500 space-y-2">
              <p className="text-sm"><span className="font-semibold">Preço Completo:</span> {briefing.estrategiaFechamento.scriptAncoragemValor.precoCompleto}</p>
              <p className="text-sm"><span className="font-semibold">Condição Especial:</span> {briefing.estrategiaFechamento.scriptAncoragemValor.condicaoEspecial}</p>
              <p className="text-sm"><span className="font-semibold">Abatimento:</span> {briefing.estrategiaFechamento.scriptAncoragemValor.abatimentoConsulta}</p>
              <p className="text-sm"><span className="font-semibold">Preço Final:</span> {briefing.estrategiaFechamento.scriptAncoragemValor.precoFinal}</p>
              <p className="text-sm font-semibold text-green-700 dark:text-green-400 mt-2">{briefing.estrategiaFechamento.scriptAncoragemValor.perguntaFechamento}</p>
            </div>
          </div>

          <div>
            <h3 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">Variações de Resposta</h3>
            <div className="space-y-3">
              {Object.entries(briefing.estrategiaFechamento.variacoesResposta).map(([key, value]) => (
                <div key={key} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                  <div className="bg-blue-50 dark:bg-blue-900/20 px-3 py-2 border-b border-gray-200 dark:border-gray-700">
                    <p className="font-semibold text-blue-900 dark:text-blue-300 text-sm">
                      {key === 'sePerguntarParcelamento' && 'Se perguntar sobre parcelamento'}
                      {key === 'sePedirMaisParcelas' && 'Se pedir mais parcelas'}
                      {key === 'seDisserCaro' && 'Se disser que está caro'}
                      {key === 'seQuiserProtocoloCompleto' && 'Se quiser protocolo completo'}
                    </p>
                  </div>
                  <div className="p-3 bg-white dark:bg-gray-800">
                    <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{value}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Continua nos próximos componentes... */}
      <div className="bg-gray-50 dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6 text-center print:hidden">
        <p className="text-gray-600 dark:text-gray-400">
          As demais seções (Argumentos de Venda, Guia de Conversa, Reativação e Checklist) serão exibidas em componentes adicionais.
        </p>
      </div>
    </div>
  );
}
