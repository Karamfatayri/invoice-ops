const { randomUUID } = require('crypto');
const db = require('../config/database');
const { seal, open } = require('../utils/seal');

const purpose = (tenantId) => `platform-link:${tenantId}`;
const isNumber = (id) => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id);
const words = (value, most) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, most) : null);
const list = (value) => (Array.isArray(value) ? value : []);

/**
 * Why something happened to an invoice, in the words of the platform or of the other company:
 * the reason of the event, the reason codes of its details and what their notes say.
 */
function reasonOf(event) {
  const parts = [event.data?.reason];
  for (const detail of list(event.details)) {
    parts.push(detail?.reason);
    for (const note of list(detail?.notes)) parts.push(note?.subject, ...list(note?.contents).map((content) => content?.content));
  }
  const said = [...new Set(parts.filter((part) => typeof part === 'string' && part.trim()).map((part) => part.trim()))];
  return words(said.join(' · '), 1000);
}

/**
 * The link of a company with the platform that sends and receives its e-invoices, the invoices
 * that were handed over to it, and what the platform told about them.
 */
const Platform = {
  // === THE LINK ===
  findLink(tenantId) {
    return db.prepare('SELECT * FROM platform_links WHERE tenant_id = ?').get(tenantId);
  },
  allLinks() {
    return db.prepare('SELECT * FROM platform_links WHERE broken_at IS NULL ORDER BY created_at, tenant_id').all();
  },
  /**
   * `secret` is what lets this server act for the company: { refreshToken } after its consent,
   * or { clientId, clientSecret } of an application of its own. It is stored sealed.
   * Events are read from the start again when the company at the platform is another one.
   */
  saveLink(tenantId, { kind, secret, company }) {
    const known = this.findLink(tenantId);
    const cursor = known && known.company_id === company.id ? known.last_event_id : null;
    db.prepare(`INSERT OR REPLACE INTO platform_links (tenant_id, kind, secret, company_id, company_number, company_name, test, last_event_id, broken_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, COALESCE(?, datetime('now')))`)
      .run(tenantId, kind, seal(JSON.stringify(secret), purpose(tenantId)), company.id, company.number, company.name, company.test ? 1 : 0, cursor, known?.created_at ?? null);
    return this.findLink(tenantId);
  },
  removeLink(tenantId) {
    db.prepare('DELETE FROM platform_links WHERE tenant_id = ?').run(tenantId);
  },
  /** The secret of a link, or null when it was sealed with a key that this server no longer has. */
  secretOf(link) {
    const text = link?.secret ? open(link.secret, purpose(link.tenant_id)) : null;
    return text ? JSON.parse(text) : null;
  },
  saveSecret(tenantId, secret) {
    db.prepare('UPDATE platform_links SET secret = ? WHERE tenant_id = ?').run(seal(JSON.stringify(secret), purpose(tenantId)), tenantId);
  },
  /** The platform refuses the link: nothing more is asked in its name until the company links again. */
  markBroken(tenantId) {
    db.prepare("UPDATE platform_links SET broken_at = COALESCE(broken_at, strftime('%Y-%m-%dT%H:%M:%SZ', 'now')) WHERE tenant_id = ?").run(tenantId);
  },
  setEventCursor(tenantId, id) {
    db.prepare('UPDATE platform_links SET last_event_id = ? WHERE tenant_id = ?').run(id, tenantId);
  },

  // === INVOICES HANDED OVER ===
  findSending(tenantId, eInvoiceId) {
    return db.prepare('SELECT * FROM e_invoice_sendings WHERE tenant_id = ? AND e_invoice_id = ?').get(tenantId, eInvoiceId);
  },
  sendingsOf(tenantId, eInvoiceIds) {
    if (!eInvoiceIds.length) return [];
    return db.prepare(`SELECT * FROM e_invoice_sendings WHERE tenant_id = ? AND e_invoice_id IN (${eInvoiceIds.map(() => '?').join(', ')})`).all(tenantId, ...eInvoiceIds);
  },
  /**
   * Notes that an invoice is being handed over, under a name of our own that the platform gives
   * back with it. Null when it already is, or was: an invoice is handed over once.
   */
  startSending(tenantId, eInvoiceId, test) {
    const added = db.prepare('INSERT OR IGNORE INTO e_invoice_sendings (e_invoice_id, tenant_id, external_id, started_at, test) VALUES (?, ?, ?, ?, ?)')
      .run(eInvoiceId, tenantId, randomUUID(), new Date().toISOString(), test ? 1 : 0).changes === 1;
    return added ? this.findSending(tenantId, eInvoiceId) : null;
  },
  /** The platform took it. `sending` is the try that it answers: a later try of the same invoice is left alone. */
  finishSending(sending, { platformId, sentAt }) {
    db.prepare('UPDATE e_invoice_sendings SET platform_id = ?, sent_at = ? WHERE e_invoice_id = ? AND external_id = ? AND platform_id IS NULL')
      .run(platformId, sentAt, sending.e_invoice_id, sending.external_id);
    return this.findSending(sending.tenant_id, sending.e_invoice_id);
  },
  /** Forgets a try that the platform did not take. One that it took stays, and so does a later try. */
  dropSending(sending) {
    db.prepare('DELETE FROM e_invoice_sendings WHERE e_invoice_id = ? AND external_id = ? AND platform_id IS NULL').run(sending.e_invoice_id, sending.external_id);
  },
  /** Forgets that an invoice was handed over: only for one that the platform took and did not send. */
  forgetSending(tenantId, eInvoiceId) {
    db.prepare('DELETE FROM e_invoice_sendings WHERE tenant_id = ? AND e_invoice_id = ?').run(tenantId, eInvoiceId);
  },

  // === WHAT THE PLATFORM TOLD ===
  /** Stores events as the platform gives them, each once. Gives how many were new. */
  addEvents(tenantId, events) {
    const add = db.prepare('INSERT OR IGNORE INTO platform_events (tenant_id, id, invoice_id, code, label, reason, at) VALUES (?, ?, ?, ?, ?, ?, ?)');
    let added = 0;
    db.transaction(() => {
      for (const event of Array.isArray(events) ? events : []) {
        const code = words(event?.status_code, 60);
        if (!isNumber(event?.id) || !isNumber(event?.invoice_id) || !code) continue;
        added += add.run(tenantId, event.id, event.invoice_id, code, words(event.status_text, 200), reasonOf(event), words(event.created_at, 40) || new Date().toISOString()).changes;
      }
    })();
    return added;
  },
  /** The events of invoices, by the platform's number of each, in the order in which they happened. */
  eventsOf(tenantId, platformIds) {
    const byInvoice = new Map(platformIds.map((id) => [id, []]));
    if (!platformIds.length) return byInvoice;
    const rows = db.prepare(`SELECT id, invoice_id, code, label, reason, at FROM platform_events WHERE tenant_id = ? AND invoice_id IN (${platformIds.map(() => '?').join(', ')})
      ORDER BY LENGTH(id), id`).all(tenantId, ...platformIds); // whole numbers written as text: the longer one is the larger
    for (const { invoice_id: invoiceId, ...event } of rows) byInvoice.get(invoiceId).push(event);
    return byInvoice;
  },
};

module.exports = Platform;
