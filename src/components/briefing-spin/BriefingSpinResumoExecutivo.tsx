// Componente Resumo Executivo - Primeira seção do Briefing SPIN
// Design baseado EXATAMENTE na imagem de referência

import { CheckCircle, XCircle, Tag, Target } from 'lucide-react';
import { BriefingSpinResumoExecutivo as ResumoExecutivoType } from '../../lib/types';

interface BriefingSpinResumoExecutivoProps {
  resumo: ResumoExecutivoType;
  pacienteNome: string;
}

export function BriefingSpinResumoExecutivo({ resumo, pacienteNome }: BriefingSpinResumoExecutivoProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <h2 className="text-3xl font-bold text-white">RESUMO EXECUTIVO</h2>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Grid Superior: Perfil e Dor Principal */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Perfil */}
          <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg border-2 border-gray-200 dark:border-gray-700">
            <h3 className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2">
              PERFIL
            </h3>
            <p className="text-xl font-bold text-gray-900 dark:text-white">
              {resumo.perfil}
            </p>
          </div>

          {/* Dor Principal */}
          <div className="md:col-span-3 bg-red-50 dark:bg-red-950 p-4 rounded-lg border-2 border-red-200 dark:border-red-800">
            <h3 className="text-xs font-bold text-red-700 dark:text-red-400 uppercase mb-2">
              DOR PRINCIPAL
            </h3>
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {resumo.dorPrincipal}
            </p>
          </div>
        </div>

        {/* Grid Meio: Desejo Principal e Investimento */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Desejo Principal */}
          <div className="md:col-span-2 bg-green-50 dark:bg-green-950 p-4 rounded-lg border-2 border-green-200 dark:border-green-800">
            <h3 className="text-xs font-bold text-green-700 dark:text-green-400 uppercase mb-2">
              DESEJO PRINCIPAL
            </h3>
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {resumo.desejoPrincipal}
            </p>
          </div>

          {/* Investimento */}
          <div className="bg-blue-50 dark:bg-blue-950 p-4 rounded-lg border-2 border-blue-200 dark:border-blue-800">
            <h3 className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase mb-2">
              INVESTIMENTO
            </h3>
            <p className="text-lg font-bold text-gray-900 dark:text-white">
              {resumo.investimento}
            </p>
          </div>
        </div>

        {/* Protocolo Recomendado */}
        <div className="bg-purple-50 dark:bg-purple-950 p-4 rounded-lg border-2 border-purple-200 dark:border-purple-800">
          <h3 className="text-xs font-bold text-purple-700 dark:text-purple-400 uppercase mb-2">
            PROTOCOLO RECOMENDADO
          </h3>
          <p className="text-base font-bold text-gray-900 dark:text-white">
            {resumo.protocoloRecomendado}
          </p>
        </div>

        {/* Grid Inferior: Duas Colunas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Coluna Esquerda */}
          <div className="space-y-6">
            {/* Palavras-Gatilho */}
            <div className="bg-gray-50 dark:bg-gray-900 p-5 rounded-lg border border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2 mb-4">
                <Tag className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase">
                  Palavras-Gatilho (usar em todas as etapas):
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {resumo.palavrasGatilho.map((palavra, index) => (
                  <div
                    key={index}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-full text-sm"
                  >
                    <span className="text-green-600 dark:text-green-400">✓</span>
                    <span className="text-gray-700 dark:text-gray-300">{palavra}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Motivações Profundas */}
            <div className="bg-green-50 dark:bg-green-950 p-5 rounded-lg border border-green-200 dark:border-green-800">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-6 h-6 bg-yellow-500 rounded flex items-center justify-center">
                  <span className="text-white text-xs font-bold">💡</span>
                </div>
                <h3 className="text-sm font-bold text-green-900 dark:text-green-100 uppercase">
                  Motivações Profundas:
                </h3>
              </div>
              <ul className="space-y-2">
                {resumo.motivacoesProfundas.map((motivacao, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <span className="text-green-600 dark:text-green-400 font-bold mt-0.5">•</span>
                    <span className="flex-1">{motivacao}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Medos e Objeções */}
            <div className="bg-red-50 dark:bg-red-950 p-5 rounded-lg border border-red-200 dark:border-red-800">
              <div className="flex items-center gap-2 mb-3">
                <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                <h3 className="text-sm font-bold text-red-900 dark:text-red-100 uppercase">
                  Medos e Objeções Prováveis:
                </h3>
              </div>
              <ul className="space-y-2">
                {resumo.medosObjecoes.map((medo, index) => (
                  <li key={index} className="flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                    <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
                    <span className="flex-1">{medo}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Coluna Direita: Objetivos da Consulta */}
          <div>
            <div className="bg-gradient-to-br from-pink-50 to-purple-50 dark:from-pink-950 dark:to-purple-950 p-5 rounded-lg border-2 border-pink-200 dark:border-pink-800">
              <div className="flex items-center gap-2 mb-4">
                <Target className="w-6 h-6 text-pink-600 dark:text-pink-400" />
                <h3 className="text-base font-bold text-gray-900 dark:text-white uppercase">
                  Objetivo Desta Consulta:
                </h3>
              </div>
              <div className="space-y-3">
                {resumo.objetivosConsulta.map((objetivo, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-3 p-3 bg-white dark:bg-gray-800 rounded-lg border border-green-200 dark:border-green-800 shadow-sm"
                  >
                    <div className="flex-shrink-0 w-6 h-6 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                      <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                    </div>
                    <p className="flex-1 text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                      {objetivo}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
