// Hands the e-invoices of a company over to the platform, once each, and keeps what the platform
// tells about them. The platform answers a file with a number; what becomes of the invoice
// (sent, received, accepted, refused, paid) comes later, as events.
const fs = require('fs');
const platform = require('./superpdp');
const Platform = require('../../models/platform');
const EInvoice = require('../../models/eInvoice');
const logger = require('../../utils/logger');

const { PlatformRefused, PlatformUnlinked, PlatformUnavailable } = platform;

// When the answer to a file was lost, the platform may still have taken it. The file is looked
// for among what the company sent since, and for this long it is not handed over a second time.
// The platform is given 45 seconds to answer, so by then it has finished with the first try.
const CHECK_AGAIN_MS = 3 * 60 * 1000;
const CLOCKS_APART_MS = 10 * 60 * 1000; // how far the clocks of the platform and of this server may differ
const PAGE = 1000; // the most that the platform gives in one answer
const PAGES_AT_MOST = 20;

const isNumber = (id) => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id);

/**
 * This app does not hand the invoice over, and `code` says why:
 *   not_linked     the company has no working link with a platform
 *   other_company  the seller on the invoice is not the linked company (`company`, `number`)
 *   faults         the platform's checker finds faults in the file (`faults`: [{ rule, message }])
 *   changed        the invoice was changed in the meantime
 *   sending        it is being handed over right now
 *   unknown        an earlier try got no answer, and it is not known yet whether the platform took the file
 */
class CannotSend extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    Object.assign(this, details);
  }
}

/** The application of this app at the platform, which acts for the companies that gave their consent. */
const application = () => ({ clientId: process.env.SUPERPDP_CLIENT_ID || '', clientSecret: process.env.SUPERPDP_CLIENT_SECRET || '' });

/** What the platform's client needs to act for the company of a stored link. Null when the link cannot be used. */
function clientLink(row) {
  if (!row || row.broken_at) return null;
  const secret = Platform.secretOf(row);
  if (!secret) return null;
  if (row.kind === 'application') return { id: row.tenant_id, clientId: secret.clientId, clientSecret: secret.clientSecret };
  return {
    id: row.tenant_id,
    ...application(),
    // Read where it is stored, each time: a refresh token works once
    refreshToken: () => Platform.secretOf(Platform.findLink(row.tenant_id))?.refreshToken || null,
    saveRefreshToken: (token) => Platform.saveSecret(row.tenant_id, { refreshToken: token }),
  };
}

// The invoice did not get to the customer: our platform found a fault in it and did not send it
// ('api:invalid'), or the customer's platform rejected it ('api:rejected', 'fr:213' Rejetée,
// 'fr:501' Irrecevable). A refusal by the customer ('fr:210') is not one of these: the customer has the invoice.
const REJECTED = new Set(['api:invalid', 'api:rejected', 'fr:213', 'fr:501']);
// Events that only come once the invoice is with the customer: 'fr:203' Mise à disposition and what follows
const WITH_CUSTOMER = /^(?:api:(?:acknowledged|accepted)|fr:2(?:0[3-9]|1[0-2]))$/;

/**
 * Where an invoice stands that was handed over, from its events:
 *   unknown   a try got no answer: the platform may or may not have the file
 *   rejected  the platform took the file, and it did not get to the customer. Such an invoice
 *             counts as not issued: it can be corrected and handed over again.
 *   sent      the platform took the file. Its events tell the rest.
 */
function stateOf(sending, events) {
  if (!sending.platform_id) return 'unknown';
  return events.some((event) => REJECTED.has(event.code)) && !events.some((event) => WITH_CUSTOMER.test(event.code)) ? 'rejected' : 'sent';
}

/** The handing over of some e-invoices of a company, by e-invoice: { state, at, test, events }. */
function sendingsOf(tenantId, eInvoiceIds) {
  const rows = Platform.sendingsOf(tenantId, eInvoiceIds);
  const events = Platform.eventsOf(tenantId, rows.map((row) => row.platform_id).filter(Boolean));
  return new Map(rows.map((row) => {
    const own = events.get(row.platform_id) || [];
    return [row.e_invoice_id, { state: stateOf(row, own), at: row.sent_at || row.started_at, test: Boolean(row.test), events: own.map(({ code, label, reason, at }) => ({ code, label, reason, at })) }];
  }));
}
const sendingOf = (tenantId, eInvoiceId) => sendingsOf(tenantId, [eInvoiceId]).get(eInvoiceId) || null;

/** What the platform's own checker finds wrong in a file, before it is handed over: [{ rule, message }]. */
async function faultsIn(file) {
  let reports;
  try {
    reports = await platform.reportOn(file);
  } catch (err) {
    if (!(err instanceof PlatformUnavailable) && !(err instanceof PlatformRefused)) throw err;
    // Without the checker the file is handed over as it is: the platform looks at it again anyway
    logger.warn('The checker of the platform could not be asked', { reason: err.message });
    return [];
  }
  const text = (value) => (typeof value === 'string' ? value.trim().slice(0, 500) : '');
  const faults = [];
  for (const report of reports) {
    if (report?.is_valid !== false) continue;
    for (const part of Array.isArray(report.subreports) ? report.subreports : []) {
      for (const failure of Array.isArray(part?.failures) ? part.failures : []) faults.push({ rule: text(failure?.rule), message: text(failure?.message) });
    }
    if (!faults.length) faults.push({ rule: '', message: '' }); // it says "not valid" and not why
  }
  return faults.slice(0, 20);
}

/**
 * Looks for a try among the invoices that the company sent since it: the invoice as the platform
 * has it, null when the platform does not have it, undefined when that could not be found out.
 */
async function findAgain(link, sending) {
  const since = Date.parse(sending.started_at) - CLOCKS_APART_MS;
  let before;
  for (let pages = 0; pages < PAGES_AT_MOST; pages += 1) {
    const { data, earlier } = await platform.lastSent(link, { limit: PAGE, before });
    const found = data.find((invoice) => invoice?.external_id === sending.external_id);
    if (found) return found;
    const [newest, oldest] = [data[0], data.at(-1)];
    if (!oldest) return null;
    // The search only holds when the platform answers as its guide says: the newest first
    if (!isNumber(newest.id) || !isNumber(oldest.id) || BigInt(newest.id) < BigInt(oldest.id)) return undefined;
    if (Date.parse(oldest.created_at) < since) return null;
    if (!earlier && data.length < PAGE) return null;
    before = oldest.id;
  }
  return undefined;
}

/** The platform took the file: its number and its first events are kept. */
function taken(sending, invoice) {
  if (!isNumber(invoice?.id)) throw new PlatformUnavailable('an answer that cannot be read');
  Platform.addEvents(sending.tenant_id, invoice.events);
  return Platform.finishSending(sending, { platformId: invoice.id, sentAt: typeof invoice.created_at === 'string' ? invoice.created_at.slice(0, 40) : new Date().toISOString() });
}

/**
 * Hands the file of a ready e-invoice over to the platform of its company. An invoice is handed
 * over once: asking again gives what is known of the first time.
 * Throws CannotSend, PlatformRefused (the platform says why in `message`), PlatformUnlinked (the
 * company has to link its account again) or PlatformUnavailable. After PlatformUnavailable it
 * may not be known whether the platform took the file: asking again later finds out, and hands
 * the file over again only if it did not.
 */
async function send(record) {
  const { id, tenant_id: tenantId } = record;
  const row = Platform.findLink(tenantId);
  const link = clientLink(row);
  if (!link) throw new CannotSend('not_linked');
  // The platform only sends what its own company sells
  if (record.data.seller.siren !== row.company_number) throw new CannotSend('other_company', { company: row.company_name, number: row.company_number });

  const earlier = Platform.findSending(tenantId, id);
  if (earlier?.platform_id) return earlier;
  try {
    if (earlier) {
      // A try ended without an answer. Our own name for it tells whether the platform has the file.
      const found = await findAgain(link, earlier).catch((err) => {
        if (!(err instanceof PlatformRefused)) throw err;
        // Without the list it cannot be found out, and so the file is not handed over a second time
        logger.error('The platform refuses to list what a company sent, so a try without an answer cannot be looked up', { tenantId, reason: err.message });
        return undefined;
      });
      if (found) return taken(earlier, found);
      if (found === undefined || Date.now() - Date.parse(earlier.started_at) < CHECK_AGAIN_MS) throw new CannotSend('unknown');
      Platform.dropSending(earlier);
    }
    // The file goes away when the invoice is changed or deleted
    const file = await fs.promises.readFile(record.pdf_path).catch((err) => { throw err.code === 'ENOENT' ? new CannotSend('changed') : err; });
    const faults = await faultsIn(file);
    if (faults.length) throw new CannotSend('faults', { faults });

    // From here on the invoice counts as handed over, so that nobody changes it meanwhile
    const sending = Platform.startSending(tenantId, id, row.test);
    if (!sending) throw new CannotSend('sending');
    const now = EInvoice.findById(tenantId, id);
    if (!now || now.status !== 'ready' || now.pdf_path !== record.pdf_path) {
      Platform.dropSending(sending);
      throw new CannotSend('changed');
    }
    let answer;
    try {
      answer = await platform.send(link, file, { externalId: sending.external_id });
    } catch (err) {
      // The try is only forgotten when the platform certainly did not take the file: it said no,
      // or the request never got to it. After anything else, a fault of our own too, it may have it.
      const notTaken = err instanceof PlatformRefused || err instanceof PlatformUnlinked || (err instanceof PlatformUnavailable && err.untouched);
      if (notTaken) Platform.dropSending(sending);
      throw err;
    }
    return taken(sending, answer);
  } catch (err) {
    if (err instanceof PlatformUnlinked) Platform.markBroken(tenantId);
    throw err;
  }
}

/**
 * Reads what happened to the invoices of a company since the last time. Gives { linked, added }.
 * The platform numbers its events in the order in which it makes them, so reading on from the
 * last one known misses none.
 */
async function sync(tenantId) {
  const row = Platform.findLink(tenantId);
  const link = clientLink(row);
  if (!link) return { linked: false, added: 0 };
  let after = row.last_event_id || undefined;
  let added = 0;
  try {
    for (let pages = 0; pages < PAGES_AT_MOST; pages += 1) {
      const { data, more } = await platform.events(link, { after, limit: PAGE });
      const last = data.at(-1)?.id;
      if (!isNumber(last) || (after && BigInt(last) <= BigInt(after))) break;
      added += Platform.addEvents(tenantId, data);
      // A fault that the platform finds after it took a file is one that our own check let through
      for (const event of data) if (event?.status_code === 'api:invalid') logger.warn('The platform found a fault in an invoice that passed our check', { tenantId, reason: String(event.data?.reason || '').slice(0, 300) });
      after = last;
      Platform.setEventCursor(tenantId, after);
      if (!more) break;
    }
  } catch (err) {
    if (err instanceof PlatformUnlinked) Platform.markBroken(tenantId);
    throw err;
  }
  return { linked: true, added };
}

/** Reads the news of every linked company, one after the other. For a timer: it never throws. */
async function syncAll() {
  for (const { tenant_id: tenantId } of Platform.allLinks()) {
    try {
      await sync(tenantId);
    } catch (err) {
      logger.warn('The news of a company could not be read from the platform', { tenantId, reason: err.message });
    }
  }
}

/** What to show of a link: never its secret. */
const shownLink = (row) => (row ? { company: row.company_name, number: row.company_number, test: Boolean(row.test), working: !row.broken_at && Boolean(Platform.secretOf(row)) } : null);

module.exports = { send, sync, syncAll, sendingsOf, sendingOf, shownLink, clientLink, CannotSend, PlatformRefused, PlatformUnlinked, PlatformUnavailable };
