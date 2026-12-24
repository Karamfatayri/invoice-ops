const { randomUUID } = require('crypto');
const db = require('../config/database');

const parse = (row) => row && { ...row, data: JSON.parse(row.data), printed: row.printed ? JSON.parse(row.printed) : null };
const COLUMNS = { status: 'status', data: 'data', pdfPath: 'pdf_path', pageKind: 'page_kind' };

// Names are compared without capitals, accents, signs and legal form: "S.A.R.L. Hôtel du Parc" is "Hotel du Parc SARL"
const nameKey = (name) => (name || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\./g, '')
  .replace(/\b(?:sarl|sas|sasu|eurl|sa|sci|snc|scop|ei|societe|ste|ets|etablissements?)\b/g, '').replace(/[^a-z0-9]/g, '');

/** Invoices that customers send. Those they receive are in `Invoice`. */
const EInvoice = {
  create({ tenantId, data, printed, readFrom, originalFilename, originalPath }) {
    const id = randomUUID();
    db.prepare('INSERT INTO e_invoices (id, tenant_id, data, printed, read_from, original_filename, original_path) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, tenantId, JSON.stringify(data), printed ? JSON.stringify(printed) : null, readFrom || null, originalFilename || null, originalPath || null);
    return this.findById(tenantId, id);
  },
  findById(tenantId, id) {
    return parse(db.prepare('SELECT * FROM e_invoices WHERE id = ? AND tenant_id = ?').get(id, tenantId));
  },
  findAll(tenantId, { page, limit }) {
    const total = db.prepare('SELECT COUNT(*) AS n FROM e_invoices WHERE tenant_id = ?').get(tenantId).n;
    const items = db.prepare('SELECT * FROM e_invoices WHERE tenant_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ? OFFSET ?')
      .all(tenantId, limit, (page - 1) * limit).map(parse);
    return { items, total, page, limit, pages: Math.ceil(total / limit) };
  },
  update(tenantId, id, changes) {
    const keys = Object.keys(changes);
    const values = keys.map((k) => (k === 'data' ? JSON.stringify(changes.data) : changes[k]));
    db.prepare(`UPDATE e_invoices SET ${keys.map((k) => `${COLUMNS[k]} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ? AND tenant_id = ?`)
      .run(...values, id, tenantId);
    return this.findById(tenantId, id);
  },
  delete(tenantId, id) {
    db.prepare('DELETE FROM e_invoices WHERE id = ? AND tenant_id = ?').run(id, tenantId);
  },
  /** A seller may use each invoice number once. */
  numberIsUsed(tenantId, id, { number, seller }) {
    return Boolean(db.prepare(`SELECT 1 FROM e_invoices WHERE tenant_id = ? AND id != ? AND status = 'ready'
      AND json_extract(data, '$.number') = ? AND json_extract(data, '$.seller.siren') = ?`).get(tenantId, id, number, seller.siren));
  },
  /**
   * The details of a customer from the last e-invoice that was made for them, found by SIREN or
   * by name. Two companies can share a name, so a name in another postcode is not the same customer.
   */
  findBuyer(tenantId, { name, siren, postcode }) {
    const rows = db.prepare(`SELECT json_extract(data, '$.buyer') AS buyer FROM e_invoices WHERE tenant_id = ? AND status = 'ready'
      ORDER BY updated_at DESC, rowid DESC LIMIT 500`).all(tenantId).map((row) => JSON.parse(row.buyer));
    const key = nameKey(name);
    const sameTown = (b) => !postcode || !b.postcode || b.postcode === postcode;
    return rows.find((b) => siren && b.siren === siren) || (!siren && key && rows.find((b) => nameKey(b.name) === key && sameTown(b))) || null;
  },
  getProfile(tenantId) {
    const row = db.prepare('SELECT e_invoice_profile AS profile FROM tenants WHERE id = ?').get(tenantId);
    return row?.profile ? JSON.parse(row.profile) : null;
  },
  saveProfile(tenantId, profile) {
    db.prepare('UPDATE tenants SET e_invoice_profile = ? WHERE id = ?').run(JSON.stringify(profile), tenantId);
  },
};

module.exports = EInvoice;
