-- Vidshift schema. One statement per line: the build check's tool smoke
-- splits this file on newlines, so no statement may span two lines.
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, google_sub TEXT UNIQUE, email TEXT, name TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS entitlements (user_id TEXT PRIMARY KEY, plan TEXT NOT NULL, status TEXT NOT NULL, current_period_end TEXT, provider_customer_id TEXT, provider_subscription_id TEXT, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS billing_events (id TEXT PRIMARY KEY, type TEXT NOT NULL, plan TEXT, amount_usd REAL, user_id TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS contacts (id TEXT PRIMARY KEY, email TEXT NOT NULL, message TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, user_id TEXT, tier TEXT NOT NULL, period TEXT NOT NULL, amount_cents INTEGER NOT NULL, renewal_cents INTEGER, currency TEXT NOT NULL DEFAULT 'USD', intro INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL, checkout_url TEXT, checkout_expires_at INTEGER, provider_order TEXT UNIQUE, provider_transaction TEXT UNIQUE, provider_subscription TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS plans (user_id TEXT PRIMARY KEY, buyer_ref TEXT UNIQUE, subscription_ref TEXT UNIQUE, tier TEXT, period TEXT, status TEXT, valid_from INTEGER, valid_until INTEGER, last_effective_at INTEGER);
CREATE TABLE IF NOT EXISTS pay_notice_ids (notice_id TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS queue_uses (id TEXT PRIMARY KEY, user_id TEXT, created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (id TEXT PRIMARY KEY, path TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS shipsite_events (id TEXT PRIMARY KEY, name TEXT NOT NULL, path TEXT NOT NULL, props TEXT NOT NULL, occurred_at TEXT NOT NULL, sid TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
