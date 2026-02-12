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

  // Handler para quando um campo é alterado localmente
  const handleFieldChange = (fieldPath: string, newValue: string) => {
    setPendingChanges((prev) => ({
      ...prev,
      [fieldPath]: newValue,
    }));
  };

  // Salvar um campo individual
  const handleSaveField = async (newValue: string, fieldPath: string) => {
    await onSave(fieldPath, newValue);
  };

  // Salvar todas as alterações pendentes (modo batch)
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
      failedSaves.forEach((f) => {
        newErrors[f.fieldPath] = f.error || 'Erro ao salvar';
      });
      setErrors(newErrors);
    } else {
      setIsEditMode(false);
      setPendingChanges({});
    }

    setIsSaving(false);
  };

  // Cancelar modo de edição
  const handleCancel = () => {
    setIsEditMode(false);
    setPendingChanges({});
    setErrors({});
  };

  // Obter valor atual (pendente ou original)
  const getCurrentValue = (field: EditableFieldConfig) => {
    if (pendingChanges[field.fieldPath] !== undefined) {
      return pendingChanges[field.fieldPath];
    }
    return field.getValue(data);
  };

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden ${className}`}>
      {/* Header */}
      <div className={`px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between ${headerClassName}`}>
        <div className="flex items-center gap-3">
          {icon && (
            <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-lg flex items-center justify-center">
              {icon}
            </div>
          )}
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{title}</h3>
        </div>

        {editable && (
          <div className="flex items-center gap-2">
            {isEditMode ? (
              <>
                <button
                  onClick={handleSaveAll}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-3 py-1.5 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white text-sm rounded-lg transition-colors"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      Salvar Tudo
                    </>
                  )}
                </button>
                <button
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="flex items-center gap-2 px-3 py-1.5 bg-gray-500 hover:bg-gray-600 disabled:bg-gray-400 text-white text-sm rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                  Cancelar
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsEditMode(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg transition-colors"
              >
                <Pencil className="w-4 h-4" />
                Editar
              </button>
            )}
          </div>
        )}
      </div>

      {/* Content */}
      <div className={`p-6 ${contentClassName}`}>
        <div className="space-y-4">
          {fields.map((field) => (
            <div key={field.key}>
              {isEditMode ? (
                <div>
                  <EditableField
                    value={getCurrentValue(field)}
                    fieldPath={field.fieldPath}
                    fieldType={field.fieldType}
                    onSave={async (newValue) => {
                      handleFieldChange(field.fieldPath, newValue);
                    }}
                    label={field.label}
                    placeholder={field.placeholder}
                    maxLength={field.maxLength}
                    selectOptions={field.selectOptions}
                    showLabel={true}
                    className="mb-2"
                  />
                  {errors[field.fieldPath] && (
                    <p className="text-red-500 text-sm">{errors[field.fieldPath]}</p>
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

      {/* Pending Changes Indicator */}
      {isEditMode && Object.keys(pendingChanges).length > 0 && (
        <div className="px-6 py-3 bg-yellow-50 dark:bg-yellow-900/20 border-t border-yellow-200 dark:border-yellow-800">
          <p className="text-sm text-yellow-700 dark:text-yellow-400">
            {Object.keys(pendingChanges).length} alteração(ões) pendente(s)
          </p>
        </div>
      )}
    </div>
  );
}
