/**
 * Google Cloud Speech-to-Text Service
 * ====================================
 * Alternativa ao Gemini para transcrição de áudio
 *
 * VANTAGENS:
 * - Especializado em transcrição (não alucina, não entra em loop)
 * - Mais rápido para áudios longos
 * - Identificação de falantes (diarization)
 * - Pontuação automática
 *
 * CONFIGURAÇÃO:
 * 1. Ative a API no Google Cloud Console
 * 2. Crie uma API Key ou Service Account
 * 3. Adicione VITE_GOOGLE_SPEECH_API_KEY no .env
 */

import { supabase } from './supabase';

// ============================================
// CONFIGURAÇÃO
// ============================================

const GOOGLE_SPEECH_API_KEY = import.meta.env.VITE_GOOGLE_SPEECH_API_KEY;
const GOOGLE_SPEECH_API_URL = 'https://speech.googleapis.com/v1';

// Limites do Speech-to-Text
const SYNC_AUDIO_LIMIT_SECONDS = 60; // Até 1 min usa recognize síncrono
const MAX_AUDIO_SIZE_BYTES = 10 * 1024 * 1024; // 10MB para inline, acima usa GCS

// ============================================
// TIPOS
// ============================================

export interface SpeechToTextConfig {
  languageCode: string;
  enableAutomaticPunctuation: boolean;
  enableWordTimeOffsets: boolean;
  enableSpeakerDiarization: boolean;
  diarizationSpeakerCount: number;
  model: 'default' | 'latest_long' | 'medical_dictation' | 'medical_conversation';
  useEnhanced: boolean;
}

export interface TranscriptionResult {
  transcriptionText: string;
  transcriptionUrl: string;
  transcriptionFilePath: string;
  duration?: number;
  confidence?: number;
  speakers?: SpeakerSegment[];
}

export interface SpeakerSegment {
  speaker: number;
  text: string;
  startTime: number;
  endTime: number;
}

export interface TranscriptionProgress {
  stage: 'uploading' | 'processing' | 'formatting' | 'saving';
  progress: number;
  message: string;
}

// ============================================
// CONFIGURAÇÃO PADRÃO PARA CONSULTAS MÉDICAS
// ============================================

export const DEFAULT_SPEECH_CONFIG: SpeechToTextConfig = {
  languageCode: 'pt-BR',
  enableAutomaticPunctuation: true,
  enableWordTimeOffsets: false,
  enableSpeakerDiarization: true,  // Identificar Médico vs Paciente
  diarizationSpeakerCount: 2,      // Geralmente 2 pessoas
  model: 'latest_long',            // Melhor para áudios longos
  useEnhanced: true,               // Modelo enhanced (mais preciso)
};

// ============================================
// FUNÇÕES AUXILIARES
// ============================================

/**
 * Verifica se a API está configurada
 */
export function isSpeechToTextConfigured(): boolean {
  return !!GOOGLE_SPEECH_API_KEY;
}

/**
 * Converte Blob para Base64
 */
async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      // Remover prefixo "data:audio/...;base64,"
      const base64Data = base64.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Detecta o encoding do áudio baseado no MIME type
 */
function getAudioEncoding(mimeType: string): string {
  const encodingMap: Record<string, string> = {
    'audio/wav': 'LINEAR16',
    'audio/wave': 'LINEAR16',
    'audio/x-wav': 'LINEAR16',
    'audio/webm': 'WEBM_OPUS',
    'audio/webm;codecs=opus': 'WEBM_OPUS',
    'audio/ogg': 'OGG_OPUS',
    'audio/ogg;codecs=opus': 'OGG_OPUS',
    'audio/mp3': 'MP3',
    'audio/mpeg': 'MP3',
    'audio/flac': 'FLAC',
    'audio/x-flac': 'FLAC',
  };

  return encodingMap[mimeType.toLowerCase()] || 'ENCODING_UNSPECIFIED';
}

/**
 * Formata os resultados com identificação de falantes
 */
function formatTranscriptionWithSpeakers(results: any[], speakerCount: number): string {
  const lines: string[] = [];
  let currentSpeaker = -1;
  let currentText = '';

  // Mapear speakers para papéis (assumindo speaker 1 = Médico, speaker 2 = Paciente)
  const speakerLabels: Record<number, string> = {
    1: 'Médico',
    2: 'Paciente',
  };

  for (const result of results) {
    const alternative = result.alternatives?.[0];
    if (!alternative) continue;

    // Se tem diarização, usar as palavras com speaker tags
    if (alternative.words && alternative.words.length > 0) {
      for (const wordInfo of alternative.words) {
        const speaker = wordInfo.speakerTag || 1;
        const word = wordInfo.word || '';

        if (speaker !== currentSpeaker) {
          // Mudou de falante, salvar texto anterior
          if (currentText.trim()) {
            const label = speakerLabels[currentSpeaker] || `Falante ${currentSpeaker}`;
            lines.push(`${label}: ${currentText.trim()}`);
          }
          currentSpeaker = speaker;
          currentText = word + ' ';
        } else {
          currentText += word + ' ';
        }
      }
    } else {
      // Sem diarização, usar texto direto
      lines.push(alternative.transcript || '');
    }
  }

  // Adicionar último segmento
  if (currentText.trim()) {
    const label = speakerLabels[currentSpeaker] || `Falante ${currentSpeaker}`;
    lines.push(`${label}: ${currentText.trim()}`);
  }

  return lines.join('\n\n');
}

/**
 * Formata transcrição simples (sem diarização)
 */
function formatSimpleTranscription(results: any[]): string {
  const lines: string[] = [];

  for (const result of results) {
    const transcript = result.alternatives?.[0]?.transcript;
    if (transcript) {
      lines.push(transcript);
    }
  }

  return lines.join('\n');
}

// ============================================
// TRANSCRIÇÃO SÍNCRONA (até 1 minuto)
// ============================================

async function transcribeSync(
  audioBase64: string,
  encoding: string,
  sampleRateHertz: number,
  config: SpeechToTextConfig
): Promise<any> {
  const requestBody = {
    config: {
      encoding,
      sampleRateHertz,
      languageCode: config.languageCode,
      enableAutomaticPunctuation: config.enableAutomaticPunctuation,
      enableWordTimeOffsets: config.enableWordTimeOffsets,
      model: config.model,
      useEnhanced: config.useEnhanced,
      ...(config.enableSpeakerDiarization && {
        diarizationConfig: {
          enableSpeakerDiarization: true,
          minSpeakerCount: 2,
          maxSpeakerCount: config.diarizationSpeakerCount,
        },
      }),
    },
    audio: {
      content: audioBase64,
    },
  };

  const response = await fetch(
    `${GOOGLE_SPEECH_API_URL}/speech:recognize?key=${GOOGLE_SPEECH_API_KEY}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Speech-to-Text API error: ${error.error?.message || response.statusText}`);
  }

  return response.json();
}

// ============================================
// TRANSCRIÇÃO ASSÍNCRONA (áudios longos)
// ============================================

async function transcribeAsync(
  audioBase64: string,
  encoding: string,
  sampleRateHertz: number,
  config: SpeechToTextConfig,
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<any> {
  // Iniciar operação de longa duração
  const requestBody = {
    config: {
      encoding,
      sampleRateHertz,
      languageCode: config.languageCode,
      enableAutomaticPunctuation: config.enableAutomaticPunctuation,
      enableWordTimeOffsets: config.enableWordTimeOffsets,
      model: config.model,
      useEnhanced: config.useEnhanced,
      ...(config.enableSpeakerDiarization && {
        diarizationConfig: {
          enableSpeakerDiarization: true,
          minSpeakerCount: 2,
          maxSpeakerCount: config.diarizationSpeakerCount,
        },
      }),
    },
    audio: {
      content: audioBase64,
    },
  };

  onProgress?.({
    stage: 'processing',
    progress: 10,
    message: 'Enviando áudio para transcrição...',
  });

  // Iniciar operação
  const startResponse = await fetch(
    `${GOOGLE_SPEECH_API_URL}/speech:longrunningrecognize?key=${GOOGLE_SPEECH_API_KEY}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    }
  );

  if (!startResponse.ok) {
    const error = await startResponse.json();
    throw new Error(`Speech-to-Text API error: ${error.error?.message || startResponse.statusText}`);
  }

  const operation = await startResponse.json();
  const operationName = operation.name;

  console.log('[Speech-to-Text] Operação iniciada:', operationName);

  // Polling para verificar status
  let attempts = 0;
  const maxAttempts = 120; // 10 minutos (5s * 120)
  const pollInterval = 5000;

  while (attempts < maxAttempts) {
    await new Promise(resolve => setTimeout(resolve, pollInterval));
    attempts++;

    const progressPercent = Math.min(10 + (attempts / maxAttempts) * 80, 90);
    onProgress?.({
      stage: 'processing',
      progress: progressPercent,
      message: `Transcrevendo... (${Math.round(attempts * pollInterval / 1000)}s)`,
    });

    const statusResponse = await fetch(
      `${GOOGLE_SPEECH_API_URL}/operations/${operationName}?key=${GOOGLE_SPEECH_API_KEY}`
    );

    if (!statusResponse.ok) {
      console.warn('[Speech-to-Text] Erro ao verificar status, tentando novamente...');
      continue;
    }

    const status = await statusResponse.json();

    if (status.done) {
      if (status.error) {
        throw new Error(`Transcrição falhou: ${status.error.message}`);
      }

      console.log('[Speech-to-Text] Transcrição concluída!');
      return status.response;
    }

    console.log(`[Speech-to-Text] Aguardando... (tentativa ${attempts}/${maxAttempts})`);
  }

  throw new Error('Timeout: transcrição demorou mais de 10 minutos');
}

// ============================================
// FUNÇÃO PRINCIPAL DE TRANSCRIÇÃO
// ============================================

/**
 * Transcreve áudio usando Google Cloud Speech-to-Text
 * Escolhe automaticamente entre síncrono e assíncrono baseado na duração
 */
export async function transcribeWithSpeechToText(
  recordingId: string,
  config: SpeechToTextConfig = DEFAULT_SPEECH_CONFIG,
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<TranscriptionResult> {
  console.log('[Speech-to-Text] === INICIANDO TRANSCRIÇÃO ===');

  if (!GOOGLE_SPEECH_API_KEY) {
    throw new Error('VITE_GOOGLE_SPEECH_API_KEY não configurada');
  }

  try {
    // 1. Buscar gravação no banco
    onProgress?.({
      stage: 'uploading',
      progress: 5,
      message: 'Buscando gravação...',
    });

    const { data: recording, error: recordingError } = await supabase
      .from('recordings')
      .select('*')
      .eq('id', recordingId)
      .single();

    if (recordingError || !recording) {
      throw new Error('Gravação não encontrada');
    }

    console.log('[Speech-to-Text] Gravação:', recording.name);
    console.log('[Speech-to-Text] Duração:', recording.duration_seconds, 'segundos');

    // 2. Baixar áudio do Storage
    onProgress?.({
      stage: 'uploading',
      progress: 10,
      message: 'Baixando áudio...',
    });

    const { data: audioData, error: downloadError } = await supabase.storage
      .from('recordings')
      .download(recording.audio_file_path);

    if (downloadError || !audioData) {
      throw new Error('Erro ao baixar áudio');
    }

    console.log('[Speech-to-Text] Áudio baixado:', (audioData.size / 1024).toFixed(1), 'KB');

    // 3. Converter para Base64
    onProgress?.({
      stage: 'uploading',
      progress: 15,
      message: 'Preparando áudio...',
    });

    const audioBase64 = await blobToBase64(audioData);
    const encoding = getAudioEncoding(audioData.type);

    console.log('[Speech-to-Text] Encoding:', encoding);
    console.log('[Speech-to-Text] MIME:', audioData.type);

    // 4. Escolher método de transcrição
    const durationSeconds = recording.duration_seconds || 60;
    const isLongAudio = durationSeconds > SYNC_AUDIO_LIMIT_SECONDS;

    console.log('[Speech-to-Text] Método:', isLongAudio ? 'Assíncrono' : 'Síncrono');

    // 5. Executar transcrição
    let response: any;

    if (isLongAudio) {
      response = await transcribeAsync(
        audioBase64,
        encoding,
        16000, // Sample rate padrão
        config,
        onProgress
      );
    } else {
      onProgress?.({
        stage: 'processing',
        progress: 20,
        message: 'Transcrevendo áudio...',
      });

      response = await transcribeSync(
        audioBase64,
        encoding,
        16000,
        config
      );
    }

    // 6. Formatar resultado
    onProgress?.({
      stage: 'formatting',
      progress: 85,
      message: 'Formatando transcrição...',
    });

    const results = response.results || [];

    if (results.length === 0) {
      throw new Error('Nenhuma transcrição gerada - verifique se o áudio tem fala audível');
    }

    // Calcular confiança média
    let totalConfidence = 0;
    let confidenceCount = 0;
    for (const result of results) {
      const conf = result.alternatives?.[0]?.confidence;
      if (conf) {
        totalConfidence += conf;
        confidenceCount++;
      }
    }
    const avgConfidence = confidenceCount > 0 ? totalConfidence / confidenceCount : undefined;

    // Formatar texto
    const transcriptionText = config.enableSpeakerDiarization
      ? formatTranscriptionWithSpeakers(results, config.diarizationSpeakerCount)
      : formatSimpleTranscription(results);

    console.log('[Speech-to-Text] Transcrição gerada:', transcriptionText.length, 'caracteres');
    console.log('[Speech-to-Text] Confiança média:', avgConfidence ? `${(avgConfidence * 100).toFixed(1)}%` : 'N/A');

    // 7. Baixar TXT localmente
    downloadAsTxt(transcriptionText, recording.name);

    // 8. Salvar no Storage
    onProgress?.({
      stage: 'saving',
      progress: 90,
      message: 'Salvando transcrição...',
    });

    const { transcriptionUrl, transcriptionFilePath } = await saveTranscriptionToStorage(
      recording.user_id,
      recording.name,
      transcriptionText
    );

    // 9. Atualizar registro no banco
    await supabase
      .from('recordings')
      .update({
        transcription_url: transcriptionUrl,
        transcription_text: transcriptionText,
        status: 'completed',
        error_message: null,
      })
      .eq('id', recordingId);

    onProgress?.({
      stage: 'saving',
      progress: 100,
      message: 'Concluído!',
    });

    console.log('[Speech-to-Text] === TRANSCRIÇÃO CONCLUÍDA ===');

    return {
      transcriptionText,
      transcriptionUrl,
      transcriptionFilePath,
      duration: durationSeconds,
      confidence: avgConfidence,
    };

  } catch (error: any) {
    console.error('[Speech-to-Text] ERRO:', error.message);

    // Atualizar status de erro
    await supabase
      .from('recordings')
      .update({
        status: 'failed',
        error_message: error.message,
      })
      .eq('id', recordingId)
      .catch(() => {});

    throw error;
  }
}

// ============================================
// FUNÇÕES AUXILIARES DE STORAGE
// ============================================

function downloadAsTxt(text: string, name: string): void {
  const timestamp = new Date().toISOString().slice(0, 19).replace(/[:.]/g, '-');
  const filename = `transcricao_${name.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.txt`;

  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  console.log('[Speech-to-Text] TXT baixado:', filename);
}

async function saveTranscriptionToStorage(
  userId: string,
  recordingName: string,
  transcriptionText: string
): Promise<{ transcriptionUrl: string; transcriptionFilePath: string }> {
  const sanitizedName = recordingName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .substring(0, 100);

  const fileName = `${userId}/${Date.now()}-${sanitizedName}.txt`;

  const blob = new Blob([transcriptionText], { type: 'text/plain;charset=utf-8' });

  const { error } = await supabase.storage
    .from('transcriptions')
    .upload(fileName, blob, {
      contentType: 'text/plain;charset=utf-8',
      upsert: false,
    });

  if (error) {
    throw new Error(`Erro ao salvar transcrição: ${error.message}`);
  }

  const { data: { publicUrl } } = supabase.storage
    .from('transcriptions')
    .getPublicUrl(fileName);

  return {
    transcriptionUrl: publicUrl,
    transcriptionFilePath: fileName,
  };
}

// ============================================
// TRANSCRIÇÃO DIRETA DE BLOB (para uso inline)
// ============================================

/**
 * Transcreve um Blob de áudio diretamente (sem salvar no banco)
 * Útil para transcrição em tempo real ou preview
 */
export async function transcribeBlobWithSpeechToText(
  audioBlob: Blob,
  config: SpeechToTextConfig = DEFAULT_SPEECH_CONFIG
): Promise<string> {
  if (!GOOGLE_SPEECH_API_KEY) {
    throw new Error('VITE_GOOGLE_SPEECH_API_KEY não configurada');
  }

  const audioBase64 = await blobToBase64(audioBlob);
  const encoding = getAudioEncoding(audioBlob.type);

  // Para blobs sem duração conhecida, usar síncrono por padrão
  const response = await transcribeSync(audioBase64, encoding, 16000, config);

  const results = response.results || [];

  if (results.length === 0) {
    return '';
  }

  return config.enableSpeakerDiarization
    ? formatTranscriptionWithSpeakers(results, config.diarizationSpeakerCount)
    : formatSimpleTranscription(results);
}

// ============================================
// EXPORT
// ============================================

export default {
  transcribeWithSpeechToText,
  transcribeBlobWithSpeechToText,
  isSpeechToTextConfigured,
  DEFAULT_SPEECH_CONFIG,
};
