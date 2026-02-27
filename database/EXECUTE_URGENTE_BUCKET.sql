-- ====================================================
-- EXECUTE ESTE SQL AGORA NO SUPABASE
-- Vai para: Supabase Dashboard > SQL Editor > New Query
-- Cole este codigo e clique em "Run"
-- ====================================================

-- ATUALIZA AMBOS OS BUCKETS 'recordings' E 'audio-recordings' PARA:
-- 1. Limite de 100GB (era 50MB)
-- 2. Aceitar audio/mp4 do Safari/iOS
-- 3. Aceitar todos os formatos de audio

-- ====================================================
-- BUCKET: recordings
-- ====================================================
UPDATE storage.buckets
SET
  file_size_limit = 107374182400,  -- 100GB em bytes
  allowed_mime_types = ARRAY[
    'audio/webm',
    'audio/wav',
    'audio/mp3',
    'audio/mpeg',
    'audio/ogg',
    'audio/mp4',              -- Safari/iOS
    'audio/x-m4a',            -- M4A
    'audio/aac',              -- AAC
    'video/mp4',              -- Alguns browsers reportam como video
    'application/octet-stream' -- Fallback para tipos desconhecidos
  ]
WHERE id = 'recordings';

-- ====================================================
-- BUCKET: audio-recordings
-- ====================================================
UPDATE storage.buckets
SET
  file_size_limit = 107374182400,  -- 100GB em bytes
  allowed_mime_types = ARRAY[
    'audio/webm',
    'audio/wav',
    'audio/mp3',
    'audio/mpeg',
    'audio/ogg',
    'audio/mp4',              -- Safari/iOS
    'audio/x-m4a',            -- M4A
    'audio/aac',              -- AAC
    'video/mp4',              -- Alguns browsers reportam como video
    'application/octet-stream' -- Fallback para tipos desconhecidos
  ]
WHERE id = 'audio-recordings';

-- ====================================================
-- VERIFICAÇÃO
-- ====================================================
SELECT
  id,
  name,
  public,
  file_size_limit / 1024 / 1024 / 1024 AS "limite_gb",
  allowed_mime_types
FROM storage.buckets
WHERE id IN ('recordings', 'audio-recordings')
ORDER BY id;

-- RESULTADO ESPERADO:
-- Ambos buckets devem mostrar:
-- limite_gb: 100
-- allowed_mime_types: deve incluir audio/mp4
