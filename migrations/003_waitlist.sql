-- People who asked to hear when sending e-invoices is ready
CREATE TABLE IF NOT EXISTS waitlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  profile TEXT NOT NULL,
  clients INTEGER,
  language TEXT,
  created_at TEXT DEFAULT (datetime('now'))
);
