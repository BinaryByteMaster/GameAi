-- In-app notifications. Only the trusted API creates them; users can read them and mark them read.
CREATE TABLE IF NOT EXISTS notifications (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type         text NOT NULL CHECK (type IN ('game_patch', 'build_affected', 'announcement')),
  title        text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body         text CHECK (char_length(body) <= 500),
  target_path  text CHECK (target_path IS NULL OR (target_path ~ '^/[A-Za-z0-9/_?=&.-]*$' AND target_path !~ '^//')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  read_at      timestamptz
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_unread ON notifications (user_id) WHERE read_at IS NULL;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    DROP POLICY IF EXISTS own_notifications_read ON notifications;
    CREATE POLICY own_notifications_read ON notifications FOR SELECT USING (user_id = (select auth.uid()));
    DROP POLICY IF EXISTS own_notifications_mark ON notifications;
    CREATE POLICY own_notifications_mark ON notifications FOR UPDATE USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
  END IF;
END $$;
