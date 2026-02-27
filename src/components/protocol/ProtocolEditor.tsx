import { useState } from 'react';
import {
  Save,
  CheckCircle2,
  Plus,
  X,
  Loader2,
  Syringe,
  Eye,
  Package,
  Lightbulb,
  DollarSign,
  Clock,
  AlertTriangle,
  Zap,
} from 'lucide-react';
import type { ProtocolData, ProtocolNote, NoteCategory } from '../../lib/protocol-types';
import { NOTE_CATEGORY_LABELS, NOTE_CATEGORY_COLORS } from '../../lib/protocol-types';

interface ProtocolEditorProps {
  protocol: ProtocolData;
  protocolId?: string;
  onSave: (data: ProtocolData) => Promise<void>;
  onFinalize: (data: ProtocolData) => Promise<void>;
  onBack: () => void;
}

const CATEGORY_ICONS: Record<NoteCategory, typeof Syringe> = {
  procedimento: Syringe,
  observacao: Eye,
  produto: Package,
  recomendacao: Lightbulb,
  valor: DollarSign,
};

export function ProtocolEditor({ protocol, protocolId, onSave, onFinalize, onBack }: ProtocolEditorProps) {
  const [data, setData] = useState<ProtocolData>(protocol);
  const [isSaving, setIsSaving] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [newNoteCategory, setNewNoteCategory] = useState<NoteCategory>('observacao');
  const [newNoteContent, setNewNoteContent] = useState('');
  const [newProcedimento, setNewProcedimento] = useState('');
  const [newProduto, setNewProduto] = useState('');
  const [lastSaved, setLastSaved] = useState<string | null>(null);

  const isFinalized = data.status === 'finalizado';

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

  const addNote = () => {
    if (!newNoteContent.trim()) return;
    const note: ProtocolNote = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      category: newNoteCategory,
      content: newNoteContent.trim(),
    };
    setData(prev => ({ ...prev, anotacoes: [...prev.anotacoes, note] }));
    setNewNoteContent('');
  };

  const removeNote = (noteId: string) => {
    setData(prev => ({
      ...prev,
      anotacoes: prev.anotacoes.filter(n => n.id !== noteId),
    }));
  };

  const addProcedimento = () => {
    if (!newProcedimento.trim()) return;
    setData(prev => ({
      ...prev,
      procedimentosPlanejados: [...prev.procedimentosPlanejados, newProcedimento.trim()],
    }));
    setNewProcedimento('');
  };

  const removeProcedimento = (index: number) => {
    setData(prev => ({
      ...prev,
      procedimentosPlanejados: prev.procedimentosPlanejados.filter((_, i) => i !== index),
    }));
  };

  const addProduto = () => {
    if (!newProduto.trim()) return;
    setData(prev => ({
      ...prev,
      produtosRecomendados: [...prev.produtosRecomendados, newProduto.trim()],
    }));
    setNewProduto('');
  };

  const removeProduto = (index: number) => {
    setData(prev => ({
      ...prev,
      produtosRecomendados: prev.produtosRecomendados.filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="px-3 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors text-sm"
          >
            ← Voltar
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              {protocolId ? 'Editar Protocolo' : 'Novo Protocolo'}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded-full text-xs font-medium">
                <Zap className="w-3 h-3" />
                Flash
              </span>
            </h2>
            {lastSaved && (
              <p className="text-xs text-green-600 dark:text-green-400 mt-0.5">
                Salvo às {lastSaved}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          {!isFinalized && (
            <>
              <button
                onClick={handleSave}
                disabled={isSaving}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white font-medium rounded-lg transition-colors text-sm disabled:opacity-50"
              >
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Salvar Rascunho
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
          )}
          {isFinalized && (
            <span className="flex items-center gap-2 px-4 py-2 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 font-medium rounded-lg text-sm">
              <CheckCircle2 className="w-4 h-4" />
              Finalizado
            </span>
          )}
        </div>
      </div>

      {/* Dados do Paciente */}
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
          Dados do Paciente
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Nome do Paciente *
            </label>
            <input
              type="text"
              value={data.pacienteNome}
              onChange={e => setData(prev => ({ ...prev, pacienteNome: e.target.value }))}
              disabled={isFinalized}
              placeholder="Nome completo"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Idade
            </label>
            <input
              type="number"
              value={data.pacienteIdade ?? ''}
              onChange={e => setData(prev => ({ ...prev, pacienteIdade: e.target.value ? Number(e.target.value) : null }))}
              disabled={isFinalized}
              placeholder="Ex: 35"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-60"
            />
          </div>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Queixa Principal
          </label>
          <input
            type="text"
            value={data.queixaPrincipal}
            onChange={e => setData(prev => ({ ...prev, queixaPrincipal: e.target.value }))}
            disabled={isFinalized}
            placeholder="Descreva a queixa principal do paciente"
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 disabled:opacity-60"
          />
        </div>
      </div>

      {/* Anotações em Tempo Real */}
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
          Anotações da Sessão
        </h3>

        {!isFinalized && (
          <div className="flex flex-col sm:flex-row gap-2 mb-4">
            <select
              value={newNoteCategory}
              onChange={e => setNewNoteCategory(e.target.value as NoteCategory)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm"
            >
              {(Object.keys(NOTE_CATEGORY_LABELS) as NoteCategory[]).map(cat => (
                <option key={cat} value={cat}>{NOTE_CATEGORY_LABELS[cat]}</option>
              ))}
            </select>
            <input
              type="text"
              value={newNoteContent}
              onChange={e => setNewNoteContent(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addNote(); }}
              placeholder="Digite a anotação e pressione Enter..."
              className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-primary-500 text-sm"
            />
            <button
              onClick={addNote}
              className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors text-sm flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
          </div>
        )}

        {data.anotacoes.length === 0 ? (
          <p className="text-sm text-gray-400 dark:text-gray-500 text-center py-6">
            Nenhuma anotação adicionada ainda.
          </p>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {data.anotacoes.map(note => {
              const colors = NOTE_CATEGORY_COLORS[note.category];
              const Icon = CATEGORY_ICONS[note.category];
              return (
                <div
                  key={note.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border ${colors.bg} ${colors.border}`}
                >
                  <Icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${colors.text}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={`text-xs font-medium ${colors.text}`}>
                        {NOTE_CATEGORY_LABELS[note.category]}
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(note.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className="text-sm text-gray-800 dark:text-gray-200">{note.content}</p>
                  </div>
                  {!isFinalized && (
                    <button
                      onClick={() => removeNote(note.id)}
                      className="text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Procedimentos e Produtos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {/* Procedimentos Planejados */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5">
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Procedimentos Planejados
          </h3>
          {!isFinalized && (
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={newProcedimento}
                onChange={e => setNewProcedimento(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addProcedimento(); }}
                placeholder="Ex: Botox frontal"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
              />
              <button onClick={addProcedimento} className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
          {data.procedimentosPlanejados.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-3">Nenhum procedimento</p>
          ) : (
            <ul className="space-y-1.5">
              {data.procedimentosPlanejados.map((proc, i) => (
                <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-sm text-blue-800 dark:text-blue-300">
                  <span className="flex items-center gap-2">
                    <Syringe className="w-3.5 h-3.5" />
                    {proc}
                  </span>
                  {!isFinalized && (
                    <button onClick={() => removeProcedimento(i)} className="text-gray-400 hover:text-red-500">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Produtos Recomendados */}
        <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5">
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Produtos Recomendados
          </h3>
          {!isFinalized && (
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={newProduto}
                onChange={e => setNewProduto(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') addProduto(); }}
                placeholder="Ex: Ácido hialurônico 1ml"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500"
              />
              <button onClick={addProduto} className="px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}
          {data.produtosRecomendados.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-3">Nenhum produto</p>
          ) : (
            <ul className="space-y-1.5">
              {data.produtosRecomendados.map((prod, i) => (
                <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 bg-green-50 dark:bg-green-900/20 rounded-lg text-sm text-green-800 dark:text-green-300">
                  <span className="flex items-center gap-2">
                    <Package className="w-3.5 h-3.5" />
                    {prod}
                  </span>
                  {!isFinalized && (
                    <button onClick={() => removeProduto(i)} className="text-gray-400 hover:text-red-500">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Detalhes do Protocolo */}
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
          Detalhes do Protocolo
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Protocolo Recomendado
            </label>
            <input
              type="text"
              value={data.protocoloRecomendado}
              onChange={e => setData(prev => ({ ...prev, protocoloRecomendado: e.target.value }))}
              disabled={isFinalized}
              placeholder="Ex: Harmonização Facial Completa"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Valor Total
            </label>
            <input
              type="text"
              value={data.valorTotal}
              onChange={e => setData(prev => ({ ...prev, valorTotal: e.target.value }))}
              disabled={isFinalized}
              placeholder="Ex: R$ 3.500,00"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Condições Especiais
            </label>
            <input
              type="text"
              value={data.condicoesEspeciais}
              onChange={e => setData(prev => ({ ...prev, condicoesEspeciais: e.target.value }))}
              disabled={isFinalized}
              placeholder="Ex: 10% desconto se fechar hoje"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 disabled:opacity-60"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              Próximo Retorno
            </label>
            <input
              type="text"
              value={data.proximoRetorno}
              onChange={e => setData(prev => ({ ...prev, proximoRetorno: e.target.value }))}
              disabled={isFinalized}
              placeholder="Ex: 15 dias / 30 dias"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 disabled:opacity-60"
            />
          </div>
        </div>
      </div>

      {/* Observações e Orientações */}
      <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-5 mb-4">
        <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
          Observações & Orientações
        </h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Observações Clínicas
            </label>
            <textarea
              value={data.observacoesClinicas}
              onChange={e => setData(prev => ({ ...prev, observacoesClinicas: e.target.value }))}
              disabled={isFinalized}
              rows={3}
              placeholder="Observações sobre o estado clínico, contra-indicações, etc."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 disabled:opacity-60 resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Orientações Pré/Pós-Procedimento
            </label>
            <textarea
              value={data.orientacoesProcedimento}
              onChange={e => setData(prev => ({ ...prev, orientacoesProcedimento: e.target.value }))}
              disabled={isFinalized}
              rows={3}
              placeholder="Cuidados pré e pós-procedimento, restrições, etc."
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-primary-500 disabled:opacity-60 resize-none"
            />
          </div>
        </div>
      </div>

      {/* Resumo para Secretária */}
      <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl shadow-sm border border-amber-200 dark:border-amber-700 p-5 mb-6">
        <h3 className="text-sm font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider mb-2 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          Resumo para Secretária
        </h3>
        <p className="text-xs text-amber-600 dark:text-amber-500 mb-3">
          Este resumo ficará visível para a secretária ao acessar o protocolo finalizado.
        </p>
        <textarea
          value={data.resumoParaSecretaria}
          onChange={e => setData(prev => ({ ...prev, resumoParaSecretaria: e.target.value }))}
          disabled={isFinalized}
          rows={4}
          placeholder="Instruções e informações importantes para a secretária conduzir o fechamento da venda..."
          className="w-full px-3 py-2 border border-amber-300 dark:border-amber-600 rounded-lg bg-white dark:bg-neutral-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-amber-500 disabled:opacity-60 resize-none"
        />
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
