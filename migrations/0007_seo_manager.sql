CREATE TABLE IF NOT EXISTS seo_settings (
  id TEXT PRIMARY KEY,
  settings_json TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS seo_redirects (
  id TEXT PRIMARY KEY,
  source_path TEXT UNIQUE NOT NULL,
  destination_url TEXT NOT NULL,
  status_code INTEGER NOT NULL DEFAULT 301,
  active INTEGER NOT NULL DEFAULT 1,
  hit_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_seo_redirects_active_source ON seo_redirects (active, source_path);
