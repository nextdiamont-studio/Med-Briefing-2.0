/**
 * audio-upload-queue.ts
 *
 * Fila simples para uploads de chunks de áudio com concorrência limitada e retry.
 * Sem dependências externas — evita aumentar o bundle.
 */

export interface UploadJob {
  sessionId: string;
  chunkIndex: number;
  blob: Blob;
  mimeType: string;
}

export type UploadHandler = (job: UploadJob) => Promise<void>;

export interface UploadQueueOptions {
  concurrency?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  onUploadComplete?: (job: UploadJob) => void;
  onUploadFailed?: (job: UploadJob, error: Error) => void;
}

interface InternalJob extends UploadJob {
  attempts: number;
}

export class AudioUploadQueue {
  private queue: InternalJob[] = [];
  private active = 0;
  private readonly concurrency: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly handler: UploadHandler;
  private readonly onUploadComplete?: (job: UploadJob) => void;
  private readonly onUploadFailed?: (job: UploadJob, error: Error) => void;
  private drainResolvers: Array<() => void> = [];

  constructor(handler: UploadHandler, options: UploadQueueOptions = {}) {
    this.handler = handler;
    this.concurrency = Math.max(1, options.concurrency ?? 2);
    this.maxRetries = Math.max(0, options.maxRetries ?? 3);
    this.retryBaseDelayMs = Math.max(100, options.retryBaseDelayMs ?? 2000);
    this.onUploadComplete = options.onUploadComplete;
    this.onUploadFailed = options.onUploadFailed;
  }

  /** Quantidade de jobs aguardando ou em execução. */
  get pending(): number {
    return this.queue.length + this.active;
  }

  /** Adiciona um job à fila. Dispara processamento imediato se houver slot livre. */
  enqueue(job: UploadJob): void {
    this.queue.push({ ...job, attempts: 0 });
    this.processNext();
  }

  /**
   * Aguarda todos os jobs (incluindo retries) terminarem.
   * Se timeoutMs expirar, resolve mesmo com jobs pendentes (caller deve verificar `pending`).
   */
  async drain(timeoutMs?: number): Promise<void> {
    if (this.pending === 0) return;

    const drainPromise = new Promise<void>(resolve => {
      this.drainResolvers.push(resolve);
    });

    if (timeoutMs && timeoutMs > 0) {
      return Promise.race([
        drainPromise,
        new Promise<void>(resolve => setTimeout(resolve, timeoutMs)),
      ]);
    }
    return drainPromise;
  }

  private processNext(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.active++;
      this.runJob(job);
    }
  }

  private async runJob(job: InternalJob): Promise<void> {
    try {
      await this.handler(job);
      this.onUploadComplete?.(this.stripInternal(job));
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      job.attempts++;
      if (job.attempts <= this.maxRetries) {
        const delay = this.retryBaseDelayMs * Math.pow(2, job.attempts - 1);
        setTimeout(() => {
          this.queue.unshift(job);
          this.processNext();
        }, delay);
        this.active--;
        return;
      }
      this.onUploadFailed?.(this.stripInternal(job), error);
    }
    this.active--;
    this.checkDrain();
    this.processNext();
  }

  private stripInternal(job: InternalJob): UploadJob {
    const { attempts: _attempts, ...rest } = job;
    return rest;
  }

  private checkDrain(): void {
    if (this.pending === 0 && this.drainResolvers.length > 0) {
      const resolvers = this.drainResolvers.splice(0);
      resolvers.forEach(r => r());
    }
  }
}
