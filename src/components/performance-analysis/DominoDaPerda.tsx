// Componente Dominó da Perda - Análise de sequência de erros que levaram à perda
// Mostra como um erro levou ao outro em efeito cascata

import { AlertTriangle } from 'lucide-react';

export interface DominoDaPerdaData {
  titulo: string; // Ex: "Dominó da Perda"
  descricao: string; // Explicação completa do efeito dominó
  etapasSequencia: {
    numero: number; // Número da etapa (ex: 23, 24, 25)
    nome: string; // Nome da etapa
    erro: string; // O que aconteceu de errado
  }[];
}

interface DominoDaPerdaProps {
  data: DominoDaPerdaData;
}

export function DominoDaPerda({ data }: DominoDaPerdaProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-6">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            {data.titulo}
          </h2>
        </div>
      </div>

      {/* Descrição do Dominó */}
      <div className="mb-6">
        <p className="text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-line">
          {data.descricao}
        </p>
      </div>

      {/* Sequência de Etapas com Efeito Dominó */}
      <div className="space-y-4">
        {data.etapasSequencia.map((etapa, index) => (
          <div key={etapa.numero} className="relative">
            {/* Linha conectora entre etapas */}
            {index < data.etapasSequencia.length - 1 && (
              <div className="absolute left-6 top-full h-4 w-0.5 bg-red-300 dark:bg-red-700 z-0" />
            )}

            {/* Card da Etapa */}
            <div className="flex items-start gap-4 relative z-10">
              {/* Número da Etapa */}
              <div className="flex-shrink-0 w-12 h-12 bg-red-100 dark:bg-red-900/30 rounded-lg flex items-center justify-center">
                <span className="text-red-700 dark:text-red-400 font-bold text-lg">
                  {etapa.numero}
                </span>
              </div>

              {/* Conteúdo */}
              <div className="flex-1 bg-red-50 dark:bg-red-900/10 rounded-lg p-4 border-l-4 border-red-500">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white uppercase mb-2">
                  ETAPA {etapa.numero} - {etapa.nome}
                </h3>
                <p className="text-gray-700 dark:text-gray-300 text-sm leading-relaxed">
                  {etapa.erro}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Conclusão Final */}
      <div className="mt-6 bg-red-100 dark:bg-red-900/20 rounded-lg p-4 border border-red-300 dark:border-red-700">
        <p className="text-red-800 dark:text-red-300 text-sm font-medium text-center">
          💡 Resultado: Efeito cascata de {data.etapasSequencia.length} etapas — da Etapa {data.etapasSequencia[0]?.numero} ({data.etapasSequencia[0]?.nome}) até a Etapa {data.etapasSequencia[data.etapasSequencia.length - 1]?.numero} ({data.etapasSequencia[data.etapasSequencia.length - 1]?.nome})
        </p>
      </div>
    </div>
  );
}
