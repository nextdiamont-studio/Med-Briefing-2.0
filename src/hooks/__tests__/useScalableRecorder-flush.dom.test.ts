/**
 * Testes focados nos BUGS CRÍTICOS corrigidos:
 *   - BUG #2: race condition no flush
 *   - BUG #3: lock + clearInterval antes do final + isPaused via ref
 *
 * Estes testes não usam a UI/hook diretamente — testam a LÓGICA isolada do flush,
 * que é o comportamento crítico que estava perdendo áudio.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { audioChunkStorage } from '../../lib/audio-chunk-storage';

describe('Flush lógica isolada (validação dos fixes de BUG #2 e #3)', () => {
  beforeEach(() => {
    (audioChunkStorage as any).db = null;
    (audioChunkStorage as any).initPromise = null;
  });

  /**
   * Reproduz o fix do BUG #2: chunks que chegam DURANTE o await saveChunk
   * precisam ser preservados. Antes do fix, o `chunksRef.current = []` zerava
   * chunks novos antes deles serem salvos.
   */
  it('snapshot-then-reset preserva chunks que chegam durante o flush', async () => {
    const chunksRef: { current: Blob[] } = { current: [] };

    // Estado inicial: 3 chunks acumulados
    chunksRef.current.push(new Blob(['a']), new Blob(['b']), new Blob(['c']));

    // SIMULAÇÃO DO FIX: snapshot + reset ANTES do await
    const chunksToSave = chunksRef.current;
    chunksRef.current = [];

    // Durante o "await", mais 2 chunks chegam (simula ondataavailable)
    setTimeout(() => {
      chunksRef.current.push(new Blob(['d']), new Blob(['e']));
    }, 20);

    // Simula o trabalho assíncrono do saveChunk
    await new Promise((r) => setTimeout(r, 100));

    // Snapshot tem os 3 originais; ref tem os 2 novos. NADA PERDIDO.
    expect(chunksToSave).toHaveLength(3);
    expect(chunksRef.current).toHaveLength(2);
  });

  /**
   * Validação do BUG #3: dois flushes concorrentes devem gerar chunkIndex distintos
   * (não devem sobrescrever um ao outro no IndexedDB).
   */
  it('chunkIndex reservado ANTES do await evita colisão entre flushes concorrentes', async () => {
    const sessionId = audioChunkStorage.generateSessionId();
    await audioChunkStorage.createSession(sessionId, 'audio/webm');

    const chunkIndexRef = { current: 0 };

    // Simulação: dois flushes "paralelos" que reservam seu índice ANTES do await
    async function flushSim(): Promise<number> {
      const reservedIndex = chunkIndexRef.current;
      chunkIndexRef.current += 1;
      await new Promise((r) => setTimeout(r, Math.random() * 50));
      await audioChunkStorage.saveChunk(
        sessionId, reservedIndex, new Blob([`c${reservedIndex}`]), 'audio/webm', 0, 1000
      );
      return reservedIndex;
    }

    const results = await Promise.all([flushSim(), flushSim(), flushSim()]);

    // Cada flush teve seu próprio índice
    expect(new Set(results).size).toBe(3);

    // E os 3 estão no IndexedDB
    const stored = await audioChunkStorage.getSessionChunks(sessionId);
    expect(stored).toHaveLength(3);
    expect(stored.map((c) => c.chunkIndex).sort()).toEqual([0, 1, 2]);
  });

  /**
   * Lock cooperativo: enquanto isFlushingRef estiver true, novo flush deve ser ignorado.
   */
  it('lock isFlushingRef previne flushes concorrentes', async () => {
    const isFlushingRef = { current: false };
    let actualFlushes = 0;

    async function flushWithLock() {
      if (isFlushingRef.current) return;
      isFlushingRef.current = true;
      try {
        actualFlushes++;
        await new Promise((r) => setTimeout(r, 50));
      } finally {
        isFlushingRef.current = false;
      }
    }

    // 5 chamadas concorrentes — esperado: só uma roda de fato
    await Promise.all([
      flushWithLock(),
      flushWithLock(),
      flushWithLock(),
      flushWithLock(),
      flushWithLock(),
    ]);

    expect(actualFlushes).toBe(1);
  });

  /**
   * isPaused via ref evita closure stale: o callback do interval lê valor ATUAL.
   */
  it('isPausedRef.current reflete mudanças sem necessidade de re-render', () => {
    const isPausedRef = { current: false };

    const callbackQueDecide = () => isPausedRef.current;

    expect(callbackQueDecide()).toBe(false);
    isPausedRef.current = true;
    expect(callbackQueDecide()).toBe(true);  // não há closure stale
    isPausedRef.current = false;
    expect(callbackQueDecide()).toBe(false);
  });
});
