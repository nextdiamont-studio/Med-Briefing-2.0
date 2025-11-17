-- Fix: Add file_name column to analyses table if it doesn't exist
-- Execute this in Supabase SQL Editor

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_name = 'analyses'
        AND column_name = 'file_name'
    ) THEN
        ALTER TABLE analyses ADD COLUMN file_name TEXT;
        RAISE NOTICE 'Column file_name added to analyses table';
    ELSE
        RAISE NOTICE 'Column file_name already exists in analyses table';
    END IF;
END $$;

-- Verify the column exists
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'analyses'
ORDER BY ordinal_position;
