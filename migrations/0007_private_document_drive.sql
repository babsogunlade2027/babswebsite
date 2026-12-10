-- Private document drive backed by the existing Cloudflare R2 MEDIA binding.
CREATE TABLE IF NOT EXISTS drive_folders (
  folder_path TEXT PRIMARY KEY,
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS drive_files (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
  folder_path TEXT NOT NULL DEFAULT '',
  uploaded_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_drive_files_folder_created ON drive_files(folder_path, created_at DESC);
CREATE TABLE IF NOT EXISTS drive_shares (
  id TEXT PRIMARY KEY,
  file_id TEXT NOT NULL REFERENCES drive_files(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_by TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_drive_shares_file ON drive_shares(file_id);
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0007_private_document_drive');
