// Talks to SUPER PDP, a platform that the French state has registered ("plateforme agréée") to
// send and receive the e-invoices of companies, and to tell what became of each one.
// Its guide: https://www.superpdp.tech/documentation
// Its API:   https://api.superpdp.tech/openapi/superpdp.json
// It allows 20 requests a second from one address, which is this whole server, and answers
// "429 Too Many Requests" beyond that.
const crypto = require('crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const { agent } = require('../../utils/agent');

const SERVICE = 'https://api.superpdp.tech';
const TIMEOUT_MS = 15000;
const SEND_TIMEOUT_MS = 45000; // before it answers, the platform looks up where the customer receives invoices
const EARLY_MS = 60 * 1000; // a key is replaced a minute before it ends
const WAITS = 2; // how often one request waits when the platform is asked too often
const WAIT_AT_MOST_MS = 5000;
const ANSWER_AT_MOST = 32 * 1024 * 1024; // bytes. The platform itself takes files up to 10 MB.

/** The address of the platform. Tests put one of their own in SUPERPDP_URL. */
const serviceUrl = () => (process.env.SUPERPDP_URL || SERVICE).replace(/\/+$/, '');

/**
 * The platform did not answer, or not in a way that we can read. What became of the request is
 * not known, unless `untouched` says that the platform certainly did nothing with it.
 */
class PlatformUnavailable extends Error {
  constructor(message, { untouched = false } = {}) {
    super(message);
    this.untouched = untouched;
  }
}
// Why a request failed, when it never left for the platform
const NEVER_LEFT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT']);
const unreachable = (err) => new PlatformUnavailable(err.name === 'TimeoutError' ? 'no answer in time' : 'not reachable', { untouched: NEVER_LEFT.has(err.cause?.code) });

/** The platform read the request and refused it. `message` is its own explanation, in English. */
class PlatformRefused extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/** The platform no longer lets us act for this company. The company has to link its account again. */
class PlatformUnlinked extends Error {}

/**
 * A link says how this server may act for one company at the platform:
 *   id            names the link, for the keys that are kept here
 *   clientId, clientSecret   of the application that asks
 *   refreshToken()           reads the company's consent as it is stored now. Without it the
 *                            application acts for its own company ("client credentials").
 *   saveRefreshToken(token)  stores the next one: each works once only
 */

// === KEYS ===
const tokens = new Map(); // the key of each link, until shortly before it ends
const asking = new Map(); // one request for a key at a time for each link, because a refresh token works once

// A client's name and secret travel in a Basic header, each written as in a web form (RFC 6749, 2.3.1)
const form = (value) => new URLSearchParams({ v: value }).toString().slice(2);
const basic = ({ clientId, clientSecret }) => `Basic ${Buffer.from(`${form(clientId)}:${form(clientSecret)}`).toString('base64')}`;

const ENDED = new Set(['invalid_grant', 'invalid_client', 'unauthorized_client', 'access_denied']);

async function askToken(application, params) {
  let res;
  try {
    res = await fetch(`${serviceUrl()}/oauth2/token`, {
      method: 'POST',
      headers: { Authorization: basic(application), 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': agent() },
      body: new URLSearchParams(params).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw unreachable(err);
  }
  const body = await res.json().catch(() => null);
  if (res.status === 400 || res.status === 401) {
    // The consent was taken back, has run out or was never given, or the application is not known (RFC 6749, 5.2).
    // Any other refusal is about how we ask, and says nothing about the link.
    const error = typeof body?.error === 'string' ? body.error.slice(0, 100) : '';
    if (ENDED.has(error) || (!error && res.status === 401)) throw new PlatformUnlinked(error || `status ${res.status}`);
    throw new PlatformUnavailable(error ? `the request for a key was refused: ${error}` : `status ${res.status}`);
  }
  if (!res.ok) throw new PlatformUnavailable(`status ${res.status}`);
  if (typeof body?.access_token !== 'string' || !body.access_token) throw new PlatformUnavailable('an answer that cannot be read');
  return body;
}

async function renew(link) {
  const consent = link.refreshToken ? link.refreshToken() : null;
  if (link.refreshToken && !consent) throw new PlatformUnlinked('no consent is stored');
  const answer = await askToken(link, consent ? { grant_type: 'refresh_token', refresh_token: consent } : { grant_type: 'client_credentials' });
  // The next refresh token is stored before anything else happens: the one just used is dead
  if (consent && typeof answer.refresh_token === 'string' && answer.refresh_token && answer.refresh_token !== consent) {
    await link.saveRefreshToken(answer.refresh_token);
  }
  const seconds = Number.isFinite(answer.expires_in) && answer.expires_in > 0 ? answer.expires_in : 300;
  tokens.set(link.id, { token: answer.access_token, until: Date.now() + Math.max(seconds * 1000 - EARLY_MS, 0) });
  return answer.access_token;
}

/** A key for this link. `refused` is a key that the platform has just turned down: it is not given again. */
async function accessToken(link, refused = null) {
  const known = tokens.get(link.id);
  if (known && known.token !== refused && known.until > Date.now()) return known.token;
  if (!asking.has(link.id)) asking.set(link.id, renew(link).finally(() => asking.delete(link.id)));
  return asking.get(link.id);
}

/** Forgets the key of a link that has ended or changed. */
const forget = (id) => { tokens.delete(id); };

// === REQUESTS ===
// The platform numbers invoices and events with whole numbers that can be larger than JavaScript
// counts with, so these are kept as they are written, as text.
const KEPT_AS_WRITTEN = new Set(['id', 'invoice_id', 'company_id']);
const read = (text) => JSON.parse(text, (key, value, context) => (typeof value === 'number' && KEPT_AS_WRITTEN.has(key) ? context.source : value));
const isId = (id) => typeof id === 'string' && /^[1-9]\d{0,18}$/.test(id);

async function bytesOf(res) {
  const parts = [];
  let size = 0;
  try {
    for await (const part of res.body || []) {
      size += part.length;
      if (size > ANSWER_AT_MOST) throw new PlatformUnavailable('an answer that is too large');
      parts.push(part);
    }
  } catch (err) {
    throw err instanceof PlatformUnavailable ? err : new PlatformUnavailable(err.name === 'TimeoutError' ? 'no answer in time' : 'an answer that stopped halfway');
  }
  return Buffer.concat(parts);
}

/** How long the platform asks us to wait, in milliseconds. A second when it does not say. */
function waitOf(res) {
  const said = res.headers.get('retry-after');
  const seconds = said === null || said.trim() === '' ? NaN : Number(said);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.max(seconds * 1000, 100) : 1000;
}

/**
 * One request in the name of a company. Gives the answer as an object, or as { file, type } when
 * a file is asked for (`file`). Throws PlatformRefused, PlatformUnlinked or PlatformUnavailable.
 */
async function request(link, method, path, { query = {}, body, type, file = false, timeout = TIMEOUT_MS } = {}) {
  const url = new URL(`${serviceUrl()}/v1.beta${path}`);
  for (const [key, value] of Object.entries(query)) {
    for (const one of [value].flat()) if (one !== undefined && one !== null && one !== false) url.searchParams.append(key, one);
  }
  // Without a key the request itself is not made, so the platform did nothing with it
  const keyAfter = (refused) => accessToken(link, refused).catch((err) => {
    throw err instanceof PlatformUnavailable ? new PlatformUnavailable(err.message, { untouched: true }) : err;
  });
  let token = await keyAfter(null);
  let res;
  for (let waits = 0, renewed = false; ;) {
    const headers = { Authorization: `Bearer ${token}`, Accept: 'application/json, application/pdf, application/xml', 'User-Agent': agent() };
    if (type) headers['Content-Type'] = type;
    try {
      res = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(timeout) });
    } catch (err) {
      throw unreachable(err);
    }
    // A key can end early, for example when the company links its account again. One other key is tried.
    if (res.status === 401 && !renewed) {
      renewed = true;
      await res.body?.cancel().catch(() => {});
      token = await keyAfter(token);
    } else if (res.status === 429 && waits < WAITS && waitOf(res) <= WAIT_AT_MOST_MS) {
      // Asked too often: the platform has not looked at the request, so it can be made again
      waits += 1;
      await res.body?.cancel().catch(() => {});
      await sleep(waitOf(res));
    } else break;
  }

  const answer = await bytesOf(res);
  const isJson = /json/i.test(res.headers.get('content-type') || '');
  let data = null;
  if (isJson) {
    try { data = read(answer.toString('utf8')); } catch { data = undefined; }
  }
  if (res.status === 401) {
    forget(link.id);
    throw new PlatformUnlinked('the key was refused');
  }
  if (res.status === 429) throw new PlatformUnavailable('asked too often', { untouched: true });
  if (res.status >= 500) throw new PlatformUnavailable(`status ${res.status}`);
  if (!res.ok) {
    const message = typeof data?.message === 'string' && data.message.trim() ? data.message.trim().slice(0, 500) : `status ${res.status}`;
    throw new PlatformRefused(message, { status: res.status, code: data?.code });
  }
  if (file) {
    const kind = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!answer.length || !(kind === 'application/pdf' || /xml$/.test(kind))) throw new PlatformUnavailable('an answer that cannot be read');
    return { file: answer, type: kind };
  }
  if (!isJson || data === undefined || data === null || typeof data !== 'object' || Array.isArray(data)) throw new PlatformUnavailable('an answer that cannot be read');
  return data;
}

// `more`: others follow with larger numbers. `earlier`: others exist with smaller numbers.
const listOf = (answer) => {
  if (!Array.isArray(answer.data)) throw new PlatformUnavailable('an answer that cannot be read');
  return { data: answer.data, more: answer.has_after === true, earlier: answer.has_before === true };
};
const idOf = (id) => {
  if (!isId(id)) throw new TypeError('This is not the number of an invoice at the platform');
  return id;
};
const isPdf = (file) => file.subarray(0, 5).toString('latin1') === '%PDF-';

// === WHAT THE PLATFORM DOES FOR A COMPANY ===
/** The company that this link acts for: { id, number, number_scheme, formal_name, env: 'sandbox' or 'production', … } */
const company = (link) => request(link, 'GET', '/companies/me');

/** Whether the platform has checked the company and the person who represents it. Until then it refuses everything else. */
const session = (link) => request(link, 'GET', '/oauth2_sessions/me');

/**
 * Hands an invoice over for sending, as a Factur-X file or as XML. The seller must be the
 * company of the link. The platform first looks whether the customer can be reached and refuses
 * the invoice if not. Its answer only says that it took the file: what becomes of the invoice
 * comes later, as events. `externalId` is our own name for the invoice, up to 64 characters,
 * which the platform gives back with it.
 */
const send = (link, file, { externalId } = {}) => request(link, 'POST', '/invoices', {
  query: { external_id: externalId }, body: file, type: isPdf(file) ? 'application/pdf' : 'application/xml', timeout: SEND_TIMEOUT_MS,
});

/** One invoice with its events. */
const invoice = async (link, id) => request(link, 'GET', `/invoices/${idOf(id)}`);

/** The file of an invoice: as it came ('original'), or as 'factur-x', 'cii' or 'ubl'. Gives { file, type }. */
const fileOf = async (link, id, format = 'original') => request(link, 'GET', `/invoices/${idOf(id)}`, { query: { format }, file: true });

/**
 * The invoices of the company that came after the one numbered `after`, oldest first: those it
 * sent ('out'), those it received ('in'), or both. `more` says that another page follows.
 * The platform promises that its numbers only grow, so asking again from the last one misses nothing.
 */
const invoices = async (link, { after, direction, limit = 100, whole = false } = {}) => listOf(await request(link, 'GET', '/invoices', {
  query: { starting_after_id: after && idOf(after), direction, limit, 'expand[]': whole && 'en_invoice' },
}));

/**
 * The latest invoices that the company sent, newest first, or those before the one numbered
 * `before`: to find one again when the answer to `send` was lost.
 */
const lastSent = async (link, { limit = 100, before } = {}) => listOf(await request(link, 'GET', '/invoices', {
  query: { direction: 'out', order: 'desc', limit, ending_before_id: before && idOf(before) },
}));

/** What happened to the invoices of the company after the event numbered `after`, oldest first. */
const events = async (link, { after, invoiceId, limit = 100 } = {}) => listOf(await request(link, 'GET', '/invoice_events', {
  query: { starting_after_id: after && idOf(after), invoice_id: invoiceId && idOf(invoiceId), limit },
}));

/** Tells the other side something about an invoice, for example 'fr:212': the payment was received. */
const addEvent = async (link, invoiceId, statusCode, details) => request(link, 'POST', '/invoice_events', {
  body: JSON.stringify({ invoice_id: JSON.rawJSON(idOf(invoiceId)), status_code: statusCode, ...(details ? { details } : {}) }), type: 'application/json',
});

/** The addresses at which the company receives invoices through this platform. */
const addresses = async (link) => listOf(await request(link, 'GET', '/directory_entries'));

/**
 * An invoice that the platform makes up, with the company of the link as seller: a file as
 * 'factur-x', 'cii' or 'ubl', or its details as an object ('en16931'). In its test mode only.
 */
const testInvoice = (link, { format = 'factur-x', b2c = false } = {}) => request(link, 'GET', '/invoices/generate_test_invoice', { query: { format, b2c: b2c && 'true' }, file: format !== 'en16931' });

/**
 * What the platform's own checker says of an invoice file, without sending it. Needs no key.
 * Gives its reports: one for each kind of rule, with `status` and the rules that are not met.
 */
async function reportOn(file, name = isPdf(file) ? 'invoice.pdf' : 'invoice.xml') {
  const body = new FormData();
  body.append('file_name', new Blob([file], { type: isPdf(file) ? 'application/pdf' : 'application/xml' }), name);
  let res;
  try {
    res = await fetch(`${serviceUrl()}/v1.beta/validation_reports`, { method: 'POST', headers: { Accept: 'application/json', 'User-Agent': agent() }, body, signal: AbortSignal.timeout(SEND_TIMEOUT_MS) });
  } catch (err) {
    throw unreachable(err);
  }
  const answer = await res.json().catch(() => null);
  if (res.status >= 400 && res.status < 500 && res.status !== 429) throw new PlatformRefused(typeof answer?.message === 'string' ? answer.message.slice(0, 500) : `status ${res.status}`, { status: res.status, code: answer?.code });
  if (!res.ok || !Array.isArray(answer?.data)) throw new PlatformUnavailable(res.ok ? 'an answer that cannot be read' : `status ${res.status}`);
  return answer.data;
}

// === A COMPANY GIVES ITS CONSENT ===
/** A secret that is kept here while the company is at the platform, and what the platform is shown of it (RFC 7636). */
function proof() {
  const verifier = crypto.randomBytes(32).toString('base64url');
  return { verifier, challenge: crypto.createHash('sha256').update(verifier).digest('base64url') };
}

/**
 * The page of the platform where a company lets our application act for it. The company comes
 * back to `redirectUrl` with a code. `state` is ours, to recognise who comes back.
 */
function consentUrl(application, { redirectUrl, state, challenge, siren, email }) {
  const url = new URL(`${serviceUrl()}/oauth2/authorize`);
  url.search = new URLSearchParams({
    response_type: 'code', client_id: application.clientId, redirect_uri: redirectUrl, state, code_challenge: challenge, code_challenge_method: 'S256',
    ...(siren ? { superpdp_company_number: siren, superpdp_company_number_scheme: 'fr_siren' } : {}),
    ...(email ? { login_hint: email } : {}),
  });
  return url.toString();
}

/** Turns the code that the company came back with into its consent: { refreshToken }. */
async function consentFrom(application, { code, verifier, redirectUrl }) {
  const answer = await askToken(application, { grant_type: 'authorization_code', code, redirect_uri: redirectUrl, code_verifier: verifier });
  if (typeof answer.refresh_token !== 'string' || !answer.refresh_token) throw new PlatformUnavailable('an answer without a refresh token');
  return { refreshToken: answer.refresh_token };
}

/** Gives a consent back: the platform forgets it and every key that came from it (RFC 7009). */
async function endConsent(application, refreshToken) {
  let res;
  try {
    res = await fetch(`${serviceUrl()}/oauth2/revoke`, {
      method: 'POST',
      headers: { Authorization: basic(application), 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': agent() },
      body: new URLSearchParams({ token: refreshToken, token_type_hint: 'refresh_token' }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw unreachable(err);
  }
  await res.body?.cancel().catch(() => {});
  if (!res.ok) throw new PlatformUnavailable(`status ${res.status}`);
}

module.exports = {
  serviceUrl, PlatformUnavailable, PlatformRefused, PlatformUnlinked, forget,
  company, session, send, invoice, fileOf, invoices, lastSent, events, addEvent, addresses, testInvoice, reportOn,
  proof, consentUrl, consentFrom, endConsent,
};
