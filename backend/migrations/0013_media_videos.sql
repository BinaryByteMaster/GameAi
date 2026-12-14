-- Uploaded videos on builds and posts. They share the photo tables (same
-- order, same delete and copy rules) with kind = 'video'. Video files live in
-- the Supabase Storage bucket "build-videos" (photos stay in "build-photos"),
-- as builds/<build>/<uuid>.mp4|.webm or posts/<post>/<uuid>.mp4|.webm.
-- width/height are the video's size as the uploader's browser read it.
ALTER TABLE build_photos ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'photo';
ALTER TABLE build_photos ADD COLUMN IF NOT EXISTS duration_ms integer;
ALTER TABLE post_photos ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'photo';
ALTER TABLE post_photos ADD COLUMN IF NOT EXISTS duration_ms integer;

ALTER TABLE build_photos DROP CONSTRAINT IF EXISTS build_photos_object_path_check;
ALTER TABLE build_photos DROP CONSTRAINT IF EXISTS build_photos_kind_check;
ALTER TABLE build_photos ADD CONSTRAINT build_photos_kind_check CHECK (
  (kind = 'photo' AND object_path ~ '^builds/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' AND duration_ms IS NULL)
  OR (kind = 'video' AND object_path ~ '^builds/[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$'
      AND (duration_ms IS NULL OR duration_ms BETWEEN 0 AND 3600000)));

ALTER TABLE post_photos DROP CONSTRAINT IF EXISTS post_photos_object_path_check;
ALTER TABLE post_photos DROP CONSTRAINT IF EXISTS post_photos_kind_check;
ALTER TABLE post_photos ADD CONSTRAINT post_photos_kind_check CHECK (
  (kind = 'photo' AND object_path ~ '^posts/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' AND duration_ms IS NULL)
  OR (kind = 'video' AND object_path ~ '^posts/[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$'
      AND (duration_ms IS NULL OR duration_ms BETWEEN 0 AND 3600000)));

CREATE INDEX IF NOT EXISTS build_photos_videos ON build_photos (object_path) WHERE kind = 'video';
CREATE INDEX IF NOT EXISTS post_photos_videos ON post_photos (object_path) WHERE kind = 'video';
