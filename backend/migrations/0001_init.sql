-- GameAkashic AI core schema. UUID ids, UTC timestamps, immutable version snapshots.
-- Every factual record carries source_url, provider, patch, collected_at and verification_status.
-- Unknown values stay NULL.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('unverified', 'verified', 'sample', 'disputed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE job_status AS ENUM ('queued', 'running', 'succeeded', 'failed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE result_type AS ENUM ('estimated', 'calculated', 'game_tested');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- One row per Supabase auth user (id = auth.users.id).
CREATE TABLE IF NOT EXISTS profiles (
  id            uuid PRIMARY KEY,
  display_name  text NOT NULL DEFAULT 'Gamer' CHECK (char_length(display_name) BETWEEN 1 AND 40),
  avatar_url    text,
  bio           text CHECK (char_length(bio) <= 500),
  preferences   jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_public     boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sources (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider            text NOT NULL,
  url                 text NOT NULL,
  title               text,
  license_note        text,
  collected_at        timestamptz NOT NULL DEFAULT now(),
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  UNIQUE (provider, url)
);

-- support_level gates features per game: no fake support.
CREATE TABLE IF NOT EXISTS games (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{2,40}$'),
  name           text NOT NULL,
  genre          text,
  studio         text,
  description    text,
  support_level  text NOT NULL DEFAULT 'planned' CHECK (support_level IN ('full', 'partial', 'planned')),
  capabilities   jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS game_versions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id             uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  version             text NOT NULL,
  released_at         timestamptz,
  is_current          boolean NOT NULL DEFAULT false,
  source_id           uuid REFERENCES sources(id),
  provider            text NOT NULL,
  collected_at        timestamptz NOT NULL DEFAULT now(),
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  UNIQUE (game_id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS game_versions_one_current ON game_versions (game_id) WHERE is_current;

CREATE TABLE IF NOT EXISTS game_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id      uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  external_id  text NOT NULL,
  provider     text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game_id, provider, external_id)
);

CREATE TABLE IF NOT EXISTS item_versions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id             uuid NOT NULL REFERENCES game_items(id) ON DELETE CASCADE,
  game_version_id     uuid NOT NULL REFERENCES game_versions(id) ON DELETE CASCADE,
  name                text NOT NULL,
  cost                integer CHECK (cost >= 0),
  tags                text[] NOT NULL DEFAULT '{}',
  stats               jsonb NOT NULL DEFAULT '{}'::jsonb,
  effects             jsonb NOT NULL DEFAULT '[]'::jsonb,
  builds_from         text[] NOT NULL DEFAULT '{}',
  source_url          text,
  provider            text NOT NULL,
  patch               text NOT NULL,
  collected_at        timestamptz NOT NULL DEFAULT now(),
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  UNIQUE (item_id, game_version_id)
);
CREATE INDEX IF NOT EXISTS item_versions_version ON item_versions (game_version_id, name);

CREATE TABLE IF NOT EXISTS characters (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id      uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  external_id  text NOT NULL,
  provider     text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game_id, provider, external_id)
);

CREATE TABLE IF NOT EXISTS character_versions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id        uuid NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  game_version_id     uuid NOT NULL REFERENCES game_versions(id) ON DELETE CASCADE,
  name                text NOT NULL,
  title               text,
  roles               text[] NOT NULL DEFAULT '{}',
  stats               jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_url          text,
  provider            text NOT NULL,
  patch               text NOT NULL,
  collected_at        timestamptz NOT NULL DEFAULT now(),
  verification_status verification_status NOT NULL DEFAULT 'unverified',
  UNIQUE (character_id, game_version_id)
);

CREATE TABLE IF NOT EXISTS abilities (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  character_version_id   uuid NOT NULL REFERENCES character_versions(id) ON DELETE CASCADE,
  slot                   text NOT NULL,
  name                   text NOT NULL,
  description            text,
  data                   jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (character_version_id, slot)
);

CREATE TABLE IF NOT EXISTS game_rules (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_version_id  uuid NOT NULL REFERENCES game_versions(id) ON DELETE CASCADE,
  key              text NOT NULL,
  value            jsonb NOT NULL,
  source_url       text,
  UNIQUE (game_version_id, key)
);

CREATE TABLE IF NOT EXISTS compatibility_rules (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_version_id  uuid NOT NULL REFERENCES game_versions(id) ON DELETE CASCADE,
  kind             text NOT NULL,          -- e.g. 'unique_group', 'mutually_exclusive'
  item_ids         uuid[] NOT NULL,
  note             text
);

CREATE TABLE IF NOT EXISTS guides (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id             uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  title               text NOT NULL,
  summary             text,
  patch               text,
  source_id           uuid REFERENCES sources(id),
  source_url          text,
  provider            text NOT NULL,
  collected_at        timestamptz NOT NULL DEFAULT now(),
  verification_status verification_status NOT NULL DEFAULT 'unverified'
);
CREATE INDEX IF NOT EXISTS guides_game ON guides (game_id, patch);

CREATE TABLE IF NOT EXISTS builds (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  game_id          uuid NOT NULL REFERENCES games(id),
  character_id     uuid REFERENCES characters(id),
  title            text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  description      text CHECK (char_length(description) <= 2000),
  visibility       text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
  current_version  integer NOT NULL DEFAULT 1,
  forked_from      uuid REFERENCES builds(id) ON DELETE SET NULL,
  published_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS builds_owner ON builds (owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS builds_public ON builds (game_id, published_at DESC) WHERE visibility = 'public';

-- Immutable snapshot per save.
CREATE TABLE IF NOT EXISTS build_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_id         uuid NOT NULL REFERENCES builds(id) ON DELETE CASCADE,
  version          integer NOT NULL,
  game_version_id  uuid REFERENCES game_versions(id),
  patch            text,
  assumptions      jsonb NOT NULL DEFAULT '{}'::jsonb,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (build_id, version)
);

CREATE TABLE IF NOT EXISTS build_items (
  build_version_id uuid NOT NULL REFERENCES build_versions(id) ON DELETE CASCADE,
  position         integer NOT NULL CHECK (position BETWEEN 0 AND 20),
  item_id          uuid REFERENCES game_items(id),
  item_name        text NOT NULL,
  PRIMARY KEY (build_version_id, position)
);

CREATE TABLE IF NOT EXISTS reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  build_id    uuid NOT NULL REFERENCES builds(id) ON DELETE CASCADE,
  author_id   uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating      smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        text CHECK (char_length(body) <= 2000),
  status      text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (build_id, author_id)
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  game_id     uuid REFERENCES games(id),
  patch       text,
  title       text NOT NULL DEFAULT 'New chat',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_sessions_owner ON chat_sessions (owner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id  uuid NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role        text NOT NULL CHECK (role IN ('user', 'assistant')),
  content     text NOT NULL,
  citations   jsonb NOT NULL DEFAULT '[]'::jsonb,
  provider    text,
  is_mock     boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS chat_messages_session ON chat_messages (session_id, created_at);

CREATE TABLE IF NOT EXISTS jobs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  kind             text NOT NULL CHECK (kind IN ('optimization', 'simulation')),
  status           job_status NOT NULL DEFAULT 'queued',
  idempotency_key  text,
  input            jsonb NOT NULL,
  progress         real NOT NULL DEFAULT 0,
  error            text,
  attempts         integer NOT NULL DEFAULT 0,
  max_attempts     integer NOT NULL DEFAULT 3,
  timeout_seconds  integer NOT NULL DEFAULT 120,
  heartbeat_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS jobs_owner ON jobs (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS jobs_pending ON jobs (status, created_at) WHERE status IN ('queued', 'running');

CREATE TABLE IF NOT EXISTS optimization_results (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id          uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  input_snapshot  jsonb NOT NULL,
  engine_version  text NOT NULL,
  assumptions     jsonb NOT NULL DEFAULT '{}'::jsonb,
  metrics         jsonb NOT NULL DEFAULT '{}'::jsonb,
  ranked_builds   jsonb NOT NULL DEFAULT '[]'::jsonb,
  result_type     result_type NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS simulation_results (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id          uuid NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  input_snapshot  jsonb NOT NULL,
  engine_version  text NOT NULL,
  assumptions     jsonb NOT NULL DEFAULT '{}'::jsonb,
  metrics         jsonb NOT NULL DEFAULT '{}'::jsonb,
  result_type     result_type NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS patch_changes (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id             uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  from_version_id     uuid REFERENCES game_versions(id),
  to_version_id       uuid NOT NULL REFERENCES game_versions(id),
  entity_kind         text NOT NULL CHECK (entity_kind IN ('item', 'character', 'rule')),
  entity_name         text NOT NULL,
  change              jsonb NOT NULL,
  source_url          text,
  provider            text NOT NULL,
  collected_at        timestamptz NOT NULL DEFAULT now(),
  verification_status verification_status NOT NULL DEFAULT 'unverified'
);
CREATE INDEX IF NOT EXISTS patch_changes_game ON patch_changes (game_id, collected_at DESC);
