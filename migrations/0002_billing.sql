CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  tier TEXT NOT NULL,
  period TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  renewal_cents INTEGER,
  currency TEXT NOT NULL DEFAULT 'USD',
  intro INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  checkout_url TEXT,
  checkout_expires_at INTEGER,
  provider_order TEXT UNIQUE,
  provider_transaction TEXT UNIQUE,
  provider_subscription TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS plans (
  user_id TEXT PRIMARY KEY,
  buyer_ref TEXT UNIQUE,
  subscription_ref TEXT UNIQUE,
  tier TEXT,
  period TEXT,
  status TEXT,
  valid_from INTEGER,
  valid_until INTEGER,
  last_effective_at INTEGER
);

CREATE TABLE IF NOT EXISTS pay_notice_ids (
  notice_id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS queue_uses (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  created_at INTEGER NOT NULL
);
