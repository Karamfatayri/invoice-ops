// Sending e-invoices through the platform, against a stand-in of it (see platform-stand-in.js)
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { setTimeout: sleep } = require('node:timers/promises');
const { startApp } = require('./helpers');
const { startPlatform } = require('./platform-stand-in');

let app;
let p;
let Platform;
let superpdp;
let seal;
before(async () => {
  p = await startPlatform();
  process.env.SUPERPDP_URL = p.url;
  app = await startApp();
  Platform = require('../src/models/platform');
  superpdp = require('../src/services/platform/superpdp');
  seal = require('../src/utils/seal');
});
after(async () => {
  await app.stop();
  await p.stop();
  delete process.env.SUPERPDP_URL;
});
beforeEach(() => { p.calls = []; p.faults = []; p.tokenFaults = []; p.failures = []; p.refuse = null; p.invalid = null; p.delivers = null; p.oldestFirst = false; });

const SELLER = { name: 'Atelier Durand SARL', siren: '732829320', vatId: 'FR44732829320', street: '12 rue des Lilas', postcode: '69003', city: 'Lyon' };
const INVOICE = {
  number: 'FA-2026-031', issueDate: '2026-12-05', dueDate: '2027-01-04', currency: 'EUR', operation: 'services',
  latePenalty: 'Pénalités : taux de la BCE majoré de 10 points.', earlyPayment: 'Pas d’escompte.', seller: SELLER,
  buyer: { name: 'Boulangerie Martin', siren: '552100554', street: '3 place du Marché', postcode: '75011', city: 'Paris' },
  lines: [{ description: 'Pose de parquet', quantity: 2, unitPrice: 100, vatRate: 20 }],
};

/** An e-invoice whose legal file is made. `as` are the token and, for an office, the client it works for. */
async function ready(as, changes = {}) {
  const { body: { id } } = await app.call('POST', '/api/e-invoices', as);
  const saved = await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: { ...INVOICE, ...changes } });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  const made = await app.call('POST', `/api/e-invoices/${id}/issue`, as);
  assert.equal(made.status, 200, JSON.stringify(made.body));
  return id;
}

let companies = 0;
/** A company at the platform, in its test mode, with keys of its own. */
const atPlatform = (number = SELLER.siren) => p.addCompany(`Company ${++companies}`, number);
/** Links an account to a company at the platform, as the script for our own test companies does. */
function link(tenantId, { company, application }) {
  return Platform.saveLink(tenantId, { kind: 'application', secret: application, company: { id: company.id, number: company.number, name: company.formal_name, test: true } });
}
const tenantOf = async (token) => (await app.call('GET', '/api/auth/me', { token })).body.tenant.id;
/** An account that is linked to a company of its own at the platform. */
async function linked() {
  const token = await app.register();
  const tenantId = await tenantOf(token);
  const at = atPlatform();
  link(tenantId, at);
  return { token, tenantId, ...at };
}
const send = (as, id) => app.call('POST', `/api/e-invoices/${id}/send`, as);
/** An address where nothing listens. */
async function deadEnd() {
  const server = net.createServer();
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const { port } = server.address();
  await new Promise((resolve) => { server.close(resolve); });
  return `http://127.0.0.1:${port}`;
}
const sentBy = (company) => p.invoices.filter((invoice) => invoice.company_id === company.id && invoice.direction === 'out');
const posts = () => p.calls.filter((call) => call.method === 'POST' && call.path === '/v1.beta/invoices');
const lists = () => p.calls.filter((call) => call.method === 'GET' && call.path === '/v1.beta/invoices');
const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000).toISOString();

test('hands a ready invoice over once, and shows what becomes of it', async () => {
  const { token, company } = await linked();
  const as = { token };
  const id = await ready(as);
  p.delivers = atPlatform('552100554').company.number;

  const first = await send(as, id);
  assert.equal(first.status, 200, JSON.stringify(first.body));
  assert.deepEqual(first.body.platform, { company: company.formal_name, number: SELLER.siren, test: true, working: true });
  assert.equal(first.body.sent.state, 'sent');
  assert.equal(first.body.sent.test, true);
  assert.deepEqual(first.body.sent.events.map((event) => event.code), ['api:uploaded']);

  // The platform got the legal file, under a name of ours, after its checker had seen it
  const [handed] = sentBy(company);
  assert.equal(handed.type, 'application/pdf');
  assert.ok(handed.file.subarray(0, 5).toString() === '%PDF-' && handed.file.includes('factur-x.xml'));
  assert.match(handed.external_id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(p.asked().filter((call) => !call.includes('oauth2')), ['POST /v1.beta/validation_reports', 'POST /v1.beta/invoices']);

  // Asking again hands nothing over
  const again = await send(as, id);
  assert.equal(again.status, 200);
  assert.equal(sentBy(company).length, 1);
  assert.deepEqual(p.asked(), []);

  // What the platform tells later is read on request, each event once
  await sleep(80);
  assert.deepEqual((await app.call('POST', '/api/e-invoices/news', as)).body, { linked: true, added: 2 });
  const shown = (await app.call('GET', `/api/e-invoices/${id}`, as)).body;
  assert.deepEqual(shown.sent.events.map((event) => [event.code, event.label]), [['api:uploaded', 'Uploaded'], ['fr:200', 'Submitted'], ['fr:202', 'Received']]);
  const list = (await app.call('GET', '/api/e-invoices', as)).body;
  const [inList] = list.items;
  assert.deepEqual([inList.sent.state, inList.sent.last, inList.sent.test], ['sent', 'fr:202', true]);
  assert.equal(list.platform.working, true);
  assert.deepEqual((await app.call('POST', '/api/e-invoices/news', as)).body, { linked: true, added: 0 }, 'not asked again within seconds');
  assert.equal(p.asked().filter((call) => call.includes('invoice_events')).length, 1);

  // It is issued now: no change, no deletion
  const change = await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: { ...INVOICE, number: 'FA-2026-032' } });
  assert.deepEqual([change.status, change.body.code], [409, 'sent']);
  assert.equal((await app.call('DELETE', `/api/e-invoices/${id}`, as)).status, 409);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}/pdf`, as)).status, 200);
  const log = (await app.call('GET', '/api/audit', as)).body.items.filter((entry) => entry.action === 'e_invoice.sent');
  assert.equal(log.length, 1);
});

test('does not hand over what it should not', async () => {
  const token = await app.register();
  const as = { token };
  const id = await ready(as);
  const code = async (invoiceId = id, who = as) => { const res = await send(who, invoiceId); return [res.status, res.body.code]; };

  assert.deepEqual(await code(), [409, 'not_linked']);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.platform, null);
  assert.equal((await app.call('GET', '/api/e-invoices', as)).body.platform, null);
  assert.deepEqual((await app.call('POST', '/api/e-invoices/news', as)).body, { linked: false, added: 0 });

  // The platform sends for its own company only
  const other = atPlatform('552100554');
  link(await tenantOf(token), other);
  const refused = await send(as, id);
  assert.deepEqual([refused.status, refused.body.code, refused.body.number], [409, 'other_company', '552100554']);

  link(await tenantOf(token), atPlatform());
  const draft = (await app.call('POST', '/api/e-invoices', as)).body.id;
  assert.deepEqual(await code(draft), [409, 'not_ready']);
  const person = await ready(as, { number: 'FA-2026-040', buyer: { name: 'Jeanne Petit', person: true, street: '1 rue Haute', postcode: '31000', city: 'Toulouse' } });
  assert.deepEqual(await code(person), [409, 'private_person']);
  assert.deepEqual(posts(), [], 'the platform was not given anything');
  assert.deepEqual(await code(), [200, undefined]);

  // Somebody else's invoice stays out of reach
  const stranger = { token: (await linked()).token };
  assert.equal((await send(stranger, id)).status, 404);
});

test('an office sends in the name of a client only with its billing mandate', async () => {
  const office = await app.register('Cabinet Petit', { isOffice: true });
  const { body: { added: [client] } } = await app.call('POST', '/api/clients', { token: office, json: { clients: [SELLER] } });
  const as = { token: office, client };
  const at = atPlatform();
  link(client, at);
  const id = await ready(as);

  const without = await send(as, id);
  assert.deepEqual([without.status, without.body.code], [409, 'no_mandate']);
  assert.equal(sentBy(at.company).length, 0);
  await app.call('PUT', `/api/clients/${client}/mandate`, { token: office, json: { date: '2026-11-03' } });
  const withIt = await send(as, id);
  assert.equal(withIt.status, 200, JSON.stringify(withIt.body));
  assert.equal(sentBy(at.company).length, 1);
  assert.equal(Platform.findLink(await tenantOf(office)), undefined, 'the link is the client’s, not the office’s');
});

test('a fault that the platform’s checker finds stops the invoice before it is handed over', async () => {
  const { token, company } = await linked();
  const as = { token };
  const id = await ready(as);
  p.failures.push({ rule: 'BR-FR-05', message: 'Une mention obligatoire manque.' });

  const res = await send(as, id);
  assert.deepEqual([res.status, res.body.code], [422, 'faults']);
  assert.deepEqual(res.body.faults, [{ rule: 'BR-FR-05', message: 'Une mention obligatoire manque.' }]);
  assert.equal(sentBy(company).length, 0);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent, null);

  // Nothing was handed over, so the invoice can be corrected
  assert.equal((await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: INVOICE })).status, 200);
  assert.equal((await app.call('POST', `/api/e-invoices/${id}/issue`, as)).status, 200);
  assert.equal((await send(as, id)).status, 200);

  // When the checker is down, the platform itself still decides
  const next = await ready(as, { number: 'FA-2026-033' });
  p.faults.push({ on: 'POST /validation_reports', status: 503 });
  assert.equal((await send(as, next)).status, 200);
  assert.equal(sentBy(company).length, 2);
});

test('says why the platform refuses an invoice, and lets it be sent after that', async () => {
  const { token, company } = await linked();
  const as = { token };
  const id = await ready(as);
  p.refuse = () => 'pre-check: receiver address does not exist in peppol directory';

  const res = await send(as, id);
  assert.deepEqual([res.status, res.body.code, res.body.reason], [422, 'platform_refused', 'pre-check: receiver address does not exist in peppol directory']);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent, null);

  p.refuse = null;
  assert.equal((await send(as, id)).status, 200);
  assert.equal(sentBy(company).length, 1);
});

test('an invoice is not sent twice when the answer of the platform is lost', async () => {
  const { token, tenantId, company } = await linked();
  const as = { token };
  const id = await ready(as);

  // The platform takes the file and its answer does not arrive
  p.faults.push({ on: 'POST /invoices', drop: 'after' });
  const lost = await send(as, id);
  assert.deepEqual([lost.status, lost.body.code, lost.body.unknown], [503, 'platform_unavailable', true]);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent.state, 'unknown');
  assert.equal((await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: INVOICE })).status, 409, 'it may be at the platform: no change');
  assert.equal((await app.call('DELETE', `/api/e-invoices/${id}`, as)).status, 409);

  // The next try finds it there, by the name it was handed over under
  p.calls = [];
  const found = await send(as, id);
  assert.equal(found.status, 200, JSON.stringify(found.body));
  assert.equal(found.body.sent.state, 'sent');
  assert.deepEqual(posts(), []);
  assert.equal(sentBy(company).length, 1);
  assert.equal(Platform.findSending(tenantId, id).platform_id, sentBy(company)[0].id);
  assert.equal((await app.call('GET', '/api/audit', as)).body.items.filter((entry) => entry.action === 'e_invoice.sent').length, 1);

  // It is found however much the company has sent since, by other means too
  const second = await ready(as, { number: 'FA-2026-032' });
  p.faults.push({ on: 'POST /invoices', drop: 'after' });
  assert.equal((await send(as, second)).status, 503);
  for (let n = 0; n < 1200; n += 1) p.sent(company.number);
  p.calls = [];
  assert.equal((await send(as, second)).body.sent?.state, 'sent');
  assert.deepEqual([posts().length, lists().length], [0, 2]);
  assert.match(lists()[1].query, /ending_before_id=\d+/);
});

test('a fault of our own while an invoice is handed over does not lead to a second copy', async () => {
  const { token, company } = await linked();
  const as = { token };
  const id = await ready(as);

  // Something goes wrong in this app once the platform has the file
  const real = superpdp.send;
  superpdp.send = async (...args) => { await real(...args); throw new TypeError('a fault of our own'); };
  try {
    assert.equal((await send(as, id)).status, 500);
  } finally {
    superpdp.send = real;
  }
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent.state, 'unknown');
  assert.equal((await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: INVOICE })).status, 409);

  // The platform refuses to list what the company sent: it stays unknown, however long ago the try was, and nothing is handed over
  app.db.prepare('UPDATE e_invoice_sendings SET started_at = ? WHERE e_invoice_id = ?').run(minutesAgo(4), id);
  p.faults.push({ on: 'GET /invoices', status: 400, message: 'this list is not available' });
  const blind = await send(as, id);
  assert.deepEqual([blind.status, blind.body.code], [409, 'unknown']);
  assert.equal(sentBy(company).length, 1);

  // Then it is found there
  p.calls = [];
  assert.equal((await send(as, id)).body.sent?.state, 'sent');
  assert.deepEqual(posts(), []);
  assert.equal(sentBy(company).length, 1);
});

test('two requests at the same time hand an invoice over once', async () => {
  const { token, company } = await linked();
  const as = { token };
  const id = await ready(as);
  const answers = await Promise.all([send(as, id), send(as, id), send(as, id)]);
  assert.equal(sentBy(company).length, 1);
  assert.deepEqual(answers.map((res) => res.body.code || res.status).sort(), [200, 'sending', 'sending']);
  assert.equal((await send(as, id)).body.sent.state, 'sent');
});

test('an invoice that changes while it is handed over is not sent in its old form', async () => {
  const { token, tenantId, company } = await linked();
  const as = { token };
  const id = await ready(as);
  const { send: handOver, CannotSend } = require('../src/services/platform/sending');
  const EInvoice = require('../src/models/eInvoice');
  const fs = require('node:fs');

  // The request starts with the invoice as it was, and meanwhile somebody changes it and makes its file again
  const asItWas = EInvoice.findById(tenantId, id);
  const oldFile = fs.readFileSync(asItWas.pdf_path);
  await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: { ...INVOICE, dueDate: '2027-02-04' } });
  for (let tries = 0; tries < 100 && fs.existsSync(asItWas.pdf_path); tries += 1) await sleep(10);
  assert.ok(!fs.existsSync(asItWas.pdf_path), 'the old file is gone');
  await assert.rejects(handOver(asItWas), (err) => err instanceof CannotSend && err.code === 'changed');
  assert.equal((await app.call('POST', `/api/e-invoices/${id}/issue`, as)).status, 200);

  // Even when the old file is still there
  fs.writeFileSync(asItWas.pdf_path, oldFile);
  await assert.rejects(handOver(asItWas), (err) => err instanceof CannotSend && err.code === 'changed');
  fs.rmSync(asItWas.pdf_path);
  assert.equal(sentBy(company).length, 0);
  assert.equal(Platform.findSending(tenantId, id), undefined, 'and it is not held back');
  assert.equal((await send(as, id)).status, 200);
  assert.ok(sentBy(company)[0].file.equals(fs.readFileSync(EInvoice.findById(tenantId, id).pdf_path)));
});

test('after a lost answer, an invoice that the platform does not have is handed over again, but not at once', async () => {
  const { token, tenantId, company } = await linked();
  const as = { token };
  // Older invoices of the company do not get in the way, and are not all read
  for (let n = 0; n < 1500; n += 1) p.sent(company.number, { at: minutesAgo(60) });
  const old = await ready(as, { number: 'FA-2026-001' });
  assert.equal((await send(as, old)).status, 200);
  const id = await ready(as);
  const before = sentBy(company).length;

  // The request breaks off before the platform has the file
  p.faults.push({ on: 'POST /invoices', drop: 'before' });
  assert.equal((await send(as, id)).status, 503);
  assert.equal(sentBy(company).length, before);

  // A moment later the platform could still be busy with it
  const soon = await send(as, id);
  assert.deepEqual([soon.status, soon.body.code], [409, 'unknown']);
  assert.equal(sentBy(company).length, before);

  // Minutes later: only if the platform lists its invoices as its guide says can the search be trusted
  const firstName = Platform.findSending(tenantId, id).external_id;
  app.db.prepare('UPDATE e_invoice_sendings SET started_at = ? WHERE e_invoice_id = ?').run(minutesAgo(4), id);
  p.oldestFirst = true;
  assert.equal((await send(as, id)).body.code, 'unknown');
  assert.equal(sentBy(company).length, before);

  // It does, so it is certain that the platform does not have the invoice
  p.oldestFirst = false;
  p.calls = [];
  const later = await send(as, id);
  assert.equal(later.status, 200, JSON.stringify(later.body));
  assert.equal(lists().length, 1, 'one look was enough');
  assert.equal(sentBy(company).length, before + 1);
  assert.notEqual(sentBy(company).at(-1).external_id, firstName, 'each try has a name of its own');
});

test('when the platform certainly got nothing, the invoice can be sent again at once', async () => {
  const { token, company } = await linked();
  const as = { token };
  const id = await ready(as);

  // Asked too often, for longer than this server waits
  p.faults.push({ on: 'POST /invoices', status: 429, retryAfter: '120' });
  const busy = await send(as, id);
  assert.deepEqual([busy.status, busy.body.code, busy.body.unknown], [503, 'platform_unavailable', undefined]);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent, null);

  // Nothing listens there
  process.env.SUPERPDP_URL = await deadEnd();
  const down = await send(as, id);
  process.env.SUPERPDP_URL = p.url;
  assert.deepEqual([down.status, down.body.unknown], [503, undefined]);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent, null);

  // No key
  superpdp.forget(await tenantOf(token));
  p.tokenFaults.push({ status: 500 });
  const keyless = await send(as, id);
  assert.deepEqual([keyless.status, keyless.body.unknown], [503, undefined]);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent, null);

  assert.equal((await send(as, id)).status, 200);
  assert.equal(sentBy(company).length, 1);
});

test('an invoice that the platform took and then found faulty can be corrected and sent again', async () => {
  const { token, tenantId, company } = await linked();
  const as = { token };
  const id = await ready(as);
  p.invalid = 'BR-FR-12: the buyer has no electronic address';

  assert.equal((await send(as, id)).body.sent.state, 'sent');
  await sleep(80);
  await app.call('POST', '/api/e-invoices/news', as);
  const shown = (await app.call('GET', `/api/e-invoices/${id}`, as)).body;
  assert.equal(shown.sent.state, 'rejected');
  assert.deepEqual(shown.sent.events.at(-1), { code: 'api:invalid', label: 'Invalid', reason: 'BR-FR-12: the buyer has no electronic address', at: shown.sent.events.at(-1).at });
  assert.equal((await send(as, id)).body.sent.state, 'rejected', 'the same file is not handed over again');
  assert.equal(sentBy(company).length, 1);

  // Corrected, it is a new handing over
  p.invalid = null;
  const corrected = await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: { ...INVOICE, buyer: { ...INVOICE.buyer, electronicAddress: '552100554' } } });
  assert.deepEqual([corrected.status, corrected.body.status, corrected.body.sent], [200, 'draft', null]);
  assert.equal((await app.call('POST', `/api/e-invoices/${id}/issue`, as)).status, 200);
  const again = await send(as, id);
  assert.deepEqual([again.status, again.body.sent.state, again.body.sent.events.map((event) => event.code)], [200, 'sent', ['api:uploaded']]);
  assert.equal(sentBy(company).length, 2);
  assert.equal(Platform.findSending(tenantId, id).platform_id, sentBy(company)[1].id);
});

test('an invoice that the customer’s platform rejects can be corrected, one that the customer refuses cannot', async () => {
  const { token, tenantId, company } = await linked();
  const as = { token };
  const { sync } = require('../src/services/platform/sending');
  const state = async (id) => { await sync(tenantId); return (await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent.state; };
  const change = async (id, number) => (await app.call('PUT', `/api/e-invoices/${id}`, { ...as, json: { ...INVOICE, number } })).status;

  // Sent, received by the customer's platform, and rejected there: the customer never had it
  const rejected = await ready(as, { number: 'FA-2026-050' });
  await send(as, rejected);
  const first = sentBy(company).at(-1).id;
  for (const [code, label] of [['fr:200', 'Submitted'], ['fr:201', 'Sent'], ['fr:202', 'Received']]) p.addEvent(first, code, label);
  assert.equal(await state(rejected), 'sent');
  assert.equal(await change(rejected, 'FA-2026-050'), 409);
  p.addEvent(first, 'fr:213', 'Rejected', { details: [{ reason: 'REJ_ADR' }] });
  assert.equal(await state(rejected), 'rejected');
  assert.equal(await change(rejected, 'FA-2026-050'), 200);

  // Made available to the customer, who refuses it: it was issued, so a credit note is the way
  const refused = await ready(as, { number: 'FA-2026-051' });
  await send(as, refused);
  const second = sentBy(company).at(-1).id;
  for (const [code, label] of [['fr:200', 'Submitted'], ['fr:202', 'Received'], ['fr:203', 'Made available'], ['fr:210', 'Refused']]) p.addEvent(second, code, label);
  assert.equal(await state(refused), 'sent');
  assert.equal(await change(refused, 'FA-2026-051'), 409);
  assert.equal((await app.call('DELETE', `/api/e-invoices/${refused}`, as)).status, 409);
  const [inList] = (await app.call('GET', '/api/e-invoices', as)).body.items.filter((item) => item.id === refused);
  assert.equal(inList.sent.last, 'fr:210');
});

test('reads all the news, however much there is', async () => {
  const { token, tenantId, company } = await linked();
  const as = { token };
  const id = await ready(as);
  await send(as, id);
  const [{ id: platformId }] = sentBy(company);
  for (let n = 0; n < 2100; n += 1) p.addEvent(platformId, 'fr:204', 'Acknowledged');
  p.addEvent(platformId, 'fr:210', 'Refused', { details: [{ reason: 'TX_TVA_ERR', notes: [{ subject: 'TVA', contents: [{ content: 'Le taux de TVA est faux.' }, { content: 'Le taux de TVA est faux.' }] }] }] });

  p.calls = [];
  assert.deepEqual((await app.call('POST', '/api/e-invoices/news', as)).body, { linked: true, added: 2101 });
  assert.equal(p.asked().filter((call) => call.includes('invoice_events')).length, 3);
  const { events } = (await app.call('GET', `/api/e-invoices/${id}`, as)).body.sent;
  assert.equal(events.length, 2102);
  assert.deepEqual([events.at(-1).code, events.at(-1).reason], ['fr:210', 'TX_TVA_ERR · TVA · Le taux de TVA est faux.']);
  assert.equal(Platform.findLink(tenantId).last_event_id, p.events.at(-1).id);

  // Events of invoices that this app did not send are kept too, for the invoices that the company receives
  const received = p.receive(company.number, { file: Buffer.from('%PDF-1.7') });
  const { sync } = require('../src/services/platform/sending');
  assert.deepEqual(await sync(tenantId), { linked: true, added: 1 });
  assert.deepEqual(Platform.eventsOf(tenantId, [received.id]).get(received.id).map((event) => event.code), ['fr:202']);
});

test('keeps what happened in the order of the platform’s numbers, also when these get longer', async () => {
  const { tenantId } = await linked();
  const event = (id, code) => ({ id, invoice_id: '7', status_code: code, status_text: code, created_at: new Date().toISOString() });
  assert.equal(Platform.addEvents(tenantId, [event('10', 'fr:202'), event('9', 'fr:200'), event('100', 'fr:203'), event('9', 'fr:200'), { id: 'x', invoice_id: '7', status_code: 'fr:204' }]), 3);
  assert.deepEqual(Platform.eventsOf(tenantId, ['7']).get('7').map(({ id, code }) => [id, code]), [['9', 'fr:200'], ['10', 'fr:202'], ['100', 'fr:203']]);
});

test('says so when the platform cannot be asked for news', async () => {
  const { token } = await linked();
  const as = { token };
  await send(as, await ready(as));
  p.faults.push({ on: 'GET /invoice_events', status: 502 });
  const res = await app.call('POST', '/api/e-invoices/news', as);
  assert.deepEqual([res.status, res.body.code], [503, 'platform_unavailable']);
  await sleep(5100); // the platform is asked again after a few seconds, not before
  assert.deepEqual((await app.call('POST', '/api/e-invoices/news', as)).body, { linked: true, added: 0 });
});

test('a link that the platform no longer accepts is set aside until the company links again', async () => {
  const { token, tenantId, company, application } = await linked();
  const as = { token };
  const id = await ready(as);
  p.applications.get(application.clientId).secret = 'changed at the platform';

  const res = await send(as, id);
  assert.deepEqual([res.status, res.body.code], [409, 'platform_unlinked']);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`, as)).body.platform.working, false);
  p.calls = [];
  assert.deepEqual([(await send(as, id)).body.code, p.asked()], ['not_linked', []]);
  assert.deepEqual((await app.call('POST', '/api/e-invoices/news', as)).body, { linked: false, added: 0 });
  assert.equal(sentBy(company).length, 0);

  // Linked again, with the new keys
  link(tenantId, { company, application: { ...application, clientSecret: 'changed at the platform' } });
  superpdp.forget(tenantId);
  assert.equal((await send(as, id)).status, 200);
});

test('a company that gave its consent is sent for with the application of this app, and its consent is kept up', async () => {
  const token = await app.register();
  const tenantId = await tenantOf(token);
  const { company } = atPlatform();
  const ours = p.addApplication('our-application', 'our secret');
  Object.assign(process.env, { SUPERPDP_CLIENT_ID: ours.clientId, SUPERPDP_CLIENT_SECRET: ours.clientSecret });
  try {
    const { verifier, challenge } = superpdp.proof();
    const code = p.agree({ clientId: ours.clientId, company: company.number, redirectUrl: 'https://app.example/back', challenge });
    const consent = await superpdp.consentFrom(ours, { code, verifier, redirectUrl: 'https://app.example/back' });
    Platform.saveLink(tenantId, { kind: 'consent', secret: consent, company: { id: company.id, number: company.number, name: company.formal_name, test: true } });

    const id = await ready({ token });
    assert.equal((await send({ token }, id)).status, 200);
    assert.equal(sentBy(company).length, 1);
    // A refresh token works once: the next one is stored, sealed
    const stored = Platform.secretOf(Platform.findLink(tenantId)).refreshToken;
    assert.notEqual(stored, consent.refreshToken);
    assert.equal(p.consents.get(stored).alive, true);
  } finally {
    delete process.env.SUPERPDP_CLIENT_ID;
    delete process.env.SUPERPDP_CLIENT_SECRET;
  }
});

test('what links a company to the platform is stored sealed', async () => {
  const { tenantId, application } = await linked();
  const { secret } = app.db.prepare('SELECT secret FROM platform_links WHERE tenant_id = ?').get(tenantId);
  assert.match(secret, /^v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.ok(!secret.includes(application.clientSecret) && !Buffer.from(secret.split('.')[3], 'base64url').toString('latin1').includes(application.clientSecret));
  assert.deepEqual(Platform.secretOf(Platform.findLink(tenantId)), application);

  // Sealed for one use and one account: it opens for no other, and not once it was changed
  const sealed = seal.seal('a secret', 'platform-link:a');
  assert.notEqual(sealed, seal.seal('a secret', 'platform-link:a'), 'never the same twice');
  assert.equal(seal.open(sealed, 'platform-link:a'), 'a secret');
  assert.equal(seal.open(sealed, 'platform-link:b'), null);
  const parts = sealed.split('.');
  parts[3] = Buffer.from('another one').toString('base64url');
  assert.equal(seal.open(parts.join('.'), 'platform-link:a'), null);
  assert.equal(seal.open('', 'platform-link:a'), null);
  assert.equal(seal.open(null, 'platform-link:a'), null);

  // A copy of the row in another account does not open there
  const other = await tenantOf(await app.register());
  app.db.prepare('INSERT INTO platform_links (tenant_id, kind, secret, company_id, company_number, company_name, test) SELECT ?, kind, secret, company_id, company_number, company_name, test FROM platform_links WHERE tenant_id = ?').run(other, tenantId);
  assert.equal(Platform.secretOf(Platform.findLink(other)), null);
});
