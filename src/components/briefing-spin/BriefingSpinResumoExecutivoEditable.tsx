// Componente Resumo Executivo Editável - Versão com edição inline
import { useState } from 'react';
import { Tag, Target, XCircle, DollarSign, Pencil, Plus, Trash2 } from 'lucide-react';
import { BriefingSpinResumoExecutivo as ResumoExecutivoType } from '../../lib/types';
import { EditableField } from '../editable';

interface BriefingSpinResumoExecutivoEditableProps {
  resumo: ResumoExecutivoType;
  pacienteNome: string;
  perfilComportamental: string;
  editable?: boolean;
  onFieldChange: (fieldPath: string, newValue: string) => Promise<void>;
  onArrayItemAdd?: (fieldPath: string, newItem: string) => Promise<void>;
  onArrayItemRemove?: (fieldPath: string, index: number) => Promise<void>;
  onArrayItemChange?: (fieldPath: string, index: number, newValue: string) => Promise<void>;
}

export function BriefingSpinResumoExecutivoEditable({
  resumo,
  pacienteNome,
  perfilComportamental,
  editable = false,
  onFieldChange,
  onArrayItemAdd,
  onArrayItemRemove,
  onArrayItemChange,
}: BriefingSpinResumoExecutivoEditableProps) {
  const [editingArrayItem, setEditingArrayItem] = useState<{ field: string; index: number } | null>(null);
  const [newItemValue, setNewItemValue] = useState('');
  const [addingToField, setAddingToField] = useState<string | null>(null);

  // Handler para adicionar item a array
  const handleAddItem = async (fieldPath: string) => {
    if (newItemValue.trim() && onArrayItemAdd) {
      await onArrayItemAdd(fieldPath, newItemValue.trim());
      setNewItemValue('');
      setAddingToField(null);
    }
  };

  // Handler para editar item de array
  const handleArrayItemChange = async (fieldPath: string, index: number, newValue: string) => {
    if (onArrayItemChange) {
      await onArrayItemChange(fieldPath, index, newValue);
      setEditingArrayItem(null);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden mb-6">
      {/* Header com nome e plano de consulta personalizado */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <p className="text-blue-100 text-sm font-medium uppercase tracking-wide mb-1">
              PLANO DE CONSULTA PERSONALIZADO
            </p>
            {editable ? (
              <EditableField
                value={resumo.nomeIdade}
                fieldPath="resumoExecutivo.nomeIdade"
                fieldType="text"
                onSave={onFieldChange}
                placeholder="Nome e idade do paciente"
                className="text-3xl font-bold text-white"
                displayClassName="text-3xl font-bold text-white hover:bg-white/10 px-2 py-1 -mx-2 rounded"
                inputClassName="text-2xl font-bold bg-white/20 text-white placeholder-white/50 border-white/30"
                showLabel={false}
              />
            ) : (
              <h2 className="text-3xl font-bold text-white">{resumo.nomeIdade}</h2>
            )}
          </div>
          <div className="bg-white/20 backdrop-blur-sm px-4 py-2 rounded-lg">
            <p className="text-xs text-white/80 uppercase tracking-wide mb-0.5">Perfil</p>
            {editable ? (
              <EditableField
                value={perfilComportamental}
                fieldPath="perfilComportamental"
                fieldType="select"
                selectOptions={[
                  { value: 'Dominante', label: 'Dominante' },
                  { value: 'Influente', label: 'Influente' },
                  { value: 'Estável', label: 'Estável' },
                  { value: 'Analítico', label: 'Analítico' },
                ]}
                onSave={onFieldChange}
                className="text-white font-bold text-lg"
                displayClassName="text-white font-bold text-lg hover:bg-white/10 px-2 py-1 -mx-2 rounded"
                inputClassName="bg-white/20 text-white border-white/30"
                showLabel={false}
              />
            ) : (
              <p className="text-white font-bold text-lg">{perfilComportamental}</p>
            )}
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Linha de Expressão (queixas principais) */}
        <div className="bg-red-50 dark:bg-red-950 p-4 rounded-lg border-l-4 border-red-500">
          {editable ? (
            <EditableField
              value={resumo.linhaExpressao}
              fieldPath="resumoExecutivo.linhaExpressao"
              fieldType="textarea"
              onSave={onFieldChange}
              placeholder="Linha de expressão / queixa principal"
              label="Queixa Principal"
              className="text-sm text-gray-700 dark:text-gray-300"
              showLabel={false}
            />
          ) : (
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {resumo.linhaExpressao}
            </p>
          )}
        </div>

        {/* Resumo Executivo (situação emocional) */}
        <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 p-5 rounded-lg border border-gray-300 dark:border-gray-600">
          <h3 className="text-xs font-bold text-gray-600 dark:text-gray-400 uppercase mb-3 tracking-wide">
            📊 RESUMO EXECUTIVO
          </h3>
          {editable ? (
            <EditableField
              value={resumo.resumoExecutivo}
              fieldPath="resumoExecutivo.resumoExecutivo"
              fieldType="textarea"
              onSave={onFieldChange}
              placeholder="Resumo executivo da situação"
              className="text-base text-gray-800 dark:text-gray-200"
              showLabel={false}
            />
          ) : (
            <p className="text-base text-gray-800 dark:text-gray-200 leading-relaxed">
              {resumo.resumoExecutivo}
            </p>
          )}
        </div>

        {/* Perfil Comportamental Detalhado */}
        <div className="bg-blue-50 dark:bg-blue-950 p-5 rounded-lg border border-blue-200 dark:border-blue-800">
          <h3 className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase mb-3 tracking-wide flex items-center gap-2">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
              <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" />
            </svg>
            {perfilComportamental}
          </h3>
          {editable ? (
            <EditableField
              value={resumo.influente}
              fieldPath="resumoExecutivo.influente"
              fieldType="textarea"
              onSave={onFieldChange}
              placeholder="Descrição do perfil comportamental"
              className="text-sm text-gray-700 dark:text-gray-300"
              showLabel={false}
            />
          ) : (
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {resumo.influente}
            </p>
          )}
        </div>

        {/* Buscar Desejos (com faturamento) */}
        <div className="bg-green-50 dark:bg-green-950 p-5 rounded-lg border border-green-200 dark:border-green-800">
          <h3 className="text-xs font-bold text-green-700 dark:text-green-400 uppercase mb-3 tracking-wide flex items-center gap-2">
            <DollarSign className="w-4 h-4" />
            NECESSIDADE DE PORTE
          </h3>
          {editable ? (
            <EditableField
              value={resumo.buscarDesejos}
              fieldPath="resumoExecutivo.buscarDesejos"
              fieldType="textarea"
              onSave={onFieldChange}
              placeholder="Necessidades e potencial de faturamento"
              className="text-sm text-gray-700 dark:text-gray-300"
              showLabel={false}
            />
          ) : (
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {resumo.buscarDesejos}
            </p>
          )}
        </div>

        {/* Motivação Social e Estratégica */}
        <div className="bg-purple-50 dark:bg-purple-950 p-5 rounded-lg border border-purple-200 dark:border-purple-800">
          <h3 className="text-xs font-bold text-purple-700 dark:text-purple-400 uppercase mb-3 tracking-wide">
            💡 IMPLICAÇÃO EMOCIONAL
          </h3>
          {editable ? (
            <EditableField
              value={resumo.motivacao}
              fieldPath="resumoExecutivo.motivacao"
              fieldType="textarea"
              onSave={onFieldChange}
              placeholder="Motivação social e estratégica"
              className="text-sm text-gray-700 dark:text-gray-300"
              showLabel={false}
            />
          ) : (
            <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
              {resumo.motivacao}
            </p>
          )}
        </div>

        {/* Grid de 2 colunas */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Coluna Esquerda: Palavras-Gatilho */}
          <div className="bg-yellow-50 dark:bg-yellow-950 p-5 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-yellow-700 dark:text-yellow-400" />
                <h3 className="text-sm font-bold text-yellow-900 dark:text-yellow-100 uppercase tracking-wide">
                  PALAVRAS-GATILHO:
                </h3>
              </div>
              {editable && (
                <button
                  onClick={() => setAddingToField('resumoExecutivo.palavrasGatilho')}
                  className="p-1 text-yellow-700 dark:text-yellow-400 hover:bg-yellow-200 dark:hover:bg-yellow-800 rounded"
                  title="Adicionar palavra"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Form para adicionar nova palavra */}
            {addingToField === 'resumoExecutivo.palavrasGatilho' && (
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newItemValue}
                  onChange={(e) => setNewItemValue(e.target.value)}
                  placeholder="Nova palavra-gatilho"
                  className="flex-1 px-3 py-1.5 text-sm border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddItem('resumoExecutivo.palavrasGatilho');
                    if (e.key === 'Escape') setAddingToField(null);
                  }}
                  autoFocus
                />
                <button
                  onClick={() => handleAddItem('resumoExecutivo.palavrasGatilho')}
                  className="px-3 py-1.5 bg-yellow-600 text-white text-sm rounded-lg hover:bg-yellow-700"
                >
                  Adicionar
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {resumo.palavrasGatilho.map((palavra, index) => (
                <div key={index} className="group relative">
                  {editingArrayItem?.field === 'palavrasGatilho' && editingArrayItem?.index === index ? (
                    <input
                      type="text"
                      defaultValue={palavra}
                      className="px-3 py-1.5 text-sm border rounded-full dark:bg-gray-700 dark:border-gray-600"
                      onBlur={(e) => handleArrayItemChange('resumoExecutivo.palavrasGatilho', index, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleArrayItemChange('resumoExecutivo.palavrasGatilho', index, (e.target as HTMLInputElement).value);
                        }
                        if (e.key === 'Escape') setEditingArrayItem(null);
                      }}
                      autoFocus
                    />
                  ) : (
                    <span
                      className={`inline-flex items-center px-3 py-1.5 bg-white dark:bg-gray-800 border border-yellow-300 dark:border-yellow-700 rounded-full text-sm font-medium text-gray-700 dark:text-gray-300 ${
                        editable ? 'cursor-pointer hover:bg-yellow-100 dark:hover:bg-yellow-900' : ''
                      }`}
                      onClick={() => editable && setEditingArrayItem({ field: 'palavrasGatilho', index })}
                    >
                      "{palavra}"
                      {editable && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onArrayItemRemove?.('resumoExecutivo.palavrasGatilho', index);
                          }}
                          className="ml-2 text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Coluna Direita: Objetivos da Consulta */}
          <div className="bg-pink-50 dark:bg-pink-950 p-5 rounded-lg border border-pink-200 dark:border-pink-800">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-pink-700 dark:text-pink-400" />
                <h3 className="text-sm font-bold text-pink-900 dark:text-pink-100 uppercase tracking-wide">
                  ✅ OBJETIVO DESTA CONSULTA:
                </h3>
              </div>
              {editable && (
                <button
                  onClick={() => setAddingToField('resumoExecutivo.objetivoConsulta')}
                  className="p-1 text-pink-700 dark:text-pink-400 hover:bg-pink-200 dark:hover:bg-pink-800 rounded"
                  title="Adicionar objetivo"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Form para adicionar novo objetivo */}
            {addingToField === 'resumoExecutivo.objetivoConsulta' && (
              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={newItemValue}
                  onChange={(e) => setNewItemValue(e.target.value)}
                  placeholder="Novo objetivo"
                  className="flex-1 px-3 py-1.5 text-sm border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddItem('resumoExecutivo.objetivoConsulta');
                    if (e.key === 'Escape') setAddingToField(null);
                  }}
                  autoFocus
                />
                <button
                  onClick={() => handleAddItem('resumoExecutivo.objetivoConsulta')}
                  className="px-3 py-1.5 bg-pink-600 text-white text-sm rounded-lg hover:bg-pink-700"
                >
                  Adicionar
                </button>
              </div>
            )}

            <div className="space-y-2">
              {resumo.objetivoConsulta.map((objetivo, index) => (
                <div key={index} className="group flex items-start gap-2 text-sm text-gray-700 dark:text-gray-300">
                  <span className="font-bold text-pink-600 dark:text-pink-400 flex-shrink-0">
                    {objetivo.match(/^[①②③④⑤⑥⑦⑧⑨⑩]/)?.[0] || '•'}
                  </span>
                  {editable ? (
                    <div className="flex-1 flex items-center gap-2">
                      <EditableField
                        value={objetivo.replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, '')}
                        fieldPath={`resumoExecutivo.objetivoConsulta.${index}`}
                        fieldType="text"
                        onSave={(newValue) => onArrayItemChange?.('resumoExecutivo.objetivoConsulta', index, newValue) || Promise.resolve()}
                        className="flex-1"
                        showLabel={false}
                      />
                      <button
                        onClick={() => onArrayItemRemove?.('resumoExecutivo.objetivoConsulta', index)}
                        className="text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <span className="flex-1">{objetivo.replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/, '')}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Erros e Objeções Fatais */}
        <div className="bg-red-50 dark:bg-red-950 p-5 rounded-lg border-2 border-red-300 dark:border-red-800">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-red-700 dark:text-red-400" />
              <h3 className="text-sm font-bold text-red-900 dark:text-red-100 uppercase tracking-wide">
                ⚠️ ERROS E OBJEÇÕES PROVÁVEIS:
              </h3>
            </div>
            {editable && (
              <button
                onClick={() => setAddingToField('resumoExecutivo.errosObjecoes')}
                className="p-1 text-red-700 dark:text-red-400 hover:bg-red-200 dark:hover:bg-red-800 rounded"
                title="Adicionar erro/objeção"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Form para adicionar novo erro/objeção */}
          {addingToField === 'resumoExecutivo.errosObjecoes' && (
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={newItemValue}
                onChange={(e) => setNewItemValue(e.target.value)}
                placeholder="Novo erro ou objeção"
                className="flex-1 px-3 py-1.5 text-sm border rounded-lg dark:bg-gray-700 dark:border-gray-600"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddItem('resumoExecutivo.errosObjecoes');
                  if (e.key === 'Escape') setAddingToField(null);
                }}
                autoFocus
              />
              <button
                onClick={() => handleAddItem('resumoExecutivo.errosObjecoes')}
                className="px-3 py-1.5 bg-red-600 text-white text-sm rounded-lg hover:bg-red-700"
              >
                Adicionar
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {resumo.errosObjecoes.map((erro, index) => (
              <div
                key={index}
                className="group flex items-start gap-2 p-3 bg-white dark:bg-gray-800 rounded-lg border border-red-200 dark:border-red-800"
              >
                <span className="text-red-600 dark:text-red-400 font-bold flex-shrink-0">
                  {erro.match(/^❌/)?.[0] || '❌'}
                </span>
                {editable ? (
                  <div className="flex-1 flex items-center gap-2">
                    <EditableField
                      value={erro.replace(/^❌\s*/, '')}
                      fieldPath={`resumoExecutivo.errosObjecoes.${index}`}
                      fieldType="text"
                      onSave={(newValue) => onArrayItemChange?.('resumoExecutivo.errosObjecoes', index, `❌ ${newValue}`) || Promise.resolve()}
                      className="flex-1 text-sm"
                      showLabel={false}
                    />
                    <button
                      onClick={() => onArrayItemRemove?.('resumoExecutivo.errosObjecoes', index)}
                      className="text-red-500 hover:text-red-700 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <span className="text-sm text-gray-700 dark:text-gray-300 flex-1">
                    {erro.replace(/^❌\s*/, '')}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
