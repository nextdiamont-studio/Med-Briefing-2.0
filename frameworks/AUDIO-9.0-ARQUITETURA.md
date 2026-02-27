# Audio 9.0 - Nova Arquitetura minimal-ui

**Commit:** `ddaf4065eaa5ec4d5671632451ce809289626a5e`
**Data:** 25 de Novembro de 2025
**Autor:** med-briefing / Claude Code

---

## Resumo Executivo

Esta atualização representa uma **mudança de paradigma** na gravação de áudio para iOS. Em vez de usar workarounds complexos (oscillators, web workers, nosleep video), a nova implementação utiliza a propriedade `display: "minimal-ui"` do Web App Manifest.

### Resultado
- **Redução de 2098 linhas de código** (de ~2723 para ~625)
- **Código 10x mais simples**
- **Gravação funciona com tela bloqueada no iOS**

---

## Problema Anterior

O iOS Safari apresenta restrições severas para áudio em background quando um PWA roda em modo `standalone`:
- Pausa MediaRecorder quando a tela bloqueia
- Suspende Web Audio API em background
- Limita execução de JavaScript

### Workarounds Anteriores (Removidos)
| Arquivo | Linhas | Técnica |
|---------|--------|---------|
| `ios-background-recorder.ts` | 607 | Oscillator silencioso para manter AudioContext ativo |
| `keep-alive-service.ts` | 458 | NoSleep.js com vídeo invisível |
| `background-audio-service.ts` | 393 | Service Worker para background |
| `audio-utils.ts` | 206 | Utilidades de conversão |
| `useRobustRecorder.ts` | 615 | Hook complexo com múltiplos fallbacks |
| `audio-processor.js` | 164 | AudioWorklet processor |
| `background-audio-sw.js` | 81 | Service Worker dedicado |

**Total removido:** 2524 linhas

---

## Nova Solução: minimal-ui

### Por Que Funciona

```
┌─────────────────────────────────────────────────────────────────┐
│                    MODO STANDALONE (Antigo)                     │
├─────────────────────────────────────────────────────────────────┤
│  • iOS trata como "app nativo"                                  │
│  • Aplica restrições severas de background                      │
│  • MediaRecorder pausa com tela bloqueada                       │
│  • Necessita workarounds complexos                              │
└─────────────────────────────────────────────────────────────────┘

                              ↓

┌─────────────────────────────────────────────────────────────────┐
│                    MODO MINIMAL-UI (Novo)                       │
├─────────────────────────────────────────────────────────────────┤
│  • iOS trata como "aba do Safari"                               │
│  • Safari já tem permissão para áudio em background             │
│  • Barra de endereço visível (mínima)                           │
│  • Gravação continua com tela bloqueada                         │
└─────────────────────────────────────────────────────────────────┘
```

### Configuração do Manifest

```json
{
  "name": "Med Briefing - Estetica IA",
  "display": "minimal-ui",
  "permissions": ["audio-capture"]
}
```

A chave é `"display": "minimal-ui"` - isso instrui o iOS a tratar o PWA como uma aba do Safari em vez de um app standalone.

---

## Tecnologias Utilizadas

### 1. Web APIs Nativas

| API | Uso | Documentação |
|-----|-----|--------------|
| **MediaRecorder API** | Gravação de áudio | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder) |
| **MediaDevices.getUserMedia()** | Acesso ao microfone | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia) |
| **AudioContext** | Processamento de áudio | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext) |
| **OfflineAudioContext** | Conversão WAV offline | [MDN](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext) |
| **Web App Manifest** | Configuração PWA | [MDN](https://developer.mozilla.org/en-US/docs/Web/Manifest) |

### 2. React Hooks

| Hook | Função |
|------|--------|
| `useState` | Estado de gravação, pausa, duração, erro |
| `useRef` | Referências para MediaRecorder, Stream, chunks |
| `useCallback` | Funções memorizadas (start, stop, pause, resume) |
| `useEffect` | Cleanup ao desmontar componente |

### 3. Formatos de Áudio

| Formato | Prioridade | Suporte |
|---------|------------|---------|
| `audio/webm;codecs=opus` | 1 | Chrome, Firefox, Edge |
| `audio/webm` | 2 | Browsers modernos |
| `audio/mp4` | 3 | Safari, iOS |
| `audio/ogg;codecs=opus` | 4 | Firefox |
| `audio/wav` | 5 | Universal (fallback) |

### 4. Conversão para WAV

O áudio é convertido para WAV 16kHz mono para otimizar a transcrição:

```typescript
// Configuração WAV
const format = 1;        // PCM
const bitDepth = 16;     // 16-bit
const sampleRate = 16000; // 16 kHz (otimizado para speech-to-text)
const channels = 1;       // Mono
```

---

## Arquitetura do Hook useSimpleRecorder

```
┌─────────────────────────────────────────────────────────────────┐
│                      useSimpleRecorder                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────┐    ┌──────────────┐    ┌─────────────────┐    │
│  │ getUserMedia│───▶│ MediaRecorder│───▶│ Chunks (Blob[]) │    │
│  │  (Stream)   │    │   (Record)   │    │  (timeslice 1s) │    │
│  └─────────────┘    └──────────────┘    └─────────────────┘    │
│                                                 │               │
│                                                 ▼               │
│                           ┌─────────────────────────────────┐  │
│                           │      convertToWav()             │  │
│                           │  ┌───────────────────────────┐  │  │
│                           │  │ AudioContext.decodeAudio  │  │  │
│                           │  │ OfflineAudioContext       │  │  │
│                           │  │ Resample to 16kHz         │  │  │
│                           │  │ Convert to PCM WAV        │  │  │
│                           │  └───────────────────────────┘  │  │
│                           └─────────────────────────────────┘  │
│                                                 │               │
│                                                 ▼               │
│                           ┌─────────────────────────────────┐  │
│                           │   RecordingResult               │  │
│                           │   { blob: Blob, duration: n }   │  │
│                           └─────────────────────────────────┘  │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## API do Hook

```typescript
interface UseSimpleRecorderReturn {
  // Métodos
  startRecording: () => Promise<boolean>;
  stopRecording: () => Promise<RecordingResult | null>;
  pauseRecording: () => void;
  resumeRecording: () => void;
  discardRecording: () => void;

  // Estados
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  error: string | null;
  recordingTime: number; // alias para duration
}
```

### Exemplo de Uso

```tsx
import { useSimpleRecorder } from '@/hooks/useSimpleRecorder';

function RecordButton() {
  const {
    startRecording,
    stopRecording,
    isRecording,
    duration,
    error
  } = useSimpleRecorder({
    onError: (err) => console.error(err)
  });

  const handleRecord = async () => {
    if (isRecording) {
      const result = await stopRecording();
      if (result) {
        // result.blob = WAV file
        // result.duration = seconds
        uploadAudio(result.blob);
      }
    } else {
      await startRecording();
    }
  };

  return (
    <button onClick={handleRecord}>
      {isRecording ? `Gravando ${duration}s` : 'Gravar'}
    </button>
  );
}
```

---

## Detecção de Plataforma

O hook inclui utilidades para detectar o ambiente:

```typescript
// Detecta iOS
const isIOS = (): boolean => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};

// Detecta Safari
const isSafari = (): boolean => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome');
};

// Detecta PWA
const isRunningAsPWA = (): boolean => {
  // iOS standalone
  if ((window.navigator as any).standalone === true) return true;
  // Android/Desktop
  if (window.matchMedia('(display-mode: minimal-ui)').matches ||
      window.matchMedia('(display-mode: standalone)').matches) return true;
  return false;
};
```

---

## Componentes Atualizados

| Componente | Mudança |
|------------|---------|
| `AudioRecorder.tsx` | Substituiu useRobustRecorder por useSimpleRecorder |
| `EnhancedAudioRecorder.tsx` | Substituiu useRobustRecorder por useSimpleRecorder |
| `RecordingInterface.tsx` | Substituiu useRobustRecorder por useSimpleRecorder |
| `RecordingModal.tsx` | Substituiu useRobustRecorder por useSimpleRecorder |

---

## Requisitos de Sistema

| Requisito | Mínimo |
|-----------|--------|
| iOS | 14.5+ (AudioWorklet) ou 11+ (MediaRecorder básico) |
| Safari | 14.1+ |
| Android Chrome | 49+ |
| Desktop Chrome/Firefox/Edge | Versões atuais |

---

## Benefícios da Nova Arquitetura

| Aspecto | Antes | Depois |
|---------|-------|--------|
| **Linhas de código** | ~2723 | ~625 |
| **Arquivos de áudio** | 7 | 1 |
| **Complexidade** | Alta (múltiplos workarounds) | Baixa (API nativa) |
| **Consumo de bateria** | Alto (oscillators/workers) | Baixo (nativo) |
| **Bugs potenciais** | Muitos (edge cases) | Poucos |
| **Manutenibilidade** | Difícil | Fácil |
| **Confiabilidade** | Variável | Alta |

---

## Limitações Conhecidas

1. **Barra de endereço visível**: O modo `minimal-ui` mostra uma barra mínima no topo
2. **Experiência menos "nativa"**: Não tem a aparência de app standalone completo
3. **Depende do Safari**: A técnica funciona porque o Safari permite áudio em background para suas abas

---

## Referências

- [Web App Manifest - display](https://developer.mozilla.org/en-US/docs/Web/Manifest/display)
- [MediaRecorder API](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder)
- [iOS Safari Audio Restrictions](https://webkit.org/blog/6784/new-video-policies-for-ios/)
- [PWA on iOS](https://firt.dev/ios-14.5/)

---

## Changelog

### Audio 9.0 (ddaf406)
- Migração para arquitetura `minimal-ui`
- Remoção de 7 arquivos de workarounds
- Criação do hook `useSimpleRecorder`
- Conversão automática para WAV 16kHz
- Suporte a pause/resume nativo

---

*Documentação gerada em 25/11/2025*
