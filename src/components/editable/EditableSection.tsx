import { useState } from 'react';
import { Pencil, X, Save, Loader2 } from 'lucide-react';
import { EditableField, EditableFieldType, SelectOption } from './EditableField';

export interface EditableFieldConfig {
  key: string;
  label: string;
  fieldPath: string;
  fieldType?: EditableFieldType;
  placeholder?: string;
  maxLength?: number;
  selectOptions?: SelectOption[];
  getValue: (data: any) => string;
}

export interface EditableSectionProps {
  title: string;
  icon?: React.ReactNode;
  data: any;
  fields: EditableFieldConfig[];
  onSave: (fieldPath: string, newValue: string) => Promise<void>;
  editable?: boolean;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
}

export function EditableSection({
  title,
  icon,
  data,
  fields,
  onSave,
  editable = true,
  className = '',
  headerClassName = '',
  contentClassName = '',
}: EditableSectionProps) {
  const [isEditMode, setIsEditMode] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleFieldChange = (fieldPath: string, newValue: string) => {
    setPendingChanges((prev) => ({ ...prev, [fieldPath]: newValue }));
  };

  const handleSaveField = async (newValue: string, fieldPath: string) => {
    await onSave(fieldPath, newValue);
  };

  const handleSaveAll = async () => {
    if (Object.keys(pendingChanges).length === 0) {
      setIsEditMode(false);
      return;
    }
    setIsSaving(true);
    setErrors({});

    const savePromises = Object.entries(pendingChanges).map(async ([fieldPath, newValue]) => {
      try {
        await onSave(fieldPath, newValue);
        return { fieldPath, success: true };
      } catch (err: any) {
        return { fieldPath, success: false, error: err.message };
      }
    });

    const results = await Promise.all(savePromises);
    const failedSaves = results.filter((r) => !r.success);
    if (failedSaves.length > 0) {
      const newErrors: Record<string, string> = {};
      failedSaves.forEach((f) => { newErrors[f.fieldPath] = f.error || 'Erro ao salvar'; });
      setErrors(newErrors);
    } else {
      setIsEditMode(false);
      setPendingChanges({});
    }
    setIsSaving(false);
  };

  const handleCancel = () => {
    setIsEditMode(false);
    setPendingChanges({});
    setErrors({});
  };

  const getCurrentValue = (field: EditableFieldConfig) => {
    if (pendingChanges[field.fieldPath] !== undefined) return pendingChanges[field.fieldPath];
    return field.getValue(data);
  };

  return (
    <div className={`bg-white rounded-[14px] shadow-sm overflow-hidden ${className}`}>
      <div className={`px-5 py-4 border-b border-[#F0F8FA] flex items-center justify-between ${headerClassName}`}>
        <div className="flex items-center gap-3">
          {icon && (
            <div className="w-9 h-9 bg-[#E0F7FB] rounded-[4px] flex items-center justify-center text-[#1AB4D7]">
              {icon}
            </div>
          )}
          <h3 className="text-[15px] font-semibold text-[#414749]">{title}</h3>
        </div>

        {editable && (
          <div className="flex items-center gap-2">
            {isEditMode ? (
              <>
                <button
                  onClick={handleSaveAll}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-50 text-white text-[12.5px] font-semibold rounded-[14px] transition-colors"
                >
                  {isSaving ? (
                    <><Loader2 className="w-3.5 h-3.5 animate-spin" />Salvando...</>
                  ) : (
                    <><Save className="w-3.5 h-3.5" />Salvar</>
                  )}
                </button>
                <button
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white border border-[#E0F7FB] hover:bg-[#F0F8FA] disabled:opacity-50 text-[#6B7A7D] text-[12.5px] font-medium rounded-[14px] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />Cancelar
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsEditMode(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-transparent border-[1.5px] border-[#1AB4D7] hover:bg-[#E0F7FB] text-[#1AB4D7] text-[12.5px] font-semibold rounded-[14px] transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />Editar
              </button>
            )}
          </div>
        )}
      </div>

      <div className={`p-5 ${contentClassName}`}>
        <div className="space-y-4">
          {fields.map((field) => (
            <div key={field.key}>
              {isEditMode ? (
                <div>
                  <EditableField
                    value={getCurrentValue(field)}
                    fieldPath={field.fieldPath}
                    fieldType={field.fieldType}
                    onSave={async (newValue) => { handleFieldChange(field.fieldPath, newValue); }}
                    label={field.label}
                    placeholder={field.placeholder}
                    maxLength={field.maxLength}
                    selectOptions={field.selectOptions}
                    showLabel={true}
                    className="mb-2"
                  />
                  {errors[field.fieldPath] && (
                    <p className="text-[#EF4444] text-[12px]">{errors[field.fieldPath]}</p>
                  )}
                </div>
              ) : (
                <EditableField
                  value={field.getValue(data)}
                  fieldPath={field.fieldPath}
                  fieldType={field.fieldType}
                  onSave={handleSaveField}
                  label={field.label}
                  placeholder={field.placeholder}
                  maxLength={field.maxLength}
                  selectOptions={field.selectOptions}
                  showLabel={true}
                  disabled={!editable}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {isEditMode && Object.keys(pendingChanges).length > 0 && (
        <div className="px-5 py-2.5 bg-[#FEF3C7] border-t border-[#F59E0B]/30">
          <p className="text-[12.5px] text-[#D97706] font-medium">
            {Object.keys(pendingChanges).length} alteração(ões) pendente(s)
          </p>
        </div>
      )}
    </div>
  );
}
