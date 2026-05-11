export const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA synchronous = NORMAL;

CREATE TABLE IF NOT EXISTS conversations (
  id              TEXT PRIMARY KEY,
  title           TEXT NOT NULL DEFAULT 'New Conversation',
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL,
  provider_ids    TEXT NOT NULL DEFAULT '[]',
  mode            TEXT NOT NULL DEFAULT 'single',
  is_archived     INTEGER NOT NULL DEFAULT 0,
  metadata        TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK(role IN ('user','assistant','system')),
  content         TEXT NOT NULL,
  provider_id     TEXT,
  model           TEXT,
  input_tokens    INTEGER DEFAULT 0,
  output_tokens   INTEGER DEFAULT 0,
  cost_usd        REAL DEFAULT 0,
  latency_ms      INTEGER DEFAULT 0,
  created_at      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS provider_configs (
  provider_id     TEXT PRIMARY KEY,
  is_enabled      INTEGER NOT NULL DEFAULT 1,
  api_key_enc     TEXT,
  selected_model  TEXT,
  timeout_ms      INTEGER DEFAULT 60000,
  daily_budget    REAL DEFAULT 0,
  base_url        TEXT,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_stats (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  provider_id     TEXT NOT NULL,
  model           TEXT NOT NULL,
  date            TEXT NOT NULL,
  input_tokens    INTEGER DEFAULT 0,
  output_tokens   INTEGER DEFAULT 0,
  cost_usd        REAL DEFAULT 0,
  request_count   INTEGER DEFAULT 0,
  error_count     INTEGER DEFAULT 0,
  UNIQUE(provider_id, model, date)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type      TEXT NOT NULL,
  provider_id     TEXT,
  user_action     TEXT,
  metadata        TEXT,
  created_at      INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_usage_provider_date ON usage_stats(provider_id, date);
CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at DESC);
`
