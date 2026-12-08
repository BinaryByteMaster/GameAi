-- Builds a user bookmarked ("Saved builds"). Only builds the user may see can be saved;
-- if a build later goes private, it drops out of the saved list (the row stays harmless).
CREATE TABLE IF NOT EXISTS saved_builds (
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  build_id    uuid NOT NULL REFERENCES builds(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, build_id)
);
CREATE INDEX IF NOT EXISTS saved_builds_user ON saved_builds (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS saved_builds_build ON saved_builds (build_id);
ALTER TABLE saved_builds ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    DROP POLICY IF EXISTS own_saved_builds ON saved_builds;
    CREATE POLICY own_saved_builds ON saved_builds USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
  END IF;
END $$;
