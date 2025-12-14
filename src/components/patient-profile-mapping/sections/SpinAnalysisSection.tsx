// Seção de Análise SPIN
import React, { useState } from 'react';
import { Copy, Check, AlertCircle, Heart, Target } from 'lucide-react';
import type { SpinDoPaciente } from '../../../lib/patient-profile-mapping-types';

interface SpinAnalysisSectionProps {
  spin: SpinDoPaciente;
  copyToClipboard: (text: string, fieldId: string) => void;
  copiedField: string | null;
}

type SpinTab = 'situacao' | 'problemas' | 'implicacoes' | 'necessidade';

export function SpinAnalysisSection({
  spin,
  copyToClipboard,
  copiedField,
}: SpinAnalysisSectionProps) {
  const [activeTab, setActiveTab] = useState<SpinTab>('situacao');

  const tabs: { id: SpinTab; label: string; color: string }[] = [
    { id: 'situacao', label: 'Situação', color: 'blue' },
    { id: 'problemas', label: 'Problemas', color: 'orange' },
    { id: 'implicacoes', label: 'Implicações', color: 'red' },
    { id: 'necessidade', label: 'Necessidade', color: 'green' },
  ];

  const getSeverityColor = (severidade: string) => {
    switch (severidade) {
      case 'alta':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'media':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
      case 'baixa':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      default:
        return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-300';
    }
  };

  const getIntensityColor = (intensidade: string) => {
    switch (intensidade) {
      case 'alta':
        return 'border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/20';
      case 'media':
        return 'border-yellow-300 bg-yellow-50 dark:border-yellow-700 dark:bg-yellow-900/20';
      case 'baixa':
        return 'border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-900/20';
      default:
        return 'border-neutral-300 bg-neutral-50 dark:border-neutral-600 dark:bg-neutral-700/30';
    }
  };

  return (
    <div className="space-y-4">
      {/* SPIN Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-700">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? `border-${tab.color}-500 text-${tab.color}-600 dark:text-${tab.color}-400`
                : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Situação */}
      {activeTab === 'situacao' && (
        <div className="space-y-4">
          <div className="relative group">
            <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {spin.situacao.descricao}
            </p>
            <button
              onClick={() => copyToClipboard(spin.situacao.descricao, 'situacaoDescricao')}
              className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {copiedField === 'situacaoDescricao' ? (
                <Check className="w-4 h-4 text-green-600" />
              ) : (
                <Copy className="w-4 h-4 text-neutral-400 hover:text-neutral-600" />
              )}
            </button>
          </div>

          {/* Detalhes da Situação */}
          <div className="grid sm:grid-cols-2 gap-3">
            {spin.situacao.profissao && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Profissão</p>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{spin.situacao.profissao}</p>
              </div>
            )}
            {spin.situacao.estiloVida && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Estilo de Vida</p>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{spin.situacao.estiloVida}</p>
              </div>
            )}
            {spin.situacao.contextoSocial && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Contexto Social</p>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{spin.situacao.contextoSocial}</p>
              </div>
            )}
            {spin.situacao.rotina && (
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
                <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Rotina</p>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{spin.situacao.rotina}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Problemas */}
      {activeTab === 'problemas' && (
        <div className="space-y-3">
          {spin.problemasApresentados.map((problema, index) => (
            <div
              key={index}
              className="border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/20 rounded-lg p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertCircle className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                    <h4 className="font-medium text-orange-800 dark:text-orange-200">
                      {problema.problema}
                    </h4>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getSeverityColor(problema.severidade)}`}>
                      {problema.severidade}
                    </span>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-2 text-sm">
                    {problema.duracao && (
                      <p className="text-orange-700 dark:text-orange-300">
                        <span className="text-orange-500">Duração:</span> {problema.duracao}
                      </p>
                    )}
                    <p className="text-orange-700 dark:text-orange-300">
                      <span className="text-orange-500">Área:</span> {problema.areaAfetada}
                    </p>
                  </div>

                  <p className="text-sm text-orange-600 dark:text-orange-400 mt-2 italic">
                    Impacto: {problema.impactoNaVida}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Implicações */}
      {activeTab === 'implicacoes' && (
        <div className="space-y-3">
          {spin.implicacoesEmocionais.map((implicacao, index) => (
            <div
              key={index}
              className={`border rounded-lg p-4 ${getIntensityColor(implicacao.intensidade)}`}
            >
              <div className="flex items-start gap-3">
                <Heart className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-neutral-800 dark:text-neutral-200">
                      {implicacao.implicacao}
                    </p>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getSeverityColor(implicacao.intensidade)}`}>
                      {implicacao.intensidade}
                    </span>
                  </div>
                  {implicacao.evidencia && (
                    <p className="text-sm text-neutral-600 dark:text-neutral-400 italic">
                      "{implicacao.evidencia}"
                    </p>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Necessidade */}
      {activeTab === 'necessidade' && (
        <div className="space-y-4">
          <div className="relative group bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Target className="w-5 h-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-green-800 dark:text-green-200 leading-relaxed">
                  {spin.necessidadeDeSolucao.descricao}
                </p>
              </div>
            </div>
            <button
              onClick={() => copyToClipboard(spin.necessidadeDeSolucao.descricao, 'necessidadeDescricao')}
              className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {copiedField === 'necessidadeDescricao' ? (
                <Check className="w-4 h-4 text-green-600" />
              ) : (
                <Copy className="w-4 h-4 text-green-400 hover:text-green-600" />
              )}
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
              <p className="text-xs text-green-600 dark:text-green-400 mb-1">Resultado Desejado</p>
              <p className="text-sm font-medium text-green-800 dark:text-green-200">
                {spin.necessidadeDeSolucao.resultadoDesejado}
              </p>
            </div>
            {spin.necessidadeDeSolucao.prazoEsperado && (
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
                <p className="text-xs text-green-600 dark:text-green-400 mb-1">Prazo Esperado</p>
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  {spin.necessidadeDeSolucao.prazoEsperado}
                </p>
              </div>
            )}
            <div className="sm:col-span-2 bg-green-50 dark:bg-green-900/20 rounded-lg p-3">
              <p className="text-xs text-green-600 dark:text-green-400 mb-1">Motivação Principal</p>
              <p className="text-sm font-medium text-green-800 dark:text-green-200">
                {spin.necessidadeDeSolucao.motivacaoPrincipal}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
