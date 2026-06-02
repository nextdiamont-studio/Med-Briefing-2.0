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

  const tabs: { id: SpinTab; label: string; color: string; activeClass: string }[] = [
    { id: 'situacao',    label: 'Situação',    color: 'blue',   activeClass: 'border-blue-500 text-blue-600 dark:text-blue-400' },
    { id: 'problemas',  label: 'Problemas',   color: 'orange', activeClass: 'border-orange-500 text-orange-600 dark:text-orange-400' },
    { id: 'implicacoes',label: 'Implicações', color: 'red',    activeClass: 'border-red-500 text-red-600 dark:text-red-400' },
    { id: 'necessidade',label: 'Necessidade', color: 'green',  activeClass: 'border-green-500 text-green-600 dark:text-green-400' },
  ];

  const getSeverityColor = (severidade: string) => {
    switch (severidade) {
      case 'alta':
        return 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300';
      case 'media':
        return 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300';
      case 'baixa':
        return 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300';
      default:
        return 'bg-[#DCFCE7] text-[#414749]';
    }
  };

  const getIntensityColor = (intensidade: string) => {
    switch (intensidade) {
      case 'alta':
        return 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40';
      case 'media':
        return 'border-yellow-300 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-950/40';
      case 'baixa':
        return 'border-green-300 dark:border-green-800 bg-green-50 dark:bg-green-950/40';
      default:
        return 'border-[#DCFCE7] dark:border-[#414749] bg-[#F0FDF4]/30 dark:bg-[#2E3334]/40';
    }
  };

  return (
    <div className="space-y-4">
      {/* SPIN Tabs */}
      <div className="flex border-b border-[#DCFCE7] dark:border-[#414749]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? tab.activeClass
                : 'border-transparent text-[#6B7A7D] hover:text-[#414749]'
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
            <p className="text-[#414749] leading-relaxed">
              {spin.situacao.descricao}
            </p>
            <button
              onClick={() => copyToClipboard(spin.situacao.descricao, 'situacaoDescricao')}
              className="absolute top-0 right-0 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              {copiedField === 'situacaoDescricao' ? (
                <Check className="w-4 h-4 text-green-600" />
              ) : (
                <Copy className="w-4 h-4 text-[#6B7A7D] hover:text-[#6B7A7D]" />
              )}
            </button>
          </div>

          {/* Detalhes da Situação */}
          <div className="grid sm:grid-cols-2 gap-3">
            {spin.situacao.profissao && (
              <div className="bg-blue-50 dark:bg-blue-950/40 rounded-[14px] p-3">
                <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Profissão</p>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{spin.situacao.profissao}</p>
              </div>
            )}
            {spin.situacao.estiloVida && (
              <div className="bg-blue-50 dark:bg-blue-950/40 rounded-[14px] p-3">
                <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Estilo de Vida</p>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{spin.situacao.estiloVida}</p>
              </div>
            )}
            {spin.situacao.contextoSocial && (
              <div className="bg-blue-50 dark:bg-blue-950/40 rounded-[14px] p-3">
                <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">Contexto Social</p>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">{spin.situacao.contextoSocial}</p>
              </div>
            )}
            {spin.situacao.rotina && (
              <div className="bg-blue-50 dark:bg-blue-950/40 rounded-[14px] p-3">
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
              className="border border-orange-200 dark:border-orange-800 bg-orange-50 dark:bg-orange-950/40 rounded-[14px] p-4"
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
              className={`border rounded-[14px] p-4 ${getIntensityColor(implicacao.intensidade)}`}
            >
              <div className="flex items-start gap-3">
                <Heart className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-[#414749]">
                      {implicacao.implicacao}
                    </p>
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getSeverityColor(implicacao.intensidade)}`}>
                      {implicacao.intensidade}
                    </span>
                  </div>
                  {implicacao.evidencia && (
                    <p className="text-sm text-[#6B7A7D] italic">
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
          <div className="relative group bg-green-50 dark:bg-green-950/40 rounded-[14px] p-4">
            <div className="flex items-start gap-3">
              <Target className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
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
            <div className="bg-green-50 dark:bg-green-950/40 rounded-[14px] p-3">
              <p className="text-xs text-green-600 dark:text-green-400 mb-1">Resultado Desejado</p>
              <p className="text-sm font-medium text-green-800 dark:text-green-200">
                {spin.necessidadeDeSolucao.resultadoDesejado}
              </p>
            </div>
            {spin.necessidadeDeSolucao.prazoEsperado && (
              <div className="bg-green-50 dark:bg-green-950/40 rounded-[14px] p-3">
                <p className="text-xs text-green-600 dark:text-green-400 mb-1">Prazo Esperado</p>
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  {spin.necessidadeDeSolucao.prazoEsperado}
                </p>
              </div>
            )}
            <div className="sm:col-span-2 bg-green-50 dark:bg-green-950/40 rounded-[14px] p-3">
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
