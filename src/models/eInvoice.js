const { randomUUID } = require('crypto');
const db = require('../config/database');

const parse = (row) => row && { ...row, data: JSON.parse(row.data) };
const COLUMNS = { status: 'status', data: 'data', pdfPath: 'pdf_path' };

/** Invoices that customers send. Those they receive are in `Invoice`. */
const EInvoice = {
  create({ tenantId, data, readFrom, originalFilename, originalPath }) {
    const id = randomUUID();
    db.prepare('INSERT INTO e_invoices (id, tenant_id, data, read_from, original_filename, original_path) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, tenantId, JSON.stringify(data), readFrom || null, originalFilename || null, originalPath || null);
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
  /** The details of a customer from the last e-invoice that was made for them. */
  findBuyer(tenantId, { name, siren }) {
    const row = db.prepare(`SELECT json_extract(data, '$.buyer') AS buyer FROM e_invoices WHERE tenant_id = ? AND status = 'ready'
      AND (json_extract(data, '$.buyer.siren') = ? OR (? IS NULL AND json_extract(data, '$.buyer.name') = ? COLLATE NOCASE))
      ORDER BY updated_at DESC, rowid DESC LIMIT 1`).get(tenantId, siren, siren, name);
    return row ? JSON.parse(row.buyer) : null;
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
