import { useState, useRef, useEffect } from 'react';
import {
  Save,
  CheckCircle2,
  Loader2,
  FileEdit,
  Clock,
} from 'lucide-react';
import type { ProtocolData } from '../../lib/protocol-types';

interface ProtocolControlEditorProps {
  protocol: ProtocolData;
  protocolId?: string;
  onSave: (data: ProtocolData) => Promise<void>;
  onFinalize: (data: ProtocolData) => Promise<void>;
  onBack: () => void;
}

export function ProtocolControlEditor({ protocol, protocolId, onSave, onFinalize, onBack }: ProtocolControlEditorProps) {
  const [data, setData] = useState<ProtocolData>(protocol);
  const [isSaving, setIsSaving] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isFinalized = data.status === 'finalizado';

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const newHeight = Math.max(500, textareaRef.current.scrollHeight);
      textareaRef.current.style.height = `${newHeight}px`;
    }
  }, [data.documentoCompleto]);

  // Word count
  useEffect(() => {
    const words = data.documentoCompleto.trim().split(/\s+/).filter(w => w.length > 0);
    setWordCount(words.length);
  }, [data.documentoCompleto]);

  const handleSave = async () => {
    if (!data.pacienteNome.trim()) {
      alert('Nome do paciente é obrigatório.');
      return;
    }
    setIsSaving(true);
    try {
      await onSave(data);
      setLastSaved(new Date().toLocaleTimeString('pt-BR'));
    } catch (err: any) {
      alert(`Erro ao salvar: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinalize = async () => {
    if (!data.pacienteNome.trim()) {
      alert('Nome do paciente é obrigatório.');
      return;
    }
    if (!data.documentoCompleto.trim()) {
      alert('O documento não pode estar vazio para finalizar.');
      return;
    }
    if (!confirm('Ao finalizar, o protocolo ficará disponível para a secretária. Deseja continuar?')) return;
    setIsFinalizing(true);
    try {
      await onFinalize(data);
    } catch (err: any) {
      alert(`Erro ao finalizar: ${err.message}`);
    } finally {
      setIsFinalizing(false);
    }
  };

  // Ctrl+S / Cmd+S to save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (!isFinalized) handleSave();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [data, isFinalized]);

  return (
    <div className="max-w-4xl mx-auto">
      {/* Top Bar */}
      <div className="sticky top-0 z-10 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm border-b border-neutral-200 dark:border-neutral-700 -mx-4 sm:-mx-6 px-4 sm:px-6 py-3 mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="px-3 py-1.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors text-sm"
            >
              ← Voltar
            </button>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <FileEdit className="w-4 h-4 text-blue-600" />
                {protocolId ? 'Editar Protocolo' : 'Novo Protocolo'}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-medium">
                  Control
                </span>
              </h2>
              <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                {lastSaved && (
                  <span className="text-green-600 dark:text-green-400">
                    Salvo às {lastSaved}
                  </span>
                )}
                <span>{wordCount} {wordCount === 1 ? 'palavra' : 'palavras'}</span>
                <span className="hidden sm:inline text-gray-400">Ctrl+S para salvar</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {!isFinalized ? (
              <>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors text-sm disabled:opacity-50"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Salvar
                </button>
                <button
                  onClick={handleFinalize}
                  disabled={isFinalizing}
                  className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors text-sm disabled:opacity-50"
                >
                  {isFinalizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  Finalizar
                </button>
              </>
            ) : (
              <span className="flex items-center gap-2 px-4 py-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 font-medium rounded-lg text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Finalizado
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Patient Name + Age (inline, minimal) */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <input
              type="text"
              value={data.pacienteNome}
              onChange={e => setData(prev => ({ ...prev, pacienteNome: e.target.value }))}
              disabled={isFinalized}
              placeholder="Nome do paciente *"
              className="w-full px-0 py-2 border-0 border-b-2 border-gray-200 dark:border-neutral-600 bg-transparent text-xl font-semibold text-gray-900 dark:text-white focus:ring-0 focus:border-primary-500 disabled:opacity-60 placeholder:text-gray-300 dark:placeholder:text-neutral-600"
            />
          </div>
          <div className="w-full sm:w-32">
            <input
              type="number"
              value={data.pacienteIdade ?? ''}
              onChange={e => setData(prev => ({ ...prev, pacienteIdade: e.target.value ? Number(e.target.value) : null }))}
              disabled={isFinalized}
              placeholder="Idade"
              className="w-full px-0 py-2 border-0 border-b-2 border-gray-200 dark:border-neutral-600 bg-transparent text-xl font-semibold text-gray-900 dark:text-white focus:ring-0 focus:border-primary-500 disabled:opacity-60 placeholder:text-gray-300 dark:placeholder:text-neutral-600"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
          <Clock className="w-3 h-3" />
          {new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(data.dataConsulta))}
        </div>
      </div>

      {/* Document Editor Area */}
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-lg border border-neutral-200 dark:border-neutral-700 mb-6 overflow-hidden">
        {/* Document toolbar hint */}
        <div className="px-5 py-2.5 bg-gray-50 dark:bg-neutral-850 border-b border-neutral-200 dark:border-neutral-700 flex items-center justify-between">
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Escreva livremente o protocolo da consulta. Tudo que você escrever aqui ficará disponível para a secretária.
          </p>
        </div>

        {/* The document */}
        <div className="p-6 sm:p-8">
          <textarea
            ref={textareaRef}
            value={data.documentoCompleto}
            onChange={e => setData(prev => ({ ...prev, documentoCompleto: e.target.value }))}
            disabled={isFinalized}
            placeholder={`Comece a escrever o protocolo aqui...

Exemplo de estrutura:

QUEIXA PRINCIPAL
Paciente relata insatisfação com linhas de expressão na região frontal e sulco nasogeniano.

PROCEDIMENTOS RECOMENDADOS
- Toxina botulínica na região frontal (20U)
- Ácido hialurônico no sulco nasogeniano (1ml por lado)
- Bioestimulador de colágeno para flacidez da região malar

VALOR DO PROTOCOLO
R$ 4.500,00 (condição especial: desconto de 10% para pagamento à vista)

OBSERVAÇÕES PARA A SECRETÁRIA
Paciente demonstrou muito interesse. Oferecer parcelamento em até 6x. Urgência moderada - retorno agendado para próxima semana.

ORIENTAÇÕES PÓS-PROCEDIMENTO
Evitar exposição solar por 48h. Não massagear a região. Retorno em 15 dias para avaliação.`}
            className="w-full min-h-[500px] px-0 py-0 border-0 bg-transparent text-gray-900 dark:text-white text-[15px] leading-relaxed focus:ring-0 focus:outline-none disabled:opacity-60 placeholder:text-gray-300 dark:placeholder:text-neutral-600 resize-none"
            style={{ fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif" }}
          />
        </div>
      </div>

      {/* Bottom Actions */}
      {!isFinalized && (
        <div className="flex justify-end gap-3 pb-6">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-6 py-2.5 bg-gray-600 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Salvar Rascunho
          </button>
          <button
            onClick={handleFinalize}
            disabled={isFinalizing}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
          >
            {isFinalizing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
            Finalizar Protocolo
          </button>
        </div>
      )}
    </div>
  );
}
