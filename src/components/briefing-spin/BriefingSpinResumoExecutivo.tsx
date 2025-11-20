// Componente Resumo Executivo - Primeira seção do Briefing SPIN
// Design baseado EXATAMENTE na imagem de referência do documento "Modificações IA"

import { Tag, Target, XCircle, DollarSign } from 'lucide-react';
import { BriefingSpinResumoExecutivo as ResumoExecutivoType } from '../../lib/types';

interface BriefingSpinResumoExecutivoProps {
  resumo: ResumoExecutivoType;
  pacienteNome: string;
  perfilComportamental: string;
}

export function BriefingSpinResumoExecutivo({
  resumo,
  pacienteNome,
  perfilComportamental,
}: BriefingSpinResumoExecutivoProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden mb-6">
      {/* Header com nome e plano de consulta personalizado */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-blue-100 text-sm font-medium uppercase tracking-wide mb-1">
              PLANO DE CONSULTA PERSONALIZADO
            </p>
            <h2 className="text-3xl font-bold text-white">{resumo.nomeIdade}</h2>
          </div>
          <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg">
            <p className="text-xs text-white/80 uppercase tracking-wide mb-0.5">Perfil</p>
            <p className="text-white font-bold text-lg">{perfilComportamental}</p>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Linha de Expressão (queixas principais) */}
        <div className="bg-red-50 dark:bg-red-950 p-4 rounded-lg border-l-4 border-red-500">
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {resumo.linhaExpressao}
          </p>
        </div>

        {/* Resumo Executivo (situação emocional) */}
        <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-5 rounded-lg border border-gray-300 dark:border-gray-600">
          <h3 className="text-xs font-bold text-gray-600 dark:text-gray-400 uppercase mb-3 tracking-wide">
            📊 RESUMO EXECUTIVO
          </h3>
          <p className="text-base text-gray-800 dark:text-gray-200 leading-relaxed">
            {resumo.resumoExecutivo}
          </p>
        </div>

        {/* Perfil Comportamental Detalhado */}
        <div className="bg-blue-50 dark:bg-blue-950 p-5 rounded-lg border border-blue-200 dark:border-blue-800">
          <h3 className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase mb-3 tracking-wide flex items-center gap-2">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
            </svg>
            {perfilComportamental}
          </h3>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {resumo.influente}
          </p>
        </div>

        {/* Buscar Desejos (com faturamento) */}
        <div className="bg-green-50 dark:bg-green-950 p-5 rounded-lg border border-green-200 dark:border-green-800">
          <h3 className="text-xs font-bold text-green-700 dark:text-green-400 uppercase mb-3 tracking-wide flex items-center gap-2">
            <DollarSign className="w-4 h-4" />
            NECESSIDADE DE PORTE
          </h3>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {resumo.buscarDesejos}
          </p>
        </div>

        {/* Motivação Social e Estratégica */}
        <div className="bg-purple-50 dark:bg-purple-950 p-5 rounded-lg border border-purple-200 dark:border-purple-800">
          <h3 className="text-xs font-bold text-purple-700 dark:text-purple-400 uppercase mb-3 tracking-wide">
            💡 IMPLICAÇÃO EMOCIONAL
          </h3>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            {resumo.motivacao}
          </p>
        </div>

        {/* Grid de 2 colunas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Coluna Esquerda: Palavras-Gatilho */}
          <div className="bg-yellow-50 dark:bg-yellow-950 p-5 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <div className="flex items-center gap-2 mb-4">
              <Tag className="w-5 h-5 text-yellow-700 dark:text-yellow-400" />
              <h3 className="text-sm font-bold text-yellow-900 dark:text-yellow-100 uppercase tracking-wide">
                PALAVRAS-GATILHO (USAR EM TODAS AS ETAPAS):
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {resumo.palavrasGatilho.map((palavra, index) => (
                <span
                  key={index}
                  className="inline-flex items-center px-3 py-1.5 bg-white dark:bg-gray-800 border border-yellow-300 dark:border-yellow-700 rounded-full text-sm font-medium text-gray-700 dark:text-gray-300"
                >
                  "{palavra}"
                </span>
              ))}
            </div>
          </div>

          {/* Coluna Direita: Objetivos da Consulta */}
          <div className="bg-pink-50 dark:bg-pink-950 p-5 rounded-lg border border-pink-200 dark:border-pink-800">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-5 h-5 text-pink-700 dark:text-pink-400" />
              <h3 className="text-sm font-bold text-pink-900 dark:text-pink-100 uppercase tracking-wide">
                ✅ OBJETIVO DESTA CONSULTA:
              </h3>
            </div>
            <div className="space-y-2">
              {resumo.objetivoConsulta.map((objetivo, index) => (
                <div
                  key={index}
                  className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300"
                >
                  <span className="font-bold text-pink-600 dark:text-pink-400 flex-shrink-0">
                    {objetivo.match(/^[①②③④⑤⑥⑦⑧⑨⑩]/)?.[0] || '•'}
                  </span>
                  <span className="flex-1">{objetivo.replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, '')}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Erros e Objeções Fatais */}
        <div className="bg-red-50 dark:bg-red-950 p-5 rounded-lg border-2 border-red-300 dark:border-red-800">
          <div className="flex items-center gap-2 mb-4">
            <XCircle className="w-5 h-5 text-red-700 dark:text-red-400" />
            <h3 className="text-sm font-bold text-red-900 dark:text-red-100 uppercase tracking-wide">
              ⚠️ ERROS E OBJEÇÕES PROVÁVEIS:
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {resumo.errosObjecoes.map((erro, index) => (
              <div
                key={index}
                className="flex items-start gap-2 p-3 bg-white dark:bg-gray-800 rounded-lg border border-red-200 dark:border-red-800"
              >
                <span className="text-red-600 dark:text-red-400 font-bold flex-shrink-0">
                  {erro.match(/^❌/)?.[0] || '❌'}
                </span>
                <span className="text-sm text-gray-700 dark:text-gray-300 flex-1">
                  {erro.replace(/^❌\s*/, '')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
