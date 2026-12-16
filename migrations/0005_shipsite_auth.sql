-- Session contract QA signs a test buyer in with (owner-accounts.md).
-- Cookie shipsite_session holds the raw token; token_hash is its SHA-256 hex.
CREATE TABLE IF NOT EXISTS shipsite_users (
  user_sub TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  picture TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_user ON shipsite_sessions (user_sub);

CREATE TABLE IF NOT EXISTS shipsite_entitlements (
  user_sub TEXT PRIMARY KEY,
  plan TEXT NOT NULL,
  status TEXT NOT NULL,
  current_period_end TEXT,
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_usage (
  id TEXT PRIMARY KEY,
  user_sub TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shipsite_usage_user ON shipsite_usage (user_sub, created_at);
