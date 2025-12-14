// Seção de Medos e Objeções
import React, { useState } from 'react';
import { Copy, Check, AlertTriangle, ShieldAlert, Lightbulb, Shield } from 'lucide-react';
import type { MedosEObjecoes } from '../../../lib/patient-profile-mapping-types';

interface FearsObjectionsSectionProps {
  medosEObjecoes: MedosEObjecoes;
  copyToClipboard: (text: string, fieldId: string) => void;
  copiedField: string | null;
}

type ActiveTab = 'medos' | 'objecoes';

export function FearsObjectionsSection({
  medosEObjecoes,
  copyToClipboard,
  copiedField,
}: FearsObjectionsSectionProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>('medos');

  const getProbabilityColor = (probabilidade: string) => {
    switch (probabilidade) {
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

  const getTypeLabel = (tipo: string) => {
    const labels: Record<string, string> = {
      preco: 'Preço',
      tempo: 'Tempo',
      medo: 'Medo',
      confianca: 'Confiança',
      prioridade: 'Prioridade',
      outro: 'Outro',
    };
    return labels[tipo] || tipo;
  };

  const getTypeColor = (tipo: string) => {
    switch (tipo) {
      case 'preco':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'tempo':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'medo':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'confianca':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
      case 'prioridade':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300';
      default:
        return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-300';
    }
  };

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex border-b border-neutral-200 dark:border-neutral-700">
        <button
          onClick={() => setActiveTab('medos')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'medos'
              ? 'border-red-500 text-red-600 dark:text-red-400'
              : 'border-transparent text-neutral-500 hover:text-neutral-700'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          Medos ({medosEObjecoes.medosIdentificados.length})
        </button>
        <button
          onClick={() => setActiveTab('objecoes')}
          className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'objecoes'
              ? 'border-orange-500 text-orange-600 dark:text-orange-400'
              : 'border-transparent text-neutral-500 hover:text-neutral-700'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Objeções ({medosEObjecoes.objecoesProvaveis.length})
        </button>
      </div>

      {/* Medos Tab */}
      {activeTab === 'medos' && (
        <div className="space-y-3">
          {medosEObjecoes.medosIdentificados.map((medo, index) => (
            <div
              key={index}
              className="border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/10 rounded-lg overflow-hidden"
            >
              <div className="p-4 relative group">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-2">
                    <h4 className="font-medium text-red-800 dark:text-red-200">
                      {medo.medo}
                    </h4>
                    <p className="text-sm text-red-700 dark:text-red-300">
                      <span className="font-medium">Baseado em:</span> {medo.baseadoEm}
                    </p>
                  </div>
                </div>

                {/* Como Tratar */}
                <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-medium text-green-700 dark:text-green-300 uppercase mb-1">
                        Como Tratar
                      </p>
                      <p className="text-sm text-green-800 dark:text-green-200">
                        {medo.comoTratar}
                      </p>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => copyToClipboard(medo.comoTratar, `medo-${index}`)}
                  className="absolute top-2 right-2 p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-900/30 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  {copiedField === `medo-${index}` ? (
                    <Check className="w-4 h-4 text-green-600" />
                  ) : (
                    <Copy className="w-4 h-4 text-red-400" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Objeções Tab */}
      {activeTab === 'objecoes' && (
        <div className="space-y-3">
          {medosEObjecoes.objecoesProvaveis.map((objecao, index) => (
            <div
              key={index}
              className="border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-900/10 rounded-lg overflow-hidden"
            >
              <div className="p-4 relative group">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-medium text-orange-800 dark:text-orange-200">
                        "{objecao.objecao}"
                      </h4>
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getTypeColor(objecao.tipo)}`}>
                        {getTypeLabel(objecao.tipo)}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${getProbabilityColor(objecao.probabilidade)}`}>
                        Prob. {objecao.probabilidade}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Resposta Sugerida */}
                <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-medium text-green-700 dark:text-green-300 uppercase mb-1">
                        Resposta Sugerida
                      </p>
                      <p className="text-sm text-green-800 dark:text-green-200">
                        {objecao.respostaSugerida}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Prevenção */}
                {objecao.prevencao && (
                  <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                    <div className="flex items-start gap-2">
                      <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-medium text-blue-700 dark:text-blue-300 uppercase mb-1">
                          Prevenção
                        </p>
                        <p className="text-sm text-blue-800 dark:text-blue-200">
                          {objecao.prevencao}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => copyToClipboard(objecao.respostaSugerida, `objecao-${index}`)}
                  className="absolute top-2 right-2 p-1.5 rounded hover:bg-orange-100 dark:hover:bg-orange-900/30 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  {copiedField === `objecao-${index}` ? (
                    <Check className="w-4 h-4 text-green-600" />
                  ) : (
                    <Copy className="w-4 h-4 text-orange-400" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
