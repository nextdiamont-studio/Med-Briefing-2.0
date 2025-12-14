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
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300';
      case 'problema':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300';
      case 'implicacao':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
      case 'necessidade':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
      case 'compromisso':
        return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300';
      default:
        return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-300';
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
        return 'border-neutral-200 dark:border-neutral-700';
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
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          {perguntas.length} perguntas estratégicas para usar na consulta com {patientName}
        </p>
        <button
          onClick={copyAllQuestions}
          className="flex items-center gap-2 px-3 py-1.5 text-sm text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-900/20 rounded-lg transition-colors"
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
            className={`border ${getTypeBorder(pergunta.tipoSPIN)} rounded-lg overflow-hidden`}
          >
            {/* Question Header */}
            <div className="flex items-center gap-2 px-4 py-2 bg-neutral-50 dark:bg-neutral-800">
              <span className="flex items-center justify-center w-6 h-6 rounded-full bg-neutral-200 dark:bg-neutral-700 text-sm font-medium text-neutral-700 dark:text-neutral-300">
                {index + 1}
              </span>
              <span className={`px-2 py-0.5 rounded text-xs font-medium uppercase ${getTypeColor(pergunta.tipoSPIN)}`}>
                {pergunta.tipoSPIN}
              </span>
              <span className="text-xs text-neutral-500 dark:text-neutral-400 ml-auto">
                {pergunta.momento}
              </span>
            </div>

            {/* Question Content */}
            <div className="p-4 relative group">
              <div className="flex items-start gap-3">
                <MessageSquare className="w-5 h-5 text-neutral-400 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-neutral-800 dark:text-neutral-200 font-medium">
                    "{pergunta.pergunta}"
                  </p>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-2">
                    <span className="font-medium">Objetivo:</span> {pergunta.objetivo}
                  </p>
                </div>
              </div>

              <button
                onClick={() => copyToClipboard(pergunta.pergunta, `pergunta-${index}`)}
                className="absolute top-2 right-2 p-1.5 rounded hover:bg-neutral-100 dark:hover:bg-neutral-700 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                {copiedField === `pergunta-${index}` ? (
                  <Check className="w-4 h-4 text-green-600" />
                ) : (
                  <Copy className="w-4 h-4 text-neutral-400" />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-200 dark:border-neutral-700">
        <span className="text-xs text-neutral-500">Tipos:</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('situacao')}`}>Situação</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('problema')}`}>Problema</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('implicacao')}`}>Implicação</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('necessidade')}`}>Necessidade</span>
        <span className={`px-2 py-0.5 rounded text-xs ${getTypeColor('compromisso')}`}>Compromisso</span>
      </div>
    </div>
  );
}
