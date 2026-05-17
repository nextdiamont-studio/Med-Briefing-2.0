/**
 * audio-chunk-storage.ts
 *
 * Serviço de armazenamento de chunks de áudio em IndexedDB.
 * Permite gravações de 3+ horas sem estourar a memória RAM.
 *
 * Estratégia:
 * - A cada 10 minutos de gravação, consolida chunks em um "super chunk"
 * - Salva o super chunk em IndexedDB
 * - Limpa os chunks da memória RAM
 * - No final, junta todos os super chunks para criar o arquivo final
 */

const DB_NAME = 'med-briefing-audio-chunks';
const DB_VERSION = 2; // Incrementado para adicionar store de pending uploads
const STORE_NAME = 'chunks';
const PENDING_UPLOADS_STORE = 'pending_uploads';

// Intervalo de flush em milissegundos (10 minutos)
export const FLUSH_INTERVAL_MS = 10 * 60 * 1000;

// Intervalo de flush em segundos (para comparação com duration)
export const FLUSH_INTERVAL_SECONDS = 10 * 60;

interface StoredChunk {
  id: string;           // sessionId + chunkIndex
  sessionId: string;    // ID único da sessão de gravação
  chunkIndex: number;   // Índice do chunk (0, 1, 2, ...)
  blob: Blob;           // Dados do áudio
  mimeType: string;     // Tipo do áudio
  startTime: number;    // Timestamp de início deste chunk
  endTime: number;      // Timestamp de fim deste chunk
  duration: number;     // Duração em segundos
  createdAt: Date;
}

interface RecordingSession {
  sessionId: string;
  startedAt: Date;
  totalChunks: number;
  totalDuration: number;
  mimeType: string;
  status: 'recording' | 'stopped' | 'processed';
}

// Interface para uploads pendentes (proteção contra perda de dados)
interface PendingUpload {
  id: string;               // ID único do upload pendente
  sessionId: string;        // ID da sessão de gravação original
  blob: Blob;               // Blob final do áudio
  mimeType: string;         // Tipo do áudio
  duration: number;         // Duração em segundos
  patientId?: string;       // ID do paciente (opcional)
  patientName?: string;     // Nome do paciente (opcional)
  createdAt: Date;          // Data de criação
  lastAttempt?: Date;       // Última tentativa de upload
  attemptCount: number;     // Número de tentativas
  status: 'pending' | 'uploading' | 'failed' | 'completed';
  errorMessage?: string;    // Mensagem de erro (se houver)
}

class AudioChunkStorage {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  /**
   * Inicializa o banco IndexedDB
   */
  async init(): Promise<void> {
    if (this.db) return;

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        console.error('[AudioChunkStorage] Erro ao abrir IndexedDB:', request.error);
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        console.log('[AudioChunkStorage] IndexedDB inicializado');
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Store para chunks de áudio
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('sessionId', 'sessionId', { unique: false });
          store.createIndex('createdAt', 'createdAt', { unique: false });
        }

        // Store para metadados de sessões
        if (!db.objectStoreNames.contains('sessions')) {
          const sessionsStore = db.createObjectStore('sessions', { keyPath: 'sessionId' });
          sessionsStore.createIndex('startedAt', 'startedAt', { unique: false });
          sessionsStore.createIndex('status', 'status', { unique: false });
        }

        // Store para uploads pendentes (NOVO - proteção contra perda de dados)
        if (!db.objectStoreNames.contains(PENDING_UPLOADS_STORE)) {
          const pendingStore = db.createObjectStore(PENDING_UPLOADS_STORE, { keyPath: 'id' });
          pendingStore.createIndex('sessionId', 'sessionId', { unique: false });
          pendingStore.createIndex('status', 'status', { unique: false });
          pendingStore.createIndex('createdAt', 'createdAt', { unique: false });
        }

        console.log('[AudioChunkStorage] Schema criado/atualizado');
      };
    });

    return this.initPromise;
  }

  /**
   * Gera um ID único para sessão de gravação
   */
  generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Cria uma nova sessão de gravação
   */
  async createSession(sessionId: string, mimeType: string): Promise<void> {
    await this.init();

    const session: RecordingSession = {
      sessionId,
      startedAt: new Date(),
      totalChunks: 0,
      totalDuration: 0,
      mimeType,
      status: 'recording',
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['sessions'], 'readwrite');
      const store = transaction.objectStore('sessions');
      const request = store.put(session);

      request.onsuccess = () => {
        console.log('[AudioChunkStorage] Sessão criada:', sessionId);
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Salva um super chunk (consolidação de vários chunks pequenos)
   */
  async saveChunk(
    sessionId: string,
    chunkIndex: number,
    blob: Blob,
    mimeType: string,
    startTime: number,
    endTime: number
  ): Promise<void> {
    await this.init();

    const chunk: StoredChunk = {
      id: `${sessionId}_${chunkIndex}`,
      sessionId,
      chunkIndex,
      blob,
      mimeType,
      startTime,
      endTime,
      duration: (endTime - startTime) / 1000,
      createdAt: new Date(),
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME, 'sessions'], 'readwrite');

      // Salva o chunk
      const chunkStore = transaction.objectStore(STORE_NAME);
      chunkStore.put(chunk);

      // Atualiza metadados da sessão
      const sessionStore = transaction.objectStore('sessions');
      const getRequest = sessionStore.get(sessionId);

      getRequest.onsuccess = () => {
        const session = getRequest.result as RecordingSession;
        if (session) {
          session.totalChunks = chunkIndex + 1;
          session.totalDuration += chunk.duration;
          sessionStore.put(session);
        }
      };

      transaction.oncomplete = () => {
        console.log(`[AudioChunkStorage] Chunk ${chunkIndex} salvo (${(blob.size / 1024).toFixed(1)}KB, ${chunk.duration.toFixed(1)}s)`);
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  }

  /**
   * Recupera todos os chunks de uma sessão
   */
  async getSessionChunks(sessionId: string): Promise<StoredChunk[]> {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('sessionId');
      const request = index.getAll(sessionId);

      request.onsuccess = () => {
        const chunks = request.result as StoredChunk[];
        // Ordena por chunkIndex para garantir ordem correta
        chunks.sort((a, b) => a.chunkIndex - b.chunkIndex);
        console.log(`[AudioChunkStorage] Recuperados ${chunks.length} chunks da sessão ${sessionId}`);
        resolve(chunks);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Recupera metadados de uma sessão
   */
  async getSession(sessionId: string): Promise<RecordingSession | null> {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['sessions'], 'readonly');
      const store = transaction.objectStore('sessions');
      const request = store.get(sessionId);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Marca sessão como processada
   */
  async markSessionProcessed(sessionId: string): Promise<void> {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['sessions'], 'readwrite');
      const store = transaction.objectStore('sessions');
      const getRequest = store.get(sessionId);

      getRequest.onsuccess = () => {
        const session = getRequest.result as RecordingSession;
        if (session) {
          session.status = 'processed';
          store.put(session);
        }
      };

      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  }

  /**
   * Limpa chunks de uma sessão específica
   */
  async clearSession(sessionId: string): Promise<void> {
    await this.init();

    const chunks = await this.getSessionChunks(sessionId);

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([STORE_NAME, 'sessions'], 'readwrite');

      // Remove todos os chunks
      const chunkStore = transaction.objectStore(STORE_NAME);
      for (const chunk of chunks) {
        chunkStore.delete(chunk.id);
      }

      // Remove a sessão
      const sessionStore = transaction.objectStore('sessions');
      sessionStore.delete(sessionId);

      transaction.oncomplete = () => {
        console.log(`[AudioChunkStorage] Sessão ${sessionId} limpa (${chunks.length} chunks removidos)`);
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  }

  /**
   * Limpa sessões antigas (mais de 24 horas)
   */
  async cleanupOldSessions(): Promise<number> {
    await this.init();

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    let cleanedCount = 0;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction(['sessions'], 'readonly');
      const store = transaction.objectStore('sessions');
      const request = store.getAll();

      request.onsuccess = async () => {
        const sessions = request.result as RecordingSession[];
        for (const session of sessions) {
          if (new Date(session.startedAt) < oneDayAgo) {
            await this.clearSession(session.sessionId);
            cleanedCount++;
          }
        }
        console.log(`[AudioChunkStorage] Limpeza: ${cleanedCount} sessões antigas removidas`);
        resolve(cleanedCount);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Lista sessões que NÃO foram finalizadas (status='recording').
   * Usado pelo hook de recovery para detectar gravações interrompidas.
   */
  async getRecordingSessions(): Promise<RecordingSession[]> {
    await this.init();
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction(['sessions'], 'readonly');
      const store = tx.objectStore('sessions');
      const idx = store.index('status');
      const req = idx.getAll(IDBKeyRange.only('recording'));
      req.onsuccess = () => resolve((req.result as RecordingSession[]) || []);
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Retorna espaço usado pelo banco (estimativa)
   */
  async getStorageEstimate(): Promise<{ used: number; available: number }> {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      const estimate = await navigator.storage.estimate();
      return {
        used: estimate.usage || 0,
        available: estimate.quota || 0,
      };
    }
    return { used: 0, available: 0 };
  }

  /**
   * Concatena todos os blobs de uma sessão em um único blob
   */
  async concatenateSessionBlobs(sessionId: string): Promise<Blob | null> {
    const chunks = await this.getSessionChunks(sessionId);

    if (chunks.length === 0) {
      console.warn('[AudioChunkStorage] Nenhum chunk encontrado para sessão:', sessionId);
      return null;
    }

    const blobs = chunks.map(c => c.blob);
    const mimeType = chunks[0].mimeType;
    const concatenated = new Blob(blobs, { type: mimeType });

    console.log(`[AudioChunkStorage] Concatenados ${chunks.length} chunks = ${(concatenated.size / 1024 / 1024).toFixed(2)}MB`);

    return concatenated;
  }

  // ===========================================================================
  // PENDING UPLOADS - Proteção contra perda de dados
  // ===========================================================================

  /**
   * Salva um upload pendente (blob final) para proteção contra perda
   */
  async savePendingUpload(
    sessionId: string,
    blob: Blob,
    mimeType: string,
    duration: number,
    patientId?: string,
    patientName?: string
  ): Promise<string> {
    await this.init();

    const id = `pending_${sessionId}_${Date.now()}`;
    const pendingUpload: PendingUpload = {
      id,
      sessionId,
      blob,
      mimeType,
      duration,
      patientId,
      patientName,
      createdAt: new Date(),
      attemptCount: 0,
      status: 'pending',
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([PENDING_UPLOADS_STORE], 'readwrite');
      const store = transaction.objectStore(PENDING_UPLOADS_STORE);
      const request = store.put(pendingUpload);

      request.onsuccess = () => {
        console.log(`[AudioChunkStorage] Upload pendente salvo: ${id} (${(blob.size / 1024 / 1024).toFixed(2)}MB)`);
        resolve(id);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Recupera um upload pendente por ID
   */
  async getPendingUpload(id: string): Promise<PendingUpload | null> {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([PENDING_UPLOADS_STORE], 'readonly');
      const store = transaction.objectStore(PENDING_UPLOADS_STORE);
      const request = store.get(id);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Lista todos os uploads pendentes
   */
  async getAllPendingUploads(): Promise<PendingUpload[]> {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([PENDING_UPLOADS_STORE], 'readonly');
      const store = transaction.objectStore(PENDING_UPLOADS_STORE);
      const request = store.getAll();

      request.onsuccess = () => {
        const uploads = request.result as PendingUpload[];
        // Filtra apenas pendentes e falhos (não completos)
        const pending = uploads.filter(u => u.status !== 'completed');
        console.log(`[AudioChunkStorage] ${pending.length} uploads pendentes encontrados`);
        resolve(pending);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Atualiza status de um upload pendente
   */
  async updatePendingUploadStatus(
    id: string,
    status: PendingUpload['status'],
    errorMessage?: string
  ): Promise<void> {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([PENDING_UPLOADS_STORE], 'readwrite');
      const store = transaction.objectStore(PENDING_UPLOADS_STORE);
      const getRequest = store.get(id);

      getRequest.onsuccess = () => {
        const upload = getRequest.result as PendingUpload;
        if (upload) {
          upload.status = status;
          upload.lastAttempt = new Date();
          upload.attemptCount += 1;
          if (errorMessage) {
            upload.errorMessage = errorMessage;
          }
          store.put(upload);
        }
      };

      transaction.oncomplete = () => {
        console.log(`[AudioChunkStorage] Upload ${id} status: ${status}`);
        resolve();
      };
      transaction.onerror = () => reject(transaction.error);
    });
  }

  /**
   * Remove um upload pendente (após sucesso)
   */
  async removePendingUpload(id: string): Promise<void> {
    await this.init();

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([PENDING_UPLOADS_STORE], 'readwrite');
      const store = transaction.objectStore(PENDING_UPLOADS_STORE);
      const request = store.delete(id);

      request.onsuccess = () => {
        console.log(`[AudioChunkStorage] Upload pendente removido: ${id}`);
        resolve();
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Limpa uploads completados ou muito antigos (mais de 7 dias)
   */
  async cleanupPendingUploads(): Promise<number> {
    await this.init();

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    let cleanedCount = 0;

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([PENDING_UPLOADS_STORE], 'readonly');
      const store = transaction.objectStore(PENDING_UPLOADS_STORE);
      const request = store.getAll();

      request.onsuccess = async () => {
        const uploads = request.result as PendingUpload[];
        for (const upload of uploads) {
          // Remove apenas completados ou muito antigos
          if (upload.status === 'completed' || new Date(upload.createdAt) < sevenDaysAgo) {
            await this.removePendingUpload(upload.id);
            cleanedCount++;
          }
        }
        console.log(`[AudioChunkStorage] Limpeza: ${cleanedCount} uploads pendentes antigos removidos`);
        resolve(cleanedCount);
      };
      request.onerror = () => reject(request.error);
    });
  }
}

// Singleton
export const audioChunkStorage = new AudioChunkStorage();

// Exporta tipos
export type { StoredChunk, RecordingSession, PendingUpload };
