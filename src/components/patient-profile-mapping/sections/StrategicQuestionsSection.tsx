// Seção de Perguntas Estratégicas
import React from 'react';
import { Copy, Check, MessageSquare, ClipboardList } from 'lucide-react';
import type { PerguntaEstrategica } from '../../../lib/patient-profile-mapping-types';

interface StrategicQuestionsSectionProps {
  perguntas: PerguntaEstrategica[];
  patientName: string;
  copyToClipboard: (text: string, fieldId: string) => void;
  copiedField: string | null;
}

export function StrategicQuestionsSection({
  perguntas,
  patientName,
  copyToClipboard,
  copiedField,
}: StrategicQuestionsSectionProps) {
  const getTypeColor = (tipo: string) => {
    switch (tipo) {
      case 'situacao':
        return 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300';
      case 'problema':
        return 'bg-orange-100 dark:bg-orange-900/40 text-orange-800 dark:text-orange-300';
      case 'implicacao':
        return 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300';
      case 'necessidade':
        return 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300';
      case 'compromisso':
        return 'bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300';
      default:
        return 'bg-[#DCFCE7] text-[#414749]';
    }
  };

  const getTypeBorder = (tipo: string) => {
    switch (tipo) {
      case 'situacao':
        return 'border-blue-200 dark:border-blue-800';
      case 'problema':
        return 'border-orange-200 dark:border-orange-800';
      case 'implicacao':
        return 'border-red-200 dark:border-red-800';
      case 'necessidade':
        return 'border-green-200 dark:border-green-800';
      case 'compromisso':
        return 'border-purple-200 dark:border-purple-800';
      default:
        return 'border-[#DCFCE7]';
    }
  };

  // Copy all questions
  const copyAllQuestions = () => {
    const allQuestions = perguntas
      .map((p, i) => `${i + 1}. ${p.pergunta}`)
      .join('\n\n');
    copyToClipboard(allQuestions, 'allQuestions');
  };

  return (
    <div className="space-y-4">
      {/* Header with Copy All button */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-[#6B7A7D]">
          {perguntas.length} perguntas estratégicas para usar na consulta com {patientName}
        </p>
        <button
          onClick={copyAllQuestions}
          className="flex items-center gap-2 px-3 py-1.5 text-sm text-[#22C55E] hover:bg-[#DCFCE7] dark:hover:bg-primary-900/20 rounded-[14px] transition-colors"
        >
          {copiedField === 'allQuestions' ? (
            <>
              <Check className="w-4 h-4" />
              Copiado!
            </>
          ) : (
            <>
              <ClipboardList className="w-4 h-4" />
              Copiar Todas
            </>
          )}
        </button>
      </div>

      {/* Questions List */}
      <div className="space-y-3">
        {perguntas.map((pergunta, index) => (
          <div
            key={index}
            className={`border ${getTypeBorder(pergunta.tipoSPIN)} rounded-[14px] overflow-hidden`}
          >
            {/* Question Header */}
            <div className="flex items-center gap-2 px-4 py-2 bg-[#F0FDF4] dark:bg-[#1B2822]">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-[#DCFCE7] text-sm font-medium text-[#414749]">
                {index + 1}
              </span>
              <span className={`px-2 py-0.5 rounded text-xs font-medium uppercase ${getTypeColor(pergunta.tipoSPIN)}`}>
                {pergunta.tipoSPIN}
              </span>
              <span className="text-xs text-[#6B7A7D] ml-auto">
                {pergunta.momento}
              </span>
            </div>

            {/* Question Content */}
            <div className="p-4 relative group bg-white dark:bg-[#2E3334]">
              <div className="flex items-start gap-3">
                <MessageSquare className="w-5 h-5 text-[#6B7A7D] flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-[#414749] font-medium">
                    "{pergunta.pergunta}"
                  </p>
                  <p className="text-sm text-[#6B7A7D] mt-2">
                    <span className="font-medium">Objetivo:</span> {pergunta.objetivo}
                  </p>
                </div>
              </div>

              <button
                onClick={() => copyToClipboard(pergunta.pergunta, `pergunta-${index}`)}
                className="absolute top-2 right-2 p-1.5 rounded hover:bg-[#DCFCE7] opacity-0 group-hover:opacity-100 transition-opacity"
              >
                {copiedField === `pergunta-${index}` ? (
                  <Check className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4 text-[#6B7A7D]" />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 pt-2 border-t border-[#DCFCE7] dark:border-[#414749]">
        <span className="text-xs text-[#6B7A7D]">Tipos:</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('situacao')}`}>Situação</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('problema')}`}>Problema</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('implicacao')}`}>Implicação</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('necessidade')}`}>Necessidade</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('compromisso')}`}>Compromisso</span>
      </div>
    </div>
  );
}
