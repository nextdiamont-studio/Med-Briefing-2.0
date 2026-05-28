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

  useEffect(() => { setEditValue(value); }, [value]);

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
    if (editValue === value) { setIsEditing(false); return; }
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

  const formatDisplayValue = (val: string) => {
    if (!val) return <span className="text-[#6B7A7D] italic">{placeholder}</span>;
    if (fieldType === 'currency') {
      const numVal = parseFloat(val.replace(/[^\d.,]/g, '').replace(',', '.'));
      if (!isNaN(numVal)) {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(numVal);
      }
    }
    if (fieldType === 'select' && selectOptions.length > 0) {
      const option = selectOptions.find(opt => opt.value === val);
      return option?.label || val;
    }
    return val;
  };

  const renderInput = () => {
    const baseInputClass = `w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12] ${inputClassName}`;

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
        type="text"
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

  if (isEditing) {
    return (
      <div className={`${className} ${inline ? 'inline-flex items-center gap-2' : ''}`}>
        {showLabel && label && (
          <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
            {label}
          </label>
        )}
        <div className={`flex ${fieldType === 'textarea' ? 'flex-col' : 'items-center'} gap-2`}>
          <div className="flex-1">{renderInput()}</div>
          <div className={`flex gap-1.5 ${fieldType === 'textarea' ? 'justify-end' : ''}`}>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="p-2 bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-white rounded-[14px] transition-colors"
              title="Salvar (Enter)"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            </button>
            <button
              onClick={handleCancel}
              disabled={isSaving}
              className="p-2 bg-white border border-[#DCFCE7] hover:bg-[#F0FDF4] disabled:opacity-50 text-[#6B7A7D] rounded-[14px] transition-colors"
              title="Cancelar (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {error && <p className="text-[#EF4444] text-[12px] mt-1">{error}</p>}
        {maxLength && (
          <p className="text-[#6B7A7D] text-[11px] font-mono mt-1 text-right">
            {editValue.length}/{maxLength}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={`group ${className} ${inline ? 'inline-flex items-center gap-2' : ''}`}>
      {showLabel && label && (
        <label className="block text-[13.5px] font-medium text-[#414749] mb-1.5">
          {label}
        </label>
      )}
      <div
        className={`flex items-start gap-2 cursor-pointer rounded-[14px] transition-colors ${
          disabled ? 'cursor-not-allowed opacity-60' : 'hover:bg-[#F0FDF4]'
        } ${displayClassName}`}
        onClick={handleStartEdit}
      >
        <span className="flex-1 break-words text-[14px] text-[#414749]">{formatDisplayValue(value)}</span>
        {!disabled && (
          <button
            className="p-1 text-[#6B7A7D] hover:text-[#22C55E] opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
            title="Editar"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
