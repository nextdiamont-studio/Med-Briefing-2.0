/**
 * Gemini File API Service
 * =======================
 * Serviço para upload de arquivos grandes para transcrição via File API do Gemini.
 *
 * A File API permite arquivos de até 2GB, resolvendo o limite de ~20MB do inlineData.
 * Os arquivos são armazenados TEMPORARIAMENTE no Google (expiram em 48h).
 *
 * NOTA: Este serviço usa fetch direto para a API REST do Gemini,
 * permitindo funcionar tanto no browser quanto no server.
 */

// ============================================
// CONFIGURAÇÃO
// ============================================

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

// Estados possíveis do arquivo no Google
type FileState = 'PROCESSING' | 'ACTIVE' | 'FAILED';

// ============================================
// TIPOS
// ============================================

export interface UploadedFile {
  name: string;           // Nome do arquivo no Google (ex: "files/abc123")
  uri: string;            // URI para usar no generateContent
  displayName: string;    // Nome original do arquivo
  mimeType: string;
  sizeBytes: string;
  state: FileState;
  expirationTime?: string;
}

export interface UploadProgress {
  status: 'uploading' | 'processing' | 'ready' | 'error';
  message: string;
  progress?: number;
}

// ============================================
// FUNÇÕES DE UPLOAD
// ============================================

/**
 * Faz upload de um arquivo de áudio para o Gemini via File API.
 * Funciona diretamente no browser usando fetch para a API REST.
 */
export async function uploadAudioToGemini(
  audioBlob: Blob,
  displayName: string,
  mimeType: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<UploadedFile | null> {
  if (!GEMINI_API_KEY) {
    console.error('[GeminiFileService] API Key não configurada');
    onProgress?.({ status: 'error', message: 'API Key do Gemini não configurada' });
    return null;
  }

  try {
    onProgress?.({ status: 'uploading', message: 'Preparando upload...', progress: 0 });

    // Converter Blob para ArrayBuffer
    const arrayBuffer = await audioBlob.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    console.log(`[GeminiFileService] Iniciando upload de ${formatFileSize(uint8Array.length)}`);
    onProgress?.({ status: 'uploading', message: 'Enviando arquivo para o Google...', progress: 30 });

    // Upload via fetch direto para a API REST do Gemini
    const uploadResult = await uploadViaFetch(uint8Array, displayName, mimeType, onProgress);

    if (!uploadResult) {
      throw new Error('Falha no upload do arquivo');
    }

    onProgress?.({ status: 'processing', message: 'Processando arquivo no Google...', progress: 60 });

    // Aguardar o arquivo ficar pronto (status ACTIVE)
    const readyFile = await waitForFileReady(uploadResult.name, onProgress);

    if (!readyFile) {
      throw new Error('Arquivo não ficou pronto para processamento');
    }

    onProgress?.({ status: 'ready', message: 'Arquivo pronto para transcrição!', progress: 100 });

    return readyFile;

  } catch (error: any) {
    console.error('[GeminiFileService] Erro no upload:', error);
    onProgress?.({ status: 'error', message: `Erro: ${error.message}` });
    return null;
  }
}

/**
 * Upload via fetch direto para a API do Gemini (funciona no browser)
 */
async function uploadViaFetch(
  data: Uint8Array,
  displayName: string,
  mimeType: string,
  onProgress?: (progress: UploadProgress) => void
): Promise<{ name: string; uri: string } | null> {
  const apiKey = GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    // Passo 1: Iniciar upload resumable
    const initResponse = await fetch(
      `https://generativelanguage.googleapis.com/upload/v1beta/files?key=${apiKey}`,
      {
        method: 'POST',
        headers: {
          'X-Goog-Upload-Protocol': 'resumable',
          'X-Goog-Upload-Command': 'start',
          'X-Goog-Upload-Header-Content-Length': data.length.toString(),
          'X-Goog-Upload-Header-Content-Type': mimeType,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          file: {
            displayName: displayName,
          },
        }),
      }
    );

    if (!initResponse.ok) {
      const errorText = await initResponse.text();
      throw new Error(`Falha ao iniciar upload: ${initResponse.status} - ${errorText}`);
    }

    const uploadUrl = initResponse.headers.get('X-Goog-Upload-URL');
    if (!uploadUrl) {
      throw new Error('URL de upload não retornada');
    }

    onProgress?.({ status: 'uploading', message: 'Enviando dados...', progress: 40 });

    // Passo 2: Enviar os dados do arquivo
    const uploadResponse = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'X-Goog-Upload-Command': 'upload, finalize',
        'X-Goog-Upload-Offset': '0',
        'Content-Type': mimeType,
      },
      body: data,
    });

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      throw new Error(`Falha ao enviar arquivo: ${uploadResponse.status} - ${errorText}`);
    }

    const fileInfo = await uploadResponse.json();

    console.log('[GeminiFileService] Upload concluído:', fileInfo);

    return {
      name: fileInfo.file.name,
      uri: fileInfo.file.uri,
    };

  } catch (error: any) {
    console.error('[GeminiFileService] Erro no upload via fetch:', error);
    throw error;
  }
}

/**
 * Aguarda o arquivo ficar pronto para uso (status ACTIVE)
 */
async function waitForFileReady(
  fileName: string,
  onProgress?: (progress: UploadProgress) => void,
  maxWaitMs: number = 300000, // 5 minutos máximo
  pollIntervalMs: number = 2000 // Verificar a cada 2 segundos
): Promise<UploadedFile | null> {
  const apiKey = GEMINI_API_KEY;
  if (!apiKey) return null;

  const startTime = Date.now();
  let progress = 60;

  while (Date.now() - startTime < maxWaitMs) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${apiKey}`
      );

      if (!response.ok) {
        throw new Error(`Erro ao verificar status: ${response.status}`);
      }

      const fileInfo = await response.json();

      console.log('[GeminiFileService] Status do arquivo:', fileInfo.state);

      if (fileInfo.state === 'ACTIVE') {
        return {
          name: fileInfo.name,
          uri: fileInfo.uri,
          displayName: fileInfo.displayName,
          mimeType: fileInfo.mimeType,
          sizeBytes: fileInfo.sizeBytes,
          state: fileInfo.state,
          expirationTime: fileInfo.expirationTime,
        };
      }

      if (fileInfo.state === 'FAILED') {
        throw new Error('Processamento do arquivo falhou no Google');
      }

      // Ainda processando
      progress = Math.min(95, progress + 5);
      onProgress?.({
        status: 'processing',
        message: 'Processando arquivo no Google...',
        progress
      });

      await new Promise(resolve => setTimeout(resolve, pollIntervalMs));

    } catch (error: any) {
      console.error('[GeminiFileService] Erro ao verificar status:', error);
      throw error;
    }
  }

  throw new Error('Timeout aguardando arquivo ficar pronto');
}

/**
 * Deleta um arquivo do Google (opcional, pois expiram em 48h)
 */
export async function deleteFileFromGemini(fileName: string): Promise<boolean> {
  const apiKey = GEMINI_API_KEY;
  if (!apiKey) return false;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${fileName}?key=${apiKey}`,
      { method: 'DELETE' }
    );

    if (!response.ok) {
      console.warn('[GeminiFileService] Erro ao deletar arquivo:', response.status);
      return false;
    }

    console.log('[GeminiFileService] Arquivo deletado:', fileName);
    return true;

  } catch (error) {
    console.error('[GeminiFileService] Erro ao deletar:', error);
    return false;
  }
}

/**
 * Lista todos os arquivos atualmente armazenados no Google
 */
export async function listGeminiFiles(): Promise<UploadedFile[]> {
  const apiKey = GEMINI_API_KEY;
  if (!apiKey) return [];

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/files?key=${apiKey}`
    );

    if (!response.ok) {
      throw new Error(`Erro ao listar arquivos: ${response.status}`);
    }

    const data = await response.json();
    return data.files || [];

  } catch (error) {
    console.error('[GeminiFileService] Erro ao listar:', error);
    return [];
  }
}

// ============================================
// UTILITÁRIOS
// ============================================

/**
 * Verifica se um arquivo é grande o suficiente para precisar da File API
 * (maior que 15MB recomenda-se usar File API)
 */
export function shouldUseFileAPI(sizeBytes: number): boolean {
  const THRESHOLD = 15 * 1024 * 1024; // 15MB
  return sizeBytes > THRESHOLD;
}

/**
 * Estima o tamanho de um arquivo base64
 */
export function estimateBase64Size(base64String: string): number {
  // Base64 aumenta o tamanho em ~33%
  return Math.ceil(base64String.length * 0.75);
}

/**
 * Formata tamanho de arquivo para exibição
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default {
  uploadAudioToGemini,
  deleteFileFromGemini,
  listGeminiFiles,
  shouldUseFileAPI,
  estimateBase64Size,
  formatFileSize,
};
