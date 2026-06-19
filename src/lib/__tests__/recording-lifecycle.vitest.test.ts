// ============================================================================
// Testes da lógica nova de ciclo de vida das gravações (Fase 1 + Retomar)
// ============================================================================
// Cobre: quais status são retomáveis/finalizáveis, filtro de principais na
// lista, seleção/junção de trechos na transcrição e a decisão do "Finalizar"
// (anti-loop) por caso.
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  RESUMABLE_STATUSES,
  isResumable,
  hasUsableAudio,
  pickPrincipals,
  selectTranscribableSegments,
  joinTranscriptionParts,
  planFinalize,
  resolveServerFinalize,
  type RecordingLike,
} from '../recording-lifecycle';

const rec = (over: Partial<RecordingLike> = {}): RecordingLike => ({
  id: 'r1',
  status: 'saved',
  audio_file_path: 'u/s/final.webm',
  session_id: 's1',
  parent_recording_id: null,
  ...over,
});

// ----------------------------------------------------------------------------
describe('isResumable', () => {
  it('é true só para estados NÃO consolidados', () => {
    for (const s of RESUMABLE_STATUSES) expect(isResumable(s)).toBe(true);
  });
  it('é false para gravações já consolidadas/finais', () => {
    for (const s of ['saved', 'completed', 'failed', 'processing']) {
      expect(isResumable(s)).toBe(false);
    }
  });
});

// ----------------------------------------------------------------------------
describe('hasUsableAudio', () => {
  it('true quando audio_file_path tem conteúdo', () => {
    expect(hasUsableAudio({ audio_file_path: 'u/s/final.webm' })).toBe(true);
  });
  it('false para vazio, espaços, null e undefined', () => {
    expect(hasUsableAudio({ audio_file_path: '' })).toBe(false);
    expect(hasUsableAudio({ audio_file_path: '   ' })).toBe(false);
    expect(hasUsableAudio({ audio_file_path: null })).toBe(false);
    expect(hasUsableAudio({ audio_file_path: undefined })).toBe(false);
  });
});

// ----------------------------------------------------------------------------
describe('pickPrincipals', () => {
  it('esconde trechos retomados (parent != null) e mantém principais', () => {
    const rows = [
      rec({ id: 'p1', parent_recording_id: null }),
      rec({ id: 'c1', parent_recording_id: 'p1' }),
      rec({ id: 'p2', parent_recording_id: null }),
    ];
    expect(pickPrincipals(rows).map((r) => r.id)).toEqual(['p1', 'p2']);
  });
  it('trata registros antigos sem a coluna como principais (undefined)', () => {
    const rows = [{ id: 'old', status: 'saved' } as RecordingLike];
    expect(pickPrincipals(rows).map((r) => r.id)).toEqual(['old']);
  });
});

// ----------------------------------------------------------------------------
describe('selectTranscribableSegments', () => {
  it('mantém só os trechos com áudio, na ordem', () => {
    const segs = [
      rec({ id: 'a', audio_file_path: 'a.webm' }),
      rec({ id: 'b', audio_file_path: '' }),
      rec({ id: 'c', audio_file_path: 'c.webm' }),
    ];
    expect(selectTranscribableSegments(segs).map((s) => s.id)).toEqual(['a', 'c']);
  });
});

describe('joinTranscriptionParts', () => {
  it('une os trechos com linha em branco entre eles', () => {
    expect(joinTranscriptionParts(['t1', 't2'])).toBe('t1\n\nt2');
  });
  it('um único trecho fica intacto', () => {
    expect(joinTranscriptionParts(['só isso'])).toBe('só isso');
  });
});

// ----------------------------------------------------------------------------
describe('planFinalize', () => {
  it('fix-status: já tem áudio próprio (status preso)', () => {
    expect(planFinalize(rec({ status: 'uploading', audio_file_path: 'f.webm' }))).toBe('fix-status');
  });
  it('try-server: sem áudio próprio mas com sessão', () => {
    expect(planFinalize(rec({ status: 'uploading', audio_file_path: '', session_id: 's1' }))).toBe('try-server');
  });
  it('no-session: sem áudio e sem sessão', () => {
    expect(planFinalize(rec({ audio_file_path: '', session_id: null }))).toBe('no-session');
  });
});

// ----------------------------------------------------------------------------
describe('resolveServerFinalize (anti-loop)', () => {
  it('finalized: servidor consolidou com sucesso', () => {
    expect(resolveServerFinalize({ ok: true, principalId: 'p1', segments: [] })).toBe('finalized');
  });
  it('promote-principal: finalize falhou, mas um TRECHO retomado tem áudio', () => {
    const segments = [
      rec({ id: 'p1', audio_file_path: '' }),          // principal sem áudio
      rec({ id: 'c1', parent_recording_id: 'p1', audio_file_path: 'c1.webm' }), // filho com áudio
    ];
    expect(resolveServerFinalize({ ok: false, principalId: 'p1', segments })).toBe('promote-principal');
  });
  it('no-audio: finalize falhou e ninguém tem áudio', () => {
    const segments = [rec({ id: 'p1', audio_file_path: '' })];
    expect(resolveServerFinalize({ ok: false, principalId: 'p1', segments })).toBe('no-audio');
  });
  it('NÃO conta o áudio da própria principal como filho (evita falso promote)', () => {
    // principal tem áudio, mas esse caso nem chega aqui (planFinalize → fix-status);
    // ainda assim, a função deve ignorar a própria principal ao procurar filhos.
    const segments = [rec({ id: 'p1', audio_file_path: 'p1.webm' })];
    expect(resolveServerFinalize({ ok: false, principalId: 'p1', segments })).toBe('no-audio');
  });
});
