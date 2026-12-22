-- Google Drive backup settings (Settings → Google Drive backup). Secrets are stored AES-GCM encrypted.
CREATE TABLE IF NOT EXISTS backup_config (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
