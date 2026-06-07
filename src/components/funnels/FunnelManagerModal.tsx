// ============================================================================
// FunnelManagerModal — CRUD de Funis de Origem.
// ============================================================================
// Permite criar, renomear, recolorir, ativar/desativar e excluir funis.
// Usa useFunnels (React Query) — mudanças refletem em selects/badges na hora.
// ============================================================================

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { X, Plus, Check, Trash2, EyeOff, Eye, Loader2, Pencil } from 'lucide-react'
import { useFunnels } from '../../hooks/useFunnels'
import { FUNNEL_COLORS, type Funnel } from '../../lib/funnels-service'

interface FunnelManagerModalProps {
  isOpen: boolean
  onClose: () => void
}

const inputBase =
  'w-full px-3.5 py-2.5 rounded-[14px] border-[1.5px] border-[#DCFCE7] bg-white text-[14px] text-[#414749] placeholder:text-[#6B7A7D] outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]'

export function FunnelManagerModal({ isOpen, onClose }: FunnelManagerModalProps) {
  const { funnels, isLoading, create, update, deactivate, remove } = useFunnels()

  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState<string>(FUNNEL_COLORS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  if (!isOpen) return null

  const handleCreate = async () => {
    if (!newName.trim()) {
      setError('Dê um nome ao funil.')
      return
    }
    try {
      setBusy(true)
      setError('')
      await create(newName, newColor)
      setNewName('')
    } catch (err: any) {
      setError(err.message || 'Erro ao criar funil.')
    } finally {
      setBusy(false)
    }
  }

  const handleRename = async (f: Funnel) => {
    if (!editName.trim()) {
      setEditingId(null)
      return
    }
    try {
      setBusy(true)
      setError('')
      await update(f.id, { name: editName })
      setEditingId(null)
    } catch (err: any) {
      setError(err.message || 'Erro ao renomear.')
    } finally {
      setBusy(false)
    }
  }

  const handleColor = async (f: Funnel, color: string) => {
    try {
      setBusy(true)
      await update(f.id, { color })
    } catch (err: any) {
      setError(err.message || 'Erro ao mudar cor.')
    } finally {
      setBusy(false)
    }
  }

  const handleToggleActive = async (f: Funnel) => {
    try {
      setBusy(true)
      setError('')
      if (f.isActive) await deactivate(f.id)
      else await update(f.id, { isActive: true })
    } catch (err: any) {
      setError(err.message || 'Erro ao alterar status.')
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async (id: string) => {
    try {
      setBusy(true)
      setError('')
      await remove(id)
      setConfirmDelete(null)
    } catch (err: any) {
      setError(err.message || 'Erro ao excluir.')
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#414749]/45 backdrop-blur-sm">
      <div className="bg-white rounded-[24px] shadow-xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#F0FDF4] flex-shrink-0">
          <div>
            <h2 className="text-[18px] font-bold text-[#414749]">Funis de origem</h2>
            <p className="text-[12.5px] text-[#6B7A7D] mt-0.5">
              Defina de onde seus clientes vêm (Instagram, Indicação, Anúncios...)
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[14px] transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="p-3 bg-[#FEE2E2] border-l-[3px] border-[#EF4444] rounded-[14px]">
              <p className="text-[13px] text-[#DC2626]">{error}</p>
            </div>
          )}

          {/* Criar novo */}
          <div className="bg-[#F0FDF4] rounded-[14px] p-3.5 border border-[#DCFCE7]">
            <label className="block text-[11.5px] font-mono uppercase tracking-wider text-[#6B7A7D] mb-2">
              Novo funil
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                placeholder="Ex: Instagram, Indicação, Google Ads..."
                className={inputBase}
              />
              <button
                onClick={handleCreate}
                disabled={busy}
                className="inline-flex items-center gap-1 px-3.5 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[13px] flex-shrink-0 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
                Criar
              </button>
            </div>
            <div className="flex items-center gap-1.5 mt-2.5">
              {FUNNEL_COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setNewColor(c)}
                  className="w-6 h-6 rounded-full transition-transform hover:scale-110"
                  style={{
                    background: c,
                    outline: newColor === c ? `2px solid ${c}` : 'none',
                    outlineOffset: '2px',
                  }}
                  aria-label={`Cor ${c}`}
                />
              ))}
            </div>
          </div>

          {/* Lista */}
          {isLoading ? (
            <div className="flex items-center justify-center py-8 text-[#6B7A7D]">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando...
            </div>
          ) : funnels.length === 0 ? (
            <p className="text-center text-[13px] text-[#6B7A7D] py-6">
              Nenhum funil cadastrado ainda. Crie o primeiro acima.
            </p>
          ) : (
            <div className="space-y-2">
              {funnels.map((f) => (
                <div
                  key={f.id}
                  className={`flex items-center gap-3 p-3 rounded-[14px] border ${
                    f.isActive ? 'border-[#DCFCE7] bg-white' : 'border-[#E5E7EB] bg-[#F9FAFB] opacity-70'
                  }`}
                >
                  {/* Swatch da cor atual */}
                  <span
                    className="w-4 h-4 rounded-full flex-shrink-0"
                    style={{ background: f.color || '#64748B' }}
                  />

                  {/* Nome (editável) */}
                  {editingId === f.id ? (
                    <input
                      type="text"
                      value={editName}
                      autoFocus
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleRename(f)
                        if (e.key === 'Escape') setEditingId(null)
                      }}
                      onBlur={() => handleRename(f)}
                      className="flex-1 px-2 py-1 rounded-[10px] border border-[#22C55E] text-[13.5px] outline-none"
                    />
                  ) : (
                    <span className="flex-1 text-[13.5px] font-semibold text-[#414749] truncate">
                      {f.name}
                    </span>
                  )}

                  {/* Paleta rápida de cores */}
                  <div className="hidden sm:flex items-center gap-1">
                    {FUNNEL_COLORS.slice(0, 5).map((c) => (
                      <button
                        key={c}
                        onClick={() => handleColor(f, c)}
                        className="w-4 h-4 rounded-full hover:scale-110 transition-transform"
                        style={{
                          background: c,
                          outline: f.color === c ? `1.5px solid ${c}` : 'none',
                          outlineOffset: '1.5px',
                        }}
                        aria-label={`Mudar para ${c}`}
                      />
                    ))}
                  </div>

                  {/* Ações */}
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      onClick={() => {
                        setEditingId(f.id)
                        setEditName(f.name)
                      }}
                      className="p-1.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[10px] transition-colors"
                      title="Renomear"
                    >
                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      onClick={() => handleToggleActive(f)}
                      className="p-1.5 text-[#6B7A7D] hover:text-[#414749] hover:bg-[#F0FDF4] rounded-[10px] transition-colors"
                      title={f.isActive ? 'Desativar' : 'Reativar'}
                    >
                      {f.isActive ? (
                        <EyeOff className="w-3.5 h-3.5" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                      )}
                    </button>
                    {confirmDelete === f.id ? (
                      <button
                        onClick={() => handleDelete(f.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 bg-[#EF4444] text-white rounded-[10px] text-[11px] font-semibold hover:bg-[#DC2626] transition-colors"
                        title="Confirmar exclusão"
                      >
                        <Check className="w-3 h-3" /> Excluir
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setConfirmDelete(f.id)
                          setTimeout(() => setConfirmDelete((id) => (id === f.id ? null : id)), 3000)
                        }}
                        className="p-1.5 text-[#DC2626] hover:bg-[#FEE2E2] rounded-[10px] transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-[#6B7A7D] leading-relaxed">
            <strong>Desativar</strong> esconde o funil de novos cadastros mas preserva os
            clientes já marcados. <strong>Excluir</strong> remove o funil — os clientes ficam
            sem origem.
          </p>
        </div>

        <div className="flex items-center justify-end p-5 border-t border-[#F0FDF4] bg-[#F0FDF4] flex-shrink-0">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-[14px] transition-colors font-semibold text-[13.5px]"
          >
            Concluído
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
