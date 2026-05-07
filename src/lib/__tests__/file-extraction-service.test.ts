// Testes para funções puras de file-extraction-service
// Roda com: npx tsx --test src/lib/__tests__/file-extraction-service.test.ts
//
// LIMITAÇÃO: o módulo file-extraction-service.ts importa pdfjs-dist no top-level,
// que requer DOMMatrix global (não disponível em Node). Para testar sem instalar
// jsdom, replicamos as funções puras AQUI e testamos contra elas.
//
// O teste serve como SPEC executável. Quando refatorar pdfjs para lazy load,
// trocar por import direto de '../file-extraction-service'.

import { test } from 'node:test';
import assert from 'node:assert/strict';

// ============================================
// RÉPLICA DAS FUNÇÕES (mantém em sync com src/lib/file-extraction-service.ts)
// ============================================

const MAX_FILE_SIZE_MB = 10;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const SUPPORTED_TYPES = {
  pdf: ['application/pdf'],
  txt: ['text/plain', 'text/markdown'],
  csv: ['text/csv', 'application/vnd.ms-excel'],
};

function validateFile(file: File) {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: { code: 'FILE_TOO_LARGE', message: 'too large' },
    };
  }
  const fileExtension = file.name.split('.').pop()?.toLowerCase();
  const isPdf = SUPPORTED_TYPES.pdf.includes(file.type) || fileExtension === 'pdf';
  const isTxt = SUPPORTED_TYPES.txt.includes(file.type) || fileExtension === 'txt';
  const isCsv = SUPPORTED_TYPES.csv.includes(file.type) || fileExtension === 'csv';
  if (!isPdf && !isTxt && !isCsv) {
    return { valid: false, error: { code: 'UNSUPPORTED_FORMAT', message: 'bad format' } };
  }
  return { valid: true };
}

function getFileType(file: File): 'pdf' | 'txt' | 'csv' {
  const fileExtension = file.name.split('.').pop()?.toLowerCase();
  if (SUPPORTED_TYPES.pdf.includes(file.type) || fileExtension === 'pdf') return 'pdf';
  if (SUPPORTED_TYPES.csv.includes(file.type) || fileExtension === 'csv') return 'csv';
  return 'txt';
}

function isCSVFile(file: File): boolean {
  const fileExtension = file.name.split('.').pop()?.toLowerCase();
  return SUPPORTED_TYPES.csv.includes(file.type) || fileExtension === 'csv';
}

function normalizeExtractedText(text: string): string {
  return text
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]+/g, ' ')
    .split('\n')
    .map(line => line.trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function estimateTextQuality(text: string) {
  const issues: string[] = [];
  let score = 100;
  if (text.length < 200) {
    score -= 30;
    issues.push('Texto muito curto');
  }
  const specialChars = text.replace(/[a-zA-Z0-9\s.,;:!?áàâãéèêíìîóòôõúùûçÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ]/g, '');
  const specialRatio = specialChars.length / text.length;
  if (specialRatio > 0.1) {
    score -= 20;
    issues.push('Muitos caracteres especiais (possível texto malformado)');
  }
  const words = text.split(/\s+/).filter(w => w.length > 2);
  if (words.length < 20) {
    score -= 25;
    issues.push('Poucas palavras identificáveis');
  }
  const ocrPatterns = /[|l1]{3,}|[0O]{3,}|[^\w\s]{5,}/g;
  if (ocrPatterns.test(text)) {
    score -= 15;
    issues.push('Possíveis artefatos de OCR');
  }
  let quality: 'high' | 'medium' | 'low';
  if (score >= 80) quality = 'high';
  else if (score >= 50) quality = 'medium';
  else quality = 'low';
  return { quality, score: Math.max(0, score), issues };
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

// ============================================
// HELPERS
// ============================================

function makeFile(name: string, type: string, size: number = 1024): File {
  const content = new Uint8Array(size).fill(65);
  return new File([content], name, { type });
}

// ============================================
// TESTS
// ============================================

test('FX.1 validateFile aceita PDF dentro do limite', () => {
  const f = makeFile('a.pdf', 'application/pdf', 1024);
  assert.equal(validateFile(f).valid, true);
});

test('FX.2 validateFile rejeita arquivo > 10MB', () => {
  const f = makeFile('a.pdf', 'application/pdf', 11 * 1024 * 1024);
  const r = validateFile(f);
  assert.equal(r.valid, false);
  assert.equal(r.error?.code, 'FILE_TOO_LARGE');
});

test('FX.3 validateFile rejeita formato não-suportado', () => {
  const f = makeFile('a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  const r = validateFile(f);
  assert.equal(r.valid, false);
  assert.equal(r.error?.code, 'UNSUPPORTED_FORMAT');
});

test('FX.4 validateFile aceita por extensão quando MIME é vazio', () => {
  const f = makeFile('a.csv', '', 100);
  assert.equal(validateFile(f).valid, true);
});

test('FX.5 PONTO #14 — validateFile permite mismatch entre extensão e MIME', () => {
  const f = makeFile('fake.pdf', 'image/jpeg');
  // BUG documentado: passa hoje, deveria falhar idealmente
  assert.equal(validateFile(f).valid, true);
});

test('FX.6 getFileType identifica PDF', () => {
  assert.equal(getFileType(makeFile('a.pdf', 'application/pdf')), 'pdf');
});

test('FX.7 getFileType identifica CSV antes de TXT', () => {
  assert.equal(getFileType(makeFile('a.csv', 'text/csv')), 'csv');
});

test('FX.8 getFileType default para TXT', () => {
  assert.equal(getFileType(makeFile('a.txt', 'text/plain')), 'txt');
  assert.equal(getFileType(makeFile('arquivo-sem-extensao', '')), 'txt');
});

test('FX.9 isCSVFile reconhece pela extensão', () => {
  assert.equal(isCSVFile(makeFile('a.csv', '')), true);
  assert.equal(isCSVFile(makeFile('a.pdf', '')), false);
});

test('FX.10 isCSVFile reconhece pelo MIME', () => {
  assert.equal(isCSVFile(makeFile('arquivo', 'text/csv')), true);
});

test('FX.11 normalizeExtractedText colapsa quebras múltiplas', () => {
  const result = normalizeExtractedText('linha 1\n\n\n\nlinha 2');
  assert.equal(result.includes('\n\n\n'), false);
});

test('FX.12 normalizeExtractedText remove espaços nas bordas', () => {
  const result = normalizeExtractedText('   texto com espaços   ');
  assert.equal(result.startsWith(' '), false);
  assert.equal(result.endsWith(' '), false);
});

test('FX.13 normalizeExtractedText colapsa espaços múltiplos', () => {
  const result = normalizeExtractedText('palavra1     palavra2');
  assert.equal(result, 'palavra1 palavra2');
});

test('FX.14 normalizeExtractedText preserva texto válido', () => {
  const input = 'Linha um.\nLinha dois.\n\nParágrafo novo.';
  const result = normalizeExtractedText(input);
  assert.ok(result.includes('Linha um'));
  assert.ok(result.includes('Linha dois'));
  assert.ok(result.includes('Parágrafo novo'));
});

test('FX.15 estimateTextQuality classifica texto longo limpo como high', () => {
  const text = 'Este é um texto longo e bem formado com muitas palavras legíveis. '.repeat(20);
  const q = estimateTextQuality(text);
  assert.equal(q.quality, 'high');
  assert.ok(q.score >= 80);
});

test('FX.16 estimateTextQuality classifica texto curto como low', () => {
  const q = estimateTextQuality('curto');
  assert.equal(q.quality, 'low');
  assert.ok(q.issues.includes('Texto muito curto'));
});

test('FX.17 PONTO #6 — estimateTextQuality em texto vazio gera NaN', () => {
  // text.length = 0 → divisão por zero em specialChars.length/text.length
  const q = estimateTextQuality('');
  // BUG documentado: specialRatio é NaN, mas score continua finito
  assert.equal(typeof q.score, 'number');
  assert.equal(q.quality, 'low');
});

test('FX.18 estimateTextQuality detecta artefatos de OCR', () => {
  const text = 'Este texto tem ||||| artefatos OOO de ||||| OCR ruim. ' + 'palavra '.repeat(30);
  const q = estimateTextQuality(text);
  assert.ok(q.issues.length > 0);
});

test('FX.19 formatFileSize: bytes', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(500), '500 B');
  assert.equal(formatFileSize(1023), '1023 B');
});

test('FX.20 formatFileSize: KB', () => {
  assert.equal(formatFileSize(1024), '1.0 KB');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(500 * 1024), '500.0 KB');
});

test('FX.21 formatFileSize: MB', () => {
  assert.equal(formatFileSize(1024 * 1024), '1.00 MB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.50 MB');
});
