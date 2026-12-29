-- Minecraft packs (.mcpack) that players can download from a post. Files live
-- in the Supabase Storage bucket "post-files" as posts/<post>/<uuid>.mcpack;
-- name is what the player's download is called.
CREATE TABLE IF NOT EXISTS post_files (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  position     integer NOT NULL CHECK (position BETWEEN 0 AND 99),
  object_path  text NOT NULL UNIQUE CHECK (object_path ~ '^posts/[0-9a-f-]{36}/[0-9a-f-]{36}\.mcpack$'),
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  bytes        integer NOT NULL CHECK (bytes > 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS post_files_post ON post_files (post_id, position);

ALTER TABLE post_files ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    DROP POLICY IF EXISTS post_files_read ON post_files;
    CREATE POLICY post_files_read ON post_files FOR SELECT USING (true);
  END IF;
END $$;
