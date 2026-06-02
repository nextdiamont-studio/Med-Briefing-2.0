/**
 * RecordingRecoveryBanner.tsx
 *
 * Banner exibido na tela de Gravações quando há sessões de gravação
 * interrompidas (ex.: o PWA foi recarregado/descartado pelo sistema durante
 * uma gravação). Lista cada sessão recuperável e permite recuperar (finalizar
 * o áudio salvo até o último flush) ou descartar.
 *
 * A detecção combina IndexedDB (chunks locais) + Supabase Storage (chunks que
 * subiram via upload streaming), então funciona mesmo após um "reflash".
 */

import { useState } from 'react';
import { AlertTriangle, RotateCcw, Trash2, Loader2, ShieldCheck } from 'lucide-react';
import { useRecordingRecovery } from '../hooks/useRecordingRecovery';

interface RecordingRecoveryBannerProps {
  userId: string | undefined;
  /** Chamado após uma recuperação bem-sucedida (para recarregar a lista). */
  onRecovered?: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function RecordingRecoveryBanner({ userId, onRecovered }: RecordingRecoveryBannerProps) {
  const { recoverable, isLoading, recover, discard } = useRecordingRecovery(userId);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);

  if (isLoading && recoverable.length === 0) return null;
  if (recoverable.length === 0) return null;

  const handleRecover = async (sessionId: string, patientName?: string) => {
    setBusyId(sessionId);
    setErrorById((prev) => ({ ...prev, [sessionId]: '' }));
    try {
      const result = await recover(sessionId, patientName ?? '');
      if (result.ok) {
        onRecovered?.();
      } else {
        setErrorById((prev) => ({
          ...prev,
          [sessionId]: `Não foi possível recuperar automaticamente (${result.error}). Tente novamente.`,
        }));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDiscard = async (sessionId: string) => {
    setBusyId(sessionId);
    try {
      await discard(sessionId);
      setConfirmDiscardId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
          <AlertTriangle className="w-5 h-5 text-amber-600" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-amber-900">
            {recoverable.length === 1
              ? 'Gravação interrompida encontrada'
              : `${recoverable.length} gravações interrompidas encontradas`}
          </h3>
          <p className="text-sm text-amber-800 mt-0.5 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" />
            Seu áudio foi salvo automaticamente. Recupere para finalizar.
          </p>

          <div className="mt-4 space-y-3">
            {recoverable.map((session) => {
              const busy = busyId === session.sessionId;
              const label = session.patientName?.trim() || 'Gravação sem nome';
              const sessionError = errorById[session.sessionId];
              const isConfirming = confirmDiscardId === session.sessionId;

              return (
                <div
                  key={session.sessionId}
                  className="bg-white border border-amber-200 rounded-xl p-3 sm:p-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#414749] truncate">{label}</p>
                      <p className="text-xs text-[#6B7A7D] mt-0.5">
                        Início: {new Date(session.startedAt).toLocaleString('pt-BR')} •{' '}
                        ~{formatDuration(session.estimatedDuration)} • {session.remoteChunkCount} na nuvem
                        {session.localChunkCount > 0 && ` • ${session.localChunkCount} local`}
                      </p>
                    </div>

                    {!isConfirming ? (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleRecover(session.sessionId, session.patientName)}
                          disabled={busy}
                          className="flex items-center justify-center gap-2 px-3 py-2 bg-[#22C55E] hover:bg-[#16A34A] text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                          {busy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RotateCcw className="w-4 h-4" />
                          )}
                          {busy ? 'Recuperando...' : 'Recuperar'}
                        </button>
                        <button
                          onClick={() => setConfirmDiscardId(session.sessionId)}
                          disabled={busy}
                          className="flex items-center justify-center gap-2 px-3 py-2 text-[#6B7A7D] hover:text-red-600 bg-white border border-[#DCFCE7] hover:bg-red-50 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                          title="Descartar gravação"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleDiscard(session.sessionId)}
                          disabled={busy}
                          className="flex items-center justify-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                          Descartar mesmo
                        </button>
                        <button
                          onClick={() => setConfirmDiscardId(null)}
                          disabled={busy}
                          className="px-3 py-2 text-[#414749] bg-white border border-[#DCFCE7] hover:bg-[#F0FDF4] rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>

                  {sessionError && (
                    <p className="text-xs text-red-600 mt-2">{sessionError}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
