-- E-way bill API connection (Settings → E-way bill connection). Kept apart from `settings`, which every
-- logged-in user can read. Passwords / client secrets are stored encrypted (AES-GCM) and never sent back.
CREATE TABLE IF NOT EXISTS ewb_config (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO ewb_config (key, value) VALUES ('mode', 'off');
