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
import { listSessionChunks, removeSessionChunks, uploadRecording } from '../lib/storage-service';
import { finalizeRecording } from '../lib/finalize-recording-service';
import { readActiveRecording, ACTIVE_RECORDING_KEY } from './useScalableRecorder';
import { supabase } from '../lib/supabase';

export interface RecoverableSession extends RecordingSession {
  /** Chunks já enviados para o Supabase Storage. */
  remoteChunkCount: number;
  /** Chunks armazenados localmente no IndexedDB. */
  localChunkCount: number;
  /** Duração estimada em segundos (do metadata da sessão). */
  estimatedDuration: number;
  /** Nome do paciente, quando disponível no marcador de gravação ativa. */
  patientName?: string;
}

export interface UseRecordingRecoveryReturn {
  recoverable: RecoverableSession[];
  isLoading: boolean;
  refresh: () => Promise<void>;
  /** Finaliza a sessão interrompida — chama edge function finalize-recording. */
  recover: (sessionId: string, patientName: string) => Promise<{ ok: boolean; error?: string; recordingId?: string }>;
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
      const activeMarker = readActiveRecording();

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
            patientName:
              activeMarker?.sessionId === s.sessionId
                ? activeMarker.patientName
                : undefined,
          } as RecoverableSession;
        })
      );

      // Filtra sessões sem chunks (lixo) — tem que ter ao menos local OU remoto
      const useful = enriched.filter(
        (s) => s.localChunkCount > 0 || s.remoteChunkCount > 0
      );
      setRecoverable(useful);

      // Limpa o marcador órfão: se ele aponta para uma sessão que já não é mais
      // recuperável (finalizada ou descartada), remove-o do localStorage.
      if (activeMarker && !useful.some((s) => s.sessionId === activeMarker.sessionId)) {
        try { localStorage.removeItem(ACTIVE_RECORDING_KEY); } catch { /* ignore */ }
      }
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

      // CAMINHO 1 (preferencial): há chunks no Storage → finaliza server-side
      // (concatena em .ogg Opus via edge function, sem baixar nada pro cliente).
      if (session.remoteChunkCount > 0) {
        const result = await finalizeRecording({
          sessionId,
          patientName,
          duration: session.estimatedDuration,
        });

        if (result.success) {
          await audioChunkStorage.markSessionProcessed(sessionId);
          await audioChunkStorage.clearSession(sessionId);
          await refresh();
          return { ok: true, recordingId: result.recordingId };
        }
        // Se o finalize remoto falhar mas existir cópia local, cai para o caminho 2.
        if (session.localChunkCount === 0) {
          const errMsg = 'error' in result ? result.error : 'finalize_failed';
          return { ok: false, error: errMsg };
        }
      }

      // CAMINHO 2 (fallback local): nada no Storage (ex.: estava offline) mas os
      // chunks existem no IndexedDB. Concatena localmente, sobe o arquivo inteiro
      // e cria o registro — garante que a gravação seja recuperada de qualquer jeito.
      if (session.localChunkCount > 0) {
        const blob = await audioChunkStorage.concatenateSessionBlobs(sessionId);
        if (!blob) return { ok: false, error: 'no_local_blob' };

        try {
          const name = patientName?.trim() || `Gravação recuperada ${new Date(session.startedAt).toLocaleString('pt-BR')}`;
          const { audioUrl, filePath, fileSize } = await uploadRecording(userId, name, blob);
          const { data: insertedRec, error: dbError } = await supabase
            .from('recordings')
            .insert({
              user_id: userId,
              name,
              audio_url: audioUrl,
              audio_file_path: filePath,
              duration_seconds: Math.round(session.estimatedDuration),
              file_size_bytes: fileSize,
              status: 'saved',
            })
            .select('id')
            .single();
          if (dbError) throw dbError;

          await audioChunkStorage.markSessionProcessed(sessionId);
          await audioChunkStorage.clearSession(sessionId);
          await refresh();
          return { ok: true, recordingId: (insertedRec as { id: string } | null)?.id };
        } catch (err) {
          return { ok: false, error: err instanceof Error ? err.message : 'local_recover_failed' };
        }
      }

      return { ok: false, error: 'no_chunks' };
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
