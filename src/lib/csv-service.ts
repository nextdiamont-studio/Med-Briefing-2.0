// Serviço de Parsing e Processamento de CSV
// Suporta detecção automática de delimitador e mapeamento de colunas

// ==================================
// TIPOS
// ==================================

export interface CSVParseResult {
  headers: string[];
  rows: CSVRow[];
  delimiter: string;
  totalRows: number;
  warnings: string[];
}

export interface CSVRow {
  index: number;
  data: Record<string, string>;
  raw: string[];
}

export interface CSVColumnMapping {
  patientName?: string;
  patientAge?: string;
  patientConcern?: string;
  transcript?: string;
  outcome?: string;
  ticketValue?: string;
  additionalInfo?: string;
}

export interface CSVValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

// ==================================
// CONSTANTES
// ==================================

const COMMON_DELIMITERS = [',', ';', '\t', '|'];
const MAX_PREVIEW_ROWS = 5;

// Mapeamento automático de nomes de colunas comuns
const COLUMN_NAME_MAPPINGS: Record<string, keyof CSVColumnMapping> = {
  // Nome do paciente
  'nome': 'patientName',
  'name': 'patientName',
  'paciente': 'patientName',
  'patient': 'patientName',
  'nome_paciente': 'patientName',
  'patient_name': 'patientName',
  'nome do paciente': 'patientName',
  'cliente': 'patientName',
  'client': 'patientName',

  // Idade
  'idade': 'patientAge',
  'age': 'patientAge',
  'anos': 'patientAge',
  'idade_paciente': 'patientAge',
  'patient_age': 'patientAge',

  // Queixa/Preocupação
  'queixa': 'patientConcern',
  'concern': 'patientConcern',
  'preocupacao': 'patientConcern',
  'preocupação': 'patientConcern',
  'motivo': 'patientConcern',
  'reason': 'patientConcern',
  'problema': 'patientConcern',
  'problem': 'patientConcern',
  'sintoma': 'patientConcern',
  'sintomas': 'patientConcern',

  // Transcrição
  'transcricao': 'transcript',
  'transcrição': 'transcript',
  'transcript': 'transcript',
  'texto': 'transcript',
  'text': 'transcript',
  'conteudo': 'transcript',
  'conteúdo': 'transcript',
  'content': 'transcript',
  'consulta': 'transcript',
  'consultation': 'transcript',

  // Resultado (venda)
  'resultado': 'outcome',
  'result': 'outcome',
  'outcome': 'outcome',
  'venda': 'outcome',
  'sale': 'outcome',
  'status': 'outcome',

  // Valor do ticket
  'valor': 'ticketValue',
  'value': 'ticketValue',
  'ticket': 'ticketValue',
  'preco': 'ticketValue',
  'preço': 'ticketValue',
  'price': 'ticketValue',
  'valor_ticket': 'ticketValue',

  // Informações adicionais
  'info': 'additionalInfo',
  'adicional': 'additionalInfo',
  'extra': 'additionalInfo',
  'observacao': 'additionalInfo',
  'observação': 'additionalInfo',
  'observacoes': 'additionalInfo',
  'observações': 'additionalInfo',
  'notes': 'additionalInfo',
  'notas': 'additionalInfo',
};

// ==================================
// FUNÇÕES DE PARSING
// ==================================

/**
 * Detecta o delimitador mais provável do CSV
 */
export function detectDelimiter(text: string): string {
  const firstLines = text.split('\n').slice(0, 5).join('\n');

  let bestDelimiter = ',';
  let maxCount = 0;

  for (const delimiter of COMMON_DELIMITERS) {
    const count = (firstLines.match(new RegExp(escapeRegex(delimiter), 'g')) || []).length;
    if (count > maxCount) {
      maxCount = count;
      bestDelimiter = delimiter;
    }
  }

  return bestDelimiter;
}

/**
 * Escapa caracteres especiais para uso em regex
 */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parse de linha CSV com suporte a campos entre aspas
 */
function parseCSVLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Aspas escapadas
        current += '"';
        i++;
      } else {
        // Toggle estado de aspas
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current.trim());
  return result;
}

/**
 * Parse completo de arquivo CSV
 */
export function parseCSV(text: string, customDelimiter?: string): CSVParseResult {
  const warnings: string[] = [];

  // Normalizar quebras de linha
  const normalizedText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Detectar delimitador
  const delimiter = customDelimiter || detectDelimiter(normalizedText);

  // Separar linhas
  const lines = normalizedText.split('\n').filter(line => line.trim() !== '');

  if (lines.length === 0) {
    return {
      headers: [],
      rows: [],
      delimiter,
      totalRows: 0,
      warnings: ['Arquivo CSV vazio'],
    };
  }

  // Parse do header
  const headers = parseCSVLine(lines[0], delimiter);

  // Verificar headers vazios
  const emptyHeaders = headers.filter(h => !h).length;
  if (emptyHeaders > 0) {
    warnings.push(`${emptyHeaders} coluna(s) sem nome no header`);
  }

  // Parse das linhas
  const rows: CSVRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const rawValues = parseCSVLine(lines[i], delimiter);

    // Verificar se a linha tem o mesmo número de colunas
    if (rawValues.length !== headers.length) {
      warnings.push(`Linha ${i + 1}: número de colunas diferente do header (${rawValues.length} vs ${headers.length})`);
    }

    // Criar objeto de dados
    const data: Record<string, string> = {};
    headers.forEach((header, index) => {
      const key = header || `coluna_${index + 1}`;
      data[key] = rawValues[index] || '';
    });

    rows.push({
      index: i,
      data,
      raw: rawValues,
    });
  }

  return {
    headers,
    rows,
    delimiter,
    totalRows: rows.length,
    warnings,
  };
}

// ==================================
// MAPEAMENTO AUTOMÁTICO DE COLUNAS
// ==================================

/**
 * Tenta mapear automaticamente as colunas do CSV para os campos esperados
 */
export function autoMapColumns(headers: string[]): CSVColumnMapping {
  const mapping: CSVColumnMapping = {};

  for (const header of headers) {
    const normalizedHeader = header.toLowerCase().trim();
    const mappedField = COLUMN_NAME_MAPPINGS[normalizedHeader];

    if (mappedField && !mapping[mappedField]) {
      mapping[mappedField] = header;
    }
  }

  return mapping;
}

/**
 * Verifica se o mapeamento é válido para um tipo de análise
 */
export function validateMapping(
  mapping: CSVColumnMapping,
  analysisType: 'briefing' | 'performance' | 'secretary' | 'profile'
): CSVValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Nome do paciente é sempre obrigatório
  if (!mapping.patientName) {
    errors.push('Coluna de nome do paciente não mapeada');
  }

  switch (analysisType) {
    case 'briefing':
      // Briefing precisa de queixa/preocupação do paciente
      if (!mapping.patientConcern && !mapping.transcript && !mapping.additionalInfo) {
        warnings.push('Nenhuma coluna de informação do paciente mapeada (queixa, transcrição ou info adicional)');
      }
      break;

    case 'performance':
      // Performance precisa de transcrição e resultado
      if (!mapping.transcript) {
        errors.push('Coluna de transcrição não mapeada (obrigatória para análise de performance)');
      }
      if (!mapping.outcome) {
        warnings.push('Coluna de resultado não mapeada - será necessário informar manualmente');
      }
      break;

    case 'secretary':
      // Secretária precisa de transcrição
      if (!mapping.transcript) {
        errors.push('Coluna de transcrição não mapeada (obrigatória para relatório de secretária)');
      }
      break;

    case 'profile':
      // Perfil precisa de idade e informações
      if (!mapping.patientAge) {
        warnings.push('Coluna de idade não mapeada - será necessário informar manualmente');
      }
      if (!mapping.patientConcern && !mapping.transcript && !mapping.additionalInfo) {
        errors.push('Nenhuma coluna de informação do paciente mapeada');
      }
      break;
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

// ==================================
// EXTRAÇÃO DE DADOS
// ==================================

/**
 * Extrai dados de uma linha do CSV usando o mapeamento
 */
export function extractRowData(
  row: CSVRow,
  mapping: CSVColumnMapping
): {
  patientName: string;
  patientAge?: number;
  patientConcern?: string;
  transcript?: string;
  outcome?: 'Venda Realizada' | 'Venda Perdida';
  ticketValue?: string;
  additionalInfo?: string;
} {
  const data = row.data;

  // Extrair nome
  const patientName = mapping.patientName ? data[mapping.patientName]?.trim() || '' : '';

  // Extrair idade
  let patientAge: number | undefined;
  if (mapping.patientAge) {
    const ageStr = data[mapping.patientAge];
    const parsed = parseInt(ageStr);
    if (!isNaN(parsed) && parsed > 0 && parsed < 150) {
      patientAge = parsed;
    }
  }

  // Extrair queixa
  const patientConcern = mapping.patientConcern ? data[mapping.patientConcern]?.trim() : undefined;

  // Extrair transcrição
  const transcript = mapping.transcript ? data[mapping.transcript]?.trim() : undefined;

  // Extrair resultado
  let outcome: 'Venda Realizada' | 'Venda Perdida' | undefined;
  if (mapping.outcome) {
    const outcomeStr = data[mapping.outcome]?.toLowerCase().trim();
    if (outcomeStr) {
      if (outcomeStr.includes('realizada') || outcomeStr.includes('sim') || outcomeStr.includes('yes') || outcomeStr === '1' || outcomeStr.includes('sucesso') || outcomeStr.includes('fechada')) {
        outcome = 'Venda Realizada';
      } else if (outcomeStr.includes('perdida') || outcomeStr.includes('não') || outcomeStr.includes('nao') || outcomeStr.includes('no') || outcomeStr === '0' || outcomeStr.includes('perdeu')) {
        outcome = 'Venda Perdida';
      }
    }
  }

  // Extrair valor do ticket
  const ticketValue = mapping.ticketValue ? data[mapping.ticketValue]?.trim() : undefined;

  // Extrair info adicional
  const additionalInfo = mapping.additionalInfo ? data[mapping.additionalInfo]?.trim() : undefined;

  return {
    patientName,
    patientAge,
    patientConcern,
    transcript,
    outcome,
    ticketValue,
    additionalInfo,
  };
}

/**
 * Obtém linhas para preview
 */
export function getPreviewRows(parseResult: CSVParseResult): CSVRow[] {
  return parseResult.rows.slice(0, MAX_PREVIEW_ROWS);
}

/**
 * Valida se o arquivo é um CSV válido
 */
export function isValidCSV(file: File): boolean {
  const extension = file.name.split('.').pop()?.toLowerCase();
  return extension === 'csv' || file.type === 'text/csv' || file.type === 'application/vnd.ms-excel';
}

/**
 * Lê arquivo CSV e retorna o conteúdo como texto
 */
export function readCSVFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const text = event.target?.result as string;
      resolve(text);
    };

    reader.onerror = () => {
      reject(new Error('Erro ao ler arquivo CSV'));
    };

    // Tentar ler como UTF-8 primeiro
    reader.readAsText(file, 'UTF-8');
  });
}

/**
 * Combina todas as informações de uma linha em um texto para análise
 */
export function combineRowDataForAnalysis(
  rowData: ReturnType<typeof extractRowData>,
  includeFields: ('patientConcern' | 'transcript' | 'additionalInfo')[] = ['patientConcern', 'transcript', 'additionalInfo']
): string {
  const parts: string[] = [];

  for (const field of includeFields) {
    const value = rowData[field];
    if (value) {
      parts.push(value);
    }
  }

  return parts.join('\n\n');
}
