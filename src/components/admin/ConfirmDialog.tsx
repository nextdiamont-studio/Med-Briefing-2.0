import { AlertTriangle, X } from 'lucide-react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-[18px] shadow-2xl w-full max-w-[420px] overflow-hidden">
        <div className="flex items-start justify-between px-5 pt-5">
          <div className="flex items-start gap-3">
            <div
              className={
                danger
                  ? 'w-10 h-10 rounded-full bg-[#FEE2E2] flex items-center justify-center flex-shrink-0'
                  : 'w-10 h-10 rounded-full bg-[#DBEAFE] flex items-center justify-center flex-shrink-0'
              }
            >
              <AlertTriangle
                className={danger ? 'w-5 h-5 text-[#DC2626]' : 'w-5 h-5 text-[#1D4ED8]'}
                strokeWidth={2}
              />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-[15px] font-bold text-[#414749]">{title}</h3>
              <p className="text-[13.5px] text-[#6B7A7D] mt-1 leading-relaxed">{message}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-1 text-[#6B7A7D] hover:text-[#414749] rounded transition-colors flex-shrink-0"
            disabled={loading}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 pb-5 pt-5">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 rounded-[12px] text-[13.5px] font-medium text-[#414749] hover:bg-[#F0F8FA] transition-colors disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={
              danger
                ? 'px-4 py-2 rounded-[12px] text-[13.5px] font-semibold text-white bg-[#EF4444] hover:bg-[#DC2626] transition-colors disabled:opacity-60'
                : 'px-4 py-2 rounded-[12px] text-[13.5px] font-semibold text-white bg-[#1AB4D7] hover:bg-[#1399BB] transition-colors disabled:opacity-60'
            }
          >
            {loading ? 'Processando…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
