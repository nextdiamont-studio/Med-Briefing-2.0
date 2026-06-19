-- ===========================================================================
-- Recordings Lifecycle (Fase 1 — "a gravação nasce no servidor no início")
-- ===========================================================================
-- Objetivo: a linha em `recordings` passa a NASCER no INÍCIO da gravação
-- (status 'recording'), em vez de só quando o finalize-recording roda.
-- Isso elimina o churn de "a gravação sumiu" — a linha sempre existe, mesmo
-- que o app feche / a aba seja morta / a rede caia antes da finalização.
--
-- GARANTIAS DE SEGURANÇA:
--   - Migration 100% ADITIVA e IDEMPOTENTE (pode rodar mais de uma vez).
--   - NÃO recria a tabela, NÃO faz DROP TABLE, NÃO apaga dados.
--   - NÃO altera NOT NULL de colunas existentes (o frontend preenche
--     audio_url/audio_file_path com '' até o finalize gravar os valores reais).
--   - Se esta migration NÃO estiver aplicada, o código (frontend + edge)
--     degrada automaticamente para o fluxo antigo (escritas best-effort).
--
-- Projeto-alvo: confirmar que é o banco em produção (ref pjbthsrnpytdaivchwqe).
-- ===========================================================================

-- 1. Ampliar o CHECK de `status` para os estados do ciclo de vida.
--    A constraint original foi criada inline (nome auto-gerado pelo Postgres),
--    então descobrimos o nome real antes de derrubá-la.
DO $$
DECLARE cname text;
BEGIN
  SELECT conname INTO cname
  FROM pg_constraint
  WHERE conrelid = 'public.recordings'::regclass
    AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%status%';
  IF cname IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.recordings DROP CONSTRAINT %I', cname);
  END IF;
END $$;

ALTER TABLE public.recordings
  ADD CONSTRAINT recordings_status_check
  CHECK (status IN (
    'recording',   -- gravação em andamento (linha criada no início)
    'uploading',   -- chunks subindo para o Storage
    'interrupted', -- gravação parada sem finalizar (recuperável)
    'finalizing',  -- finalize-recording em execução
    'saved',       -- arquivo final consolidado (estado padrão atual)
    'processing',  -- transcrição em andamento
    'completed',   -- transcrito
    'failed'       -- erro
  ));

-- 2. Colunas do ciclo de vida — todas opcionais / com default (seguras).
ALTER TABLE public.recordings ADD COLUMN IF NOT EXISTS session_id    TEXT;
ALTER TABLE public.recordings ADD COLUMN IF NOT EXISTS chunk_count   INTEGER DEFAULT 0;
ALTER TABLE public.recordings ADD COLUMN IF NOT EXISTS last_chunk_at TIMESTAMPTZ;

-- 3. Idempotência do finalize: no máximo UMA linha por (user_id, session_id).
--    Índice PARCIAL — linhas antigas (session_id IS NULL) não são afetadas,
--    então não há risco de conflito com gravações já existentes.
CREATE UNIQUE INDEX IF NOT EXISTS uq_recordings_user_session
  ON public.recordings (user_id, session_id)
  WHERE session_id IS NOT NULL;

-- 4. Índice de apoio para a futura reconciliação server-side (Fase 2 — cron).
--    Inofensivo agora; acelera a varredura de gravações "paradas".
CREATE INDEX IF NOT EXISTS idx_recordings_status_last_chunk
  ON public.recordings (status, last_chunk_at);

-- RLS: as políticas de INSERT/UPDATE por (auth.uid() = user_id) JÁ existem e
-- cobrem a criação/atualização da linha inicial pelo próprio usuário.
-- O finalize-recording usa service role (ignora RLS). Nada a alterar aqui.
