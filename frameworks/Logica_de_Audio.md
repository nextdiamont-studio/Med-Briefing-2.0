# Lógica de Análise de Áudio - Framework de Implementação

Este documento descreve a arquitetura completa do sistema de análise de áudio do Med Briefing 2.0, servindo como guia para implementação em outras ferramentas.

---

## Índice

1. [Visão Geral da Arquitetura](#1-visão-geral-da-arquitetura)
2. [Fluxo de Dados](#2-fluxo-de-dados)
3. [Gravação de Áudio](#3-gravação-de-áudio)
4. [Processamento e Conversão](#4-processamento-e-conversão)
5. [Transcrição com IA](#5-transcrição-com-ia)
6. [Análise de Performance](#6-análise-de-performance)
7. [Storage e Banco de Dados](#7-storage-e-banco-de-dados)
8. [SQL de Configuração Supabase](#8-sql-de-configuração-supabase)

---

## 1. Visão Geral da Arquitetura

```
┌─────────────────────────────────────────────────────────────────────┐
│                     PIPELINE DE ÁUDIO                                │
└─────────────────────────────────────────────────────────────────────┘

  [Microfone]
       │
       ▼
  ┌─────────────────┐
  │  AudioWorklet   │  ← Thread de alta prioridade (não bloqueia UI)
  │  (Gravação)     │
  └────────┬────────┘
           │ Float32Array chunks
           ▼
  ┌─────────────────┐
  │  Conversão WAV  │  ← PCM Float32 → Int16 → WAV
  │  (audio-utils)  │
  └────────┬────────┘
           │ Blob WAV
           ▼
  ┌─────────────────┐
  │ Supabase Storage│  ← Bucket: 'recordings'
  │   (Upload)      │
  └────────┬────────┘
           │ URL pública
           ▼
  ┌─────────────────┐
  │  Gemini API     │  ← Transcrição Speech-to-Text
  │  (Transcrição)  │
  └────────┬────────┘
           │ Texto transcrito
           ▼
  ┌─────────────────┐
  │  Gemini API     │  ← Análise de performance
  │  (Análise IA)   │
  └────────┬────────┘
           │ JSON estruturado
           ▼
  ┌─────────────────┐
  │   PostgreSQL    │  ← Supabase Database
  │  (Persistência) │
  └─────────────────┘
```

---

## 2. Fluxo de Dados

### 2.1 Gravação
```
Usuário clica "Gravar"
    ↓
Solicita permissão do microfone
    ↓
Cria AudioContext (16kHz padrão, 44.1kHz para Safari/iOS)
    ↓
Carrega AudioWorklet processor
    ↓
Captura chunks de 4096 samples Float32
    ↓
Acumula chunks em memória
    ↓
Usuário clica "Parar"
    ↓
Converte chunks para WAV
    ↓
Upload para Supabase Storage
    ↓
Salva metadados no banco
```

### 2.2 Transcrição
```
Busca gravação do banco (status: 'saved')
    ↓
Download do áudio do Storage
    ↓
Converte para base64
    ↓
Envia para Gemini API com prompt de transcrição
    ↓
Recebe texto transcrito
    ↓
Upload da transcrição para Storage
    ↓
Atualiza banco (status: 'completed')
```

### 2.3 Análise
```
Recupera transcrição do banco
    ↓
Envia para Gemini API com prompt de análise
    ↓
Recebe JSON estruturado com análise
    ↓
Salva análise no banco
```

---

## 3. Gravação de Áudio

### 3.1 AudioWorklet Processor

O processador roda em thread separada de alta prioridade, garantindo gravação mesmo com UI ocupada ou app em background.

```javascript
// audio-processor.js - Roda na thread de áudio
class AudioRecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.isRecording = false;
    this.isPaused = false;
    this.bufferSize = 4096;
    this.buffer = new Float32Array(this.bufferSize);
    this.bufferIndex = 0;

    this.port.onmessage = (event) => {
      const command = event.data;
      switch (command) {
        case 'start':
          this.isRecording = true;
          this.isPaused = false;
          this.bufferIndex = 0;
          break;
        case 'stop':
          if (this.bufferIndex > 0) {
            this.port.postMessage({
              type: 'audio-chunk',
              data: this.buffer.slice(0, this.bufferIndex)
            });
          }
          this.isRecording = false;
          this.port.postMessage({ type: 'stopped' });
          break;
        case 'pause':
          this.isPaused = true;
          break;
        case 'resume':
          this.isPaused = false;
          break;
      }
    };
  }

  process(inputs) {
    if (!this.isRecording || this.isPaused) return true;

    const input = inputs[0];
    if (!input || input.length === 0) return true;

    const channelData = input[0];
    if (!channelData) return true;

    for (let i = 0; i < channelData.length; i++) {
      this.buffer[this.bufferIndex++] = channelData[i];

      if (this.bufferIndex >= this.bufferSize) {
        this.port.postMessage({
          type: 'audio-chunk',
          data: this.buffer.slice()
        });
        this.bufferIndex = 0;
      }
    }
    return true;
  }
}

registerProcessor('audio-recorder-processor', AudioRecorderProcessor);
```

### 3.2 Hook de Gravação (React)

```typescript
// Configurações de sample rate
const SAMPLE_RATES = {
  DEFAULT: 16000,      // Otimizado para transcrição IA
  SAFARI_IOS: 44100,   // Exigência do iOS
};

// Detecção de dispositivo
const isSafari = () => {
  const ua = navigator.userAgent.toLowerCase();
  return ua.includes('safari') && !ua.includes('chrome');
};

const isIOS = () => {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
};

// Fluxo de inicialização
async function startRecording() {
  // 1. Solicita microfone com configurações otimizadas
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
      channelCount: 1, // Mono para voz
    }
  });

  // 2. Cria AudioContext com sample rate apropriado
  const sampleRate = (isSafari() || isIOS())
    ? SAMPLE_RATES.SAFARI_IOS
    : SAMPLE_RATES.DEFAULT;

  const context = new (window.AudioContext || window.webkitAudioContext)({
    sampleRate
  });

  // 3. Carrega o AudioWorklet
  await context.audioWorklet.addModule('/audio-processor.js');

  // 4. Conecta o grafo de áudio
  const source = context.createMediaStreamSource(stream);
  const workletNode = new AudioWorkletNode(context, 'audio-recorder-processor');

  // HACK para Safari/iOS: conectar ao destino mantém thread viva
  const zeroGain = context.createGain();
  zeroGain.gain.value = 0;

  source.connect(workletNode);
  workletNode.connect(zeroGain);
  zeroGain.connect(context.destination);

  // 5. Inicia gravação
  workletNode.port.postMessage('start');

  // 6. Recebe chunks
  workletNode.port.onmessage = (event) => {
    if (event.data.type === 'audio-chunk') {
      audioChunks.push(event.data.data);
    }
  };
}
```

---

## 4. Processamento e Conversão

### 4.1 Conversão Float32 para WAV

```typescript
// Converte chunks Float32 para WAV
function float32ChunksToWav(chunks: Float32Array[], sampleRate: number): Blob {
  // Combina todos os chunks
  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const fullBuffer = new Float32Array(totalLength);

  let offset = 0;
  for (const chunk of chunks) {
    fullBuffer.set(chunk, offset);
    offset += chunk.length;
  }

  return encodeWAV(fullBuffer, sampleRate);
}

// Codifica para formato WAV
function encodeWAV(samples: Float32Array, sampleRate: number): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;

  // Converte Float32 (-1.0 a 1.0) para Int16 (-32768 a 32767)
  const int16Samples = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    int16Samples[i] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
  }

  const dataSize = int16Samples.length * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // Header WAV
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);  // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Dados de áudio
  let dataOffset = 44;
  for (let i = 0; i < int16Samples.length; i++) {
    view.setInt16(dataOffset, int16Samples[i], true);
    dataOffset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
```

---

## 5. Transcrição com IA

### 5.1 Prompt de Transcrição (Gemini API)

```typescript
const TRANSCRIPTION_PROMPT = `Transcreva este áudio de uma consulta médica em português brasileiro.

INSTRUÇÕES:
1. Transcreva TUDO que for dito no áudio
2. Identifique os falantes como "Médico:" e "Paciente:"
3. Mantenha a ordem cronológica exata da conversa
4. Inclua pausas significativas como [pausa]
5. Marque trechos inaudíveis como [inaudível]
6. Use pontuação adequada
7. Corrija erros gramaticais óbvios, mas mantenha o vocabulário original
8. NÃO resuma, NÃO omita nada, transcreva palavra por palavra

Formato esperado:
Médico: [texto]
Paciente: [texto]
Médico: [texto]
...

Comece a transcrição agora:`;
```

### 5.2 Serviço de Transcrição

```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';

async function transcribeAudio(recordingId: string): Promise<TranscriptionResult> {
  const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

  // 1. Busca gravação do banco
  const recording = await getRecording(recordingId);

  // 2. Download do áudio
  const audioBlob = await downloadFromStorage(recording.audio_file_path);

  // 3. Converte para base64
  const audioBase64 = await blobToBase64(audioBlob);

  // 4. Envia para Gemini
  const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

  const result = await model.generateContent([
    {
      inlineData: {
        mimeType: audioBlob.type || 'audio/webm',
        data: audioBase64,
      },
    },
    { text: TRANSCRIPTION_PROMPT },
  ]);

  const transcriptionText = result.response.text();

  // 5. Salva transcrição
  await uploadTranscription(recording.user_id, transcriptionText);
  await updateRecordingStatus(recordingId, 'completed', transcriptionText);

  return { transcriptionText };
}
```

---

## 6. Análise de Performance

### 6.1 Prompt de Análise (Versão Resumida)

O prompt completo de análise possui ~800 linhas e inclui:

```typescript
const PERFORMANCE_ANALYSIS_PROMPT = `
Você é um especialista em análise de consultas estéticas para medicina,
com profundo conhecimento em vendas consultivas e perfis comportamentais DISC.

**CONTEXTO:**
- Médico(a): {{doctorName}}
- Paciente: {{patientName}}
- Resultado: {{outcome}}  // "Venda Realizada" ou "Venda Perdida"

**ADAPTAR ANÁLISE BASEADO NO OUTCOME:**

## SE outcome = "Venda Perdida":
- Tom: CRÍTICO mas PEDAGÓGICO
- Foco: Identificar os 20% de erros que causaram 80% da perda
- Scripts: "O que FOI dito" (erro) vs "O que DEVERIA ter sido dito" (correção)
- Etapas: 15 (sem validação pós-venda)

## SE outcome = "Venda Realizada":
- Tom: CELEBRATÓRIO mas ANALÍTICO
- Foco: Identificar padrões de sucesso + oportunidades de melhoria
- Scripts: "O que FOI BEM" + "Como pode ser AINDA MELHOR"
- Etapas: 16 (adiciona Validação Pós-Venda)

**REGRA CRÍTICA - ANTI-PLACEHOLDER:**
🚫 PROIBIDO usar placeholders como [sentimento], [situação], [tempo], [desejo]
✅ SEMPRE substituir por dados REAIS extraídos da transcrição

**AS 15-16 ETAPAS DE ANÁLISE:**
1. CONEXÃO GENUÍNA (10 MINUTOS)
2. TRANSIÇÃO ESTRATÉGICA PARA CONSULTA
3. INVESTIGAÇÃO DE DORES EMOCIONAIS
4. EXPLORAÇÃO DE DESEJOS E SONHOS
5. AVALIAÇÃO DO NÍVEL DE CONSCIÊNCIA
6. MAPEAMENTO DE EXPERIÊNCIAS ANTERIORES E OBJEÇÕES
7. INDIVIDUALIZAÇÃO VS PADRONIZAÇÃO
8. POSICIONAMENTO DE AUTORIDADE E RESULTADO
9. EDUCAÇÃO TRATAMENTO VS PROCEDIMENTO
10. COMPROVAÇÃO COM CASOS E RESULTADOS
11. APRESENTAÇÃO DO PROTOCOLO PERSONALIZADO
12. ANCORAGEM DE VALOR E QUEBRA DE OBJEÇÕES PRÉ-PREÇO
13. TÉCNICA DE CONDIÇÃO ESPECIAL + ABATIMENTO
14. PERGUNTAS DE FECHAMENTO E SILÊNCIO ESTRATÉGICO
15. FECHAMENTO E PRÓXIMOS PASSOS
16. VALIDAÇÃO PÓS-VENDA (apenas para Venda Realizada)

**FORMATO DE SAÍDA JSON:**
{
  "executiveSummary": {
    "focusImediato": "string",
    "focusProximaCall": "string"
  },
  "behavioralAnalysis": {
    "profileIdentified": "Estável" | "Influente" | "Dominante" | "Conforme",
    "patientDescription": "string",
    "professionalAdaptation": "string",
    "communicationRecommendations": {
      "keyPhrases": ["frase1", "frase2", ...],
      "keyWords": ["palavra1", "palavra2", ...]
    }
  },
  "dominoDaPerda": { // APENAS para Venda Perdida
    "titulo": "Dominó da Perda",
    "descricao": "string explicando efeito cascata",
    "etapasSequencia": [{ "numero": N, "nome": "...", "erro": "..." }]
  },
  "criticalObservations": {
    "essentialControlPoints": ["ponto1", ...],
    "fatalErrors": ["erro1", ...]
  },
  "stages": [
    {
      "stageNumber": 1,
      "stageName": "CONEXÃO GENUÍNA",
      "score": 0-10,
      "maxScore": 10,
      "whatWentRight": ["..."],
      "improvementOpportunities": ["..."],
      "scriptCorrection": {
        "whatWasSaid": "transcrição exata",
        "whatShouldHaveBeenSaid": "script corrigido"
      },
      "crucialDifference": "uma frase impactante"
    }
    // ... mais etapas
  ]
}

**TRANSCRIÇÃO DA CONSULTA:**
{{transcript}}
`;
```

### 6.2 Serviço de Análise

```typescript
async function analyzePerformance(
  patientName: string,
  outcome: 'Venda Realizada' | 'Venda Perdida',
  transcript: string,
  doctorName?: string
): Promise<PerformanceAnalysis> {
  const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash-exp',
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 65536,
    }
  });

  // Substitui variáveis no prompt
  const prompt = PERFORMANCE_ANALYSIS_PROMPT
    .replace('{{doctorName}}', doctorName || 'Profissional')
    .replace('{{patientName}}', patientName)
    .replace('{{outcome}}', outcome)
    .replace('{{transcript}}', transcript);

  const result = await model.generateContent(prompt);
  const responseText = result.response.text();

  // Parse do JSON
  const analysis = JSON.parse(responseText);

  return analysis;
}
```

---

## 7. Storage e Banco de Dados

### 7.1 Configuração de Storage

```typescript
// Buckets
const STORAGE_BUCKETS = {
  RECORDINGS: 'recordings',      // Arquivos de áudio
  TRANSCRIPTIONS: 'transcriptions', // Arquivos de texto
};

// Limites
const MAX_FILE_SIZE = {
  AUDIO: 107374182400,      // 100GB - suporta gravacoes longas (3+ horas)
  TRANSCRIPTION: 107374182400, // 100GB
};

// Tipos permitidos
const ALLOWED_AUDIO_TYPES = [
  'audio/webm',
  'audio/wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/ogg',
];
```

### 7.2 Funções de Upload/Download

```typescript
// Upload de gravação
async function uploadRecording(
  userId: string,
  recordingName: string,
  audioBlob: Blob
): Promise<UploadResult> {
  // Validações
  if (audioBlob.size > MAX_FILE_SIZE.AUDIO) {
    throw new Error('Arquivo muito grande');
  }
  if (!ALLOWED_AUDIO_TYPES.includes(audioBlob.type)) {
    throw new Error('Tipo não suportado');
  }

  // Gera nome único
  const sanitizedName = recordingName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .substring(0, 100);
  const fileName = `${userId}/${Date.now()}-${sanitizedName}.webm`;

  // Upload
  const { data, error } = await supabase.storage
    .from('recordings')
    .upload(fileName, audioBlob, {
      contentType: audioBlob.type,
      cacheControl: '3600',
    });

  if (error) throw error;

  // Gera URL pública
  const { data: { publicUrl } } = supabase.storage
    .from('recordings')
    .getPublicUrl(fileName);

  return {
    audioUrl: publicUrl,
    filePath: fileName,
    fileSize: audioBlob.size,
  };
}

// Download de áudio
async function downloadAudio(filePath: string): Promise<Blob> {
  const { data, error } = await supabase.storage
    .from('recordings')
    .download(filePath);

  if (error) throw error;
  return data;
}
```

---

## 8. SQL de Configuração Supabase

Execute os scripts SQL abaixo no SQL Editor do Supabase para configurar o banco de dados e storage.

### 8.1 Tabela de Gravações

```sql
-- ============================================
-- TABELA: recordings
-- Armazena metadados das gravações de áudio
-- ============================================

-- Remove tabela se existir
DROP TABLE IF EXISTS recordings CASCADE;

-- Cria tabela de gravações
CREATE TABLE recordings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    audio_url TEXT NOT NULL,
    audio_file_path TEXT NOT NULL,
    duration_seconds INTEGER,
    file_size_bytes BIGINT,
    transcription_url TEXT,
    transcription_text TEXT,
    status TEXT NOT NULL DEFAULT 'saved'
        CHECK (status IN ('saved', 'processing', 'completed', 'failed')),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Índices para performance
CREATE INDEX idx_recordings_user_id ON recordings(user_id);
CREATE INDEX idx_recordings_created_at ON recordings(created_at DESC);
CREATE INDEX idx_recordings_status ON recordings(status);

-- Habilita Row Level Security
ALTER TABLE recordings ENABLE ROW LEVEL SECURITY;

-- Políticas RLS
CREATE POLICY "Users can view own recordings" ON recordings
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own recordings" ON recordings
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own recordings" ON recordings
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own recordings" ON recordings
    FOR DELETE USING (auth.uid() = user_id);

-- Trigger para atualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

CREATE TRIGGER update_recordings_updated_at
    BEFORE UPDATE ON recordings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

### 8.2 Tabela de Análises de Performance

```sql
-- ============================================
-- TABELA: performance_analyses
-- Armazena análises de performance das consultas
-- ============================================

DROP TABLE IF EXISTS performance_analyses CASCADE;

CREATE TABLE performance_analyses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    recording_id UUID REFERENCES recordings(id) ON DELETE SET NULL,
    patient_name TEXT NOT NULL,
    doctor_name TEXT,
    outcome TEXT NOT NULL CHECK (outcome IN ('Venda Realizada', 'Venda Perdida')),
    ticket_value TEXT,

    -- Resumo executivo
    focus_imediato TEXT,
    focus_proxima_call TEXT,

    -- Análise comportamental
    profile_identified TEXT CHECK (profile_identified IN ('Estável', 'Influente', 'Dominante', 'Conforme')),
    patient_description TEXT,
    professional_adaptation TEXT,
    key_phrases JSONB DEFAULT '[]',
    key_words JSONB DEFAULT '[]',

    -- Dominó da perda (apenas para vendas perdidas)
    domino_descricao TEXT,
    domino_etapas JSONB DEFAULT '[]',

    -- Observações críticas
    essential_control_points JSONB DEFAULT '[]',
    fatal_errors JSONB DEFAULT '[]',

    -- Pontuação total
    total_score INTEGER,
    max_score INTEGER DEFAULT 160,

    -- Metadados
    analysis_json JSONB, -- JSON completo da análise
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Índices
CREATE INDEX idx_performance_analyses_user_id ON performance_analyses(user_id);
CREATE INDEX idx_performance_analyses_recording_id ON performance_analyses(recording_id);
CREATE INDEX idx_performance_analyses_outcome ON performance_analyses(outcome);
CREATE INDEX idx_performance_analyses_created_at ON performance_analyses(created_at DESC);

-- RLS
ALTER TABLE performance_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own analyses" ON performance_analyses
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own analyses" ON performance_analyses
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own analyses" ON performance_analyses
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own analyses" ON performance_analyses
    FOR DELETE USING (auth.uid() = user_id);

-- Trigger updated_at
CREATE TRIGGER update_performance_analyses_updated_at
    BEFORE UPDATE ON performance_analyses
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
```

### 8.3 Tabela de Etapas da Análise

```sql
-- ============================================
-- TABELA: analysis_stages
-- Armazena as 15-16 etapas de cada análise
-- ============================================

DROP TABLE IF EXISTS analysis_stages CASCADE;

CREATE TABLE analysis_stages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    analysis_id UUID NOT NULL REFERENCES performance_analyses(id) ON DELETE CASCADE,
    stage_number INTEGER NOT NULL CHECK (stage_number >= 1 AND stage_number <= 16),
    stage_name TEXT NOT NULL,
    score INTEGER NOT NULL CHECK (score >= 0 AND score <= 10),
    max_score INTEGER DEFAULT 10,

    -- Detalhes da etapa
    what_went_right JSONB DEFAULT '[]',
    improvement_opportunities JSONB DEFAULT '[]',

    -- Correção de script
    what_was_said TEXT,
    what_should_have_been_said TEXT,
    crucial_difference TEXT,

    created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Índices
CREATE INDEX idx_analysis_stages_analysis_id ON analysis_stages(analysis_id);
CREATE INDEX idx_analysis_stages_stage_number ON analysis_stages(stage_number);

-- RLS através da tabela pai
ALTER TABLE analysis_stages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own stages" ON analysis_stages
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM performance_analyses pa
            WHERE pa.id = analysis_stages.analysis_id
            AND pa.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can insert own stages" ON analysis_stages
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM performance_analyses pa
            WHERE pa.id = analysis_stages.analysis_id
            AND pa.user_id = auth.uid()
        )
    );

CREATE POLICY "Users can delete own stages" ON analysis_stages
    FOR DELETE USING (
        EXISTS (
            SELECT 1 FROM performance_analyses pa
            WHERE pa.id = analysis_stages.analysis_id
            AND pa.user_id = auth.uid()
        )
    );
```

### 8.4 Configuração dos Buckets de Storage

```sql
-- ============================================
-- STORAGE BUCKETS
-- Execute no Dashboard > Storage > Policies
-- ============================================

-- BUCKET: recordings
-- Configuração manual no Dashboard:
-- 1. Vá para Storage > Create new bucket
-- 2. Nome: recordings
-- 3. Public bucket: ON
-- 4. File size limit: 50MB
-- 5. Allowed MIME types: audio/webm, audio/wav, audio/mp3, audio/mpeg, audio/ogg

-- BUCKET: transcriptions
-- 1. Nome: transcriptions
-- 2. Public bucket: ON
-- 3. File size limit: 10MB
-- 4. Allowed MIME types: text/plain

-- Políticas de Storage (execute no SQL Editor):

-- Para bucket 'recordings'
CREATE POLICY "Users can upload own recordings"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'recordings' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view own recordings"
ON storage.objects FOR SELECT
USING (
    bucket_id = 'recordings' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete own recordings"
ON storage.objects FOR DELETE
USING (
    bucket_id = 'recordings' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Public can view recordings"
ON storage.objects FOR SELECT
USING (bucket_id = 'recordings');

-- Para bucket 'transcriptions'
CREATE POLICY "Users can upload own transcriptions"
ON storage.objects FOR INSERT
WITH CHECK (
    bucket_id = 'transcriptions' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view own transcriptions"
ON storage.objects FOR SELECT
USING (
    bucket_id = 'transcriptions' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete own transcriptions"
ON storage.objects FOR DELETE
USING (
    bucket_id = 'transcriptions' AND
    auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Public can view transcriptions"
ON storage.objects FOR SELECT
USING (bucket_id = 'transcriptions');
```

### 8.5 Script de Verificação

```sql
-- ============================================
-- VERIFICAÇÃO DA CONFIGURAÇÃO
-- Execute para confirmar que tudo está correto
-- ============================================

-- Verifica tabelas
SELECT table_name,
       (SELECT COUNT(*) FROM information_schema.columns
        WHERE table_name = t.table_name) as column_count
FROM information_schema.tables t
WHERE table_schema = 'public'
AND table_name IN ('recordings', 'performance_analyses', 'analysis_stages');

-- Verifica políticas RLS
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename IN ('recordings', 'performance_analyses', 'analysis_stages');

-- Verifica índices
SELECT indexname, tablename
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename IN ('recordings', 'performance_analyses', 'analysis_stages');

-- Verifica buckets de storage
SELECT name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE name IN ('recordings', 'transcriptions');
```

---

## Variáveis de Ambiente Necessárias

```env
# Supabase
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anonima

# Google Gemini API
VITE_GEMINI_API_KEY=sua-chave-gemini
```

---

## Resumo de Tecnologias

| Componente | Tecnologia | Função |
|------------|------------|--------|
| Gravação | Web Audio API + AudioWorklet | Captura de áudio em background |
| Formato | WAV (PCM Int16) | Compatibilidade com APIs de transcrição |
| Storage | Supabase Storage | Armazenamento de arquivos |
| Banco de Dados | PostgreSQL (Supabase) | Metadados e análises |
| Transcrição | Google Gemini 2.0 Flash | Speech-to-text em português |
| Análise IA | Google Gemini 2.0 Flash | Análise de performance |
| Autenticação | Supabase Auth | Controle de acesso |
| Segurança | Row Level Security (RLS) | Isolamento de dados por usuário |

---

## Considerações de Implementação

1. **Sample Rate**: Use 16kHz para transcrição (suficiente para voz, reduz tamanho). Safari/iOS exige 44.1kHz.

2. **Formato de Áudio**: WAV é mais compatível com APIs de IA. WebM com Opus é menor para armazenamento.

3. **Limites de Arquivo**: Gemini suporta até ~25MB de áudio. Para arquivos maiores, considere chunking.

4. **Rate Limiting**: Implemente circuit breaker e rate limiter para evitar bloqueios da API.

5. **Retry Logic**: Transcrições podem falhar. Implemente retry com backoff exponencial.

6. **Custos**: Gemini Flash é mais barato que Pro. Monitore uso de tokens.

---

*Documento gerado automaticamente a partir do código-fonte do Med Briefing 2.0*
