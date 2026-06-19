-- ===========================================================================
-- Recordings Resume (Retomar gravação — junção por transcrição)
-- ===========================================================================
-- Permite "retomar" uma gravação: cada retomada vira um SEGMENTO (linha própria,
-- com seu áudio finalizado e reproduzível) vinculado à gravação principal via
-- `parent_recording_id`. A transcrição depois junta o texto de todos os trechos
-- em UMA transcrição só — evitando o bug de colar bytes de áudio com headers
-- diferentes (multi-header WebM/MP4).
--
-- ADITIVA e IDEMPOTENTE. NÃO recria tabela, NÃO apaga dados.
-- O código degrada graciosamente se esta migration ainda não foi aplicada
-- (a lista filtra segmentos no cliente; as escritas de vínculo são best-effort).
-- ===========================================================================

-- Vínculo segmento → gravação principal. ON DELETE CASCADE: apagar a principal
-- apaga os trechos retomados junto (eles não fazem sentido sozinhos).
ALTER TABLE public.recordings
  ADD COLUMN IF NOT EXISTS parent_recording_id UUID
  REFERENCES public.recordings(id) ON DELETE CASCADE;

-- Índice para buscar rapidamente os trechos de uma gravação principal.
CREATE INDEX IF NOT EXISTS idx_recordings_parent
  ON public.recordings (parent_recording_id)
  WHERE parent_recording_id IS NOT NULL;
