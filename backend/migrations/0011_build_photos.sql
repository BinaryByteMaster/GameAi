-- Photos on builds (screenshots of a base, a factory, a loadout...). The image
-- files live in object storage (Supabase Storage bucket "build-photos", or a
-- local folder in development); this table records which belong to which build.
-- Only the API writes them, after checking the build's owner.
CREATE TABLE IF NOT EXISTS build_photos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_id     uuid NOT NULL REFERENCES builds(id) ON DELETE CASCADE,
  position     integer NOT NULL CHECK (position BETWEEN 0 AND 99),
  -- A copy of a build shares its photos' files, so a file is deleted only
  -- when no row points to it any more.
  object_path  text NOT NULL CHECK (object_path ~ '^builds/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  width        integer NOT NULL CHECK (width BETWEEN 1 AND 4000),
  height       integer NOT NULL CHECK (height BETWEEN 1 AND 4000),
  bytes        integer NOT NULL CHECK (bytes > 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS build_photos_build ON build_photos (build_id, position);
CREATE INDEX IF NOT EXISTS build_photos_path ON build_photos (object_path);

-- Not exposed through PostgREST: RLS on with no policies (the API reads it).
ALTER TABLE build_photos ENABLE ROW LEVEL SECURITY;
