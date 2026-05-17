import { describe, it, expect, vi } from 'vitest';
import { AudioUploadQueue, type UploadJob } from '../audio-upload-queue';

function makeJob(chunkIndex: number, sessionId = 's1'): UploadJob {
  return {
    sessionId,
    chunkIndex,
    blob: new Blob([`chunk-${chunkIndex}`], { type: 'audio/webm' }),
    mimeType: 'audio/webm',
  };
}

describe('AudioUploadQueue', () => {
  it('processa todos os jobs em sucesso', async () => {
    const handler = vi.fn().mockResolvedValue(undefined);
    const completed = vi.fn();
    const queue = new AudioUploadQueue(handler, {
      concurrency: 2,
      onUploadComplete: completed,
    });

    queue.enqueue(makeJob(0));
    queue.enqueue(makeJob(1));
    queue.enqueue(makeJob(2));

    await queue.drain();

    expect(handler).toHaveBeenCalledTimes(3);
    expect(completed).toHaveBeenCalledTimes(3);
    expect(queue.pending).toBe(0);
  });

  it('respeita concorrência máxima', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const handler = vi.fn().mockImplementation(async () => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 50));
      inFlight--;
    });
    const queue = new AudioUploadQueue(handler, { concurrency: 2, maxRetries: 0 });

    for (let i = 0; i < 6; i++) queue.enqueue(makeJob(i));
    await queue.drain();

    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(handler).toHaveBeenCalledTimes(6);
  });

  it('faz retry após falha (até maxRetries)', async () => {
    let attempts = 0;
    const handler = vi.fn().mockImplementation(async () => {
      attempts++;
      if (attempts < 3) throw new Error('falha simulada');
    });
    const queue = new AudioUploadQueue(handler, {
      concurrency: 1,
      maxRetries: 3,
      retryBaseDelayMs: 10,
    });

    queue.enqueue(makeJob(0));
    await queue.drain();

    expect(attempts).toBe(3); // 1ª tentativa + 2 retries até suceder
  });

  it('chama onUploadFailed após exceder maxRetries', async () => {
    const handler = vi.fn().mockRejectedValue(new Error('sempre falha'));
    const failed = vi.fn();
    const queue = new AudioUploadQueue(handler, {
      concurrency: 1,
      maxRetries: 2,
      retryBaseDelayMs: 10,
      onUploadFailed: failed,
    });

    queue.enqueue(makeJob(7));
    await queue.drain();

    expect(failed).toHaveBeenCalledTimes(1);
    expect(failed.mock.calls[0][0].chunkIndex).toBe(7);
    expect(failed.mock.calls[0][1].message).toBe('sempre falha');
  });

  it('drain com timeout resolve mesmo com jobs pendentes', async () => {
    const handler = vi.fn().mockImplementation(
      () => new Promise(() => {}) // nunca resolve
    );
    const queue = new AudioUploadQueue(handler, { concurrency: 1, maxRetries: 0 });

    queue.enqueue(makeJob(0));
    queue.enqueue(makeJob(1));

    const start = Date.now();
    await queue.drain(100);
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(300);
    expect(queue.pending).toBeGreaterThan(0);
  });

  it('drain de fila vazia resolve imediatamente', async () => {
    const queue = new AudioUploadQueue(vi.fn(), { concurrency: 1 });
    const start = Date.now();
    await queue.drain();
    expect(Date.now() - start).toBeLessThan(50);
  });

  it('enqueue durante processamento adiciona ao fim e processa', async () => {
    const processedOrder: number[] = [];
    const handler = vi.fn().mockImplementation(async (job: UploadJob) => {
      await new Promise((r) => setTimeout(r, 20));
      processedOrder.push(job.chunkIndex);
    });
    const queue = new AudioUploadQueue(handler, { concurrency: 1, maxRetries: 0 });

    queue.enqueue(makeJob(0));
    queue.enqueue(makeJob(1));

    setTimeout(() => queue.enqueue(makeJob(2)), 10);

    await queue.drain();

    expect(processedOrder).toEqual([0, 1, 2]);
  });
});
