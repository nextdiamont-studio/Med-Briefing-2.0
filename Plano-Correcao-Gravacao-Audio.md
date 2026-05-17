# Plano de Correção — Gravação de Áudio Robusta + Armazenamento OGG/Opus

**Data:** 2026-05-17
**Escopo:** Resolver perda de áudio em gravações longas (3h+), padronizar saída em `.ogg` Opus (padrão WhatsApp), suportar notebook/Android/iOS Safari/PWA iPhone.
**Abordagem:** B (upload em streaming durante a gravação) — ver `Diagnostico-Audio-Que-Some.md`.

## Restrições inegociáveis (definidas pelo usuário)

- ❌ **NÃO alterar `src/hooks/useBackgroundRecording.ts`** — está validado em produção.
- ❌ **NÃO adicionar avisos/modais para o usuário** sobre limitações de plataforma.
- ✅ **NÃO quebrar** componentes existentes que consomem os hooks afetados.
- ✅ **Saída final padronizada em `.ogg` (Opus, 32kbps, 16kHz, mono)** para qualquer plataforma.
- ✅ **Suporte 3h+** de gravação sem perda.
- ✅ **TDD/testes unitários** para cada alteração.

---

## 1. Mapa de Impacto (componentes que tocam o sistema de gravação)

### Arquivos a ALTERAR

| Arquivo | Mudança | Risco |
|---------|---------|-------|
| `src/hooks/useScalableRecorder.ts` | Correção de 3 bugs + upload streaming + Wake Lock | **Alto** — 4 componentes consomem |
| `src/lib/audio-chunk-storage.ts` | Métodos para listar sessões interrompidas + status `uploading` | Médio |
| `src/hooks/useAnalysisManager.ts` | Parar de salvar `audioBase64` em localStorage + recovery UI | **Alto** — usado em RecordingInterface |
| `src/lib/storage-service.ts` | Novo método `uploadChunk` (path: `recordings/<userId>/<sessionId>/chunk_<N>.webm`) | Baixo |
| `src/lib/recordings-service.ts` | Aceitar `audio_file_path` apontando para `.ogg` finalizado | Baixo |

### Arquivos a CRIAR

| Arquivo | Propósito |
|---------|-----------|
| `supabase/functions/finalize-recording/index.ts` | Edge function que recebe lista de chunks e produz `.ogg` final via ffmpeg |
| `supabase/functions/finalize-recording/deno.json` | Imports da função |
| `src/hooks/useRecordingRecovery.ts` | Hook isolado para detectar e oferecer recuperação de sessões interrompidas (sem modal — feed direto na lista) |
| `src/lib/audio-upload-queue.ts` | Fila com `p-limit(2)` para uploads paralelos de chunks |
| `src/lib/__tests__/audio-chunk-storage.vitest.test.ts` | Testes do storage de chunks |
| `src/lib/__tests__/audio-upload-queue.vitest.test.ts` | Testes da fila de upload |
| `src/hooks/__tests__/useScalableRecorder.vitest.test.ts` | Testes do hook (race condition, lock, flush) |

### Arquivos NÃO TOCADOS (proibido alterar)

| Arquivo | Motivo |
|---------|--------|
| `src/hooks/useBackgroundRecording.ts` | Validado em produção (iOS tech proprietária) |
| `src/components/RecordingInterface.tsx` | Apenas se a API do hook permanecer idêntica |
| `src/components/RecordingModal.tsx` | Idem |
| `src/components/AudioRecorder.tsx` | Idem |
| `src/components/EnhancedAudioRecorder.tsx` | Idem |
| `src/components/UploadRecordingModal.tsx` | Não usa o recorder, só upload manual |

### Compatibilidade de API exigida

A interface pública `UseScalableRecorderReturn` (linhas 62-91 de `useScalableRecorder.ts`) **NÃO PODE MUDAR**. Tudo que for adicionado vem como **propriedades opcionais novas**, e os 6 retornos auxiliares (`isIOS`, `isSafari`, `isRunningAsPWA`, `generateLocalFileName`, `downloadBlobLocally`) continuam exportados.

A interface `UseAnalysisManagerState` e funções públicas (`saveRecording`, `deleteRecording`, `transcribeRecording`, etc.) também permanecem com a mesma assinatura.

---

## 2. Estratégia técnica resumida

```
GRAVAÇÃO em curso (qualquer plataforma)
    │
    ├─► MediaRecorder.start(1000)  ── chunks de 1s ──►  chunksRef (RAM)
    │
    └─► Timer de flush (a cada 60s, NÃO 600s)
         │
         ├─► Snapshot dos chunks (zera ref ANTES do await)
         ├─► Salva super-chunk no IndexedDB
         └─► Enfileira upload paralelo (fila p-limit(2))
              │
              └─► PUT no Supabase Storage: recordings/<userId>/<sessionId>/chunk_<N>.<ext>

STOP
    │
    ├─► clearInterval(flush) ANTES de chamar flushFinal
    ├─► Flush final
    ├─► Espera fila de uploads esvaziar (máx 30s)
    └─► Edge Function finalize-recording
         │
         ├─► Lista chunks do bucket
         ├─► ffmpeg -i "concat:..." -c:a libopus -b:a 32k -ar 16000 -ac 1 final.ogg
         ├─► Upload do .ogg em recordings/<userId>/<sessionId>/final.ogg
         ├─► DELETE dos chunks intermediários
         └─► INSERT em recordings table com audio_file_path = final.ogg

RECOVERY (ao abrir o app)
    │
    ├─► useRecordingRecovery lista sessões com status='recording' no IndexedDB
    ├─► Lista chunks já no Storage para cada sessão
    └─► Aparece como item normal na lista de gravações com badge "Interrompida — recuperar"
         (sem modal — usuário clica no item se quiser finalizar)
```

**Por que flush a cada 60s e não 10min:**
- Reduz a janela de "trecho não enviado" de 10min para 1min em caso de crash.
- Cada chunk fica ~250KB (32kbps × 60s) — upload trivial em qualquer conexão.
- IndexedDB armazena no máximo `60s × N chunks` em vez de `10min × N chunks`.

**Por que `.webm` ou `.mp4` durante captura, `.ogg` apenas no final:**
- Captura nativa do navegador (sem WASM) — usa codec já presente na plataforma.
- Conversão acontece no servidor (1x), não no cliente (cada chunk).
- Resultado: arquivo final canônico, idêntico para todos usuários.

---

## 3. Fases de Implementação

### FASE 0 — Pré-requisitos (1h)

| Task | Detalhe | Validação |
|------|---------|-----------|
| 0.1 | Verificar limite de payload das edge functions Supabase (default 6MB) | Documentar nos comentários |
| 0.2 | Confirmar que ffmpeg está disponível no runtime Deno (via `deno-ffmpeg` ou WASM `@ffmpeg/ffmpeg`) | Smoke test local |
| 0.3 | Criar bucket `recordings-chunks` no Supabase (chunks **persistentes** — sem lifecycle automático por decisão do usuário) | Migration SQL |
| 0.4 | Configurar policy RLS para chunks: usuário só lê/escreve em `<userId>/*` | Migration SQL |

**Decisão pendente:** ffmpeg via Deno binding vs WASM. WASM é mais portátil mas 5-10x mais lento. Para áudio puro (sem vídeo), a versão `@ffmpeg/ffmpeg` WASM processa 1h em ~30s — aceitável. **Recomendação:** WASM por simplicidade de deploy.

---

### FASE 1 — Correção dos bugs críticos sem mudar arquitetura (2-3h)

Antes de adicionar streaming upload, **estanca o sangramento**.

#### Task 1.1 — Eliminar race condition no flush
**Arquivo:** `src/hooks/useScalableRecorder.ts:298-349`

```ts
// ANTES (linha 316-336)
const superChunk = new Blob(chunksRef.current, { type: mimeType });
await audioChunkStorage.saveChunk(...);
chunksRef.current = [];

// DEPOIS
const chunksToSave = chunksRef.current;
chunksRef.current = [];                              // ← zera ANTES
if (chunksToSave.length === 0) return;
const superChunk = new Blob(chunksToSave, { type: mimeType });
try {
  await audioChunkStorage.saveChunk(...);
} catch (err) {
  chunksRef.current = [...chunksToSave, ...chunksRef.current]; // restaura no início
  throw err;
}
```

**Teste:** `useScalableRecorder.vitest.test.ts → "flush não perde chunks que chegam durante saveChunk"`.

#### Task 1.2 — Lock no flush + clearInterval antes do final
**Arquivo:** `src/hooks/useScalableRecorder.ts:467-471, 505-590`

```ts
const isFlushingRef = useRef(false);

const flushChunksToStorage = useCallback(async () => {
  if (isFlushingRef.current) return;          // já tem flush rodando
  isFlushingRef.current = true;
  try {
    // ... lógica do flush ...
  } finally {
    isFlushingRef.current = false;
  }
}, [duration, onFlush]);

// Em stopRecording:
if (flushIntervalRef.current) {
  clearInterval(flushIntervalRef.current);    // ← ANTES do flush final
  flushIntervalRef.current = null;
}
while (isFlushingRef.current) {               // aguarda flush em andamento
  await new Promise(r => setTimeout(r, 100));
}
await flushChunksToStorage();
```

**Teste:** `"dois flushes concorrentes não duplicam chunkIndex no IndexedDB"`.

#### Task 1.3 — `isPaused` via ref (eliminar closure stale)
**Arquivo:** `src/hooks/useScalableRecorder.ts:459-471`

```ts
const isPausedRef = useRef(false);

const pauseRecording = useCallback(() => {
  // ... resto igual ...
  isPausedRef.current = true;
  setIsPaused(true);
}, [...]);

const resumeRecording = useCallback(() => {
  // ... resto igual ...
  isPausedRef.current = false;
  setIsPaused(false);
}, [...]);

durationIntervalRef.current = setInterval(() => {
  if (!isPausedRef.current) {                 // ← lê do ref
    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000)
                    - pausedDurationRef.current;
    setDuration(elapsed);
  }
}, 1000);

flushIntervalRef.current = setInterval(() => {
  if (!isPausedRef.current) {                 // ← lê do ref
    flushChunksToStorage();
  }
}, flushIntervalSeconds * 1000);
```

**Teste:** `"timer pausa quando isPaused muda durante a gravação"`.

#### Task 1.4 — Remover `audioBase64` do `localStorage`
**Arquivo:** `src/hooks/useAnalysisManager.ts:373-401, 82-106`

```ts
// saveRecording:
const newRecording: SavedRecording = {
  // ... resto igual ...
  // audioBase64: params.audioBase64,        ← REMOVER esta linha
  audioFilePath: params.audioBase64 ? `temp_indexeddb` : undefined,
};

// Antes de persistir, se houver audioBase64, mover para IndexedDB:
if (params.audioBase64) {
  await audioChunkStorage.savePendingUpload(
    `legacy_${newRecording.id}`,
    base64ToBlob(params.audioBase64, params.mimeType || 'audio/webm'),
    params.mimeType || 'audio/webm',
    params.duration || 0,
    undefined,
    params.patientName
  );
}

// saveRecordingsToStorage continua igual, mas agora cada recording é < 1KB
```

**Teste:** `"saveRecording não persiste audioBase64 em localStorage"`.

#### Task 1.5 — Corrigir `.slice(-20)` (Bug #1 do diagnóstico)
**Arquivo:** `src/hooks/useAnalysisManager.ts:100-103`

```ts
// Como audioBase64 não vai mais para localStorage, o QuotaExceededError fica raro.
// Mas a correção do slice deve ser feita mesmo assim:
const sortedByDate = [...recordings].sort(
  (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
);
const recentOnes = sortedByDate.slice(0, 50);     // ← mais recentes
localStorage.setItem(STORAGE_KEY, JSON.stringify(recentOnes));
```

**Teste:** `"quando localStorage estoura, mantém as gravações mais recentes"`.

---

### FASE 2 — Streaming upload (4-6h)

#### Task 2.1 — Criar `src/lib/audio-upload-queue.ts`

Fila com concorrência limitada para uploads de chunks. Não usa lib externa (evita aumentar bundle):

```ts
export interface UploadJob {
  sessionId: string;
  chunkIndex: number;
  blob: Blob;
  mimeType: string;
}

export interface UploadQueueOptions {
  concurrency?: number;          // default 2
  maxRetries?: number;           // default 3
  retryDelayMs?: number;         // default 2000
  onUploadComplete?: (job: UploadJob) => void;
  onUploadFailed?: (job: UploadJob, error: Error) => void;
}

export class AudioUploadQueue {
  private queue: UploadJob[] = [];
  private active = 0;
  // ...
  enqueue(job: UploadJob): void { ... }
  async drain(timeoutMs?: number): Promise<void> { ... }  // espera fila esvaziar
  get pending(): number { ... }
}
```

**Teste:** `audio-upload-queue.vitest.test.ts` — concorrência, retry, drain timeout.

#### Task 2.2 — Adicionar `uploadChunk` em `storage-service.ts`

```ts
export async function uploadChunk(
  userId: string,
  sessionId: string,
  chunkIndex: number,
  blob: Blob,
  mimeType: string
): Promise<{ path: string }> {
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
  const path = `${userId}/${sessionId}/chunk_${String(chunkIndex).padStart(5, '0')}.${ext}`;
  const { error } = await supabase.storage
    .from('recordings-chunks')
    .upload(path, blob, { contentType: mimeType, upsert: true });
  if (error) throw error;
  return { path };
}
```

**Teste:** mock do Supabase client, validar path e content-type.

#### Task 2.3 — Integrar fila no `useScalableRecorder.ts`

```ts
const uploadQueueRef = useRef<AudioUploadQueue | null>(null);

// No startRecording:
uploadQueueRef.current = new AudioUploadQueue({
  concurrency: 2,
  maxRetries: 3,
  onUploadFailed: (job, err) => {
    console.warn(`[ScalableRecorder] Upload do chunk ${job.chunkIndex} falhou:`, err);
    // chunk continua no IndexedDB, será reenviado pela edge function
  }
});

// Dentro do flushChunksToStorage, APÓS salvar no IndexedDB:
if (userId) {                                  // userId vem de novo prop opcional
  uploadQueueRef.current.enqueue({
    sessionId: sessionIdRef.current!,
    chunkIndex: chunkIndexRef.current - 1,
    blob: superChunk,
    mimeType,
  });
}
```

Para não quebrar a API: `userId` é uma **nova prop opcional** em `UseScalableRecorderOptions`. Se ausente, o comportamento velho (sem streaming) é mantido. Componentes que usam o hook não precisam mudar nada — apenas quem quiser streaming passa `userId`.

#### Task 2.4 — `RecordingInterface.tsx` passa userId (única alteração de consumidor)

Apenas adicionar `userId: user?.id` nas options de `useScalableRecorder`. **Nenhum outro componente é tocado.** Os componentes que não passam userId continuam usando IndexedDB-only (modo legado), o que ainda é melhor que o atual após Fase 1.

#### Task 2.5 — Wake Lock automático
**Arquivo:** `src/hooks/useScalableRecorder.ts`

```ts
const wakeLockInternalRef = useRef<any>(null);

// No startRecording, após mediaRecorder.start:
if ('wakeLock' in navigator) {
  try {
    wakeLockInternalRef.current = await (navigator as any).wakeLock.request('screen');
  } catch (e) {
    // ignora — Wake Lock indisponível
  }
}

// No cleanup:
if (wakeLockInternalRef.current) {
  wakeLockInternalRef.current.release?.().catch(() => {});
  wakeLockInternalRef.current = null;
}
```

**Não confundir com `useBackgroundRecording.ts`** — aquele continua intocado. Esse Wake Lock é apenas o "manter tela acesa", complementar ao silent audio do outro hook.

**Teste:** `"requisita Wake Lock ao iniciar e libera ao parar"`.

---

### FASE 3 — Finalização server-side em OGG (4-6h)

#### Task 3.1 — Edge Function `finalize-recording`
**Arquivo:** `supabase/functions/finalize-recording/index.ts`

```ts
// Pseudo-código
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { FFmpeg } from "https://esm.sh/@ffmpeg/ffmpeg@0.12";

serve(async (req) => {
  const { sessionId, userId, patientName, duration } = await req.json();

  // 1. Validar JWT do chamador = userId (BK-CRIT-01 do relatório 360)
  const user = await requireAuth(req);
  if (user.id !== userId) return new Response("Forbidden", { status: 403 });

  // 2. Listar chunks no bucket
  const { data: files } = await supabase.storage
    .from('recordings-chunks')
    .list(`${userId}/${sessionId}`, { sortBy: { column: 'name', order: 'asc' } });

  if (!files?.length) return new Response("No chunks", { status: 404 });

  // 3. Baixar todos os chunks
  const chunkBlobs = await Promise.all(files.map(f =>
    supabase.storage.from('recordings-chunks').download(`${userId}/${sessionId}/${f.name}`)
  ));

  // 4. Concatenar com ffmpeg (WASM) e re-encodar para OGG/Opus 32kbps 16kHz mono
  const ffmpeg = new FFmpeg();
  await ffmpeg.load();
  // ... escrever cada blob como input, usar filter concat ou demuxer ...
  await ffmpeg.exec([
    '-f', 'concat', '-safe', '0', '-i', 'list.txt',
    '-c:a', 'libopus',
    '-b:a', '32k',
    '-ar', '16000',
    '-ac', '1',
    '-application', 'voip',
    'final.ogg'
  ]);
  const finalOgg = await ffmpeg.readFile('final.ogg');

  // 5. Upload do final
  const finalPath = `${userId}/${sessionId}/final.ogg`;
  await supabase.storage.from('recordings').upload(finalPath, finalOgg, {
    contentType: 'audio/ogg',
  });

  // 6. INSERT na tabela recordings
  const { data: record } = await supabase.from('recordings').insert({
    user_id: userId,
    name: patientName,
    audio_file_path: finalPath,
    audio_url: getPublicUrl(finalPath),
    duration_seconds: duration,
    file_size_bytes: finalOgg.byteLength,
    status: 'saved',
  }).select().single();

  // 7. Limpar chunks intermediários APENAS após sucesso da finalização
  //    (sem lifecycle automático no bucket — decisão do usuário para preservar dados)
  await supabase.storage.from('recordings-chunks').remove(
    files.map(f => `${userId}/${sessionId}/${f.name}`)
  );

  return new Response(JSON.stringify({ recordingId: record.id, path: finalPath }));
});
```

**Teste:** smoke test local com 3 chunks de áudio gravados, validar duração e tamanho do output.

#### Task 3.2 — `stopRecording` chama finalize após drain da fila

```ts
const stopRecording = useCallback(async () => {
  // ... clearInterval, flush final, cleanup ...

  if (uploadQueueRef.current && userId) {
    setIsProcessing(true);
    await uploadQueueRef.current.drain(30_000);     // 30s timeout
    const { data } = await supabase.functions.invoke('finalize-recording', {
      body: { sessionId: currentSessionId, userId, patientName, duration: finalDuration }
    });
    setIsProcessing(false);
    return { blob: null, duration: finalDuration, supabaseId: data.recordingId };
  }

  // Fallback: comportamento legado se userId ausente
  // ... concatenateWebmBlobs ... (mantido para compat)
}, [...]);
```

**Mudança de tipo de retorno:** `RecordingResult.blob` passa a ser `Blob | null` (era `Blob`). Componentes que dependem de `blob` (download local) continuam funcionando pois o download local existe como path separado (`downloadLocally`).

#### Task 3.3 — Migration SQL

```sql
-- supabase/migrations/20260518000001_recording_chunks_bucket.sql
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('recordings-chunks', 'recordings-chunks', false, 10485760)  -- 10MB por chunk
ON CONFLICT (id) DO NOTHING;

-- Policies: usuário só lê/escreve em <auth.uid()>/*
CREATE POLICY "Users can upload own chunks" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'recordings-chunks'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "Users can read own chunks" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'recordings-chunks'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- SEM lifecycle automático — chunks permanecem indefinidamente.
-- Limpeza acontece apenas:
--   1. Após sucesso do finalize-recording (DELETE explícito dos chunks finalizados)
--   2. Quando usuário deletar manualmente uma gravação interrompida (via recovery UI)
-- Janela de recuperação: ilimitada.
```

---

### FASE 4 — Recovery de sessões interrompidas (3-4h)

#### Task 4.1 — `useRecordingRecovery.ts`

```ts
export function useRecordingRecovery(userId: string | undefined) {
  const [recoverable, setRecoverable] = useState<RecoverableSession[]>([]);

  useEffect(() => {
    if (!userId) return;
    (async () => {
      await audioChunkStorage.init();
      // 1. Sessões locais com status='recording' (não finalizadas)
      const localSessions = await audioChunkStorage.getRecordingSessions();
      // 2. Para cada uma, ver se há chunks no Supabase também
      const enriched = await Promise.all(localSessions.map(async s => ({
        ...s,
        remoteChunks: await listRemoteChunks(userId, s.sessionId),
      })));
      setRecoverable(enriched);
    })();
  }, [userId]);

  const recover = useCallback(async (sessionId: string, patientName: string) => {
    // Aciona finalize-recording diretamente
  }, []);

  const discard = useCallback(async (sessionId: string) => {
    await audioChunkStorage.clearSession(sessionId);
    // Remove também chunks no Supabase
  }, []);

  return { recoverable, recover, discard };
}
```

#### Task 4.2 — Adicionar método em `audio-chunk-storage.ts`

```ts
async getRecordingSessions(): Promise<RecordingSession[]> {
  await this.init();
  return new Promise((resolve, reject) => {
    const tx = this.db!.transaction(['sessions'], 'readonly');
    const store = tx.objectStore('sessions');
    const idx = store.index('status');
    const req = idx.getAll('recording');
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
```

#### Task 4.3 — `RecordingsPage.tsx` integra recovery (sem modal)

Sem confirmação — sessões recuperáveis aparecem como **primeiras** na lista, com badge "🟡 Interrompida — clique para finalizar". Click chama `recover()`. Botão lixeira chama `discard()`. **Sem alterar lógica visual atual** — apenas adiciona items no início do array antes do render.

---

### FASE 5 — Testes TDD e Unitários (4-6h)

#### Estrutura

```
src/lib/__tests__/
├── audio-chunk-storage.vitest.test.ts        (NOVO)
├── audio-upload-queue.vitest.test.ts          (NOVO)
└── storage-service-uploadchunk.vitest.test.ts (NOVO)

src/hooks/__tests__/
├── useScalableRecorder.vitest.test.ts         (NOVO)
└── useRecordingRecovery.vitest.test.ts        (NOVO)

supabase/functions/finalize-recording/
└── test.ts                                     (NOVO)
```

**Ajuste no `vitest.config.ts`:** trocar `environment: 'node'` para `environment: 'jsdom'` no namespace dos novos testes (ou criar `vitest.dom.config.ts`). Indexed DB no jsdom precisa de `fake-indexeddb`:

```bash
pnpm add -D fake-indexeddb @testing-library/react @testing-library/jest-dom jsdom
```

#### Suítes de teste (TDD-first — escrever ANTES da implementação)

##### `audio-chunk-storage.vitest.test.ts`
```ts
describe('AudioChunkStorage', () => {
  beforeEach(() => indexedDB = new IDBFactory()); // fake-indexeddb

  it('cria sessão com status=recording', async () => {});
  it('saveChunk incrementa totalChunks na sessão', async () => {});
  it('getRecordingSessions retorna apenas sessões com status=recording', async () => {});
  it('clearSession remove chunks e sessão atomicamente', async () => {});
  it('cleanupOldSessions remove sessões com mais de 24h', async () => {});
  it('handle de QuotaExceededError no IndexedDB sem perder estado', async () => {});

  // Para recovery
  it('lista sessões interrompidas após "crash" simulado', async () => {});
});
```

##### `audio-upload-queue.vitest.test.ts`
```ts
describe('AudioUploadQueue', () => {
  it('respeita concorrência máxima (2 paralelos)', async () => {});
  it('retry exponencial em caso de falha', async () => {});
  it('drain espera todos uploads completarem', async () => {});
  it('drain com timeout retorna mesmo com jobs pendentes', async () => {});
  it('onUploadFailed é chamado após maxRetries esgotado', async () => {});
  it('enqueue durante drain não fica órfão', async () => {});
});
```

##### `useScalableRecorder.vitest.test.ts` (o mais crítico)
```ts
describe('useScalableRecorder', () => {
  // Mocks: MediaRecorder, navigator.mediaDevices, IndexedDB

  describe('Race condition no flush (BUG #2)', () => {
    it('chunks chegando durante saveChunk NÃO são perdidos', async () => {
      // 1. start
      // 2. dispara ondataavailable 5 vezes
      // 3. inicia flush (mock saveChunk que dorme 500ms)
      // 4. dispara mais 3 ondataavailable durante o sleep
      // 5. await flush
      // 6. assert: nenhum chunk perdido (chunksRef tem os 3 novos)
    });
  });

  describe('Lock no flush (BUG #3)', () => {
    it('chamadas concorrentes a flushChunksToStorage executam serialmente', async () => {});
    it('clearInterval acontece antes do flush final em stopRecording', async () => {});
    it('chunkIndex nunca é duplicado em uploads concorrentes', async () => {});
  });

  describe('isPaused via ref', () => {
    it('timer pausa imediatamente após pauseRecording (sem stale closure)', async () => {});
    it('flush não dispara durante pausa', async () => {});
  });

  describe('Wake Lock', () => {
    it('requisita Wake Lock ao iniciar gravação', async () => {});
    it('libera Wake Lock ao parar', async () => {});
    it('tolera ausência de Wake Lock API', async () => {});
  });

  describe('Streaming upload', () => {
    it('SEM userId: comportamento legado (IndexedDB-only)', async () => {});
    it('COM userId: cada flush enfileira upload', async () => {});
    it('stopRecording aguarda drain da fila antes de chamar finalize', async () => {});
    it('finalize falha não impede retorno do blob local', async () => {});
  });

  describe('API pública mantida', () => {
    it('retorna mesmas propriedades que UseScalableRecorderReturn original', () => {
      // type-check: todos os campos antigos presentes
    });
    it('exporta isIOS, isSafari, isRunningAsPWA, downloadBlobLocally, generateLocalFileName', () => {});
  });
});
```

##### `useAnalysisManager.vitest.test.ts` (parcial, regressão)
```ts
describe('useAnalysisManager — Fase 1.4/1.5', () => {
  it('saveRecording NÃO persiste audioBase64 em localStorage', () => {});
  it('localStorage cheio: mantém as N gravações mais recentes', () => {});
  it('mergeRecordings preserva locais sincronizadas quando remoto retorna []', () => {});
});
```

##### `useRecordingRecovery.vitest.test.ts`
```ts
describe('useRecordingRecovery', () => {
  it('detecta sessão interrompida com chunks no IndexedDB', async () => {});
  it('discard remove chunks locais E remotos', async () => {});
  it('recover dispara finalize-recording', async () => {});
});
```

##### `supabase/functions/finalize-recording/test.ts`
```ts
Deno.test('finalize: concatena 3 chunks WebM em OGG válido', async () => {});
Deno.test('finalize: rejeita se JWT.user.id != userId', async () => {});
Deno.test('finalize: retorna 404 se nenhum chunk no bucket', async () => {});
Deno.test('finalize: limpa chunks após sucesso', async () => {});
Deno.test('finalize: NÃO limpa chunks se INSERT falhar (rollback)', async () => {});
```

#### Metas de cobertura

| Módulo | Cobertura mínima |
|--------|------------------|
| `audio-chunk-storage.ts` | 90% linhas, 100% branches do flush |
| `audio-upload-queue.ts` | 95% (lógica pura) |
| `useScalableRecorder.ts` | 80% — focar em race/lock/Wake Lock |
| `useRecordingRecovery.ts` | 85% |
| Edge function | 75% (integração + happy path) |

---

### FASE 6 — Análise de regressão (2h)

#### Checklist de validação manual (após todos os testes passarem)

| Cenário | Componente | Esperado |
|---------|-----------|----------|
| Iniciar gravação no `RecordingInterface` | `RecordingInterface.tsx` | Hook devolve mesma API; sem erro de console |
| Iniciar gravação no `AudioRecorder` | `AudioRecorder.tsx` | Idem |
| Iniciar gravação no `EnhancedAudioRecorder` | `EnhancedAudioRecorder.tsx` | Idem |
| Iniciar gravação no `RecordingModal` | `RecordingModal.tsx` | Idem |
| Download local pós-gravação | `RecordingModal.downloadLocally` | Funciona com fallback (sem streaming) |
| Listar gravações | `RecordingsPage.tsx` | Aparece com `audio_file_path` apontando para `.ogg` |
| Transcrever gravação | `useAnalysisManager.transcribeRecording` | Gemini File API aceita `.ogg` ✅ |
| Player de áudio | `AudioPlayer.tsx` + `wavesurfer.js` | `audio/ogg` é suportado em todos browsers atuais |
| Análise pré-existente | Qualquer | `recordings` antigas em `.webm` continuam reproduzíveis (sem migração obrigatória) |
| iOS Safari | Toda a stack | `useBackgroundRecording` continua ativo — comportamento idêntico ao atual |
| PWA iPhone | Toda a stack | Idem |

#### Riscos identificados e mitigações

| Risco | Mitigação |
|-------|-----------|
| ffmpeg WASM lento para áudio >2h | Pre-cache do WASM no edge function; processamento em background com webhook de "finalize_complete" se >30s |
| Edge function timeout (Supabase free tier: 25s) | Para áudios longos, processar em chunks separados e mesclar incrementalmente; ou mover para job assíncrono (Supabase Cron) |
| `wavesurfer.js` não toca `.ogg` em algum browser exótico | Fallback `<audio>` nativo (sempre suportado) |
| Quota IndexedDB do navegador (~50MB-1GB) | Após upload bem-sucedido do chunk, deletar do IndexedDB imediatamente |
| Custos Storage com chunks de gravações abandonadas | **Sem mitigação automática** por decisão do usuário (preservar dados). DELETE só acontece após finalize bem-sucedido ou descarte manual via recovery. Monitorar custo trimestralmente; se virar problema, introduzir limpeza opt-in por usuário (sem auto-delete) |
| Componente que esperava `RecordingResult.blob != null` | Manter blob não-null no caminho legado (sem userId); novo caminho retorna `blob: null` propositalmente — auditar consumidores antes de merge |
| `wavesurfer.js` em RecordingsPage carrega `.webm` antigos | Sem mudança — apenas novos são `.ogg` |

---

## 4. Cronograma estimado

| Fase | Esforço | Acumulado |
|------|---------|-----------|
| 0 — Pré-requisitos | 1h | 1h |
| 1 — Bugs críticos (sem mudar arquitetura) | 3h | 4h |
| 2 — Streaming upload | 6h | 10h |
| 3 — Finalize OGG server-side | 6h | 16h |
| 4 — Recovery de sessões | 4h | 20h |
| 5 — Testes TDD | 6h | 26h |
| 6 — Regressão manual | 2h | **28h** |

≈ **3-4 dias úteis** de desenvolvimento focado.

---

## 5. Critério de Aceitação Final

Para considerar implementado e validado:

1. ✅ Todas as suítes de teste passam (`pnpm test`)
2. ✅ Lint e typecheck limpos (`pnpm lint && pnpm typecheck`)
3. ✅ Gravação de **3h+** em notebook Chrome produz `.ogg` válido com **duração correta no metadata** (validar com `ffprobe`)
4. ✅ Gravação de 1h em **iPhone Safari (PWA)** com tela acesa: arquivo final `.ogg` reproduzível end-to-end
5. ✅ Crash simulado (F5 no meio) → app reabre com item "Interrompida" na lista → click finaliza com sucesso
6. ✅ Nenhum componente que consome os hooks foi alterado (exceto `RecordingInterface.tsx` para passar `userId`)
7. ✅ `useBackgroundRecording.ts` **byte-idêntico** ao atual (`git diff` vazio)
8. ✅ Gravações antigas em `.webm` continuam reproduzíveis e transcrevíveis

---

## 6. Decisões confirmadas pelo usuário

| # | Decisão | Status |
|---|---------|--------|
| 1 | ffmpeg WASM (`@ffmpeg/ffmpeg`) na edge function | ✅ Aprovado |
| 2 | Bitrate final: 32 kbps / 16 kHz / mono (Opus) | ✅ Aprovado |
| 3 | Intervalo de flush: 60s | ✅ Aprovado |
| 4 | Não reprocessar gravações antigas em `.webm` | ✅ Aprovado |
| 5 | Lifecycle automático no bucket `recordings-chunks` | ❌ **NÃO implementar** — chunks permanecem indefinidamente para garantir recovery a qualquer tempo. Limpeza só após finalize bem-sucedido ou descarte manual via recovery UI. |

---

*Plano elaborado em 2026-05-17. Decisões confirmadas. Pronto para iniciar Fase 0.*
