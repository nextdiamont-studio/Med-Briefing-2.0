/**
 * finalize-recording-service.ts
 *
 * Cliente para a edge function `finalize-recording`.
 * Consolida chunks de uma sessão em um único arquivo .ogg (Opus) no Storage
 * e cria o registro na tabela `recordings`.
 */

import { supabase } from './supabase';

export interface FinalizeResult {
  success: true;
  recordingId: string;
  audioPath: string;
  audioUrl: string;
  sizeBytes: number;
  chunksProcessed: number;
}

export interface FinalizeError {
  success: false;
  error: string;
  detail?: string;
}

export async function finalizeRecording(params: {
  sessionId: string;
  patientName?: string;
  duration?: number;
}): Promise<FinalizeResult | FinalizeError> {
  try {
    // Usa fetch direto em vez de supabase.functions.invoke para conseguir ler
    // o body de erros não-2xx (que o SDK do Supabase esconde).
    const session = (await supabase.auth.getSession()).data.session;
    if (!session?.access_token) {
      return { success: false, error: 'no_session' };
    }
    const url = `${(supabase as any).supabaseUrl}/functions/v1/finalize-recording`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId: params.sessionId,
        patientName: params.patientName,
        duration: params.duration,
      }),
    });

    let body: any = null;
    try { body = await resp.json(); } catch { /* body não-JSON */ }

    if (!resp.ok) {
      return {
        success: false,
        error: body?.error ?? `http_${resp.status}`,
        detail: body?.detail ?? `${resp.status} ${resp.statusText}`,
      };
    }
    if (!body?.success) {
      return {
        success: false,
        error: body?.error ?? 'unknown_error',
        detail: body?.detail,
      };
    }
    return body as FinalizeResult;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { success: false, error: 'invoke_failed', detail: msg };
  }
}
