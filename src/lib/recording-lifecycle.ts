/**
 * recording-lifecycle.ts
 *
 * Lógica PURA do ciclo de vida das gravações (Fase 1 anti-churn + Retomar).
 * Extraída para ser testável isoladamente e reutilizada por RecordingsPage e
 * pelo pipeline de transcrição — sem acoplar com Supabase/React.
 */

/** Forma mínima de uma gravação para as decisões de ciclo de vida. */
export interface RecordingLike {
  id: string;
  status: string;
  audio_file_path?: string | null;
  session_id?: string | null;
  parent_recording_id?: string | null;
}

/**
 * Status em que a gravação ainda NÃO foi consolidada no banco (em andamento /
 * interrompida). Só nesses estados aparecem os botões "Retomar"/"Finalizar".
 */
export const RESUMABLE_STATUSES = ['recording', 'uploading', 'interrupted', 'finalizing'] as const;

/** True se a gravação está num estado retomável/finalizável (não consolidada). */
export function isResumable(status: string): boolean {
  return (RESUMABLE_STATUSES as readonly string[]).includes(status);
}

/** True se a gravação tem áudio próprio consolidado (path não-vazio). */
export function hasUsableAudio(rec: Pick<RecordingLike, 'audio_file_path'>): boolean {
  return !!(rec.audio_file_path && rec.audio_file_path.trim().length > 0);
}

/**
 * Mantém apenas as gravações PRINCIPAIS (sem parent). Os trechos retomados
 * (parent != null) não aparecem soltos na lista. Tolerante a registros antigos
 * sem a coluna (undefined → tratado como principal).
 */
export function pickPrincipals<T extends Pick<RecordingLike, 'parent_recording_id'>>(rows: T[]): T[] {
  return rows.filter((r) => !r.parent_recording_id);
}

/**
 * Dos segmentos (principal + retomados), retorna só os que têm áudio para
 * transcrever, preservando a ordem recebida.
 */
export function selectTranscribableSegments<T extends Pick<RecordingLike, 'audio_file_path'>>(
  segments: T[]
): T[] {
  return segments.filter(hasUsableAudio);
}

/** Une os textos dos trechos em uma transcrição só (na ordem). */
export function joinTranscriptionParts(parts: string[]): string {
  return parts.join('\n\n');
}

// ============================================================================
// DECISÃO DO "FINALIZAR" (anti-loop)
// ============================================================================

/** Primeira decisão do Finalizar, antes de qualquer chamada de rede. */
export type FinalizePlan = 'fix-status' | 'try-server' | 'no-session';

/**
 * - 'fix-status'  → já tem áudio próprio; só corrige o status preso para 'saved'.
 * - 'try-server'  → sem áudio próprio mas tem sessão; tenta consolidar no servidor.
 * - 'no-session'  → sem áudio e sem sessão; não há o que finalizar.
 */
export function planFinalize(recording: RecordingLike): FinalizePlan {
  if (hasUsableAudio(recording)) return 'fix-status';
  if (recording.session_id) return 'try-server';
  return 'no-session';
}

/** Decisão após a tentativa de finalize no servidor. */
export type PostFinalize = 'finalized' | 'promote-principal' | 'no-audio';

/**
 * - 'finalized'         → finalize do servidor deu certo.
 * - 'promote-principal' → finalize falhou (sem chunks), mas há TRECHOS retomados
 *                         com áudio → a consulta tem conteúdo; promove a principal.
 * - 'no-audio'          → não há áudio em lugar nenhum no servidor.
 */
export function resolveServerFinalize(params: {
  ok: boolean;
  principalId: string;
  segments: RecordingLike[];
}): PostFinalize {
  if (params.ok) return 'finalized';
  const hasChildAudio = params.segments.some(
    (s) => s.id !== params.principalId && hasUsableAudio(s)
  );
  return hasChildAudio ? 'promote-principal' : 'no-audio';
}
