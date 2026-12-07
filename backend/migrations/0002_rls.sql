-- Row Level Security for every table. The browser never talks to the database
-- directly (it goes through the Go API), but Supabase exposes tables through
-- PostgREST, so RLS is on everywhere: public game data is read-only, private
-- rows are visible only to their owner. Policies that use auth.uid() are created
-- only when the Supabase auth schema exists (plain Postgres in tests skips them).

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','sources','games','game_versions','game_items','item_versions','characters',
    'character_versions','abilities','game_rules','compatibility_rules','guides','builds','build_versions','build_items',
    'reviews','chat_sessions','chat_messages','jobs','optimization_results','simulation_results','patch_changes']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

DO $$
DECLARE t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    RETURN;
  END IF;

  -- Public, read-only game data.
  FOREACH t IN ARRAY ARRAY['sources','games','game_versions','game_items','item_versions','characters',
    'character_versions','abilities','game_rules','compatibility_rules','guides','patch_changes']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS public_read ON %I', t);
    EXECUTE format('CREATE POLICY public_read ON %I FOR SELECT USING (true)', t);
  END LOOP;

  DROP POLICY IF EXISTS own_profile ON profiles;
  CREATE POLICY own_profile ON profiles USING (id = auth.uid()) WITH CHECK (id = auth.uid());
  DROP POLICY IF EXISTS public_profile ON profiles;
  CREATE POLICY public_profile ON profiles FOR SELECT USING (is_public);

  DROP POLICY IF EXISTS own_builds ON builds;
  CREATE POLICY own_builds ON builds USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
  DROP POLICY IF EXISTS public_builds ON builds;
  CREATE POLICY public_builds ON builds FOR SELECT USING (visibility = 'public');

  DROP POLICY IF EXISTS build_versions_read ON build_versions;
  CREATE POLICY build_versions_read ON build_versions FOR SELECT USING (EXISTS (
    SELECT 1 FROM builds b WHERE b.id = build_id AND (b.owner_id = auth.uid() OR b.visibility = 'public')));
  DROP POLICY IF EXISTS build_items_read ON build_items;
  CREATE POLICY build_items_read ON build_items FOR SELECT USING (EXISTS (
    SELECT 1 FROM build_versions v JOIN builds b ON b.id = v.build_id
    WHERE v.id = build_version_id AND (b.owner_id = auth.uid() OR b.visibility = 'public')));

  DROP POLICY IF EXISTS approved_reviews ON reviews;
  CREATE POLICY approved_reviews ON reviews FOR SELECT USING (status = 'approved' OR author_id = auth.uid());

  DROP POLICY IF EXISTS own_chats ON chat_sessions;
  CREATE POLICY own_chats ON chat_sessions USING (owner_id = auth.uid());
  DROP POLICY IF EXISTS own_chat_messages ON chat_messages;
  CREATE POLICY own_chat_messages ON chat_messages USING (EXISTS (
    SELECT 1 FROM chat_sessions s WHERE s.id = session_id AND s.owner_id = auth.uid()));

  DROP POLICY IF EXISTS own_jobs ON jobs;
  CREATE POLICY own_jobs ON jobs FOR SELECT USING (owner_id = auth.uid());
END $$;
