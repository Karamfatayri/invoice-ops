-- Invoices that customers send, turned into legal e-invoice files
CREATE TABLE IF NOT EXISTS e_invoices (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft', -- draft or ready
  data TEXT NOT NULL,                   -- the invoice, as JSON
  read_from TEXT,                       -- how the uploaded file was read
  original_filename TEXT,
  original_path TEXT,
  pdf_path TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_e_invoices_tenant ON e_invoices(tenant_id, created_at);
