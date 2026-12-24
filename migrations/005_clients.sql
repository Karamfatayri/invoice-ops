-- Which companies an accounting office works for. The office added the company itself (managed),
-- or the company has its own account and agreed to give access.
CREATE TABLE IF NOT EXISTS office_clients (
  office_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  managed INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (office_id, client_id)
);
CREATE INDEX IF NOT EXISTS idx_office_clients_client ON office_clients(client_id);
