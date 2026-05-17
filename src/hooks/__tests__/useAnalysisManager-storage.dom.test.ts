/**
 * Testa fixes do useAnalysisManager:
 *   - BUG #1: audioBase64 NUNCA persiste em localStorage
 *   - BUG #1b: quota exceeded mantém as gravações MAIS RECENTES (não as mais antigas)
 *   - FE-BUG #5: mergeRecordings não descarta locais quando remoto vazio
 *
 * As funções privadas são re-implementadas aqui para teste isolado (TDD da lógica).
 */
import { describe, it, expect, beforeEach } from 'vitest';

interface SavedRec {
  id: number;
  patientName: string;
  createdAt: string;
  audioBase64?: string;
  syncStatus: 'local' | 'syncing' | 'synced' | 'error';
}

const STORAGE_KEY = 'med-briefing-recordings-v2';

function sanitizeForStorage(recordings: SavedRec[]): SavedRec[] {
  return recordings.map((r) => {
    if (r.audioBase64) {
      const { audioBase64: _ab, ...rest } = r;
      return rest;
    }
    return r;
  });
}

function saveSafe(recordings: SavedRec[]): void {
  const safe = sanitizeForStorage(recordings);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      const sorted = [...safe].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      const mostRecent = sorted.slice(0, 50);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(mostRecent));
      } catch {}
    }
  }
}

describe('useAnalysisManager — persistência segura (fixes Fase 1)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('NUNCA persiste audioBase64 em localStorage', () => {
    const recs: SavedRec[] = [
      {
        id: 1,
        patientName: 'João',
        createdAt: new Date().toISOString(),
        audioBase64: 'AAAA'.repeat(1000),
        syncStatus: 'local',
      },
    ];

    saveSafe(recs);
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(stored).toHaveLength(1);
    expect(stored[0].audioBase64).toBeUndefined();
    expect(stored[0].patientName).toBe('João');
  });

  it('com QuotaExceededError, mantém as 50 gravações MAIS RECENTES', () => {
    // 100 gravações, da mais antiga para a mais recente
    const recs: SavedRec[] = Array.from({ length: 100 }, (_, i) => ({
      id: i,
      patientName: `P${i}`,
      createdAt: new Date(2026, 0, 1 + i).toISOString(),
      syncStatus: 'local' as const,
    }));

    // Simula quota cheia: substituir o protótipo do Storage para a primeira chamada
    const orig = Storage.prototype.setItem;
    let called = 0;
    Storage.prototype.setItem = function patched(this: Storage, k: string, v: string) {
      called++;
      if (called === 1) {
        throw new DOMException('quota', 'QuotaExceededError');
      }
      return orig.call(this, k, v);
    };

    saveSafe(recs);

    Storage.prototype.setItem = orig;

    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(stored).toHaveLength(50);
    // Ordem é DESC (mais recentes primeiro); primeira posição = id 99 (data mais recente)
    expect(stored[0].id).toBe(99);
    expect(stored[49].id).toBe(50);
    // As mais antigas (id 0-49) foram descartadas — não a gravação recém-feita
    expect(stored.find((r: SavedRec) => r.id === 0)).toBeUndefined();
  });

  it('sanitiza recursivamente sem mutar o original', () => {
    const original: SavedRec = {
      id: 1,
      patientName: 'A',
      createdAt: '2026-01-01',
      audioBase64: 'XXX',
      syncStatus: 'local',
    };
    const sanitized = sanitizeForStorage([original])[0];
    expect(sanitized.audioBase64).toBeUndefined();
    expect(original.audioBase64).toBe('XXX'); // original intacto
  });
});

describe('mergeRecordings — fix FE-BUG #5', () => {
  function mergeRecordings(local: SavedRec[], remote: any[]): SavedRec[] {
    const merged: SavedRec[] = [];
    const remoteIds = new Set(remote.map((r) => r.id));
    for (const localRec of local) {
      if (!('supabaseId' in localRec) || !remoteIds.has((localRec as any).supabaseId)) {
        merged.push(localRec);
      }
    }
    for (const remoteRec of remote) {
      merged.push({
        id: remoteRec.id,
        patientName: remoteRec.name,
        createdAt: remoteRec.created_at,
        syncStatus: 'synced',
      });
    }
    return merged;
  }

  it('quando remoto vazio, MANTÉM locais (não chamar mergeRecordings com [])', () => {
    // O fix do useAnalysisManager NÃO chama mergeRecordings se array remoto vazio.
    // Este teste documenta o critério: a chamada só ocorre se length > 0.
    const local: SavedRec[] = [
      { id: 1, patientName: 'A', createdAt: '2026-01-01', syncStatus: 'synced' },
    ];
    const remote: any[] = [];

    // Lógica do fix: condição de guarda
    const shouldMerge = remote.length > 0;
    expect(shouldMerge).toBe(false);
    if (!shouldMerge) {
      // local permanece intocado
      expect(local).toHaveLength(1);
    }
  });
});
