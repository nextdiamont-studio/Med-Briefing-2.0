import { useState, useRef, useEffect } from 'react';
import { Pencil, Check, X, Loader2 } from 'lucide-react';

export type EditableFieldType = 'text' | 'textarea' | 'number' | 'currency' | 'select';

export interface SelectOption {
  value: string;
  label: string;
}

export interface EditableFieldProps {
  value: string;
  fieldPath: string;
  fieldType?: EditableFieldType;
  onSave: (newValue: string, fieldPath: string) => Promise<void>;
  label?: string;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
  selectOptions?: SelectOption[];
  className?: string;
  displayClassName?: string;
  inputClassName?: string;
  showLabel?: boolean;
  inline?: boolean;
}

export function EditableField({
  value,
  fieldPath,
  fieldType = 'text',
  onSave,
  label,
  placeholder = 'Digite aqui...',
  maxLength,
  disabled = false,
  selectOptions = [],
  className = '',
  displayClassName = '',
  inputClassName = '',
  showLabel = true,
  inline = false,
}: EditableFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(null);

  // Atualizar valor quando prop mudar
  useEffect(() => {
    setEditValue(value);
  }, [value]);

  // Focar no input quando entrar em modo edição
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      if (inputRef.current instanceof HTMLInputElement || inputRef.current instanceof HTMLTextAreaElement) {
        inputRef.current.select();
      }
    }
  }, [isEditing]);

  const handleStartEdit = () => {
    if (disabled) return;
    setIsEditing(true);
    setEditValue(value);
    setError(null);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditValue(value);
    setError(null);
  };

  const handleSave = async () => {
    if (editValue === value) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      await onSave(editValue, fieldPath);
      setIsEditing(false);
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar');
    } finally {
      setIsSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && fieldType !== 'textarea') {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  };

  // Formatar valor para exibição
  const formatDisplayValue = (val: string) => {
    if (!val) return <span className="text-gray-400 italic">{placeholder}</span>;

    if (fieldType === 'currency') {
      const numVal = parseFloat(val.replace(/[^\d.,]/g, '').replace(',', '.'));
      if (!isNaN(numVal)) {
        return new Intl.NumberFormat('pt-BR', {
          style: 'currency',
          currency: 'BRL',
        }).format(numVal);
      }
    }

    if (fieldType === 'select' && selectOptions.length > 0) {
      const option = selectOptions.find(opt => opt.value === val);
      return option?.label || val;
    }

    return val;
  };

  // Renderizar input baseado no tipo
  const renderInput = () => {
    const baseInputClass = `w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all dark:bg-gray-700 dark:border-gray-600 dark:text-white ${inputClassName}`;

    if (fieldType === 'textarea') {
      return (
        <textarea
          ref={inputRef as React.RefObject<HTMLTextAreaElement>}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={isSaving}
          rows={4}
          className={`${baseInputClass} resize-y min-h-[100px]`}
        />
      );
    }

    if (fieldType === 'select') {
      return (
        <select
          ref={inputRef as React.RefObject<HTMLSelectElement>}
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={isSaving}
          className={baseInputClass}
        >
          {selectOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      );
    }

    return (
      <input
        ref={inputRef as React.RefObject<HTMLInputElement>}
        type={fieldType === 'number' || fieldType === 'currency' ? 'text' : 'text'}
        value={editValue}
        onChange={(e) => setEditValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={isSaving}
        className={baseInputClass}
      />
    );
  };

  // Modo de edição
  if (isEditing) {
    return (
      <div className={`${className} ${inline ? 'inline-flex items-center gap-2' : ''}`}>
        {showLabel && label && (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            {label}
          </label>
        )}
        <div className={`flex ${fieldType === 'textarea' ? 'flex-col' : 'items-center'} gap-2`}>
          <div className="flex-1">
            {renderInput()}
          </div>
          <div className={`flex gap-1 ${fieldType === 'textarea' ? 'justify-end' : ''}`}>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="p-2 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white rounded-lg transition-colors"
              title="Salvar (Enter)"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={handleCancel}
              disabled={isSaving}
              className="p-2 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-400 text-white rounded-lg transition-colors"
              title="Cancelar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {error && (
          <p className="text-red-500 text-sm mt-1">{error}</p>
        )}
        {maxLength && (
          <p className="text-gray-400 text-xs mt-1 text-right">
            {editValue.length}/{maxLength}
          </p>
        )}
      </div>
    );
  }

  // Modo de visualização
  return (
    <div className={`group ${className} ${inline ? 'inline-flex items-center gap-2' : ''}`}>
      {showLabel && label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          {label}
        </label>
      )}
      <div
        className={`flex items-start gap-2 cursor-pointer rounded-lg transition-colors ${
          disabled ? 'cursor-not-allowed opacity-60' : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
        } ${displayClassName}`}
        onClick={handleStartEdit}
      >
        <span className="flex-1 break-words">{formatDisplayValue(value)}</span>
        {!disabled && (
          <button
            className="p-1 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            title="Editar"
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
