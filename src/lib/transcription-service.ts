// Transcription Service - Transcrição de áudio usando Gemini API
// ATUALIZADO: Guerrilha Med Briefing - gemini-2.5-flash
import { supabase } from './supabase';
import { genAI, GEMINI_MODELS, GENERATION_CONFIGS } from './gemini-config';

// ====================================================
// TIPOS
// ====================================================

export interface TranscriptionResult {
  transcriptionText: string;
  transcriptionUrl: string;
  transcriptionFilePath: string;
  duration?: number;
}

export interface TranscriptionProgress {
  stage: 'downloading' | 'converting' | 'transcribing' | 'uploading' | 'saving';
  progress: number;
  message: string;
}

// ====================================================
// FUNÇÕES AUXILIARES
// ====================================================

/**
 * SISTEMA ANTI-LOOPING: Remove repetições e loops na transcrição
 * Detecta quando a mesma frase ou trecho se repete múltiplas vezes
 */
function removeLoopsAndRepetitions(text: string): string {
  if (!text) return text;

  let result = text;

  // 1. Remove linhas duplicadas consecutivas (mesmo conteúdo)
  const lines = result.split('\n');
  const dedupedLines: string[] = [];
  let lastLine = '';

  for (const line of lines) {
    const trimmedLine = line.trim();
    // Ignora linhas vazias consecutivas ou linhas idênticas
    if (trimmedLine && trimmedLine !== lastLine) {
      dedupedLines.push(line);
      lastLine = trimmedLine;
    } else if (!trimmedLine && lastLine !== '') {
      // Permite uma linha vazia entre parágrafos
      dedupedLines.push('');
      lastLine = '';
    }
  }
  result = dedupedLines.join('\n');

  // 2. Detecta e remove loops de frases (mesma frase repetida 3+ vezes)
  const sentencePattern = /([^.!?]{20,}[.!?])\s*(?:\1\s*){2,}/gi;
  result = result.replace(sentencePattern, '$1 ');

  // 3. Detecta e remove loops de palavras (mesma palavra 4+ vezes seguidas)
  const wordLoopPattern = /\b(\w{3,})\s+(?:\1\s+){3,}/gi;
  result = result.replace(wordLoopPattern, '$1 ');

  // 4. Remove padrões de repetição como "Médico: Médico: Médico:"
  result = result.replace(/((?:Médico|Paciente|Doutor|Dr|Dra):\s*){2,}/gi, '$1');

  // 5. Remove sequências de [inaudível] repetidas
  result = result.replace(/(\[inaudível\]\s*){2,}/gi, '[inaudível] ');
  result = result.replace(/(\[pausa\]\s*){3,}/gi, '[pausa] ');

  // 6. Remove linhas que são apenas ruído (muito curtas ou sem sentido)
  const cleanedLines = result.split('\n').filter(line => {
    const trimmed = line.trim();
    // Remove linhas com menos de 3 caracteres (exceto vazias para formatação)
    if (trimmed.length > 0 && trimmed.length < 3) return false;
    // Remove linhas que são só pontuação
    if (/^[.!?,;:\-\s]+$/.test(trimmed)) return false;
    return true;
  });

  result = cleanedLines.join('\n');

  // 7. Normaliza espaços múltiplos
  result = result.replace(/  +/g, ' ');
  result = result.replace(/\n{3,}/g, '\n\n');

  return result.trim();
}

/**
 * REFINAMENTO: Limpa e refina a transcrição
 * Remove partes não reconhecidas e formata o texto
 */
function refineTranscription(text: string): string {
  if (!text) return text;

  let result = text;

  // 1. Remove múltiplos [inaudível] consecutivos - mantém apenas um
  result = result.replace(/(\[inaudível\][,\s]*){2,}/gi, '[trecho não identificado] ');

  // 2. Remove linhas que são apenas [inaudível] ou [pausa]
  const lines = result.split('\n');
  const refinedLines = lines.filter(line => {
    const trimmed = line.trim();
    // Remove linhas que são apenas marcadores
    if (/^(Médico|Paciente|Doutor|Dr|Dra)?:?\s*\[inaudível\]\s*$/.test(trimmed)) return false;
    if (/^(Médico|Paciente|Doutor|Dr|Dra)?:?\s*\[pausa\]\s*$/.test(trimmed)) return false;
    if (/^\[.*\]$/.test(trimmed)) return false; // Linha só com marcador
    return true;
  });

  result = refinedLines.join('\n');

  // 3. Remove prefixos de falante duplicados na mesma linha
  result = result.replace(/(Médico|Paciente):\s*(Médico|Paciente):/gi, '$2:');

  // 4. Corrige formatação de diálogos
  result = result.replace(/^(Médico|Paciente):([^\n])/gim, '$1: $2');

  // 5. Remove texto claramente corrompido (muitos caracteres especiais seguidos)
  result = result.replace(/[^\w\sÀ-ú.,!?;:\-\[\]()]{5,}/g, '');

  // 6. Remove linhas muito curtas que não fazem sentido no contexto
  const contextLines = result.split('\n');
  const meaningfulLines = contextLines.filter(line => {
    const trimmed = line.trim();
    if (!trimmed) return true; // Mantém linhas vazias para formatação

    // Remove "falas" com menos de 5 caracteres após o prefixo
    const match = trimmed.match(/^(Médico|Paciente):\s*(.*)$/i);
    if (match && match[2].length < 5) return false;

    return true;
  });

  result = meaningfulLines.join('\n');

  // 7. Limpa espaçamento final
  result = result.replace(/\n{3,}/g, '\n\n');
  result = result.trim();

  return result;
}

/**
 * Processa a transcrição completa: anti-looping + refinamento
 */
function processTranscription(rawText: string): string {
  console.log('[Transcription] Processing raw transcription, length:', rawText.length);

  // 1. Remove loops e repetições
  let processed = removeLoopsAndRepetitions(rawText);
  console.log('[Transcription] After anti-looping, length:', processed.length);

  // 2. Refina o texto
  processed = refineTranscription(processed);
  console.log('[Transcription] After refinement, length:', processed.length);

  // 3. Validação final
  if (processed.length < 50) {
    console.warn('[Transcription] Processed text too short, using original');
    return rawText.trim();
  }

  return processed;
}

/**
 * Converte áudio blob para base64
 */
async function audioToBase64(audioBlob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      // Remover o prefixo "data:audio/...;base64,"
      const base64Data = base64.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(audioBlob);
  });
}

/**
 * Faz download do áudio do Storage do Supabase
 */
async function downloadAudioFromStorage(audioFilePath: string): Promise<Blob> {
  try {
    console.log('[Transcription] Downloading audio from storage:', audioFilePath);

    const { data, error } = await supabase.storage
      .from('recordings')
      .download(audioFilePath);

    if (error) {
      console.error('[Transcription] Download error:', error);
      throw new Error(`Erro ao baixar áudio: ${error.message}`);
    }

    console.log('[Transcription] Audio downloaded successfully, size:', data.size);
    return data;
  } catch (error) {
    console.error('[Transcription] Error downloading audio:', error);
    throw error;
  }
}

/**
 * Upload de transcrição para o Storage
 */
async function uploadTranscriptionToStorage(
  userId: string,
  recordingName: string,
  transcriptionText: string
): Promise<{ transcriptionUrl: string; transcriptionFilePath: string }> {
  try {
    // Sanitizar nome do arquivo
    const sanitizedName = recordingName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 100);

    const timestamp = Date.now();
    const fileName = `${userId}/${timestamp}-${sanitizedName}.txt`;

    console.log('[Transcription] Uploading transcription to storage:', fileName);

    // Criar blob de texto
    const blob = new Blob([transcriptionText], { type: 'text/plain;charset=utf-8' });

    // Upload para Supabase Storage
    const { data, error } = await supabase.storage
      .from('transcriptions')
      .upload(fileName, blob, {
        contentType: 'text/plain;charset=utf-8',
        upsert: false,
        cacheControl: '3600',
      });

    if (error) {
      console.error('[Transcription] Upload error:', error);
      throw new Error(`Erro ao fazer upload da transcrição: ${error.message}`);
    }

    console.log('[Transcription] Transcription uploaded successfully:', data.path);

    // Gerar URL pública
    const { data: { publicUrl } } = supabase.storage
      .from('transcriptions')
      .getPublicUrl(fileName);

    return {
      transcriptionUrl: publicUrl,
      transcriptionFilePath: fileName,
    };
  } catch (error) {
    console.error('[Transcription] Error uploading transcription:', error);
    throw error;
  }
}

// ====================================================
// FUNÇÃO PRINCIPAL DE TRANSCRIÇÃO
// ====================================================

/**
 * Transcreve áudio usando Gemini API
 * @param recordingId - ID da gravação
 * @param onProgress - Callback para atualizar progresso (opcional)
 */
export async function transcribeAudio(
  recordingId: string,
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<TranscriptionResult> {
  try {
    console.log('[Transcription] Starting transcription for recording:', recordingId);

    // 1. Buscar dados da gravação
    onProgress?.({
      stage: 'downloading',
      progress: 10,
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

    console.log('[Transcription] Recording found:', recording.name);

    // 2. Download do áudio
    onProgress?.({
      stage: 'downloading',
      progress: 20,
      message: 'Baixando áudio...',
    });

    const audioBlob = await downloadAudioFromStorage(recording.audio_file_path);

    // 3. Converter áudio para base64
    onProgress?.({
      stage: 'converting',
      progress: 40,
      message: 'Convertendo áudio...',
    });

    const audioBase64 = await audioToBase64(audioBlob);
    console.log('[Transcription] Audio converted to base64');

    // 4. Transcrever com Gemini
    onProgress?.({
      stage: 'transcribing',
      progress: 50,
      message: 'Transcrevendo com IA...',
    });

    // GUERRILHA MED BRIEFING: Verificar API Key
    if (!genAI) {
      throw new Error('API Key do Gemini não configurada');
    }

    // GUERRILHA MED BRIEFING: Modelo atualizado para transcrição
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODELS.PRIMARY, // gemini-2.5-flash
      generationConfig: GENERATION_CONFIGS.TRANSCRIPTION, // temperature 0.1 para transcrição literal
    });

    const result = await model.generateContent([
      {
        inlineData: {
          mimeType: audioBlob.type || 'audio/webm',
          data: audioBase64,
        },
      },
      {
        text: `TRANSCRIÇÃO COMPLETA DE ÁUDIO MÉDICO - SEM LIMITE DE TAMANHO

═══════════════════════════════════════════════════════════════
INSTRUÇÃO CRÍTICA: TRANSCREVA 100% DO ÁUDIO
═══════════════════════════════════════════════════════════════

Você DEVE transcrever o áudio INTEIRO, do início ao fim, sem parar.
NÃO existe limite de tamanho para esta transcrição.
Continue transcrevendo até que TODO o áudio tenha sido processado.

REGRAS DE TRANSCRIÇÃO:
1. Transcreva CADA PALAVRA audível do início ao fim do áudio
2. Identifique os falantes como "Médico:" e "Paciente:"
3. Mantenha a ordem cronológica exata
4. Use pontuação adequada
5. NUNCA pare no meio - continue até o final completo do áudio

REGRAS ANTI-REPETIÇÃO:
- NUNCA repita a mesma frase - cada fala aparece UMA ÚNICA VEZ
- Se um trecho não for claro, PULE para o próximo trecho audível
- NÃO use marcadores como [inaudível], [pausa], [ruído]
- Apenas texto falado, limpo e legível

IMPORTANTE - NÃO TRUNCAR:
- Esta transcrição não tem limite de caracteres
- Transcreva até a última palavra do áudio
- Se o áudio for longo (1h, 2h, 3h), transcreva TUDO
- Não resuma, não encurte, transcreva literalmente

Formato de saída:
Médico: [fala completa]
Paciente: [fala completa]
Médico: [fala completa]
...

COMECE A TRANSCRIÇÃO COMPLETA AGORA:`,
      },
    ]);

    // Verificar se a resposta foi truncada
    const response = result.response;
    const finishReason = response.candidates?.[0]?.finishReason;
    const usageMetadata = response.usageMetadata;

    console.log('[Transcription] Response metadata:', {
      finishReason,
      promptTokens: usageMetadata?.promptTokenCount,
      outputTokens: usageMetadata?.candidatesTokenCount,
      totalTokens: usageMetadata?.totalTokenCount,
    });

    // Aviso se foi truncado (não deve acontecer com o limite aumentado)
    if (finishReason === 'MAX_TOKENS') {
      console.warn('[Transcription] ⚠️ AVISO: Resposta pode ter sido truncada por limite de tokens');
    }

    const rawTranscriptionText = response.text();
    console.log('[Transcription] Raw transcription received, length:', rawTranscriptionText.length);

    if (!rawTranscriptionText || rawTranscriptionText.trim().length === 0) {
      throw new Error('Transcrição vazia - o áudio pode estar corrompido ou sem conteúdo');
    }

    // Aplicar processamento anti-looping e refinamento
    const transcriptionText = processTranscription(rawTranscriptionText);
    console.log('[Transcription] Processed transcription, length:', transcriptionText.length);
    console.log('[Transcription] Reduction:', ((1 - transcriptionText.length / rawTranscriptionText.length) * 100).toFixed(1) + '% removido pelo anti-looping');

    // 5. Upload da transcrição
    onProgress?.({
      stage: 'uploading',
      progress: 80,
      message: 'Salvando transcrição...',
    });

    const { transcriptionUrl, transcriptionFilePath } = await uploadTranscriptionToStorage(
      recording.user_id,
      recording.name,
      transcriptionText
    );

    // 6. Atualizar registro no banco
    onProgress?.({
      stage: 'saving',
      progress: 90,
      message: 'Finalizando...',
    });

    const { error: updateError } = await supabase
      .from('recordings')
      .update({
        transcription_url: transcriptionUrl,
        transcription_text: transcriptionText,
        status: 'completed',
        error_message: null,
      })
      .eq('id', recordingId);

    if (updateError) {
      console.error('[Transcription] Error updating recording:', updateError);
      throw new Error(`Erro ao atualizar gravação: ${updateError.message}`);
    }

    onProgress?.({
      stage: 'saving',
      progress: 100,
      message: 'Concluído!',
    });

    console.log('[Transcription] Transcription process completed successfully');

    return {
      transcriptionText,
      transcriptionUrl,
      transcriptionFilePath,
      duration: recording.duration_seconds || undefined,
    };
  } catch (error: any) {
    console.error('[Transcription] Error:', error);

    // Atualizar status como falhou
    try {
      await supabase
        .from('recordings')
        .update({
          status: 'failed',
          error_message: error.message || 'Erro desconhecido na transcrição',
        })
        .eq('id', recordingId);
    } catch (updateError) {
      console.error('[Transcription] Error updating failed status:', updateError);
    }

    throw error;
  }
}

/**
 * Download de transcrição do Storage
 */
export async function downloadTranscription(transcriptionFilePath: string): Promise<string> {
  try {
    const { data, error } = await supabase.storage
      .from('transcriptions')
      .download(transcriptionFilePath);

    if (error) throw error;

    const text = await data.text();
    return text;
  } catch (error) {
    console.error('[Transcription] Error downloading transcription:', error);
    throw new Error('Erro ao baixar transcrição');
  }
}

/**
 * Obter URL pública de transcrição
 */
export function getTranscriptionPublicUrl(transcriptionFilePath: string): string {
  const { data } = supabase.storage
    .from('transcriptions')
    .getPublicUrl(transcriptionFilePath);

  return data.publicUrl;
}
