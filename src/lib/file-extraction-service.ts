// Serviço de Extração de Texto de Arquivos
// Suporta PDF, TXT e CSV

import * as pdfjsLib from 'pdfjs-dist';

// Configurar worker do PDF.js - usando versão local do node_modules
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

// ==================================
// CONSTANTES
// ==================================

const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

const SUPPORTED_TYPES = {
  pdf: ['application/pdf'],
  txt: ['text/plain', 'text/markdown'],
  csv: ['text/csv', 'application/vnd.ms-excel'],
};

// ==================================
// TIPOS
// ==================================

export interface ExtractionResult {
  text: string;
  type: 'pdf' | 'txt' | 'csv';
  fileName: string;
  fileSize: number;
  pageCount?: number;
  warnings?: string[];
  isCSV?: boolean;
  csvRowCount?: number;
}

export interface ExtractionError {
  code: 'FILE_TOO_LARGE' | 'UNSUPPORTED_FORMAT' | 'EXTRACTION_FAILED' | 'EMPTY_CONTENT';
  message: string;
}

// ==================================
// VALIDAÇÃO
// ==================================

/**
 * Valida o arquivo antes da extração
 */
export function validateFile(file: File): { valid: boolean; error?: ExtractionError } {
  // Verificar tamanho
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: {
        code: 'FILE_TOO_LARGE',
        message: `Arquivo excede o limite de ${MAX_FILE_SIZE_MB}MB. Tamanho atual: ${(file.size / 1024 / 1024).toFixed(2)}MB`,
      },
    };
  }

  // Verificar tipo
  const fileExtension = file.name.split('.').pop()?.toLowerCase();
  const isPdf = SUPPORTED_TYPES.pdf.includes(file.type) || fileExtension === 'pdf';
  const isTxt = SUPPORTED_TYPES.txt.includes(file.type) || fileExtension === 'txt';
  const isCsv = SUPPORTED_TYPES.csv.includes(file.type) || fileExtension === 'csv';

  if (!isPdf && !isTxt && !isCsv) {
    return {
      valid: false,
      error: {
        code: 'UNSUPPORTED_FORMAT',
        message: `Formato não suportado: ${file.type || fileExtension}. Use PDF, TXT ou CSV.`,
      },
    };
  }

  return { valid: true };
}

/**
 * Determina o tipo do arquivo
 */
export function getFileType(file: File): 'pdf' | 'txt' | 'csv' {
  const fileExtension = file.name.split('.').pop()?.toLowerCase();
  if (SUPPORTED_TYPES.pdf.includes(file.type) || fileExtension === 'pdf') {
    return 'pdf';
  }
  if (SUPPORTED_TYPES.csv.includes(file.type) || fileExtension === 'csv') {
    return 'csv';
  }
  return 'txt';
}

/**
 * Verifica se o arquivo é um CSV
 */
export function isCSVFile(file: File): boolean {
  const fileExtension = file.name.split('.').pop()?.toLowerCase();
  return SUPPORTED_TYPES.csv.includes(file.type) || fileExtension === 'csv';
}

// ==================================
// EXTRAÇÃO DE PDF
// ==================================

/**
 * Extrai texto de um arquivo PDF
 */
async function extractTextFromPDF(file: File): Promise<ExtractionResult> {
  console.log('[FileExtraction] Extraindo texto de PDF:', file.name);

  const warnings: string[] = [];

  try {
    // Converter File para ArrayBuffer
    const arrayBuffer = await file.arrayBuffer();

    // Carregar o documento PDF
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdfDocument = await loadingTask.promise;

    console.log('[FileExtraction] PDF carregado, páginas:', pdfDocument.numPages);

    // Extrair texto de todas as páginas
    const textParts: string[] = [];

    for (let pageNum = 1; pageNum <= pdfDocument.numPages; pageNum++) {
      const page = await pdfDocument.getPage(pageNum);
      const textContent = await page.getTextContent();

      // Concatenar itens de texto
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');

      textParts.push(pageText);
    }

    const fullText = textParts.join('\n\n');

    // Verificar se o texto é muito curto (possível PDF com imagens)
    if (fullText.length < 100 && pdfDocument.numPages > 0) {
      warnings.push('PDF pode conter principalmente imagens. Texto extraído limitado.');
    }

    // Verificar se está vazio
    if (fullText.trim().length === 0) {
      throw {
        code: 'EMPTY_CONTENT',
        message: 'PDF não contém texto extraível. O arquivo pode conter apenas imagens.',
      } as ExtractionError;
    }

    console.log('[FileExtraction] Texto extraído do PDF, tamanho:', fullText.length);

    return {
      text: fullText,
      type: 'pdf',
      fileName: file.name,
      fileSize: file.size,
      pageCount: pdfDocument.numPages,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  } catch (error: any) {
    console.error('[FileExtraction] Erro ao extrair PDF:', error);

    if (error.code) {
      throw error;
    }

    throw {
      code: 'EXTRACTION_FAILED',
      message: `Não foi possível extrair texto do PDF: ${error.message || 'Erro desconhecido'}`,
    } as ExtractionError;
  }
}

// ==================================
// EXTRAÇÃO DE TXT
// ==================================

/**
 * Extrai texto de um arquivo TXT
 */
async function extractTextFromTXT(file: File): Promise<ExtractionResult> {
  console.log('[FileExtraction] Extraindo texto de TXT:', file.name);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const text = event.target?.result as string;

      if (!text || text.trim().length === 0) {
        reject({
          code: 'EMPTY_CONTENT',
          message: 'Arquivo de texto está vazio.',
        } as ExtractionError);
        return;
      }

      console.log('[FileExtraction] Texto extraído do TXT, tamanho:', text.length);

      resolve({
        text,
        type: 'txt',
        fileName: file.name,
        fileSize: file.size,
      });
    };

    reader.onerror = () => {
      reject({
        code: 'EXTRACTION_FAILED',
        message: 'Não foi possível ler o arquivo de texto.',
      } as ExtractionError);
    };

    // Tentar diferentes encodings
    reader.readAsText(file, 'UTF-8');
  });
}

// ==================================
// EXTRAÇÃO DE CSV
// ==================================

/**
 * Extrai texto de um arquivo CSV (retorna como texto formatado)
 */
async function extractTextFromCSV(file: File): Promise<ExtractionResult> {
  console.log('[FileExtraction] Extraindo texto de CSV:', file.name);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const text = event.target?.result as string;

      if (!text || text.trim().length === 0) {
        reject({
          code: 'EMPTY_CONTENT',
          message: 'Arquivo CSV está vazio.',
        } as ExtractionError);
        return;
      }

      // Contar linhas (excluindo header)
      const lines = text.split('\n').filter(line => line.trim() !== '');
      const rowCount = Math.max(0, lines.length - 1);

      console.log('[FileExtraction] CSV extraído, linhas:', lines.length, 'registros:', rowCount);

      resolve({
        text,
        type: 'csv',
        fileName: file.name,
        fileSize: file.size,
        isCSV: true,
        csvRowCount: rowCount,
      });
    };

    reader.onerror = () => {
      reject({
        code: 'EXTRACTION_FAILED',
        message: 'Não foi possível ler o arquivo CSV.',
      } as ExtractionError);
    };

    reader.readAsText(file, 'UTF-8');
  });
}

// ==================================
// FUNÇÃO PRINCIPAL
// ==================================

/**
 * Extrai texto de um arquivo (PDF, TXT ou CSV)
 */
export async function extractTextFromFile(file: File): Promise<ExtractionResult> {
  console.log('[FileExtraction] Iniciando extração de:', file.name, 'tipo:', file.type);

  // Validar arquivo
  const validation = validateFile(file);
  if (!validation.valid) {
    throw validation.error;
  }

  // Determinar tipo e extrair
  const fileType = getFileType(file);

  if (fileType === 'pdf') {
    return extractTextFromPDF(file);
  } else if (fileType === 'csv') {
    return extractTextFromCSV(file);
  } else {
    return extractTextFromTXT(file);
  }
}

// ==================================
// UTILITÁRIOS
// ==================================

/**
 * Limpa e normaliza o texto extraído
 */
export function normalizeExtractedText(text: string): string {
  return text
    // Remover múltiplas quebras de linha
    .replace(/\n{3,}/g, '\n\n')
    // Remover espaços extras
    .replace(/[ \t]+/g, ' ')
    // Remover espaços no início/fim de linhas
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    // Remover linhas vazias consecutivas
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Estima a qualidade do texto extraído
 */
export function estimateTextQuality(text: string): {
  quality: 'high' | 'medium' | 'low';
  score: number;
  issues: string[];
} {
  const issues: string[] = [];
  let score = 100;

  // Verificar tamanho mínimo
  if (text.length < 200) {
    score -= 30;
    issues.push('Texto muito curto');
  }

  // Verificar proporção de caracteres especiais
  const specialChars = text.replace(/[a-zA-Z0-9\s.,;:!?áàâãéèêíìîóòôõúùûçÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ]/g, '');
  const specialRatio = specialChars.length / text.length;
  if (specialRatio > 0.1) {
    score -= 20;
    issues.push('Muitos caracteres especiais (possível texto malformado)');
  }

  // Verificar se há palavras legíveis
  const words = text.split(/\s+/).filter(w => w.length > 2);
  if (words.length < 20) {
    score -= 25;
    issues.push('Poucas palavras identificáveis');
  }

  // Verificar se parece texto de OCR ruim
  const ocrPatterns = /[|l1]{3,}|[0O]{3,}|[^\w\s]{5,}/g;
  if (ocrPatterns.test(text)) {
    score -= 15;
    issues.push('Possíveis artefatos de OCR');
  }

  // Determinar qualidade
  let quality: 'high' | 'medium' | 'low';
  if (score >= 80) {
    quality = 'high';
  } else if (score >= 50) {
    quality = 'medium';
  } else {
    quality = 'low';
  }

  return {
    quality,
    score: Math.max(0, score),
    issues,
  };
}

/**
 * Formata o tamanho do arquivo para exibição
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  } else if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  } else {
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }
}
