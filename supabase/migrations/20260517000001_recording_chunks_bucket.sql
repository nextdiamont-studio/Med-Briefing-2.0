-- Bucket de chunks temporários para gravações em streaming.
-- SEM lifecycle automático por decisão do usuário (preserva dados para recovery).
-- Limpeza acontece SÓ em 2 momentos:
--   1. Após finalize-recording bem-sucedido (DELETE explícito)
--   2. Quando o usuário descarta manualmente via recovery UI

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'recordings-chunks',
  'recordings-chunks',
  false,
  10485760,  -- 10MB por chunk (gravação de 60s a 128kbps ~960KB, com folga)
  ARRAY['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Policies RLS: usuário só lê/escreve em <auth.uid()>/*
DROP POLICY IF EXISTS "Users can upload own chunks" ON storage.objects;
CREATE POLICY "Users can upload own chunks" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'recordings-chunks'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can read own chunks" ON storage.objects;
CREATE POLICY "Users can read own chunks" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'recordings-chunks'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can update own chunks" ON storage.objects;
CREATE POLICY "Users can update own chunks" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'recordings-chunks'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

DROP POLICY IF EXISTS "Users can delete own chunks" ON storage.objects;
CREATE POLICY "Users can delete own chunks" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'recordings-chunks'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
