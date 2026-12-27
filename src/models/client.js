const { randomInt } = require('crypto');
const db = require('../config/database');
const EInvoice = require('./eInvoice');
const { Tenant, Settings } = require('./index');

// No letters or digits that look alike
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const detail = (key) => `json_extract(t.e_invoice_profile, '$.seller.${key}')`;
const count = (table, status) => `(SELECT COUNT(*) FROM ${table} x WHERE x.tenant_id = t.id AND x.status ${status})`;

// One row for each client, with what it needs: its own details first, then invoices to finish
const OVERVIEW = `
  SELECT c.*, CASE WHEN NOT c.complete THEN 'setup' WHEN c.drafts + c.toConfirm > 0 THEN 'todo' ELSE 'ok' END AS state FROM (
    SELECT t.id, t.name, l.managed, l.mandate, ${detail('siren')} AS siren,
      (${['name', 'siren', 'street', 'postcode', 'city'].map((k) => `COALESCE(${detail(k)}, '') != ''`).join(' AND ')}) AS complete,
      ${count('e_invoices', "= 'draft'")} AS drafts,
      ${count('e_invoices', "= 'ready'")} AS ready,
      ${count('invoices', "IN ('pending', 'flagged')")} AS toConfirm,
      NULLIF(MAX(COALESCE((SELECT MAX(updated_at) FROM e_invoices x WHERE x.tenant_id = t.id), ''),
                 COALESCE((SELECT MAX(updated_at) FROM invoices x WHERE x.tenant_id = t.id), '')), '') AS lastActivity
    FROM office_clients l JOIN tenants t ON t.id = l.client_id
    WHERE l.office_id = ?
  ) c`;
const ORDER = "ORDER BY CASE state WHEN 'todo' THEN 0 WHEN 'setup' THEN 1 ELSE 2 END, name COLLATE NOCASE, id";

// Of a billing mandate, others only need to know its date and who recorded it: the client in its own account, or the office
const mandateOf = (json) => { const m = json && JSON.parse(json); return m ? { date: m.date, by: m.by } : null; };
const present = (row) => ({ ...row, managed: Boolean(row.managed), complete: Boolean(row.complete), mandate: mandateOf(row.mandate) });
const likePattern = (text) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** The companies that an accounting office works for. */
const Client = {
  hasAccess(officeId, clientId) {
    return Boolean(db.prepare(`SELECT 1 FROM office_clients l JOIN tenants o ON o.id = l.office_id
      WHERE l.office_id = ? AND l.client_id = ? AND o.is_office = 1`).get(officeId, clientId));
  },

  find(officeId, clientId) {
    const row = db.prepare(`SELECT * FROM (${OVERVIEW}) WHERE id = ?`).get(officeId, clientId);
    return row && present(row);
  },

  findAll(officeId, { state, search, page, limit }) {
    const counts = { all: 0, setup: 0, todo: 0, ok: 0 };
    for (const row of db.prepare(`SELECT state, COUNT(*) AS n FROM (${OVERVIEW}) GROUP BY state`).all(officeId)) {
      counts[row.state] = row.n;
      counts.all += row.n;
    }
    const where = [];
    const values = [officeId];
    if (state) { where.push('state = ?'); values.push(state); }
    if (search) {
      where.push("(name LIKE ? ESCAPE '\\' OR siren LIKE ? ESCAPE '\\')");
      values.push(likePattern(search), likePattern(search.replace(/\s/g, '')));
    }
    const from = `FROM (${OVERVIEW}) ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
    const total = db.prepare(`SELECT COUNT(*) AS n ${from}`).get(...values).n;
    const items = db.prepare(`SELECT * ${from} ${ORDER} LIMIT ? OFFSET ?`).all(...values, limit, (page - 1) * limit).map(present);
    return { items, counts, total, page, limit, pages: Math.ceil(total / limit) };
  },

  /** Adds companies that have no account of their own. Says which ones were left out, and why. */
  addAll(officeId, companies) {
    return db.transaction(() => {
      const known = new Set(db.prepare(`SELECT ${detail('siren')} AS siren FROM office_clients l JOIN tenants t ON t.id = l.client_id WHERE l.office_id = ?`)
        .all(officeId).map((r) => r.siren).filter(Boolean));
      const added = [];
      const skipped = [];
      companies.forEach((seller, index) => {
        if (seller.siren && known.has(seller.siren)) { skipped.push({ index, name: seller.name, reason: 'known' }); return; }
        if (seller.siren) known.add(seller.siren);
        const tenant = Tenant.create({ name: seller.name });
        Settings.create(tenant.id);
        EInvoice.saveProfile(tenant.id, { seller });
        db.prepare('INSERT INTO office_clients (office_id, client_id, managed) VALUES (?, ?, 1)').run(officeId, tenant.id);
        added.push(tenant.id);
      });
      return { added, skipped };
    })();
  },

  link(officeId, clientId) {
    db.prepare('INSERT OR IGNORE INTO office_clients (office_id, client_id, managed) VALUES (?, ?, 0)').run(officeId, clientId);
  },
  unlink(officeId, clientId) {
    return db.prepare('DELETE FROM office_clients WHERE office_id = ? AND client_id = ? AND managed = 0').run(officeId, clientId).changes > 0;
  },
  /** Deletes a company that the office added, unless it has invoices: those have to be kept. */
  deleteManaged(clientId) {
    return db.prepare(`DELETE FROM tenants WHERE id = ? AND NOT EXISTS (SELECT 1 FROM invoices WHERE tenant_id = tenants.id)
      AND NOT EXISTS (SELECT 1 FROM e_invoices WHERE tenant_id = tenants.id)`).run(clientId).changes > 0;
  },

  /** The offices that a company gave access to. */
  findOffices(clientId) {
    return db.prepare(`SELECT t.id, t.name, l.created_at AS since, l.mandate FROM office_clients l JOIN tenants t ON t.id = l.office_id
      WHERE l.client_id = ? ORDER BY l.created_at`).all(clientId).map((row) => ({ ...row, mandate: mandateOf(row.mandate) }));
  },
  /**
   * The billing mandate of a client: the office may make out invoices in its name. `mandate` holds
   * its date, who recorded it here and when, or is null when the mandate has ended.
   */
  setMandate(officeId, clientId, mandate) {
    return db.prepare('UPDATE office_clients SET mandate = ? WHERE office_id = ? AND client_id = ?')
      .run(mandate ? JSON.stringify(mandate) : null, officeId, clientId).changes > 0;
  },
  findOfficeByCode(code) {
    return db.prepare('SELECT id, name FROM tenants WHERE is_office = 1 AND office_code = ?').get(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  },

  isOffice(tenantId) {
    return Boolean(db.prepare('SELECT is_office FROM tenants WHERE id = ?').get(tenantId)?.is_office);
  },
  rename(clientId, name) {
    Tenant.update(clientId, { name });
  },
  setOffice(tenantId, on) {
    db.prepare('UPDATE tenants SET is_office = ? WHERE id = ?').run(on ? 1 : 0, tenantId);
  },
  /** The code that an office gives to a company that has its own account. */
  officeCode(tenantId) {
    const { office_code: existing } = db.prepare('SELECT office_code FROM tenants WHERE id = ?').get(tenantId);
    if (existing) return existing;
    const code = Array.from({ length: 10 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
    db.prepare('UPDATE tenants SET office_code = ? WHERE id = ?').run(code, tenantId);
    return code;
  },
};

module.exports = Client;
