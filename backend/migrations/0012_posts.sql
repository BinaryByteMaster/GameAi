-- Community posts on the Game Hub: builds, tips, strategies, questions and
-- general discussion, with optional photos and an optional attached build.
-- Posts are public once published. Only the API writes these tables, after
-- checking who is signed in; RLS also limits writes to the author, for
-- anything that reaches the tables through PostgREST.
CREATE TABLE IF NOT EXISTS posts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  -- NULL means the post is about gaming in general, not one game.
  game_id     uuid REFERENCES games(id),
  kind        text NOT NULL CHECK (kind IN ('build', 'tip', 'strategy', 'question', 'discussion')),
  title       text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body        text NOT NULL DEFAULT '' CHECK (char_length(body) <= 5000),
  -- An attached build stays the author's own; deleting it leaves the post without one.
  build_id    uuid REFERENCES builds(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  edited_at   timestamptz
);
CREATE INDEX IF NOT EXISTS posts_feed ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS posts_game ON posts (game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_author ON posts (author_id, created_at DESC);
CREATE INDEX IF NOT EXISTS posts_build ON posts (build_id) WHERE build_id IS NOT NULL;

-- Photos on posts. Files live in the same storage bucket as build photos,
-- under posts/<post id>/; a post's files are never shared with anything else.
CREATE TABLE IF NOT EXISTS post_photos (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  position     integer NOT NULL CHECK (position BETWEEN 0 AND 99),
  object_path  text NOT NULL UNIQUE CHECK (object_path ~ '^posts/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'),
  width        integer NOT NULL CHECK (width BETWEEN 1 AND 4000),
  height       integer NOT NULL CHECK (height BETWEEN 1 AND 4000),
  bytes        integer NOT NULL CHECK (bytes > 0),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS post_photos_post ON post_photos (post_id, position);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id     uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX IF NOT EXISTS post_likes_user ON post_likes (user_id);

CREATE TABLE IF NOT EXISTS post_comments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id     uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  author_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  body        text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1000),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS post_comments_post ON post_comments (post_id, created_at);
CREATE INDEX IF NOT EXISTS post_comments_author ON post_comments (author_id);

ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_comments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    -- Anyone may read published posts, likes and comments; only the author writes their own.
    DROP POLICY IF EXISTS posts_read ON posts;
    CREATE POLICY posts_read ON posts FOR SELECT USING (true);
    DROP POLICY IF EXISTS own_posts_insert ON posts;
    CREATE POLICY own_posts_insert ON posts FOR INSERT WITH CHECK (author_id = (select auth.uid()));
    DROP POLICY IF EXISTS own_posts_update ON posts;
    CREATE POLICY own_posts_update ON posts FOR UPDATE USING (author_id = (select auth.uid())) WITH CHECK (author_id = (select auth.uid()));
    DROP POLICY IF EXISTS own_posts_delete ON posts;
    CREATE POLICY own_posts_delete ON posts FOR DELETE USING (author_id = (select auth.uid()));

    DROP POLICY IF EXISTS post_photos_read ON post_photos;
    CREATE POLICY post_photos_read ON post_photos FOR SELECT USING (true);

    DROP POLICY IF EXISTS post_likes_read ON post_likes;
    CREATE POLICY post_likes_read ON post_likes FOR SELECT USING (true);
    DROP POLICY IF EXISTS own_post_likes_insert ON post_likes;
    CREATE POLICY own_post_likes_insert ON post_likes FOR INSERT WITH CHECK (user_id = (select auth.uid()));
    DROP POLICY IF EXISTS own_post_likes_delete ON post_likes;
    CREATE POLICY own_post_likes_delete ON post_likes FOR DELETE USING (user_id = (select auth.uid()));

    DROP POLICY IF EXISTS post_comments_read ON post_comments;
    CREATE POLICY post_comments_read ON post_comments FOR SELECT USING (true);
    DROP POLICY IF EXISTS own_post_comments_insert ON post_comments;
    CREATE POLICY own_post_comments_insert ON post_comments FOR INSERT WITH CHECK (author_id = (select auth.uid()));
    DROP POLICY IF EXISTS own_post_comments_delete ON post_comments;
    CREATE POLICY own_post_comments_delete ON post_comments FOR DELETE USING (author_id = (select auth.uid()));
  END IF;
END $$;
