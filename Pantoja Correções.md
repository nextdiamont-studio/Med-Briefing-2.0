# Pantoja Correções — Plano de Correção do Sistema de Gravação

> Diagnóstico realizado em 29/05/2026. Documento interno — não commitar.

---

## Contexto

O sistema de gravação possui **dois fluxos independentes** que coexistem no projeto:

| Fluxo | Componente de entrada | Hook utilizado | Destino dos dados |
|---|---|---|---|
| **Principal** | `RecordingModal` (via `RecordingsPage`) | `useScalableRecorder` | Supabase Storage + banco `recordings` |
| **Legado** | `RecordingInterface` | `useSimpleRecorder` | Memória local via `useAnalysisManager` |

A maioria dos bugs afeta o fluxo principal. O "sumiço" de gravações na PWA tem causa-raiz identificada: falha silenciosa na edge function `finalize-recording` combinada com listeners zumbi que podem interromper a proteção de background no iOS.

---

## Bugs Mapeados

| # | Severidade | Arquivo | Descrição curta |
|---|---|---|---|
| B1 | 🔴 Crítico | `useBackgroundRecording.ts` | Listener zumbi de `visibilitychange` |
| B2 | 🔴 Crítico | `useSimpleRecorder.ts` | Closure stale no timer + `pausedDurationRef` nunca atualizado |
| B3 | 🔴 Crítico | `RecordingModal.tsx` + `useScalableRecorder.ts` | WakeLock duplicado |
| B4 | 🟡 Moderado | `RecordingModal.tsx:248` | `duration_seconds` usa state do componente, não `result.duration` |
| B5 | 🟡 Moderado | `RecordingInterface.tsx:272` | `mimeType` hardcoded como `'audio/wav'` mesmo quando blob é WebM |
| B6 | 🟡 Minor | `RecordingInterface.tsx:314` | Memory leak: ObjectURL nunca revogado ao desmontar |

---

## Fases de Correção

### Fase 1 — Críticos (B1, B2, B3)
**Objetivo:** Eliminar as causas diretas de perda/interrupção de gravação.

---

### Fase 2 — Moderados e Minor (B4, B5, B6)
**Objetivo:** Corrigir inconsistências de dados e limpeza de memória.

---

## Detalhamento por Bug

---

### B1 — Listener zumbi de `visibilitychange`

**Arquivo:** `src/hooks/useBackgroundRecording.ts` (linha 318) + `src/hooks/useScalableRecorder.ts` (linhas 300–308)

**Causa raiz:**

Os callbacks `onBackgroundEnter` e `onBackgroundExit` são passados inline no `useScalableRecorder`:

```typescript
// useScalableRecorder.ts — atual (problemático)
useBackgroundRecording({
  onBackgroundEnter: () => { console.log('...') }, // nova referência a cada render
  onBackgroundExit:  () => { console.log('...') }, // nova referência a cada render
  onError: (err) => { ... }
});
```

Isso faz `handleVisibilityChange` (que depende dessas callbacks via `useCallback`) ser recriado a cada render. Quando `stopBackgroundProtection` chama `removeEventListener('visibilitychange', handleVisibilityChange)`, a referência passada é a versão atual (nova), não a versão que foi adicionada — o listener antigo nunca é removido.

**Correção:**

1. Estabilizar as callbacks com `useCallback` antes de passá-las para `useBackgroundRecording`:

```typescript
// useScalableRecorder.ts — CORRIGIDO
const handleBgEnter = useCallback(() => {
  console.log('[ScalableRecorder] App entrou em background durante gravação');
}, []);

const handleBgExit = useCallback(() => {
  console.log('[ScalableRecorder] App voltou do background');
}, []);

const handleBgError = useCallback((err: Error) => {
  console.warn('[ScalableRecorder] Erro na proteção de background:', err);
}, []);

const {
  startBackgroundProtection,
  stopBackgroundProtection,
} = useBackgroundRecording({
  onBackgroundEnter: handleBgEnter,
  onBackgroundExit:  handleBgExit,
  onError:           handleBgError,
});
```

2. Como reforço defensivo, usar `useRef` para armazenar o handler dentro de `useBackgroundRecording` e garantir que o mesmo handle seja removido:

```typescript
// useBackgroundRecording.ts — CORRIGIDO (reforço)
const visibilityHandlerRef = useRef<() => void>(handleVisibilityChange);
useEffect(() => {
  visibilityHandlerRef.current = handleVisibilityChange;
}, [handleVisibilityChange]);

// Em startBackgroundProtection:
const stableHandler = () => visibilityHandlerRef.current();
visibilityHandlerStableRef.current = stableHandler;
document.addEventListener('visibilitychange', stableHandler);

// Em stopBackgroundProtection:
if (visibilityHandlerStableRef.current) {
  document.removeEventListener('visibilitychange', visibilityHandlerStableRef.current);
  visibilityHandlerStableRef.current = null;
}
```

**Arquivos a editar:**
- `src/hooks/useScalableRecorder.ts` — linhas 299–309
- `src/hooks/useBackgroundRecording.ts` — linhas 290–380

---

### B2 — Closure stale + `pausedDurationRef` em `useSimpleRecorder`

**Arquivo:** `src/hooks/useSimpleRecorder.ts` (linhas 334–339, 435–460)

**Causa raiz — parte A (timer):**

```typescript
// Atual (problemático)
durationIntervalRef.current = setInterval(() => {
  if (!isPaused) { // stale closure: isPaused capturado quando startRecording foi criado
    setDuration(...);
  }
}, 1000);
```

Quando o usuário pausa a gravação, `isPaused` no closure ainda é `false` (valor do momento em que `startRecording` executou), então o timer continua contando o tempo pausado.

**Correção — parte A:** Adicionar `isPausedRef` da mesma forma que o `useScalableRecorder` faz:

```typescript
// useSimpleRecorder.ts — CORRIGIDO
const isPausedRef = useRef<boolean>(false);

// No setInterval:
durationIntervalRef.current = setInterval(() => {
  if (!isPausedRef.current) { // usa ref, nunca fica stale
    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000) - pausedDurationRef.current;
    setDuration(elapsed);
  }
}, 1000);
```

**Causa raiz — parte B (`pausedDurationRef`):**

As funções `pauseRecording` e `resumeRecording` nunca atualizam `pausedDurationRef`, então o tempo de pausa é somado à duração total.

**Correção — parte B:** Registrar o timestamp de início da pausa e subtrair ao retomar:

```typescript
// Adicionar ref
const pauseStartRef = useRef<number>(0);

// pauseRecording — CORRIGIDO
const pauseRecording = useCallback(() => {
  if (!isRecording || isPaused || !mediaRecorderRef.current) return;
  if (mediaRecorderRef.current.state === 'recording') {
    mediaRecorderRef.current.pause();
    isPausedRef.current = true;
    pauseStartRef.current = Date.now(); // registra quando pausou
    setIsPaused(true);
  }
}, [isRecording, isPaused]);

// resumeRecording — CORRIGIDO
const resumeRecording = useCallback(() => {
  if (!isRecording || !isPaused || !mediaRecorderRef.current) return;
  if (mediaRecorderRef.current.state === 'paused') {
    mediaRecorderRef.current.resume();
    isPausedRef.current = false;
    // acumula o tempo que ficou pausado
    pausedDurationRef.current += Math.floor((Date.now() - pauseStartRef.current) / 1000);
    pauseStartRef.current = 0;
    setIsPaused(false);
  }
}, [isRecording, isPaused]);
```

**Arquivos a editar:**
- `src/hooks/useSimpleRecorder.ts` — linhas 232–245 (refs), 333–340 (timer), 435–460 (pause/resume)

---

### B3 — WakeLock duplicado

**Arquivos:** `src/components/RecordingModal.tsx` (linhas 72–98) + `src/hooks/useScalableRecorder.ts` (linhas 587–595)

**Causa raiz:**

O `RecordingModal` solicita um WakeLock próprio (linha 72–98) e o `useScalableRecorder` solicita outro separado (linhas 587–595). São dois handles independentes:

- `RecordingModal.wakeLockRef` — solicitado em `startRecording()`, liberado em `releaseWakeLock()`
- `useScalableRecorder.wakeLockRef` — solicitado dentro de `startRecording` do hook, liberado em `cleanup()`

Além de duplicar recursos, alguns dispositivos têm quota por origem para WakeLocks. Se o segundo for recusado silenciosamente, o código do modal pensa que está protegido mas não está.

**Correção:**

Remover o WakeLock do `RecordingModal` e deixar a responsabilidade **exclusivamente** no `useScalableRecorder`, que já exporta `isRecording` como indicador. O hook já gerencia o ciclo de vida correto do WakeLock junto com o cleanup da gravação.

```typescript
// RecordingModal.tsx — remover completamente:
// - wakeLockRef (linha 69)
// - requestWakeLock() (linhas 72–85)
// - releaseWakeLock() (linhas 88–98)
// - chamadas a requestWakeLock() em startRecording (linha 146)
// - chamadas a releaseWakeLock() em stopRecording (linhas 177, 164)
// - useEffect de cleanup do WakeLock (linhas 125–129)
```

**Arquivos a editar:**
- `src/components/RecordingModal.tsx` — remover todo o bloco de WakeLock (linhas 69–98, 125–129, 146, 164, 177)

---

### B4 — `duration_seconds` usa state do componente

**Arquivo:** `src/components/RecordingModal.tsx` (linhas 169–218, 221–300)

**Causa raiz:**

`stopRecording` chama `stopSimpleRecording()` que retorna `result` com `result.duration`, mas passa apenas `result.blob` para `handleRecordingComplete`. Dentro de `handleRecordingComplete`, `duration_seconds` usa `recordingDuration` (estado React do componente), que pode estar 1–2 segundos defasado:

```typescript
// Atual
const handleRecordingComplete = async (blob: Blob) => { // só recebe blob
  ...
  await supabase.from('recordings').insert({
    duration_seconds: recordingDuration, // estado defasado
  });
};
```

**Correção:**

Passar `duration` como parâmetro explícito para `handleRecordingComplete`:

```typescript
// CORRIGIDO
const handleRecordingComplete = async (blob: Blob, duration: number) => {
  ...
  await supabase.from('recordings').insert({
    duration_seconds: duration, // valor exato do resultado do hook
  });
};

// Em stopRecording:
const result = await stopSimpleRecording();
if (result) {
  ...
  await handleRecordingComplete(result.blob, result.duration); // passa duration
}
```

**Arquivos a editar:**
- `src/components/RecordingModal.tsx` — assinatura de `handleRecordingComplete` e chamadas

---

### B5 — `mimeType` hardcoded como `'audio/wav'`

**Arquivo:** `src/components/RecordingInterface.tsx` (linha 272)

**Causa raiz:**

O `useSimpleRecorder` tenta converter para WAV mas em caso de falha retorna o blob original (WebM/MP4). O `RecordingInterface` sempre passa `mimeType: 'audio/wav'` independente do tipo real do blob, o que pode quebrar a transcrição downstream:

```typescript
// Atual (problemático)
saveRecording({
  audioBase64: base64,
  mimeType: 'audio/wav', // hardcoded
});
```

**Correção:**

Usar o `type` do blob retornado ou um fallback mais seguro:

```typescript
// CORRIGIDO
const blobMimeType = recordedBlob.type || 'audio/webm';

saveRecording({
  audioBase64: base64,
  mimeType: blobMimeType, // tipo real do blob
});
```

**Arquivos a editar:**
- `src/components/RecordingInterface.tsx` — linha 272

---

### B6 — Memory leak de ObjectURL ao desmontar

**Arquivo:** `src/components/RecordingInterface.tsx` (linhas 314–319)

**Causa raiz:**

O `useEffect` de cleanup tem dependências vazias (`[]`), então `recordedUrl` no closure é sempre o valor inicial (`null`). Se o componente desmontar com uma gravação pronta não salva, a URL nunca é revogada:

```typescript
// Atual (problemático)
useEffect(() => {
  return () => {
    if (recognitionRef.current) recognitionRef.current.stop();
    if (recordedUrl) URL.revokeObjectURL(recordedUrl); // recordedUrl é null aqui
  };
}, []); // deps vazia → closure captura estado inicial
```

**Correção:**

Usar uma ref para manter o valor atual da URL e revogá-la corretamente:

```typescript
// CORRIGIDO — adicionar ref
const recordedUrlRef = useRef<string | null>(null);

// Sincronizar ref com state sempre que mudar
useEffect(() => {
  recordedUrlRef.current = recordedUrl;
}, [recordedUrl]);

// Cleanup ao desmontar
useEffect(() => {
  return () => {
    if (recognitionRef.current) recognitionRef.current.stop();
    if (recordedUrlRef.current) URL.revokeObjectURL(recordedUrlRef.current);
  };
}, []); // agora seguro usar deps vazia pois usa ref
```

**Arquivos a editar:**
- `src/components/RecordingInterface.tsx` — linhas 160–165 (adicionar ref), 314–319 (cleanup)

---

## Ordem de Execução Recomendada

```
Fase 1 (Críticos — fazer primeiro, são interdependentes)
  └─ B1: useBackgroundRecording.ts + useScalableRecorder.ts
  └─ B3: RecordingModal.tsx (remover WakeLock duplicado)
  └─ B2: useSimpleRecorder.ts (timer + pause/resume)

Fase 2 (Moderados/Minor — fazer na sequência)
  └─ B4: RecordingModal.tsx (duration_seconds)
  └─ B5: RecordingInterface.tsx (mimeType)
  └─ B6: RecordingInterface.tsx (ObjectURL leak)
```

**Estimativa:** Fase 1 → ~45 min | Fase 2 → ~20 min | Total → ~1h05m

---

## Testes após correção

- [ ] Gravar 2 minutos, pausar 30s, retomar, parar → duração salva deve ser ~2 min (não 2min30s)
- [ ] Gravar no PWA iOS, bloquear tela 1 minuto, desbloquear → gravação ainda ativa
- [ ] Gravar, fechar modal sem salvar, abrir novamente → sem erros no console sobre WakeLock
- [ ] Gravar em conexão ruim → ao parar, deve mostrar erro claro e não "sumir"
- [ ] Navegar para outra página com gravação pronta → sem erros de URL revogada no console

---

*Documento criado em 29/05/2026 — uso interno apenas.*
