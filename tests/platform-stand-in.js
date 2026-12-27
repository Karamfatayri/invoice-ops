// A platform of our own for the tests, in the shapes of SUPER PDP's API (its OpenAPI file, version
// 1.45.0.beta of December 2026, and its guide). It keeps applications, companies, invoices and
// events in memory, notes what it is asked, and can be told to fail.
const http = require('http');
const crypto = require('crypto');

// The platform's numbers may be larger than JavaScript counts with, so here they start beyond that
const FIRST = 9007199254740993n;
const NUMBERS = /"(id|invoice_id|company_id)":"(\d+)"/g;
const write = (value) => JSON.stringify(value).replace(NUMBERS, '"$1":$2');
const read = (text) => JSON.parse(text, (key, value, context) => (typeof value === 'number' && ['id', 'invoice_id', 'company_id'].includes(key) ? context.source : value));
const formValue = (text) => decodeURIComponent(text.replace(/\+/g, ' '));
const before = (a, b) => BigInt(a) < BigInt(b);

async function startPlatform() {
  const p = {
    calls: [], // every request, in order: { method, path, query, type, authorization, agent, body }
    applications: new Map(), // client id → { secret, company: the number of its own company }
    companies: new Map(), // number → company
    consents: new Map(), // refresh token → { clientId, company, alive }
    keys: new Map(), // access token → { company, until }
    codes: new Map(), // code → { clientId, company, redirectUrl, challenge }
    invoices: [],
    events: [],
    lifetime: 1800, // seconds that a key lasts
    faults: [], // what happens to the next requests for invoices and events, instead of an answer. With `on: 'POST /invoices'`, to the next such request only.
    tokenFaults: [], // the same for the next requests for a key
    refuse: null, // ({ body, type, query, company }) => why an invoice is refused, or null
    invalid: null, // why the platform finds a fault in each invoice after it took it, and so does not send it
    oldestFirst: false, // true: lists come oldest first even when the newest are asked for first
    failures: [], // what the checker finds wrong in the next file: { rule, message }
    delivers: null, // the number of the company that gets every invoice that is sent, a moment later
    next: FIRST,
  };
  const number = () => String(p.next++);
  const now = () => new Date().toISOString();

  /** A company with an application of its own, as a test account has two of. */
  p.addCompany = (name, companyNumber, { env = 'sandbox' } = {}) => {
    const company = {
      id: number(), created_at: now(), env, number_scheme: env === 'sandbox' ? 'sandbox' : 'fr_siren', number: companyNumber, formal_name: name, trade_name: name,
      address: '1 RUE DU TEST', postcode: '75001', city: 'PARIS', country: 'FR', vat_regime: 'real', has_vat_on_debits: false,
    };
    p.companies.set(companyNumber, company);
    const application = { clientId: `client-${companyNumber}`, clientSecret: `secret/${companyNumber}+=&` };
    p.applications.set(application.clientId, { secret: application.clientSecret, company: companyNumber });
    return { company, application };
  };
  /** The application of a program that acts for other companies, each with its consent. */
  p.addApplication = (clientId, clientSecret) => {
    p.applications.set(clientId, { secret: clientSecret, company: null });
    return { clientId, clientSecret };
  };
  /** A company agrees in its browser: gives the code that it comes back with. */
  p.agree = ({ clientId, company, redirectUrl, challenge }) => {
    const code = crypto.randomBytes(12).toString('hex');
    p.codes.set(code, { clientId, company, redirectUrl, challenge });
    return code;
  };
  /** What happens to an invoice later: an event, as the platform or the other side adds them. */
  p.addEvent = (invoiceId, statusCode, statusText, more = {}) => {
    const event = { id: number(), invoice_id: invoiceId, status_code: statusCode, status_text: statusText, created_at: now(), ...more };
    p.events.push(event);
    return event;
  };
  /** An invoice that a company sent by other means than this app, now or at another time. */
  p.sent = (companyNumber, { externalId, at = now() } = {}) => {
    const invoice = { id: number(), company_id: p.companies.get(companyNumber).id, created_at: at, direction: 'out', external_id: externalId, processing_rule: 'B2B', file: Buffer.from('%PDF-1.7'), type: 'application/pdf' };
    p.invoices.push(invoice);
    return invoice;
  };
  /** An invoice arrives for a company, as when another company sent it. */
  p.receive = (companyNumber, { file, type = 'application/pdf', en = null } = {}) => {
    const invoice = { id: number(), company_id: p.companies.get(companyNumber).id, created_at: now(), direction: 'in', processing_rule: 'B2B', file, type, en };
    p.invoices.push(invoice);
    p.addEvent(invoice.id, 'fr:202', 'Received');
    return invoice;
  };

  const shown = (invoice, { whole = false } = {}) => {
    const { file, type, en, ...rest } = invoice;
    return { ...rest, ...(whole && en ? { en_invoice: en } : {}), events: p.events.filter((e) => e.invoice_id === invoice.id) };
  };

  function newKey(company) {
    const token = crypto.randomBytes(16).toString('hex');
    p.keys.set(token, { company, until: Date.now() + p.lifetime * 1000 });
    return token;
  }

  function token(req, res, body) {
    const fault = p.tokenFaults.shift();
    if (fault?.drop) return req.socket.destroy();
    if (fault?.status) return res.writeHead(fault.status, { 'Content-Type': 'application/json' }).end(write({ error: fault.error || 'server_error' }));
    const say = (status, error) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(write({ error }));
    const [id, secret] = Buffer.from((req.headers.authorization || '').replace(/^Basic /, ''), 'base64').toString().split(/:(.*)/s).map((part) => formValue(part || ''));
    const application = p.applications.get(id);
    if (!application || application.secret !== secret) return say(401, 'invalid_client');
    const params = Object.fromEntries(new URLSearchParams(body.toString()));
    const answer = (company, more = {}) => res.writeHead(200, { 'Content-Type': 'application/json' })
      .end(write({ access_token: newKey(company), token_type: 'Bearer', expires_in: p.lifetime, ...more }));
    const consent = (company) => {
      const refresh = crypto.randomBytes(16).toString('hex');
      p.consents.set(refresh, { clientId: id, company, alive: true });
      return refresh;
    };

    if (params.grant_type === 'client_credentials') {
      if (!application.company) return say(400, 'unauthorized_client');
      return answer(application.company);
    }
    if (params.grant_type === 'refresh_token') {
      const known = p.consents.get(params.refresh_token);
      if (!known || known.clientId !== id) return say(400, 'invalid_grant');
      if (!known.alive) {
        // A refresh token that comes a second time may have been stolen: the whole consent ends
        for (const other of p.consents.values()) if (other.clientId === id && other.company === known.company) other.alive = false;
        return say(400, 'invalid_grant');
      }
      known.alive = false;
      return answer(known.company, { refresh_token: consent(known.company) });
    }
    if (params.grant_type === 'authorization_code') {
      const known = p.codes.get(params.code);
      p.codes.delete(params.code);
      const challenge = crypto.createHash('sha256').update(params.code_verifier || '').digest('base64url');
      if (!known || known.clientId !== id || known.redirectUrl !== params.redirect_uri || known.challenge !== challenge) return say(400, 'invalid_grant');
      return answer(known.company, { refresh_token: consent(known.company) });
    }
    return say(400, 'unsupported_grant_type');
  }

  function revoke(req, res, body) {
    const params = Object.fromEntries(new URLSearchParams(body.toString()));
    const known = p.consents.get(params.token);
    if (known) known.alive = false;
    res.writeHead(200).end();
  }

  function api(req, res, url, body, fault) {
    const json = (status, value) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(write(value));
    const ko = (status, message, code) => json(status, { http_status_code: status, message, ...(code ? { code } : {}) });
    if (fault?.drop === 'before') return req.socket.destroy();
    if (fault?.status) return res.writeHead(fault.status, { 'Content-Type': 'application/json', ...(fault.retryAfter === undefined ? {} : { 'Retry-After': fault.retryAfter }) }).end(write({ http_status_code: fault.status, message: fault.message || 'refused' }));
    if (fault?.html) return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<html>Maintenance</html>');
    if (fault?.raw !== undefined) return res.writeHead(200, { 'Content-Type': 'application/json' }).end(fault.raw);

    const key = p.keys.get((req.headers.authorization || '').replace(/^Bearer /, ''));
    if (!key || key.until <= Date.now()) return ko(401, 'invalid or expired token');
    const company = p.companies.get(key.company);
    const own = p.invoices.filter((i) => i.company_id === company.id);
    const path = url.pathname.replace('/v1.beta', '');
    const q = url.searchParams;
    const done = (status, value) => (fault?.drop === 'after' ? req.socket.destroy() : json(status, value));
    // A page of a list that is in the order of its numbers. `has_after` and `has_before` say
    // whether the list holds larger and smaller numbers than those on the page.
    const page = (list, key2) => {
      const limit = Math.min(Number(q.get('limit')) || 100, 1000);
      const after = q.get('starting_after_id');
      const until = q.get('ending_before_id');
      const rows = list.filter((row) => (!after || before(after, row.id)) && (!until || before(row.id, until)));
      const newestFirst = q.get('order') === 'desc' && !p.oldestFirst;
      const shownRows = newestFirst ? rows.slice(-limit).reverse() : rows.slice(0, limit);
      const [least, most] = newestFirst ? [shownRows.at(-1), shownRows[0]] : [shownRows[0], shownRows.at(-1)];
      return {
        data: shownRows.map(key2),
        has_after: list.some((row) => (most ? before(most.id, row.id) : Boolean(until) && !before(row.id, until))),
        has_before: list.some((row) => (least ? before(row.id, least.id) : Boolean(after) && !before(after, row.id))),
        count: list.length,
      };
    };

    if (req.method === 'GET' && path === '/companies/me') return json(200, company);
    if (req.method === 'GET' && path === '/directory_entries') {
      return json(200, { data: [{ id: company.id, company, created_at: company.created_at, directory: 'peppol', identifier: `0225:315143296_${company.number}`, status: 'active' }] });
    }
    if (req.method === 'GET' && path === '/oauth2_sessions/me') return json(200, { client_id: 'x', created_at: now(), company_verification_status: 'verified', user_identity_verification_status: 'verified' });
    if (req.method === 'POST' && path === '/invoices') {
      const type = req.headers['content-type'];
      const isPdf = body.subarray(0, 5).toString('latin1') === '%PDF-';
      if (!(type === 'application/pdf' && isPdf) && !(type === 'application/xml' && body.toString().trimStart().startsWith('<'))) return ko(400, 'the file is neither XML nor PDF');
      const why = p.refuse && p.refuse({ body, type, query: Object.fromEntries(q), company });
      if (why) return ko(400, why, 1042);
      const invoice = { id: number(), company_id: company.id, created_at: now(), direction: 'out', external_id: q.get('external_id') || undefined, processing_rule: 'B2B', file: body, type };
      p.invoices.push(invoice);
      p.addEvent(invoice.id, 'api:uploaded', 'Uploaded');
      if (p.invalid) {
        const reason = p.invalid;
        setTimeout(() => p.addEvent(invoice.id, 'api:invalid', 'Invalid', { data: { reason } }), 30);
      } else if (p.delivers) {
        setTimeout(() => {
          p.addEvent(invoice.id, 'fr:200', 'Submitted');
          p.receive(p.delivers, { file: body, type });
          p.addEvent(invoice.id, 'fr:202', 'Received');
        }, 30);
      }
      return done(200, shown(invoice));
    }
    if (req.method === 'GET' && path === '/invoices/generate_test_invoice') {
      if (company.env !== 'sandbox') return ko(400, 'only in sandbox');
      if (q.get('format') === 'en16931') {
        const other = [...p.companies.values()].find((c) => c.number !== company.number && c.env === 'sandbox');
        const party = (c) => ({
          name: c.formal_name, legal_registration_identifier: { scheme: '0002', value: c.number }, electronic_address: { scheme: '0225', value: `315143296_${c.number}` },
          postal_address: { address_line1: c.address, post_code: c.postcode, city: c.city, country_code: 'FR' }, vat_identifier: `FR00${c.number}`,
        });
        return json(200, {
          number: 'TEST-1', issue_date: '2026-12-27', type_code: '380', currency_code: 'EUR', process_control: { specification_identifier: 'urn:cen.eu:en16931:2017', business_process_type: q.get('b2c') ? 'S1' : 'B1' },
          seller: party(company), buyer: q.get('b2c') ? { name: 'Particulier', postal_address: { country_code: 'FR' } } : party(other), notes: q.get('b2c') ? [{ note: 'B2C', subject_code: 'BAR' }] : [],
          totals: { sum_invoice_lines_amount: '100.00', total_without_vat: '100.00', total_with_vat: '120.00', amount_due_for_payment: '120.00' }, vat_break_down: [],
        });
      }
      return res.writeHead(200, { 'Content-Type': q.get('format') === 'factur-x' ? 'application/pdf' : 'application/xml' }).end(q.get('format') === 'factur-x' ? '%PDF-1.7 test' : '<Invoice/>');
    }
    if (req.method === 'GET' && path === '/invoices') {
      const list = own.filter((i) => !q.get('direction') || i.direction === q.get('direction'));
      return json(200, page(list, (i) => shown(i, { whole: q.getAll('expand[]').includes('en_invoice') })));
    }
    const one = /^\/invoices\/(\d+)$/.exec(path);
    if (req.method === 'GET' && one) {
      const invoice = own.find((i) => i.id === one[1]);
      if (!invoice) return ko(400, 'invoice not found');
      if (!q.get('format') || q.get('format') === 'en16931') return json(200, shown(invoice, { whole: true }));
      return res.writeHead(200, { 'Content-Type': invoice.type }).end(invoice.file);
    }
    if (req.method === 'GET' && path === '/invoice_events') {
      const ids = new Set(own.map((i) => i.id));
      const list = p.events.filter((e) => ids.has(e.invoice_id) && (!q.get('invoice_id') || e.invoice_id === q.get('invoice_id')));
      const { data, has_after: hasAfter } = page(list, (e) => e);
      return json(200, { data, has_after: hasAfter });
    }
    if (req.method === 'POST' && path === '/invoice_events') {
      const asked = read(body.toString());
      if (!own.some((i) => i.id === asked.invoice_id)) return ko(400, 'invoice not found');
      return done(200, p.addEvent(asked.invoice_id, asked.status_code, 'Added', asked.details ? { details: asked.details } : {}));
    }
    return ko(404, 'not found');
  }

  // The checker needs no key. It looks at the file and says which rules are not met.
  function check(req, res, body) {
    const text = body.toString('latin1');
    const name = /name="file_name"; filename="([^"]*)"/.exec(text);
    if (!/^multipart\/form-data; boundary=/.test(req.headers['content-type'] || '') || !name) {
      return res.writeHead(400, { 'Content-Type': 'application/json' }).end(write({ http_status_code: 400, message: 'no file' }));
    }
    const failures = p.failures.splice(0);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(write({
      data: [{
        file_name: name[1], file_size: body.length, is_valid: failures.length === 0, format: text.includes('%PDF-') ? 'factur-x' : 'cii', conformance_level: 'urn:cen.eu:en16931:2017',
        subreports: [{ validator: 'EN16931', checks_count: 133, messages: [], failures: [] }, { validator: 'BR-FR-Flux2', checks_count: 86, messages: [], failures }],
      }],
    }));
  }

  p.server = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      const url = new URL(req.url, 'http://platform');
      const body = Buffer.concat(chunks);
      p.calls.push({ method: req.method, path: url.pathname, query: url.search, type: req.headers['content-type'], authorization: req.headers.authorization, agent: req.headers['user-agent'], body });
      if (url.pathname === '/oauth2/token') return token(req, res, body);
      if (url.pathname === '/oauth2/revoke') return revoke(req, res, body);
      const asked = `${req.method} ${url.pathname.replace('/v1.beta', '')}`;
      const at = p.faults.findIndex((fault) => !fault.on || fault.on === asked);
      const fault = at < 0 ? undefined : p.faults.splice(at, 1)[0];
      if (url.pathname === '/v1.beta/validation_reports' && !fault) return check(req, res, body);
      return api(req, res, url, body, fault);
    });
  });
  await new Promise((resolve) => { p.server.listen(0, '127.0.0.1', resolve); });
  p.url = `http://127.0.0.1:${p.server.address().port}`;
  p.stop = () => new Promise((resolve) => { p.server.close(resolve); p.server.closeAllConnections(); });
  /** The requests since the last look, as "METHOD /path". */
  p.asked = () => p.calls.splice(0).map((call) => `${call.method} ${call.path}`);
  return p;
}

module.exports = { startPlatform, FIRST };
