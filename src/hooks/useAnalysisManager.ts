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
import { genAI, GEMINI_MODELS, GENERATION_CONFIGS } from '../lib/gemini-config';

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

function saveRecordingsToStorage(recordings: SavedRecording[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(recordings));
  } catch (error) {
    console.error('[useAnalysisManager] Error saving to storage:', error);
    // Se o localStorage estiver cheio, remove gravacoes mais antigas ja sincronizadas
    if (error instanceof DOMException && error.name === 'QuotaExceededError') {
      console.warn('[useAnalysisManager] Storage quota exceeded, removing synced recordings');
      const unsyncedOrRecent = recordings
        .filter(r => r.syncStatus !== 'synced' || Date.now() - new Date(r.createdAt).getTime() < 86400000)
        .slice(-20);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(unsyncedOrRecent));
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
  const { user } = useAuth();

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
  }, [user]);

  const loadAllRecordings = useCallback(async () => {
    // 1. Carrega gravacoes locais primeiro (resposta imediata)
    const localRecordings = loadRecordingsFromStorage();

    setState(prev => ({
      ...prev,
      savedRecordings: localRecordings,
      isLoading: true,
    }));

    // 2. Se tiver usuario logado, carrega do Supabase tambem
    if (user) {
      try {
        const { data: supabaseRecordings, error } = await supabase
          .from('recordings')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (!error && supabaseRecordings) {
          // Mescla gravacoes: locais nao sincronizadas + supabase
          const mergedRecordings = mergeRecordings(localRecordings, supabaseRecordings);

          setState(prev => ({
            ...prev,
            savedRecordings: mergedRecordings,
            isLoading: false,
          }));

          // Atualiza storage local com dados mesclados
          saveRecordingsToStorage(mergedRecordings);
        }
      } catch (error) {
        console.error('[useAnalysisManager] Error loading from Supabase:', error);
      }
    }

    setState(prev => ({ ...prev, isLoading: false }));

    // 3. Sincroniza gravacoes pendentes
    syncPendingRecordings();
  }, [user]);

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
   * Transcreve uma gravacao de audio usando Gemini API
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

    // Se nao tem audio local, tenta baixar do Supabase
    let audioBase64 = recording.audioBase64;
    let mimeType = recording.mimeType || 'audio/wav';

    if (!audioBase64 && recording.audioFilePath) {
      try {
        console.log('[useAnalysisManager] Downloading audio from Supabase...');
        const { data, error } = await supabase.storage
          .from('recordings')
          .download(recording.audioFilePath);

        if (error) throw error;

        // Converte para base64
        const buffer = await data.arrayBuffer();
        audioBase64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
        mimeType = data.type || 'audio/wav';
      } catch (error) {
        console.error('[useAnalysisManager] Error downloading audio:', error);
        setState(prev => ({ ...prev, error: 'Erro ao baixar audio para transcricao.' }));
        return null;
      }
    }

    if (!audioBase64) {
      setState(prev => ({ ...prev, error: 'Gravacao sem audio disponivel.' }));
      return null;
    }

    try {
      console.log('[useAnalysisManager] Starting transcription for:', id);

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
            mimeType: mimeType,
            data: audioBase64,
          },
        },
        {
          text: `Transcreva este audio de uma consulta medica em portugues brasileiro.

INSTRUCOES:
1. Transcreva TUDO que for dito no audio
2. Identifique os falantes como "Medico:" e "Paciente:"
3. Mantenha a ordem cronologica exata da conversa
4. Inclua pausas significativas como [pausa]
5. Marque trechos inaudiveis como [inaudivel]
6. Use pontuacao adequada
7. NAO resuma, NAO omita nada, transcreva palavra por palavra

Formato esperado:
Medico: [texto]
Paciente: [texto]
Medico: [texto]
...

Comece a transcricao agora:`,
        },
      ]);

      const transcriptionText = result.response.text();

      if (!transcriptionText || transcriptionText.trim().length === 0) {
        throw new Error('Transcricao vazia - o audio pode estar corrompido');
      }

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

      // Se ja estava sincronizada, atualiza no Supabase
      if (recording.supabaseId && user) {
        try {
          await supabase
            .from('recordings')
            .update({
              transcription_text: transcriptionText,
              status: 'completed',
            })
            .eq('id', recording.supabaseId);

          console.log('[useAnalysisManager] Transcription synced to Supabase');
        } catch (error) {
          console.error('[useAnalysisManager] Error syncing transcription:', error);
        }
      }

      console.log('[useAnalysisManager] Transcription completed for:', id);
      return transcriptionText;
    } catch (error: any) {
      console.error('[useAnalysisManager] Transcription error:', error);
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
