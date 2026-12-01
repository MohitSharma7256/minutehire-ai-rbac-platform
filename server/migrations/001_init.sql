-- MinuteHire AI — initial schema (SQLite / Cloudflare D1)
-- Applied idempotently at runtime by server/src/db/bootstrap.ts

CREATE TABLE IF NOT EXISTS users (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  email             TEXT NOT NULL UNIQUE,
  password_hash     TEXT NOT NULL,
  role              TEXT NOT NULL CHECK (role IN ('ADMIN', 'TEACHER', 'STUDENT')),
  is_active         INTEGER NOT NULL DEFAULT 1,
  subject           TEXT,
  grade_level       TEXT,
  email_verified_at TEXT,
  last_login_at     TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- Case-insensitive uniqueness: every write normalises email to lower case,
-- so this index is the database-level guarantee against duplicate accounts.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_normalized ON users (LOWER(email));

-- Teacher invitations (single-use, hashed token, expiring). Admin accounts are
-- provisioned by an authenticated admin instead of through an invite link.
CREATE TABLE IF NOT EXISTS role_invitations (
  id         TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  email      TEXT NOT NULL,
  role       TEXT NOT NULL CHECK (role IN ('TEACHER')),
  subject    TEXT,
  invited_by TEXT REFERENCES users (id) ON DELETE SET NULL,
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invitations_email ON role_invitations (email, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invitations_open ON role_invitations (used_at, expires_at);

-- Email verification tokens for self-registered accounts. Only the SHA-256
-- digest of the token is stored — the plaintext exists only in the email.
CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  expires_at  TEXT NOT NULL,
  consumed_at TEXT,
  created_at  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_verification_user ON email_verification_tokens (user_id, created_at DESC);

-- Account lifecycle audit trail. Deliberately separate from activity_logs:
-- registration events have no prompt/response and must not pollute AI logs.
CREATE TABLE IF NOT EXISTS auth_events (
  id         TEXT PRIMARY KEY,
  event      TEXT NOT NULL,
  outcome    TEXT NOT NULL CHECK (outcome IN ('SUCCESS', 'FAILED')),
  email      TEXT,
  user_id    TEXT,
  role       TEXT,
  reason     TEXT,
  ip         TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_events_created ON auth_events (created_at DESC);

CREATE TABLE IF NOT EXISTS conversations (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title        TEXT NOT NULL DEFAULT 'New conversation',
  role_context TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS messages (
  id                TEXT PRIMARY KEY,
  conversation_id   TEXT NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  role              TEXT NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
  content           TEXT NOT NULL,
  source            TEXT NOT NULL DEFAULT 'TEXT' CHECK (source IN ('TEXT', 'VOICE')),
  client_message_id TEXT,
  provider          TEXT,
  model             TEXT,
  tokens_in         INTEGER,
  tokens_out        INTEGER,
  latency_ms        INTEGER,
  created_at        TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages (conversation_id, created_at ASC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_client_dedupe
  ON messages (conversation_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS activity_logs (
  id              TEXT PRIMARY KEY,
  user_id         TEXT REFERENCES users (id) ON DELETE SET NULL,
  user_email      TEXT NOT NULL,
  user_name       TEXT,
  user_role       TEXT,
  conversation_id TEXT,
  message_id      TEXT,
  prompt_text     TEXT,
  response_text   TEXT,
  status          TEXT NOT NULL CHECK (status IN ('SUCCESS', 'FAILED')),
  error_code      TEXT,
  error_message   TEXT,
  source          TEXT,
  provider        TEXT,
  model           TEXT,
  latency_ms      INTEGER,
  tokens_in       INTEGER,
  tokens_out      INTEGER,
  request_id      TEXT,
  created_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_logs_created ON activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_role_created ON activity_logs (user_role, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_status_created ON activity_logs (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_user_created ON activity_logs (user_id, created_at DESC);
