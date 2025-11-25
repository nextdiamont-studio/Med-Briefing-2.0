/**
 * audio-utils.ts
 * Utilitários para conversão de áudio PCM Float32 para formato WAV
 *
 * FORMATO WAV SUPORTADO:
 * - Canais: 1 (mono) - vozes não precisam de estéreo
 * - Bits por sample: 16 - qualidade suficiente para transcrição
 * - Formato: PCM (sem compressão)
 * - Taxa de amostragem: variável (recomendado 16000 Hz para transcrição, 44100 Hz para iOS)
 */

// FIX: Constantes para validação
const MIN_SAMPLE_RATE = 8000;    // Mínimo para voz inteligível
const MAX_SAMPLE_RATE = 192000;  // Máximo comum em áudio profissional
const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB limite máximo

/**
 * Converte um array de chunks Float32Array para um Blob WAV
 * @param chunks Array de Float32Array capturados do AudioWorklet
 * @param sampleRate Taxa de amostragem (padrão 16000 Hz - otimizado para transcrição IA)
 * @returns Blob no formato WAV
 * @throws Error se os parâmetros forem inválidos
 */
export function float32ChunksToWav(chunks: Float32Array[], sampleRate: number = 16000): Blob {
  // FIX: Validação de entrada
  if (!chunks || !Array.isArray(chunks)) {
    throw new Error('Chunks inválidos: esperado array de Float32Array');
  }

  if (chunks.length === 0) {
    throw new Error('Chunks vazios: nenhum dado de áudio para converter');
  }

  if (!Number.isFinite(sampleRate) || sampleRate < MIN_SAMPLE_RATE || sampleRate > MAX_SAMPLE_RATE) {
    throw new Error(`Taxa de amostragem inválida: ${sampleRate}. Esperado entre ${MIN_SAMPLE_RATE} e ${MAX_SAMPLE_RATE} Hz`);
  }

  // Calcula tamanho total
  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);

  // FIX: Validação de tamanho máximo (evita crash por memória)
  const estimatedFileSize = 44 + (totalLength * 2); // header + dados PCM 16-bit
  if (estimatedFileSize > MAX_FILE_SIZE) {
    throw new Error(`Arquivo muito grande: ${(estimatedFileSize / 1024 / 1024).toFixed(2)}MB. Máximo: ${MAX_FILE_SIZE / 1024 / 1024}MB`);
  }

  // Combina todos os chunks em um único buffer
  const fullBuffer = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    // FIX: Validação de cada chunk
    if (!(chunk instanceof Float32Array)) {
      console.warn('[audio-utils] Chunk inválido ignorado:', typeof chunk);
      continue;
    }
    fullBuffer.set(chunk, offset);
    offset += chunk.length;
  }

  // Converte para WAV
  return encodeWAV(fullBuffer, sampleRate);
}

/**
 * Codifica dados Float32 para formato WAV
 * @param samples Dados de áudio em Float32
 * @param sampleRate Taxa de amostragem
 * @returns Blob WAV
 * @throws Error se os parâmetros forem inválidos
 */
export function encodeWAV(samples: Float32Array, sampleRate: number): Blob {
  // FIX: Validação de entrada
  if (!(samples instanceof Float32Array)) {
    throw new Error('Samples inválidos: esperado Float32Array');
  }

  if (samples.length === 0) {
    throw new Error('Samples vazios: nenhum dado de áudio para codificar');
  }

  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new Error(`Taxa de amostragem inválida: ${sampleRate}`);
  }

  const numChannels = 1; // Mono
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;

  // Converte Float32 para Int16
  const int16Samples = floatTo16BitPCM(samples);

  // Tamanho dos dados de áudio
  const dataSize = int16Samples.length * bytesPerSample;

  // Tamanho total do arquivo (44 bytes de header + dados)
  const bufferSize = 44 + dataSize;
  const buffer = new ArrayBuffer(bufferSize);
  const view = new DataView(buffer);

  // Escreve o header WAV
  // "RIFF" chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true); // Tamanho do arquivo - 8
  writeString(view, 8, 'WAVE');

  // "fmt " sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Tamanho do sub-chunk fmt (16 para PCM)
  view.setUint16(20, 1, true); // Formato de áudio (1 = PCM)
  view.setUint16(22, numChannels, true); // Número de canais
  view.setUint32(24, sampleRate, true); // Taxa de amostragem
  view.setUint32(28, byteRate, true); // Byte rate
  view.setUint16(32, blockAlign, true); // Block align
  view.setUint16(34, bitsPerSample, true); // Bits por sample

  // "data" sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true); // Tamanho dos dados

  // Escreve os dados de áudio
  let dataOffset = 44;
  for (let i = 0; i < int16Samples.length; i++) {
    view.setInt16(dataOffset, int16Samples[i], true);
    dataOffset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Converte amostras Float32 (-1.0 a 1.0) para Int16 (-32768 a 32767)
 * @param floatSamples Amostras em Float32
 * @returns Array de Int16
 */
function floatTo16BitPCM(floatSamples: Float32Array): Int16Array {
  const int16Samples = new Int16Array(floatSamples.length);

  for (let i = 0; i < floatSamples.length; i++) {
    // Clamp para garantir que está no range -1 a 1
    let sample = Math.max(-1, Math.min(1, floatSamples[i]));

    // Converte para Int16
    // Multiplica por 32767 (máximo de Int16 positivo)
    int16Samples[i] = sample < 0
      ? sample * 0x8000 // -32768
      : sample * 0x7FFF; // 32767
  }

  return int16Samples;
}

/**
 * Escreve uma string ASCII em um DataView
 * @param view DataView alvo
 * @param offset Posição inicial
 * @param string String a escrever
 */
function writeString(view: DataView, offset: number, string: string): void {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

/**
 * Calcula a duração em segundos de um array de chunks
 * @param chunks Array de Float32Array
 * @param sampleRate Taxa de amostragem
 * @returns Duração em segundos (0 se chunks vazios ou inválidos)
 */
export function calculateDuration(chunks: Float32Array[], sampleRate: number = 16000): number {
  // FIX: Validação de entrada com fallback seguro
  if (!chunks || !Array.isArray(chunks) || chunks.length === 0) {
    return 0;
  }

  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    console.warn('[audio-utils] Taxa de amostragem inválida, usando 16000 Hz');
    sampleRate = 16000;
  }

  const totalSamples = chunks.reduce((acc, chunk) => {
    // FIX: Ignora chunks inválidos
    if (chunk instanceof Float32Array) {
      return acc + chunk.length;
    }
    return acc;
  }, 0);

  return totalSamples / sampleRate;
}

/**
 * Verifica se o navegador suporta AudioWorklet
 * Inclui fallback para webkitAudioContext (Safari)
 * @returns true se AudioWorklet é suportado
 */
export function isAudioWorkletSupported(): boolean {
  const AudioContextClass = window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  return typeof AudioContextClass !== 'undefined'
    && typeof AudioWorkletNode !== 'undefined'
    && 'audioWorklet' in AudioContextClass.prototype;
}
