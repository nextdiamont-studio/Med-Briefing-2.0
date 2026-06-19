/**
 * recording-consolidation.ts
 *
 * Consolida uma gravação (ou trecho) de forma ROBUSTA, sempre ATUALIZANDO a
 * linha já existente (criada no início pela Fase 1) — nunca cria duplicata.
 *
 * Estratégia:
 *   1. Servidor (preferencial): finalize-recording concatena os chunks do bucket
 *      e faz UPDATE idempotente por session_id.
 *   2. Fallback LOCAL: se o servidor não achou chunks (ex.: upload interrompido,
 *      gravação curta — o áudio ficou só no IndexedDB), concatena o IndexedDB,
 *      faz upload do arquivo inteiro e ATUALIZA a própria linha (sem INSERT).
 *
 * Isso corrige a perda silenciosa do trecho 1 ao "Retomar": antes, o finalize
 * server-side falhava com 404 e o áudio local era descartado.
 */

import { supabase } from './supabase';
import { audioChunkStorage } from './audio-chunk-storage';
import { uploadRecording } from './storage-service';
import { finalizeRecording } from './finalize-recording-service';

export interface ConsolidateResult {
  ok: boolean;
  via?: 'server' | 'local';
  error?: string;
}

export async function consolidateRecording(params: {
  recordingId: string;
  userId: string;
  sessionId: string;
  name: string;
  durationSeconds?: number | null;
}): Promise<ConsolidateResult> {
  // 1. Tentativa server-side (idempotente — atualiza a própria linha).
  const server = await finalizeRecording({
    sessionId: params.sessionId,
    patientName: params.name,
    duration: params.durationSeconds ?? undefined,
  });
  if (server.success) {
    return { ok: true, via: 'server' };
  }
  console.warn('[consolidate] servidor não consolidou, tentando fallback local:', server.error);

  // 2. Fallback local: o áudio pode estar só no IndexedDB deste dispositivo.
  try {
    await audioChunkStorage.init();
    const blob = await audioChunkStorage.concatenateSessionBlobs(params.sessionId);
    if (!blob || blob.size === 0) {
      return { ok: false, error: server.error || 'no_audio' };
    }

    const { audioUrl, filePath, fileSize } = await uploadRecording(params.userId, params.name, blob);

    // ATUALIZA a linha existente (não cria outra) → sem duplicata.
    const { error } = await supabase
      .from('recordings')
      .update({
        audio_url: audioUrl,
        audio_file_path: filePath,
        file_size_bytes: fileSize,
        status: 'saved',
      } as never)
      .eq('id', params.recordingId);
    if (error) {
      return { ok: false, error: error.message };
    }

    // Limpa os chunks locais já consolidados.
    await audioChunkStorage.markSessionProcessed(params.sessionId).catch(() => {});
    await audioChunkStorage.clearSession(params.sessionId).catch(() => {});

    return { ok: true, via: 'local' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'local_fallback_failed' };
  }
}
