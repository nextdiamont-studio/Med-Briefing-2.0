// Componente para exibir o Relatório de Aderência ao Briefing SPIN
import { useState, useEffect } from 'react';
import { ClipboardCheck, Check, X, Target, AlertTriangle, TrendingUp, Lightbulb } from 'lucide-react';
import type { BriefingAdherenceAnalysis } from './types';

interface BriefingAdherenceProps {
  data: BriefingAdherenceAnalysis;
}

export function BriefingAdherence({ data }: BriefingAdherenceProps) {
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), 100);
    return () => clearTimeout(timer);
  }, []);

  // Calcular estatísticas
  const palavrasUsadas = data.palavrasGatilhoUsadas.filter(p => p.foiUsada).length;
  const totalPalavras = data.palavrasGatilhoUsadas.length;

  const objetivosAlcancados = data.objetivosAlcancados.filter(o => o.foiAlcancado).length;
  const totalObjetivos = data.objetivosAlcancados.length;

  const errosEvitados = data.errosEvitados.filter(e => e.foiEvitado).length;
  const totalErros = data.errosEvitados.length;

  // Cor do percentual baseado no valor
  const getBgColor = (percentual: number) => {
    if (percentual >= 80) return 'from-green-500 to-emerald-600';
    if (percentual >= 60) return 'from-yellow-500 to-amber-600';
    return 'from-red-500 to-rose-600';
  };

  const getTextColor = (percentual: number) => {
    if (percentual >= 80) return 'text-green-600 dark:text-green-400';
    if (percentual >= 60) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  return (
    <div className="bg-gradient-to-br from-purple-50 to-blue-50 dark:from-purple-900/20 dark:to-blue-900/20 rounded-xl shadow-lg border-2 border-purple-200 dark:border-purple-700 p-6 mb-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
          <ClipboardCheck className="w-6 h-6 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-purple-900 dark:text-purple-100">
            Relatório de Aderência ao Briefing
          </h2>
          <p className="text-sm text-purple-700 dark:text-purple-300">
            Análise do quanto a consulta seguiu o plano pré-estabelecido
          </p>
        </div>
      </div>

      {/* Score Principal */}
      <div className="flex flex-col md:flex-row gap-6 mb-6">
        <div className="flex-shrink-0">
          <div className={`w-32 h-32 rounded-2xl bg-gradient-to-br ${getBgColor(data.percentualAderencia)} flex flex-col items-center justify-center shadow-xl transition-all duration-700 ease-out ${animated ? 'opacity-100 scale-100' : 'opacity-0 scale-75'}`}>
            <span className="text-4xl font-bold text-white">{data.percentualAderencia}%</span>
            <span className="text-white/80 text-sm font-medium">Aderência</span>
          </div>
        </div>

        {/* Mini Stats */}
        <div className="flex-1 grid grid-cols-3 gap-3">
          <div className={`bg-white dark:bg-gray-800 rounded-xl p-4 text-center shadow-md transition-all duration-500 ease-out ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ transitionDelay: '200ms' }}>
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {palavrasUsadas}/{totalPalavras}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
              Palavras-Gatilho
            </div>
          </div>
          <div className={`bg-white dark:bg-gray-800 rounded-xl p-4 text-center shadow-md transition-all duration-500 ease-out ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ transitionDelay: '400ms' }}>
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {objetivosAlcancados}/{totalObjetivos}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
              Objetivos
            </div>
          </div>
          <div className={`bg-white dark:bg-gray-800 rounded-xl p-4 text-center shadow-md transition-all duration-500 ease-out ${animated ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'}`} style={{ transitionDelay: '600ms' }}>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {errosEvitados}/{totalErros}
            </div>
            <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
              Erros Evitados
            </div>
          </div>
        </div>
      </div>

      {/* Resumo */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 mb-6 shadow-md">
        <div className="flex items-start gap-3">
          <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400 mt-1 flex-shrink-0" />
          <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
            {data.resumoAderencia}
          </p>
        </div>
      </div>

      {/* Grid de Detalhes */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Palavras-Gatilho */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-md">
          <h3 className="font-semibold text-purple-900 dark:text-purple-100 mb-3 flex items-center gap-2">
            <Target className="w-4 h-4" />
            Palavras-Gatilho
          </h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {data.palavrasGatilhoUsadas.map((item, index) => (
              <div
                key={index}
                className={`flex items-start gap-2 p-2 rounded-lg ${
                  item.foiUsada
                    ? 'bg-green-50 dark:bg-green-900/20'
                    : 'bg-red-50 dark:bg-red-900/20'
                }`}
              >
                {item.foiUsada ? (
                  <Check className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                ) : (
                  <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <span className={`text-sm font-medium ${
                    item.foiUsada
                      ? 'text-green-800 dark:text-green-200'
                      : 'text-red-800 dark:text-red-200'
                  }`}>
                    "{item.palavra}"
                  </span>
                  {item.contextoUso && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                      {item.contextoUso}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Objetivos */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-md">
          <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-3 flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4" />
            Objetivos da Consulta
          </h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {data.objetivosAlcancados.map((item, index) => (
              <div
                key={index}
                className={`flex items-start gap-2 p-2 rounded-lg ${
                  item.foiAlcancado
                    ? 'bg-green-50 dark:bg-green-900/20'
                    : 'bg-red-50 dark:bg-red-900/20'
                }`}
              >
                {item.foiAlcancado ? (
                  <Check className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                ) : (
                  <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <span className={`text-sm ${
                    item.foiAlcancado
                      ? 'text-green-800 dark:text-green-200'
                      : 'text-red-800 dark:text-red-200'
                  }`}>
                    {item.objetivo.replace(/^[0-9]+\.\s*/, '').replace(/^[^\w\s]*\s*/, '')}
                  </span>
                  {item.evidencia && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                      {item.evidencia}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Erros Evitados */}
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-md">
          <h3 className="font-semibold text-amber-900 dark:text-amber-100 mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Erros/Objeções
          </h3>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {data.errosEvitados.map((item, index) => (
              <div
                key={index}
                className={`flex items-start gap-2 p-2 rounded-lg ${
                  item.foiEvitado
                    ? 'bg-green-50 dark:bg-green-900/20'
                    : 'bg-red-50 dark:bg-red-900/20'
                }`}
              >
                {item.foiEvitado ? (
                  <Check className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                ) : (
                  <X className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <span className={`text-sm ${
                    item.foiEvitado
                      ? 'text-green-800 dark:text-green-200'
                      : 'text-red-800 dark:text-red-200'
                  }`}>
                    {item.erro.replace(/^[^\w\s]*\s*/, '')}
                  </span>
                  {item.comentario && (
                    <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                      {item.comentario}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recomendações de Melhoria */}
      {data.recomendacoesMelhoria && data.recomendacoesMelhoria.length > 0 && (
        <div className="mt-6 bg-amber-50 dark:bg-amber-900/20 rounded-xl p-4 border border-amber-200 dark:border-amber-700">
          <h3 className="font-semibold text-amber-900 dark:text-amber-100 mb-3 flex items-center gap-2">
            <Lightbulb className="w-4 h-4" />
            Recomendações para Melhorar a Aderência
          </h3>
          <ul className="space-y-2">
            {data.recomendacoesMelhoria.map((rec, index) => (
              <li key={index} className="flex items-start gap-2 text-sm text-amber-800 dark:text-amber-200">
                <span className="text-amber-500 mt-1">•</span>
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
