-- Sending and receiving e-invoices through a registered platform.

-- How a company is linked to its account at the platform
CREATE TABLE IF NOT EXISTS platform_links (
  tenant_id TEXT PRIMARY KEY REFERENCES tenants(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,            -- 'consent': the company agreed at the platform. 'application': keys of its own application.
  secret TEXT NOT NULL,          -- sealed: the refresh token, or the keys of the application
  company_id TEXT NOT NULL,      -- the company as the platform numbers it
  company_number TEXT NOT NULL,  -- its SIREN, or its number in the platform's test mode
  company_name TEXT NOT NULL,
  test INTEGER NOT NULL,         -- 1: the platform's test mode, where nothing reaches a real company
  last_event_id TEXT,            -- up to where the platform's events have been read
  broken_at TEXT,                -- since when the platform refuses this link
  created_at TEXT DEFAULT (datetime('now'))
);

-- An e-invoice that was handed over to the platform. One row for each: an invoice is sent once.
CREATE TABLE IF NOT EXISTS e_invoice_sendings (
  e_invoice_id TEXT PRIMARY KEY REFERENCES e_invoices(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,     -- our own name for this handing over, which the platform gives back with the invoice
  started_at TEXT NOT NULL,      -- when the file was handed over, or when that was tried
  platform_id TEXT,              -- the number that the platform gave it. None: it is not known yet whether the platform took it.
  sent_at TEXT,
  test INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_e_invoice_sendings_platform ON e_invoice_sendings(tenant_id, platform_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_e_invoice_sendings_external ON e_invoice_sendings(external_id);

-- What happened to the invoices of a company, as the platform tells it, in its order
CREATE TABLE IF NOT EXISTS platform_events (
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  id TEXT NOT NULL,              -- the platform's number of the event
  invoice_id TEXT NOT NULL,      -- the platform's number of the invoice
  code TEXT NOT NULL,            -- 'fr:202'
  label TEXT,                    -- the platform's words for the code
  reason TEXT,
  at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
CREATE INDEX IF NOT EXISTS idx_platform_events_invoice ON platform_events(tenant_id, invoice_id);
