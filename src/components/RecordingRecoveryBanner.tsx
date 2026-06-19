/**
 * RecordingRecoveryBanner.tsx
 *
 * Banner exibido na tela de Gravações quando há sessões de gravação
 * interrompidas (ex.: o PWA foi recarregado/descartado pelo sistema durante
 * uma gravação). Lista cada sessão recuperável e permite RETOMAR a consulta
 * (consolida o áudio salvo até o último flush e reabre o gravador para continuar
 * como novo trecho vinculado).
 *
 * Por decisão de produto, este banner expõe APENAS a ação "Retomar". As ações
 * "Recuperar" (só finalizar) e "Descartar" foram desativadas — o código de
 * suporte a elas continua no hook useRecordingRecovery (standby), caso precise
 * reativar no futuro.
 *
 * A detecção combina IndexedDB (chunks locais) + Supabase Storage (chunks que
 * subiram via upload streaming), então funciona mesmo após um "reflash".
 */

import { useState } from 'react';
import { AlertTriangle, Loader2, ShieldCheck, Mic } from 'lucide-react';
import { useRecordingRecovery } from '../hooks/useRecordingRecovery';

interface RecordingRecoveryBannerProps {
  userId: string | undefined;
  /** Chamado após uma recuperação bem-sucedida (para recarregar a lista). */
  onRecovered?: () => void;
  /** Chamado para RETOMAR: a sessão é finalizada e o caller abre o gravador
   *  para continuar a consulta como novo trecho vinculado a `recordingId`. */
  onResume?: (recordingId: string, patientName: string) => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function RecordingRecoveryBanner({ userId, onResume }: RecordingRecoveryBannerProps) {
  const { recoverable, isLoading, recover } = useRecordingRecovery(userId);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  if (isLoading && recoverable.length === 0) return null;
  if (recoverable.length === 0) return null;

  const handleResume = async (sessionId: string, patientName?: string) => {
    if (!onResume) return;
    setBusyId(sessionId);
    setErrorById((prev) => ({ ...prev, [sessionId]: '' }));
    try {
      // Consolida o que já foi gravado (vira gravação 'saved') e usa como principal.
      const result = await recover(sessionId, patientName ?? '');
      if (result.ok && result.recordingId) {
        onResume(result.recordingId, patientName ?? '');
      } else {
        setErrorById((prev) => ({
          ...prev,
          [sessionId]: `Não foi possível preparar a retomada (${result.error ?? 'sem id'}).`,
        }));
      }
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
            Seu áudio foi salvo automaticamente. Retome para continuar a consulta.
          </p>

          <div className="mt-4 space-y-3">
            {recoverable.map((session) => {
              const busy = busyId === session.sessionId;
              const label = session.patientName?.trim() || 'Gravação sem nome';
              const sessionError = errorById[session.sessionId];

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

                    {onResume && (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => handleResume(session.sessionId, session.patientName)}
                          disabled={busy}
                          className="flex items-center justify-center gap-2 px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                          title="Continuar gravando esta consulta"
                        >
                          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                          {busy ? 'Preparando...' : 'Retomar'}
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
