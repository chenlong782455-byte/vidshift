CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS contact_send_limits (
  visitor TEXT PRIMARY KEY,
  window INTEGER NOT NULL,
  sends INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS contact_limit_window ON contact_send_limits(window);
