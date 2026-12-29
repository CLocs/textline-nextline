-- One private note per person per line. updated_at is also the version a write must name.
CREATE TABLE IF NOT EXISTS line_notes (
  title_id TEXT NOT NULL,
  line_index INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  raw TEXT NOT NULL,
  text TEXT NOT NULL,
  speakers TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, title_id, line_index)
);
