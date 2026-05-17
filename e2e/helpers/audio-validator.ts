/**
 * Helpers para validar arquivos de áudio capturados em testes E2E.
 *
 * Usa ffprobe (se disponível no PATH) para inspecionar metadata do arquivo final.
 * Se ffprobe não estiver disponível, faz validação básica via header bytes.
 */
import { execSync } from 'node:child_process';

export interface AudioMetadata {
  codec: string;
  duration: number;
  sampleRate: number;
  channels: number;
  bitrate: number;
  container: string;
}

export function ffprobeAvailable(): boolean {
  try {
    execSync('ffprobe -version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export async function probeAudio(filePath: string): Promise<AudioMetadata> {
  const json = execSync(
    `ffprobe -v error -print_format json -show_streams -show_format "${filePath}"`,
    { encoding: 'utf-8' }
  );
  const data = JSON.parse(json);
  const stream = data.streams.find((s: any) => s.codec_type === 'audio');
  if (!stream) throw new Error('Sem stream de áudio');

  return {
    codec: stream.codec_name,
    duration: parseFloat(data.format.duration),
    sampleRate: parseInt(stream.sample_rate, 10),
    channels: stream.channels,
    bitrate: parseInt(data.format.bit_rate, 10),
    container: data.format.format_name,
  };
}

/**
 * Validação por header bytes (fallback sem ffprobe).
 * - OGG: 'OggS' nos primeiros 4 bytes
 * - WebM: bytes iniciais 0x1A 0x45 0xDF 0xA3 (EBML)
 * - MP4: 'ftyp' nos bytes 4-8
 */
export function detectContainer(bytes: Uint8Array): 'ogg' | 'webm' | 'mp4' | 'unknown' {
  if (bytes.length < 8) return 'unknown';
  const head = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (head === 'OggS') return 'ogg';
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return 'webm';
  const ftyp = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  if (ftyp === 'ftyp') return 'mp4';
  return 'unknown';
}
