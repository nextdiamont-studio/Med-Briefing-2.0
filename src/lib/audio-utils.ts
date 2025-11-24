/**
 * audio-utils.ts
 * Utilitários para conversão de áudio PCM Float32 para formato WAV
 */

/**
 * Converte um array de chunks Float32Array para um Blob WAV
 * @param chunks Array de Float32Array capturados do AudioWorklet
 * @param sampleRate Taxa de amostragem (padrão 16000 Hz - otimizado para transcrição IA)
 * @returns Blob no formato WAV
 */
export function float32ChunksToWav(chunks: Float32Array[], sampleRate: number = 16000): Blob {
  // Calcula tamanho total
  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);

  // Combina todos os chunks em um único buffer
  const fullBuffer = new Float32Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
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
 */
export function encodeWAV(samples: Float32Array, sampleRate: number): Blob {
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
 * @returns Duração em segundos
 */
export function calculateDuration(chunks: Float32Array[], sampleRate: number = 16000): number {
  const totalSamples = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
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
