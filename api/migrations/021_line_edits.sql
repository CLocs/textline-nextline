-- Community wording corrections. The title JSON stays the import.
CREATE TABLE IF NOT EXISTS line_edits (
  id TEXT PRIMARY KEY,
  title_id TEXT NOT NULL,
  line_index INTEGER NOT NULL,
  start_ms INTEGER NOT NULL,
  original_text TEXT NOT NULL,
  suggested_text TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_line_edits_title_status
  ON line_edits (title_id, status);

CREATE INDEX IF NOT EXISTS idx_line_edits_user_status
  ON line_edits (user_id, status);
