/**
 * useRecordingRecovery.ts
 *
 * Hook que detecta sessões de gravação interrompidas (crash, fechamento de aba, etc).
 * Combina dados locais (IndexedDB) com chunks no Supabase Storage para oferecer
 * recuperação a qualquer tempo (sem janela de expiração).
 *
 * Sem modal — caller decide como apresentar (ex: lista na RecordingsPage).
 */

import { useCallback, useEffect, useState } from 'react';
import {
  audioChunkStorage,
  type RecordingSession,
} from '../lib/audio-chunk-storage';
import { listSessionChunks, removeSessionChunks } from '../lib/storage-service';
import { finalizeRecording } from '../lib/finalize-recording-service';

export interface RecoverableSession extends RecordingSession {
  /** Chunks já enviados para o Supabase Storage. */
  remoteChunkCount: number;
  /** Chunks armazenados localmente no IndexedDB. */
  localChunkCount: number;
  /** Duração estimada em segundos (do metadata da sessão). */
  estimatedDuration: number;
}

export interface UseRecordingRecoveryReturn {
  recoverable: RecoverableSession[];
  isLoading: boolean;
  refresh: () => Promise<void>;
  /** Finaliza a sessão interrompida — chama edge function finalize-recording. */
  recover: (sessionId: string, patientName: string) => Promise<{ ok: boolean; error?: string }>;
  /** Descarta a sessão (local + remoto). Operação irreversível. */
  discard: (sessionId: string) => Promise<void>;
}

export function useRecordingRecovery(userId: string | undefined): UseRecordingRecoveryReturn {
  const [recoverable, setRecoverable] = useState<RecoverableSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) {
      setRecoverable([]);
      return;
    }
    setIsLoading(true);
    try {
      await audioChunkStorage.init();
      const localSessions = await audioChunkStorage.getRecordingSessions();

      const enriched = await Promise.all(
        localSessions.map(async (s) => {
          const [localChunks, remoteChunks] = await Promise.all([
            audioChunkStorage.getSessionChunks(s.sessionId).catch(() => []),
            listSessionChunks(userId, s.sessionId).catch(() => []),
          ]);
          return {
            ...s,
            localChunkCount: localChunks.length,
            remoteChunkCount: remoteChunks.length,
            estimatedDuration: s.totalDuration,
          } as RecoverableSession;
        })
      );

      // Filtra sessões sem chunks (lixo) — tem que ter ao menos local OU remoto
      const useful = enriched.filter(
        (s) => s.localChunkCount > 0 || s.remoteChunkCount > 0
      );
      setRecoverable(useful);
    } catch (err) {
      console.error('[useRecordingRecovery] refresh error:', err);
      setRecoverable([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const recover = useCallback(
    async (sessionId: string, patientName: string) => {
      if (!userId) return { ok: false, error: 'no_user' };
      const session = recoverable.find((s) => s.sessionId === sessionId);
      if (!session) return { ok: false, error: 'session_not_found' };

      // Se há chunks só no IndexedDB local (nunca subiu), não conseguimos finalizar
      // server-side. Caso raro porque o streaming sobe junto com o flush.
      if (session.remoteChunkCount === 0) {
        return { ok: false, error: 'no_remote_chunks' };
      }

      const result = await finalizeRecording({
        sessionId,
        patientName,
        duration: session.estimatedDuration,
      });

      if (!result.success) {
        return { ok: false, error: result.error };
      }

      // Marca sessão local como processada e limpa chunks locais
      await audioChunkStorage.markSessionProcessed(sessionId);
      await audioChunkStorage.clearSession(sessionId);
      await refresh();
      return { ok: true };
    },
    [userId, recoverable, refresh]
  );

  const discard = useCallback(
    async (sessionId: string) => {
      // Remove chunks locais
      await audioChunkStorage.clearSession(sessionId).catch((e) =>
        console.warn('[discard] clearSession local:', e)
      );
      // Remove chunks remotos
      if (userId) {
        await removeSessionChunks(userId, sessionId).catch((e) =>
          console.warn('[discard] removeSessionChunks remoto:', e)
        );
      }
      await refresh();
    },
    [userId, refresh]
  );

  return { recoverable, isLoading, refresh, recover, discard };
}
