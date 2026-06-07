/**
 * useAnalysisManager.ts
 * Hook para gerenciar gravacoes com MULTI-TRANSFERENCIA
 *
 * ARQUITETURA DE MULTI-TRANSFERENCIA:
 * 1. Salva localmente PRIMEIRO (resposta imediata ao usuario)
 * 2. Sincroniza com Supabase em BACKGROUND
 * 3. Mantem status de sincronizacao (local, syncing, synced, error)
 * 4. Retry automatico em caso de falha
 * 5. Carrega dados tanto do local quanto do Supabase
 *
 * Beneficios:
 * - Gravacoes nunca sao perdidas (salvas localmente primeiro)
 * - Funciona offline
 * - Resposta imediata ao usuario
 * - Sincronizacao transparente em background
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { uploadRecording as uploadToSupabase } from '../lib/storage-service';
import { useAuth } from './useAuth';
// GUERRILHA MED BRIEFING: Importar configuração centralizada
import { genAI, GEMINI_MODELS, GENERATION_CONFIGS, executeWithRetry, RetryConfig } from '../lib/gemini-config';
// File API para transcrição completa de áudios longos
import {
  uploadAudioToGemini,
  deleteFileFromGemini,
  formatFileSize,
} from '../lib/gemini-file-service';

// ====================================================
// TIPOS
// ====================================================

export type SyncStatus = 'local' | 'syncing' | 'synced' | 'error';

export interface SavedRecording {
  id: number;
  supabaseId?: string; // ID no Supabase (quando sincronizado)
  patientName: string;
  createdAt: string;
  audioBase64?: string;
  mimeType?: string;
  duration?: number;
  transcript?: string;
  syncStatus: SyncStatus;
  syncError?: string;
  audioUrl?: string; // URL no Supabase (quando sincronizado)
  audioFilePath?: string; // Caminho no Storage (quando sincronizado)
}

export interface AnalysisManagerState {
  savedRecordings: SavedRecording[];
  isLoading: boolean;
  error: string | null;
  syncQueue: number[]; // IDs das gravacoes aguardando sincronizacao
}

interface SaveRecordingParams {
  patientName: string;
  audioBase64?: string;
  mimeType?: string;
  duration?: number;
  transcript?: string;
}

// ====================================================
// CONFIGURACAO
// ====================================================

const STORAGE_KEY = 'med-briefing-recordings-v2';
const SYNC_RETRY_DELAY = 5000; // 5 segundos
const MAX_SYNC_RETRIES = 3;
// GUERRILHA MED BRIEFING: genAI agora vem de gemini-config.ts

// ====================================================
// FUNCOES AUXILIARES - STORAGE LOCAL
// ====================================================

function loadRecordingsFromStorage(): SavedRecording[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('[useAnalysisManager] Error loading from storage:', error);
    return [];
  }
}

/**
 * Sanitiza gravações removendo audioBase64 (que NUNCA deve ir para localStorage).
 * Áudio fica em IndexedDB (audio-chunk-storage) ou no Supabase Storage.
 */
function sanitizeForStorage(recordings: SavedRecording[]): SavedRecording[] {
  return recordings.map(r => {
    if (r.audioBase64) {
      const { audioBase64, ...rest } = r;
      return rest;
    }
    return r;
  });
}

function saveRecordingsToStorage(recordings: SavedRecording[]): void {
  // CORREÇÃO BUG #1: audioBase64 nunca persiste em localStorage.
  // Uma gravação de 30min em Base64 ~= 30MB e estoura a quota de 5-10MB,
  // causando perda da gravação recém-feita.
  const safe = sanitizeForStorage(recordings);

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch (error) {
    console.error('[useAnalysisManager] Error saving to storage:', error);
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      console.warn('[useAnalysisManager] Storage quota exceeded, mantendo as 50 mais recentes');
      // CORREÇÃO BUG #1b: ordena por data DESC e mantém as 50 MAIS RECENTES.
      // O slice(-20) anterior pegava as 20 MAIS ANTIGAS, descartando a recém-criada.
      const sortedByDate = [...safe].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      const mostRecent = sortedByDate.slice(0, 50);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(mostRecent));
      } catch (retryError) {
        console.error('[useAnalysisManager] Falha mesmo após corte:', retryError);
      }
    }
  }
}

/**
 * Converte base64 para Blob
 */
function base64ToBlob(base64: string, mimeType: string): Blob {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

// ====================================================
// HOOK PRINCIPAL
// ====================================================

export function useAnalysisManager() {
  const navigate = useNavigate();
  const { user, effectiveUserId } = useAuth();

  const [state, setState] = useState<AnalysisManagerState>({
    savedRecordings: [],
    isLoading: true,
    error: null,
    syncQueue: [],
  });

  const syncInProgressRef = useRef<Set<number>>(new Set());
  const retryCountRef = useRef<Map<number, number>>(new Map());

  // ====================================================
  // CARREGAMENTO INICIAL - LOCAL + SUPABASE
  // ====================================================

  useEffect(() => {
    loadAllRecordings();
  }, [effectiveUserId]);

  const loadAllRecordings = useCallback(async () => {
    // 1. Carrega gravacoes locais primeiro (resposta imediata)
    const localRecordings = loadRecordingsFromStorage();

    setState(prev => ({
      ...prev,
      savedRecordings: localRecordings,
      isLoading: true,
    }));

    // 2. Se tiver usuario logado, carrega do Supabase tambem
    if (effectiveUserId) {
      try {
        const { data: supabaseRecordings, error } = await supabase
          .from('recordings')
          .select('*')
          .eq('user_id', effectiveUserId)
          .order('created_at', { ascending: false });

        // CORREÇÃO FE-BUG #5: só mescla se a query teve sucesso E retornou algo.
        // Antes: lista vazia (offline transitório) descartava locais sincronizadas.
        if (!error && supabaseRecordings && supabaseRecordings.length > 0) {
          const mergedRecordings = mergeRecordings(localRecordings, supabaseRecordings);

          setState(prev => ({
            ...prev,
            savedRecordings: mergedRecordings,
            isLoading: false,
          }));

          saveRecordingsToStorage(mergedRecordings);
        } else if (error) {
          console.warn('[useAnalysisManager] Supabase falhou, mantendo locais:', error.message);
        }
      } catch (error) {
        console.error('[useAnalysisManager] Error loading from Supabase:', error);
      }
    }

    setState(prev => ({ ...prev, isLoading: false }));

    // 3. Sincroniza gravacoes pendentes
    syncPendingRecordings();
  }, [effectiveUserId]);

  /**
   * Mescla gravacoes locais com Supabase
   */
  const mergeRecordings = (local: SavedRecording[], remote: any[]): SavedRecording[] => {
    const merged: SavedRecording[] = [];
    const remoteIds = new Set(remote.map(r => r.id));

    // Adiciona gravacoes locais que nao estao sincronizadas
    for (const localRec of local) {
      if (!localRec.supabaseId || !remoteIds.has(localRec.supabaseId)) {
        merged.push(localRec);
      }
    }

    // Adiciona gravacoes do Supabase (ja sincronizadas)
    for (const remoteRec of remote) {
      merged.push({
        id: remoteRec.id,
        supabaseId: remoteRec.id,
        patientName: remoteRec.name || remoteRec.patient_name || 'Sem nome',
        createdAt: remoteRec.created_at,
        duration: remoteRec.duration_seconds,
        transcript: remoteRec.transcription_text,
        syncStatus: 'synced' as SyncStatus,
        audioUrl: remoteRec.audio_url,
        audioFilePath: remoteRec.audio_file_path,
        mimeType: 'audio/wav',
      });
    }

    // Ordena por data (mais recente primeiro)
    return merged.sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  };

  // ====================================================
  // SINCRONIZACAO EM BACKGROUND
  // ====================================================

  const syncPendingRecordings = useCallback(async () => {
    if (!user) return;

    const pendingRecordings = state.savedRecordings.filter(
      r => (r.syncStatus === 'local' || r.syncStatus === 'error') && r.audioBase64
    );

    for (const recording of pendingRecordings) {
      if (!syncInProgressRef.current.has(recording.id)) {
        syncSingleRecording(recording.id);
      }
    }
  }, [state.savedRecordings, user]);

  const syncSingleRecording = useCallback(async (recordingId: number) => {
    if (!user) return;
    if (syncInProgressRef.current.has(recordingId)) return;

    const recording = state.savedRecordings.find(r => r.id === recordingId);
    if (!recording || !recording.audioBase64) return;

    // Verifica retry count
    const retryCount = retryCountRef.current.get(recordingId) || 0;
    if (retryCount >= MAX_SYNC_RETRIES) {
      console.log(`[useAnalysisManager] Max retries reached for ${recordingId}`);
      return;
    }

    syncInProgressRef.current.add(recordingId);

    // Atualiza status para 'syncing'
    setState(prev => ({
      ...prev,
      savedRecordings: prev.savedRecordings.map(r =>
        r.id === recordingId ? { ...r, syncStatus: 'syncing' as SyncStatus } : r
      ),
      syncQueue: [...prev.syncQueue, recordingId],
    }));

    try {
      console.log(`[useAnalysisManager] Syncing recording ${recordingId}...`);

      // 1. Converte base64 para Blob
      const audioBlob = base64ToBlob(recording.audioBase64, recording.mimeType || 'audio/wav');

      // 2. Upload para Supabase Storage
      const { audioUrl, filePath, fileSize } = await uploadToSupabase(
        user.id,
        recording.patientName,
        audioBlob
      );

      console.log(`[useAnalysisManager] Upload successful: ${audioUrl}`);

      // 3. Cria registro no banco de dados
      const { data: dbRecord, error: dbError } = await supabase
        .from('recordings')
        .insert({
          user_id: user.id,
          name: recording.patientName,
          audio_url: audioUrl,
          audio_file_path: filePath,
          duration_seconds: recording.duration || 0,
          file_size_bytes: fileSize,
          transcription_text: recording.transcript || null,
          status: recording.transcript ? 'completed' : 'saved',
        })
        .select()
        .single();

      if (dbError) throw dbError;

      console.log(`[useAnalysisManager] DB record created: ${dbRecord.id}`);

      // 4. Atualiza gravacao local como sincronizada
      setState(prev => {
        const updated = prev.savedRecordings.map(r =>
          r.id === recordingId
            ? {
                ...r,
                syncStatus: 'synced' as SyncStatus,
                supabaseId: dbRecord.id,
                audioUrl,
                audioFilePath: filePath,
                audioBase64: undefined, // Remove base64 para economizar espaco
                syncError: undefined,
              }
            : r
        );
        saveRecordingsToStorage(updated);
        return {
          ...prev,
          savedRecordings: updated,
          syncQueue: prev.syncQueue.filter(id => id !== recordingId),
        };
      });

      // Reset retry count
      retryCountRef.current.delete(recordingId);

      console.log(`[useAnalysisManager] Recording ${recordingId} synced successfully`);
    } catch (error: any) {
      console.error(`[useAnalysisManager] Sync error for ${recordingId}:`, error);

      // Incrementa retry count
      retryCountRef.current.set(recordingId, retryCount + 1);

      // Atualiza status para 'error'
      setState(prev => {
        const updated = prev.savedRecordings.map(r =>
          r.id === recordingId
            ? { ...r, syncStatus: 'error' as SyncStatus, syncError: error.message }
            : r
        );
        saveRecordingsToStorage(updated);
        return {
          ...prev,
          savedRecordings: updated,
          syncQueue: prev.syncQueue.filter(id => id !== recordingId),
        };
      });

      // Agenda retry
      if (retryCount + 1 < MAX_SYNC_RETRIES) {
        setTimeout(() => {
          syncInProgressRef.current.delete(recordingId);
          syncSingleRecording(recordingId);
        }, SYNC_RETRY_DELAY * (retryCount + 1));
      }
    } finally {
      syncInProgressRef.current.delete(recordingId);
    }
  }, [state.savedRecordings, user]);

  // ====================================================
  // OPERACOES CRUD
  // ====================================================

  /**
   * Salva uma nova gravacao (local primeiro, depois sincroniza)
   */
  const saveRecording = useCallback((params: SaveRecordingParams) => {
    const newRecording: SavedRecording = {
      id: Date.now(),
      patientName: params.patientName,
      createdAt: new Date().toISOString(),
      audioBase64: params.audioBase64,
      mimeType: params.mimeType || 'audio/wav',
      duration: params.duration,
      transcript: params.transcript,
      syncStatus: params.audioBase64 ? 'local' : 'synced', // Texto puro ja eh "sincronizado"
    };

    setState(prev => {
      const updated = [newRecording, ...prev.savedRecordings];
      saveRecordingsToStorage(updated);
      return {
        ...prev,
        savedRecordings: updated,
        error: null,
      };
    });

    console.log('[useAnalysisManager] Recording saved locally:', newRecording.id);

    // Se tiver audio, inicia sincronizacao em background
    if (params.audioBase64 && user) {
      setTimeout(() => syncSingleRecording(newRecording.id), 100);
    }

    return newRecording;
  }, [user, syncSingleRecording]);

  /**
   * Deleta uma gravacao (local e Supabase)
   */
  const deleteRecording = useCallback(async (id: number) => {
    const recording = state.savedRecordings.find(r => r.id === id);

    // Remove localmente primeiro
    setState(prev => {
      const updated = prev.savedRecordings.filter(r => r.id !== id);
      saveRecordingsToStorage(updated);
      return {
        ...prev,
        savedRecordings: updated,
      };
    });

    // Se estava sincronizada, remove do Supabase tambem
    if (recording?.supabaseId && user) {
      try {
        // Remove do banco
        await supabase.from('recordings').delete().eq('id', recording.supabaseId);

        // Remove do Storage (se tiver arquivo)
        if (recording.audioFilePath) {
          await supabase.storage.from('recordings').remove([recording.audioFilePath]);
        }

        console.log('[useAnalysisManager] Recording deleted from Supabase:', recording.supabaseId);
      } catch (error) {
        console.error('[useAnalysisManager] Error deleting from Supabase:', error);
      }
    }

    console.log('[useAnalysisManager] Recording deleted:', id);
  }, [state.savedRecordings, user]);

  /**
   * Forca sincronizacao de uma gravacao
   */
  const retrySyncRecording = useCallback((id: number) => {
    retryCountRef.current.delete(id);
    syncSingleRecording(id);
  }, [syncSingleRecording]);

  // ====================================================
  // TRANSCRICAO
  // ====================================================

  /**
   * Baixa a transcrição como arquivo TXT
   */
  const downloadTranscriptionAsTxt = useCallback((text: string, patientName: string) => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `transcricao_${patientName.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.txt`;

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    console.log(`[useAnalysisManager] Transcricao baixada: ${filename}`);
  }, []);

  /**
   * Transcreve uma gravacao de audio usando Gemini API
   * USA MÚLTIPLAS REQUISIÇÕES para contornar limite de saída
   * Cada requisição continua de onde a anterior parou
   */
  const transcribeRecording = useCallback(async (id: number): Promise<string | null> => {
    if (!genAI) {
      setState(prev => ({
        ...prev,
        error: 'API do Gemini nao configurada. Defina VITE_GEMINI_API_KEY.',
      }));
      return null;
    }

    const recording = state.savedRecordings.find(r => r.id === id);
    if (!recording) {
      setState(prev => ({ ...prev, error: 'Gravacao nao encontrada.' }));
      return null;
    }

    // Obter o áudio como Blob (sempre, para usar File API)
    let audioBlob: Blob | null = null;
    let mimeType = recording.mimeType || 'audio/webm';

    // Se tem áudio no Supabase, baixa
    if (recording.audioFilePath) {
      try {
        console.log('[useAnalysisManager] Baixando audio do Supabase...');
        const { data, error } = await supabase.storage
          .from('recordings')
          .download(recording.audioFilePath);

        if (error) throw error;

        audioBlob = data;
        mimeType = data.type || 'audio/webm';
        console.log(`[useAnalysisManager] Audio baixado: ${formatFileSize(data.size)}`);
      } catch (error) {
        console.error('[useAnalysisManager] Erro ao baixar audio:', error);
      }
    }

    // Se tem áudio em base64 local, converte para Blob
    if (!audioBlob && recording.audioBase64) {
      try {
        console.log('[useAnalysisManager] Convertendo base64 para Blob...');
        const binaryString = atob(recording.audioBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        audioBlob = new Blob([bytes], { type: mimeType });
        console.log(`[useAnalysisManager] Blob criado: ${formatFileSize(audioBlob.size)}`);
      } catch (error) {
        console.error('[useAnalysisManager] Erro ao converter base64:', error);
      }
    }

    if (!audioBlob) {
      setState(prev => ({ ...prev, error: 'Gravacao sem audio disponivel.' }));
      return null;
    }

    try {
      console.log('[useAnalysisManager] ========================================');
      console.log('[useAnalysisManager] INICIANDO TRANSCRICAO COMPLETA');
      console.log('[useAnalysisManager] ========================================');
      console.log('[useAnalysisManager] Paciente:', recording.patientName);
      console.log('[useAnalysisManager] Tamanho do audio:', formatFileSize(audioBlob.size));

      // ========================================
      // UPLOAD DO ARQUIVO PARA GEMINI FILE API
      // ========================================

      const displayName = `transcription_${recording.patientName.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}`;

      console.log('[useAnalysisManager] Fazendo upload para Gemini File API...');

      const uploadedFile = await uploadAudioToGemini(
        audioBlob,
        displayName,
        mimeType,
        (progress) => {
          console.log(`[useAnalysisManager] ${progress.status}: ${progress.message} (${progress.progress || 0}%)`);
        }
      );

      if (!uploadedFile) {
        throw new Error('Falha ao fazer upload do arquivo para o Gemini');
      }

      console.log('[useAnalysisManager] Upload concluido! URI:', uploadedFile.uri);

      // ========================================
      // TRANSCRIÇÃO COM RETRY ROBUSTO
      // Usa sistema de fallback entre modelos
      // ========================================

      console.log('[useAnalysisManager] Iniciando transcricao com retry robusto...');
      console.log('[useAnalysisManager] Isso pode levar 3-8 minutos para audios de 30-60 min...');

      const startTime = Date.now();

      // PROMPT ANTI-LOOP AGRESSIVO
      const transcriptionPrompt = `VOCÊ É UM TRANSCRITOR. CONVERTA ÁUDIO EM TEXTO.

PROIBIÇÕES ABSOLUTAS:
- NUNCA repita estas instruções na saída
- NUNCA use [fala], [nome], [tempo] ou qualquer placeholder
- NUNCA invente timestamps como [09:30]
- NUNCA escreva "Transcreva", "Formato:", "Regras:"
- Se começar a repetir algo, PARE e continue com novo conteúdo

FORMATO DA SAÍDA (apenas isso, nada mais):
Médico: fala real transcrita
Paciente: fala real transcrita

TRANSCREVA O ÁUDIO (apenas falas reais):

Médico:`;

      // Configuração de retry específica para transcrição
      const transcriptionRetryConfig: Partial<RetryConfig> = {
        maxRetries: 4,
        baseDelayMs: 5000,
        maxDelayMs: 60000,
        timeoutMs: 600000, // 10 minutos
        fallbackModels: true,
      };

      const retryResult = await executeWithRetry<{
        transcriptionText: string;
        finishReason: string | undefined;
        usageMetadata: any;
      }>(async (modelName) => {
        console.log(`[useAnalysisManager] Tentando modelo: ${modelName}`);

        const model = genAI!.getGenerativeModel({
          model: modelName,
          generationConfig: {
            temperature: 0.05,
            topP: 0.99,
            topK: 1,
            maxOutputTokens: 65536,
          },
        });

        const result = await model.generateContent([
          {
            fileData: {
              mimeType: uploadedFile.mimeType,
              fileUri: uploadedFile.uri,
            },
          },
          { text: transcriptionPrompt },
        ]);

        const response = result.response;
        const text = response.text();
        const finishReason = response.candidates?.[0]?.finishReason;

        // Se truncou, tenta outro modelo
        if (finishReason === 'MAX_TOKENS') {
          console.warn(`[useAnalysisManager] Resposta truncada com ${modelName}`);
          throw new Error('Resposta truncada (MAX_TOKENS)');
        }

        // Se muito curto, pode ter dado erro
        if (text.length < 100) {
          throw new Error('Resposta muito curta, possível erro');
        }

        return {
          transcriptionText: text,
          finishReason,
          usageMetadata: response.usageMetadata,
        };
      }, transcriptionRetryConfig);

      const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);
      const elapsedMinutes = (elapsedSeconds / 60).toFixed(1);

      // Verificar se deu erro
      if (!retryResult.success || !retryResult.data) {
        throw new Error(`Transcrição falhou após ${retryResult.attempts} tentativas: ${retryResult.lastError}`);
      }

      const { transcriptionText, finishReason, usageMetadata } = retryResult.data;

      console.log('[useAnalysisManager] ========================================');
      console.log('[useAnalysisManager] TRANSCRICAO CONCLUIDA');
      console.log('[useAnalysisManager] ========================================');
      console.log(`[useAnalysisManager] Tempo: ${elapsedMinutes} minutos (${elapsedSeconds}s)`);
      console.log(`[useAnalysisManager] Caracteres: ${transcriptionText.length}`);
      console.log(`[useAnalysisManager] Tokens entrada: ${usageMetadata?.promptTokenCount || 'N/A'}`);
      console.log(`[useAnalysisManager] Tokens saida: ${usageMetadata?.candidatesTokenCount || 'N/A'}`);
      console.log(`[useAnalysisManager] Motivo parada: ${finishReason}`);
      console.log(`[useAnalysisManager] Modelo usado: ${retryResult.modelUsed}`);
      console.log(`[useAnalysisManager] Tentativas: ${retryResult.attempts}`);

      // Deleta o arquivo temporário do Google
      deleteFileFromGemini(uploadedFile.name).catch(() => {});

      console.log('[useAnalysisManager] ========================================');
      console.log('[useAnalysisManager] TRANSCRICAO FINALIZADA');
      console.log('[useAnalysisManager] ========================================');
      console.log('[useAnalysisManager] Total de caracteres:', transcriptionText.length);

      if (!transcriptionText || transcriptionText.length === 0) {
        throw new Error('Transcricao vazia - o audio pode estar corrompido');
      }

      // ========================================
      // DOWNLOAD MANUAL (removido download automático)
      // ========================================
      // O usuário pode baixar manualmente se desejar
      // downloadTranscriptionAsTxt(transcriptionText, recording.patientName);

      console.log('[useAnalysisManager] ========================================');

      // Atualiza a gravacao com a transcricao
      setState(prev => {
        const updated = prev.savedRecordings.map(r =>
          r.id === id ? { ...r, transcript: transcriptionText } : r
        );
        saveRecordingsToStorage(updated);
        return {
          ...prev,
          savedRecordings: updated,
          error: null,
        };
      });

      // Sincroniza com Supabase se já estava sincronizado
      if (recording.supabaseId && user) {
        supabase
          .from('recordings')
          .update({
            transcription_text: transcriptionText,
            status: 'completed',
          })
          .eq('id', recording.supabaseId)
          .then(() => console.log('[useAnalysisManager] Transcricao sincronizada com Supabase'))
          .catch(err => console.error('[useAnalysisManager] Erro ao sincronizar:', err));
      }

      return transcriptionText;

    } catch (error: any) {
      console.error('[useAnalysisManager] Erro na transcricao:', error);
      setState(prev => ({
        ...prev,
        error: `Erro na transcricao: ${error.message}`,
      }));
      return null;
    }
  }, [state.savedRecordings, user]);

  // ====================================================
  // ANALISE
  // ====================================================

  /**
   * Inicia analise a partir de uma gravacao com transcricao
   */
  const startAnalysisFromRecording = useCallback((recording: SavedRecording) => {
    if (!recording.transcript) {
      setState(prev => ({
        ...prev,
        error: 'Gravacao nao possui transcricao. Transcreva primeiro.',
      }));
      return;
    }

    // Salva a transcricao no sessionStorage para a pagina de analise
    sessionStorage.setItem('analysis-transcript', recording.transcript);
    sessionStorage.setItem('analysis-patient', recording.patientName);

    // Navega para a pagina de analise
    navigate('/analises', {
      state: {
        transcript: recording.transcript,
        patientName: recording.patientName,
        fromRecording: true,
      },
    });

    console.log('[useAnalysisManager] Starting analysis for:', recording.patientName);
  }, [navigate]);

  /**
   * Limpa o erro atual
   */
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // ====================================================
  // ESTATISTICAS
  // ====================================================

  const getSyncStats = useCallback(() => {
    const recordings = state.savedRecordings;
    return {
      total: recordings.length,
      synced: recordings.filter(r => r.syncStatus === 'synced').length,
      pending: recordings.filter(r => r.syncStatus === 'local').length,
      syncing: recordings.filter(r => r.syncStatus === 'syncing').length,
      error: recordings.filter(r => r.syncStatus === 'error').length,
    };
  }, [state.savedRecordings]);

  return {
    state,
    saveRecording,
    deleteRecording,
    transcribeRecording,
    startAnalysisFromRecording,
    clearError,
    retrySyncRecording,
    syncPendingRecordings,
    getSyncStats,
  };
}
