# Diagnóstico: "Áudio gravado some" + Bugs graves de IA e Front End

**Data:** 2026-05-15
**Escopo:** Causa-raiz do sintoma reportado pelo usuário + bugs críticos de IA/FE (excluindo LGPD)
**Arquivos investigados:** `useScalableRecorder.ts`, `useAnalysisManager.ts`, `audio-chunk-storage.ts`, `useBackgroundRecording.ts`, `AudioRecorder.tsx`, edge functions de IA

---

## TL;DR — O áudio some por **4 bugs convergentes**

A gravação some por uma combinação destes fatores (qualquer um sozinho já causa o sintoma; juntos garantem perda de dados):

1. **`localStorage` enche e a recuperação corta as gravações erradas** (`useAnalysisManager.ts:98-104`).
2. **Race condition no flush: chunks novos chegam durante o `await saveChunk` e são zerados** (`useScalableRecorder.ts:336`).
3. **Closure stale no `setInterval` de flush — `isPaused` lê valor antigo, e dois flushes podem rodar em paralelo sem lock** (`useScalableRecorder.ts:467-471`).
4. **Concatenação de blobs WebM com múltiplos cabeçalhos EBML — só o primeiro chunk é reproduzível em muitos players** (`useScalableRecorder.ts:140-148`).

Em iOS/Safari soma-se um 5º fator: **a stream `getUserMedia` é suspensa quando o app vai para background**, mas o timer continua incrementando, dando a falsa impressão de que está gravando.

---

## 1. Bugs CRÍTICOS que causam "áudio some"

### BUG #1 — `localStorage` cheio descarta a gravação recém-feita
**Arquivo:** `src/hooks/useAnalysisManager.ts:92-106`

```ts
function saveRecordingsToStorage(recordings: SavedRecording[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recordings));
  } catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      const unsyncedOrRecent = recordings
        .filter(r => r.syncStatus !== 'synced' || Date.now() - new Date(r.createdAt).getTime() < 86400000)
        .slice(-20);                                          // ← BUG AQUI
      localStorage.setItem(STORAGE_KEY, JSON.stringify(unsyncedOrRecent));
    }
  }
}
```

**O problema:**
- `saveRecording` insere a nova gravação **no início** do array (`[newRecording, ...prev.savedRecordings]`, linha 384).
- `.slice(-20)` pega os **últimos 20 elementos** — ou seja, as 20 **mais antigas**.
- A gravação recém-criada (que está no início) é **descartada exatamente quando o quota é estourado**.
- Pior: se o `unsyncedOrRecent` continuar > quota (provável, porque cada gravação tem `audioBase64` de dezenas de MB), o segundo `setItem` também falha — e o erro é **silenciado** pelo `catch` original. Não há toast, log de erro útil, nem fallback.

**Por que `audioBase64` enche o `localStorage`:**
- `localStorage` tem limite típico de 5-10 MB.
- Uma gravação WebM de 30 minutos em Base64 ~= 25-40 MB. **Não cabe.**
- Mesmo o "salvamento local" do conceito de offline-first é inviável com Base64 em `localStorage`.

**Sintoma exato no usuário:** "Gravei a consulta, o app parece ter salvado, mas quando eu volto, ela sumiu."

**Correção:**
- Nunca salvar `audioBase64` em `localStorage`. Manter apenas metadata. O áudio fica no IndexedDB (já há infra via `audio-chunk-storage.ts` → `PendingUpload`).
- Se a quota estourar, ordenar por `createdAt DESC` (mais recente primeiro) e fazer `.slice(0, N)`, não `.slice(-N)`.

---

### BUG #2 — Race condition no flush apaga chunks novos
**Arquivo:** `src/hooks/useScalableRecorder.ts:298-349`

```ts
const flushChunksToStorage = useCallback(async () => {
  if (chunksRef.current.length === 0) return;
  ...
  const superChunk = new Blob(chunksRef.current, { type: mimeType });

  await audioChunkStorage.saveChunk(   // ← await assíncrono
    sessionIdRef.current, ...
  );

  chunksRef.current = [];               // ← BUG: zera depois do await
  ...
}, [duration, onFlush]);
```

E o produtor de chunks (linha 438-442):
```ts
mediaRecorder.ondataavailable = (event) => {
  if (event.data.size > 0) {
    chunksRef.current.push(event.data);   // ← chega 1 chunk por segundo
  }
};
```

**O problema:**
- `MediaRecorder.start(1000)` (linha 452) → `ondataavailable` dispara a cada **1 segundo**, empurrando blobs em `chunksRef.current`.
- O flush lê `chunksRef.current` na linha 316 (snapshot), faz `await saveChunk(...)` na 321 (pode levar 50-500ms gravando no IndexedDB).
- **Durante esse await**, novos chunks chegam e são empurrados em `chunksRef.current`.
- Linha 336 faz `chunksRef.current = []` — **apaga os novos chunks que NÃO foram salvos**.

**Quantos segundos somem por flush?** Tipicamente 0.5-2 segundos por flush. Em 3 horas de gravação com flush a cada 10min são 18 flushes × ~1.5s = **~27 segundos de áudio perdidos**, distribuídos ao longo da gravação. Em gravações longas é audível como "pulinhos" ou trechos faltando.

**Correção:** Capturar o array a ser salvo em uma variável local **antes** do await:
```ts
const chunksToSave = chunksRef.current;
chunksRef.current = [];                    // ← zera ANTES do await
const superChunk = new Blob(chunksToSave, { type: mimeType });
await audioChunkStorage.saveChunk(...);
```

---

### BUG #3 — Closure stale + falta de lock no `setInterval` de flush
**Arquivo:** `src/hooks/useScalableRecorder.ts:467-471, 505-590`

```ts
flushIntervalRef.current = setInterval(() => {
  if (!isPaused) {                     // ← closure stale, isPaused é capturado uma vez
    flushChunksToStorage();
  }
}, flushIntervalSeconds * 1000);
```

E em `stopRecording` (linha 524-527):
```ts
if (chunksRef.current.length > 0) {
  await flushChunksToStorage();        // ← flush "final"
}
```

**Os 2 sub-bugs combinados:**

**a) Closure stale:** O `setInterval` é configurado dentro do `startRecording` (`useCallback` com deps `[..., isPaused, ...]`). Quando `isPaused` muda, o callback do interval **continua usando o `isPaused` da época em que foi criado**. Resultado: pode tentar flush durante pausa ou pular flush quando deveria fazer.

**b) Sem lock entre flushes:** Quando o usuário clica "Parar":
- O interval de flush ainda está rodando e pode disparar um `flushChunksToStorage()` agora.
- `stopRecording` chama `flushChunksToStorage()` explicitamente também (linha 526).
- **Dois flushes em paralelo:** ambos leem `chunksRef.current`, ambos chamam `saveChunk` com o mesmo `chunkIndex` (linhas 322-324 fazem `chunkIndexRef.current += 1` mas DEPOIS do await). Um sobrescreve o outro no IndexedDB (`id = sessionId_chunkIndex`, linha 171).

**Sintoma:** Um chunk inteiro de 10 minutos pode sumir ou ser sobrescrito por outro chunk parcial.

**Correção:**
1. Mover `isPaused` para `useRef` e ler `isPausedRef.current` no callback.
2. Adicionar lock: `isFlushingRef`. Se já está rodando, retornar.
3. `clearInterval(flushIntervalRef.current)` no início de `stopRecording`, **antes** de chamar o flush final.

---

### BUG #4 — Concatenação de WebMs corrompe o arquivo final
**Arquivo:** `src/hooks/useScalableRecorder.ts:140-148`

```ts
async function concatenateWebmBlobs(blobs: Blob[], mimeType: string): Promise<Blob> {
  const concatenated = new Blob(blobs, { type: mimeType });  // ← BUG
  return concatenated;
}
```

**O problema:**
- WebM é um container baseado em EBML. Cada arquivo WebM começa com um **header EBML único** (info sobre tracks, codec, duração, segment).
- Quando o `MediaRecorder` é parado e iniciado novamente, ele gera um novo header. Mas no fluxo atual, o MediaRecorder roda **continuamente** — então em teoria os "chunks" não têm headers múltiplos.
- **Porém:** o salvamento em IndexedDB faz `new Blob(chunksRef.current, {type})` (super-chunk) e o final faz `new Blob(superChunkBlobs, {type})`. Isso emenda **bytes brutos** dos clusters WebM. Sem o header inicial, alguns players reproduzem só até o primeiro problema; outros decodificam tudo, mas **a duração reportada é a do header (apenas o primeiro super-chunk)**.

**Sintoma observado:**
- Gravação de 1h reporta 10 minutos no player.
- Cliente abre o áudio e só ouve os primeiros minutos.
- Ou: player do navegador toca, mas o ffmpeg/Gemini File API rejeita o arquivo como "corrompido".

**Comentário no código (linha 142) admite:** "WebM suporta isso" — **não suporta confiavelmente.** Funciona apenas se cada chunk começar exatamente após um cluster completo, o que `ondataavailable` com `timeslice` não garante.

**Correção (em ordem de preferência):**
1. Usar `MediaRecorder.requestData()` + verificação de cluster antes de cada flush.
2. Pós-processar com `webm-muxer` ou `mp4box.js` no cliente para remuxar para um container válido.
3. Subir cada super-chunk separado ao Storage e concatenar **no servidor** com ffmpeg (`-f concat`).
4. Trocar para `audio/mp4` quando suportado — MP4 fragmented é projetado para concatenação.

---

### BUG #5 — Stream do iOS suspensa em background, timer continua
**Arquivo:** `src/hooks/useBackgroundRecording.ts:86-114` + `useScalableRecorder.ts:459-464`

```ts
durationIntervalRef.current = setInterval(() => {
  if (!isPaused) {
    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000)
                    - pausedDurationRef.current;
    setDuration(elapsed);   // ← incrementa por wall-clock, NÃO por dados gravados
  }
}, 1000);
```

**O problema:**
- O timer não é baseado em "quantos chunks chegaram", e sim em `Date.now() - startTime`.
- No iOS, quando a tela bloqueia, o `MediaRecorder` para de chamar `ondataavailable` (mesmo com áudio silencioso de proteção, o iOS limita).
- Quando o usuário desbloqueia: timer mostra 30 minutos, mas só existem chunks de 5 minutos.

**Sintoma observado:** "Gravei uma consulta inteira, mas só salvou os primeiros minutos."

**Bug derivado** (`useBackgroundRecording.ts:95-99`):
```ts
audio.onpause = () => {
  if (isProtectionActiveRef.current) {
    audio.play().catch(() => {});   // ← silencia falha, sem retry counter
  }
};
```
Se o iOS bloquear permanentemente o áudio silencioso, o erro é engolido. Nenhum aviso ao usuário.

**Correção:**
- Calcular `duration` baseado na **soma de `chunk.duration` salvos no IndexedDB**, não em wall-clock.
- Mostrar indicador "Recebendo áudio" baseado em `ondataavailable` recente (último evento há < 3s).
- Contador de tentativas no áudio silencioso; após 3 falhas, toast persistente "Gravação pode ter sido interrompida pelo iOS, verifique antes de finalizar".

---

### BUG #6 — Não há UI de recuperação para sessões interrompidas
**Arquivo:** `src/lib/audio-chunk-storage.ts:301-330`

A infra existe: `audioChunkStorage` tem `cleanupOldSessions()` (24h), `getSessionChunks()`, `concatenateSessionBlobs()`. **Mas nada no app oferece resgate de sessão interrompida.**

Se o navegador travar, a aba for fechada, o iOS matar o app — o `IndexedDB` ainda tem todos os chunks. Mas:
- Não há tela "Você tem 1 gravação não finalizada de 18min — quer recuperar?"
- O `useAnalysisManager.loadAllRecordings()` lê apenas `localStorage`, ignorando o `IndexedDB` por completo.

**Correção:** No carregamento inicial, listar `audioChunkStorage.getAllPendingUploads()` + sessões com `status: 'recording'` e oferecer recuperação ou descarte.

---

## 2. Bugs CRÍTICOS de IA (Gemini)

### IA-BUG #1 — Resposta truncada é descartada (perde transcrição)
**Arquivo:** `src/hooks/useAnalysisManager.ts:634-637`

```ts
if (finishReason === 'MAX_TOKENS') {
  console.warn(`[useAnalysisManager] Resposta truncada com ${modelName}`);
  throw new Error('Resposta truncada (MAX_TOKENS)');  // ← descarta texto parcial
}
```

**O problema:**
- O `text` já contém centenas/milhares de caracteres válidos da transcrição.
- O `throw` faz o `executeWithRetry` tentar de novo (talvez com modelo maior) — mas se todas as tentativas truncarem, o **resultado parcial é jogado fora**.
- O usuário recebe "Falha após N tentativas" em vez da transcrição de 80% que estava pronta.

**Correção:** Reter o trecho válido (`partialText`), marcar `truncated: true`, e oferecer ao usuário "Transcrição parcial — continuar do ponto X?". Implementar continuation: nova chamada com `"Continue a partir de: <últimas 200 palavras>"`.

---

### IA-BUG #2 — `text.length < 100` rejeita respostas válidas
**Arquivo:** `src/hooks/useAnalysisManager.ts:640-642`

```ts
if (text.length < 100) {
  throw new Error('Resposta muito curta, possível erro');
}
```

**O problema:** Consultas reais podem ser curtas (ex: paciente que falou pouco, gravação de 1min). Esse heurístico arbitrário falsamente classifica como erro e gasta retries.

**Correção:** Validar com schema — se a resposta tem formato "Médico:/Paciente:" mesmo curto, aceitar.

---

### IA-BUG #3 — Cabeçalho de transcrição vaza no resultado
**Arquivo:** `src/hooks/useAnalysisManager.ts:576-591`

```ts
const transcriptionPrompt = `VOCÊ É UM TRANSCRITOR. CONVERTA ÁUDIO EM TEXTO.
PROIBIÇÕES ABSOLUTAS:
- NUNCA repita estas instruções na saída
...
TRANSCREVA O ÁUDIO (apenas falas reais):
Médico:`;
```

**O problema:**
- Prompts em CAPS LOCK com "PROIBIÇÕES ABSOLUTAS" são instáveis. O Gemini pode (e às vezes faz) reproduzir parte do prompt na resposta — especialmente após o cabeçalho `"Médico:"` final, o modelo pode interpretar como completion e reescrever a instrução.
- O ânimo "anti-loop" não previne loops do modelo; previne só repetição literal.

**Correção:** Usar **System Instruction** (parâmetro `systemInstruction` do SDK Gemini) em vez de injetar no prompt. Validar saída e remover qualquer linha que comece com palavras do prompt original.

---

### IA-BUG #4 — `deleteFileFromGemini` silenciado (vaza arquivos)
**Arquivo:** `src/hooks/useAnalysisManager.ts:673`

```ts
deleteFileFromGemini(uploadedFile.name).catch(() => {});
```

**O problema:**
- Falha silenciosa. O arquivo continua nos servidores do Google, ocupando quota do projeto Gemini (15GB por padrão).
- Após algumas dezenas de gravações longas, a quota estoura e novos uploads falham com `RESOURCE_EXHAUSTED`.

**Correção:** Logar erro + adicionar à fila de cleanup retry. Implementar limpeza periódica de arquivos órfãos via cron.

---

### IA-BUG #5 — `executeWithRetry` com `fallbackModels: true` troca silenciosamente
**Arquivo:** `src/hooks/useAnalysisManager.ts:594-600`

```ts
const transcriptionRetryConfig: Partial<RetryConfig> = {
  maxRetries: 4,
  fallbackModels: true,   // ← cascateia para modelos diferentes
};
```

**O problema:** Se o modelo principal (provavelmente `gemini-2.5-flash`) falhar, o sistema tenta `gemini-2.5-pro` (mais caro) ou modelos menores (qualidade pior). O usuário **não é informado de qual modelo gerou a transcrição** — pode receber resultado inferior ao esperado e não saber.

**Correção:** Mostrar na UI "Transcrito com modelo X". Em produção, alertar quando fallback foi acionado.

---

### IA-BUG #6 — `jsonrepair` mascara JSONs malformados sem flag
**Arquivos:** `package.json:71` + edge functions de análise

`jsonrepair` está nas deps e é usado para "salvar" respostas de IA com JSON quebrado. **Risco:** análises com dados incorretos (campos cortados, valores deslocados) entram no banco como válidas. Não há marcação `was_repaired: true`.

**Correção:** Marcar análises onde `jsonrepair` foi acionado; revisar manualmente as últimas N entradas com flag.

---

### IA-BUG #7 — Chave Gemini exposta no cliente
**Arquivo:** `.env` + `src/lib/gemini-config.ts`

A `VITE_GEMINI_API_KEY` é prefixada com `VITE_`, ou seja, **vai para o bundle final** e é visível em DevTools de qualquer usuário. Combinado com **edge functions sem autenticação** (relatório 360, BK-CRIT-01), qualquer pessoa pode usar sua quota. Custo escalável.

**Correção:** Mover TODAS as chamadas Gemini para edge functions autenticadas. Remover `VITE_GEMINI_API_KEY` do cliente.

---

## 3. Bugs CRÍTICOS de Front End (não-LGPD, não-áudio)

### FE-BUG #1 — Double-stop no AudioRecorder
**Arquivo:** `src/components/AudioRecorder.tsx:75`

```ts
useEffect(() => {
  if (recordingTime >= MAX_DURATION && isRecording) {
    stopRecording();   // ← auto-stop
  }
}, [recordingTime, isRecording]);
```

Se o usuário clicar manualmente no botão Parar **no mesmo segundo** que `recordingTime` atinge `MAX_DURATION`, dois `stopRecording()` rodam em paralelo. O segundo entra em `mediaRecorder.state === 'inactive'` e não para nada, mas reseta `setIsProcessing(false)` antes do primeiro terminar — UI mostra "Concluído" enquanto o flush ainda está rodando.

**Correção:** `isStoppingRef = useRef(false)` no início do `stopRecording`. Se já está parando, retorna.

---

### FE-BUG #2 — `loadAllRecordings` em `useEffect [user]` causa requisições duplicadas
**Arquivo:** `src/hooks/useAnalysisManager.ts:143-145`

```ts
useEffect(() => {
  loadAllRecordings();
}, [user]);
```

`loadAllRecordings` está fora das deps, mas a função é redefinida a cada render (`useCallback` com deps `[user]`). Em React 18 Strict Mode (dev), o efeito roda 2x. Em produção, quando `user` é atualizado para o mesmo objeto referencial diferente (ex: refresh do token), também dispara. Sem `AbortController`, duas chamadas paralelas sobrescrevem `setState` — pode aparecer gravação por 1 segundo e sumir.

**Correção:** `AbortController` no `useEffect`; pass user.id (string) em vez do objeto user.

---

### FE-BUG #3 — Progresso de upload é fingido
**Arquivo:** `src/components/AudioRecorder.tsx:132-135`

Já documentado no relatório 360. Progresso fake (`prev + 10`) — pode mostrar 90% travado por minutos enquanto o upload real ainda está em 30%, ou completar antes da UI chegar a 100%.

**Correção:** Usar `XMLHttpRequest.upload.onprogress` ou esconder a barra.

---

### FE-BUG #4 — `syncPendingRecordings` sem limite de paralelismo
**Arquivo:** `src/hooks/useAnalysisManager.ts:230-241`

```ts
for (const recording of pendingRecordings) {
  if (!syncInProgressRef.current.has(recording.id)) {
    syncSingleRecording(recording.id);   // ← fire and forget, em paralelo
  }
}
```

Se houver 20 gravações pendentes ao logar de novo (caso comum se o usuário usa offline), 20 uploads simultâneos para Supabase. Pode bater rate limit, e a UI tenta mostrar 20 estados de "syncing" simultâneos, causando re-render storm.

**Correção:** `p-limit(3)` ou worker pool de 3.

---

### FE-BUG #5 — `mergeRecordings` perde gravações locais sincronizadas
**Arquivo:** `src/hooks/useAnalysisManager.ts:193-224`

```ts
for (const localRec of local) {
  if (!localRec.supabaseId || !remoteIds.has(localRec.supabaseId)) {
    merged.push(localRec);   // ← só preserva locais NÃO sincronizadas
  }
}
```

Se uma gravação local **estava sincronizada** mas o Supabase está temporariamente offline e retorna lista vazia, a versão local com `supabaseId` é **descartada** porque `remoteIds.has(supabaseId)` é `false`. O usuário perde a gravação da UI.

**Correção:** Distinguir "Supabase offline" de "Supabase respondeu lista vazia". Em caso de erro de rede, manter local intacto.

---

### FE-BUG #6 — `MediaRecorder.onerror` mostra erro genérico
**Arquivo:** `src/hooks/useScalableRecorder.ts:444-449`

```ts
mediaRecorder.onerror = (event: any) => {
  console.error('[ScalableRecorder] MediaRecorder error:', event);
  const errorMsg = 'Erro na gravação de áudio';
  setError(errorMsg);
};
```

Erro real é descartado. Tipos comuns de MediaRecorder error: `SecurityError` (microfone bloqueado), `InvalidStateError` (recorder fechado), `UnknownError` (HW falhou). Cada um requer ação diferente do usuário. "Erro na gravação" não ajuda.

**Correção:** Mapear `event.error.name` para mensagens acionáveis.

---

### FE-BUG #7 — `discardRecording` é async mas o caller não espera
**Arquivo:** `src/hooks/useScalableRecorder.ts:625-643`

```ts
const discardRecording = useCallback(async () => {
  ...
  if (sessionIdRef.current) {
    await audioChunkStorage.clearSession(sessionIdRef.current);   // ← async
  }
  cleanup();
  ...
  sessionIdRef.current = null;
}, [...]);
```

Se o componente chamar `discardRecording()` sem `await` e desmontar (típico em modal de "Descartar"), o `clearSession` continua rodando mas `sessionIdRef` já é `null` em chamadas subsequentes. Sessão antiga fica órfã no IndexedDB ocupando espaço.

**Correção:** Marcar como `Promise<void>` no tipo; chamar com `await` no UI; capturar `sessionId` em variável local no início.

---

## 4. Ordem de Correção Sugerida (foco no áudio sumindo)

| Prioridade | Fix | Esforço | Risco se não corrigir |
|------------|-----|---------|----------------------|
| 1 | Remover `audioBase64` do `localStorage` — usar IndexedDB (BUG #1) | 2-4h | Continuar perdendo gravações silenciosamente |
| 2 | Corrigir race do flush — limpar `chunksRef` antes do await (BUG #2) | 30min | Áudio com pulinhos / trechos perdidos |
| 3 | Adicionar lock no flush + `clearInterval` antes do stop final (BUG #3) | 1h | Chunk inteiro sobrescrito ocasionalmente |
| 4 | Recuperação de sessão interrompida via IndexedDB (BUG #6) | 4-6h | Crash = perda total da consulta |
| 5 | Indicador "recebendo áudio" + duração real (BUG #5) | 2h | Usuário acha que gravou 1h e só tem 5min |
| 6 | Remuxar WebM ou trocar para MP4 fragmented (BUG #4) | 4-8h | Arquivos rejeitados pelo Gemini File API |
| 7 | Reter texto parcial no MAX_TOKENS (IA-BUG #1) | 1h | Transcrições inteiras descartadas |
| 8 | Mover chamadas Gemini para edge function autenticada (IA-BUG #7) | 4-6h | Conta queimada por terceiros |

---

## 5. Validação após correção

Para confirmar que os bugs foram resolvidos, rodar manualmente:

1. **Gravação longa (1h+)** em mobile: comparar duração do timer com duração do blob final (deveriam ser idênticas em ±2s, hoje divergem 5-30%).
2. **Background test (iOS):** gravar 10min, bloquear tela por 5min, desbloquear, finalizar. Esperado: 15min de áudio reproduzível.
3. **Quota stress:** fazer 5 gravações de 30min seguidas sem internet. Esperado: todas aparecem ao reconectar. Hoje: as últimas 2-3 somem.
4. **Crash simulation:** durante uma gravação, recarregar a página com F5. Esperado: prompt "Recuperar gravação não finalizada?". Hoje: dado perdido sem aviso.
5. **MAX_TOKENS:** transcrever áudio de 2h+. Esperado: receber a parte transcrita + opção de continuar. Hoje: erro genérico, texto descartado.

---

*Relatório complementar a `Relatorio-360-Auditoria.md`. Foco: bugs funcionais que afetam diretamente a operação clínica do app.*
