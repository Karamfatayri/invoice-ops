const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const { startPlatform, FIRST } = require('./platform-stand-in');
const platform = require('../src/services/platform/superpdp');
const { name: APP } = require('../package.json');

const { PlatformUnavailable, PlatformRefused, PlatformUnlinked } = platform;

let p; // the platform of the tests
let seller; // two companies with an application each, as a test account of the platform has
let buyer;

test.before(async () => {
  p = await startPlatform();
  process.env.SUPERPDP_URL = p.url;
  seller = p.addCompany('BURGER QUEEN', '000000001');
  buyer = p.addCompany('TRICATEL', '000000002');
});
test.after(() => p.stop());
test.beforeEach(() => { p.calls = []; p.faults = []; p.tokenFaults = []; p.refuse = null; p.lifetime = 1800; });

// Each test has links of its own, so that no key is left over from another test
let n = 0;
const linkOf = ({ application }) => ({ id: `link-${++n}`, ...application });
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), crypto.randomBytes(3000)]);
const XML = Buffer.from('<?xml version="1.0" encoding="UTF-8"?><rsm:CrossIndustryInvoice/>');
const sends = () => p.calls.filter((call) => call.method === 'POST' && call.path === '/v1.beta/invoices');
const keysAsked = () => p.calls.filter((call) => call.path === '/oauth2/token').length;

test('asks for a key once and acts for the company of the application', async () => {
  const link = linkOf(seller);
  const company = await platform.company(link);
  assert.equal(company.formal_name, 'BURGER QUEEN');
  assert.equal(company.env, 'sandbox');
  // The platform's numbers can be larger than JavaScript counts with: they are kept as written
  assert.equal(company.id, seller.company.id);
  assert.ok(BigInt(company.id) >= FIRST);
  assert.equal((await platform.session(link)).company_verification_status, 'verified');

  const [key, first, second] = p.calls;
  assert.deepEqual(p.calls.map((call) => `${call.method} ${call.path}`), ['POST /oauth2/token', 'GET /v1.beta/companies/me', 'GET /v1.beta/oauth2_sessions/me']);
  // The name and the secret of the application go in a Basic header, written as in a web form
  assert.equal(key.authorization, `Basic ${Buffer.from('client-000000001:secret%2F000000001%2B%3D%26').toString('base64')}`);
  assert.equal(key.type, 'application/x-www-form-urlencoded');
  assert.equal(key.body.toString(), 'grant_type=client_credentials');
  assert.match(first.authorization, /^Bearer [0-9a-f]{32}$/);
  assert.equal(second.authorization, first.authorization);
  // The platform is told which program asks
  for (const call of p.calls) assert.match(call.agent, new RegExp(`^${APP}/\\d`));
});

test('replaces a key before it ends, and one that the platform no longer takes', async () => {
  p.lifetime = 60; // a key that ends within the minute is not used a second time
  const short = linkOf(seller);
  await platform.company(short);
  await platform.company(short);
  assert.deepEqual(p.asked(), ['POST /oauth2/token', 'GET /v1.beta/companies/me', 'POST /oauth2/token', 'GET /v1.beta/companies/me']);

  p.lifetime = 1800;
  const link = linkOf(seller);
  await platform.company(link);
  p.keys.clear(); // the platform forgets every key, as when a company links its account again
  assert.equal((await platform.company(link)).number, '000000001');
  assert.deepEqual(p.asked(), ['POST /oauth2/token', 'GET /v1.beta/companies/me', 'GET /v1.beta/companies/me', 'POST /oauth2/token', 'GET /v1.beta/companies/me']);

  // A new key that is refused as well: the link has ended. Only one other key was tried.
  p.faults.push({ status: 401 }, { status: 401 });
  await assert.rejects(platform.company(link), PlatformUnlinked);
  assert.deepEqual(p.asked(), ['GET /v1.beta/companies/me', 'POST /oauth2/token', 'GET /v1.beta/companies/me']);

  // An application that the platform does not know
  await assert.rejects(platform.company({ id: 'unknown', clientId: 'nobody', clientSecret: 'x' }), (err) => err instanceof PlatformUnlinked && err.message === 'invalid_client');

  // A request for a key that the platform does not understand says nothing about the link: nothing was done, and it may be tried again
  for (const fault of [{ status: 400, error: 'invalid_request' }, { status: 400, error: 'unsupported_grant_type' }, { status: 500 }]) {
    p.tokenFaults.push(fault);
    await assert.rejects(platform.company({ ...linkOf(seller), id: `asked-wrongly-${fault.error}` }), (err) => err instanceof PlatformUnavailable && err.untouched === true, JSON.stringify(fault));
  }
});

test('acts for a company that gave its consent, and stores each new refresh token before it goes on', async () => {
  const application = p.addApplication('our-app', 'our secret');
  const back = 'https://app.example/api/platform/back';

  // The company is sent to the platform, with a proof that only this server can complete
  const { verifier, challenge } = platform.proof();
  assert.equal(challenge, crypto.createHash('sha256').update(verifier).digest('base64url'));
  const url = new URL(platform.consentUrl(application, { redirectUrl: back, state: 'abc123', challenge, siren: '552100554', email: 'ana@example.com' }));
  assert.equal(url.origin + url.pathname, `${p.url}/oauth2/authorize`);
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    response_type: 'code', client_id: 'our-app', redirect_uri: back, state: 'abc123', code_challenge: challenge, code_challenge_method: 'S256',
    superpdp_company_number: '552100554', superpdp_company_number_scheme: 'fr_siren', login_hint: 'ana@example.com',
  });
  assert.deepEqual([...new URL(platform.consentUrl(application, { redirectUrl: back, state: 's', challenge })).searchParams.keys()],
    ['response_type', 'client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method']);

  // It agrees there and comes back with a code, which works once and only with the proof
  const wrong = p.agree({ clientId: 'our-app', company: '000000001', redirectUrl: back, challenge });
  await assert.rejects(platform.consentFrom(application, { code: wrong, verifier: 'another', redirectUrl: back }), (err) => err instanceof PlatformUnlinked && err.message === 'invalid_grant');
  const code = p.agree({ clientId: 'our-app', company: '000000001', redirectUrl: back, challenge });
  const { refreshToken } = await platform.consentFrom(application, { code, verifier, redirectUrl: back });
  await assert.rejects(platform.consentFrom(application, { code, verifier, redirectUrl: back }), PlatformUnlinked);

  // Each refresh token works once. The next one is stored before anything is asked with the new key.
  const stored = { token: refreshToken, history: [], askedWhenStored: null };
  const link = {
    id: 'consent-1',
    ...application,
    refreshToken: () => stored.token,
    saveRefreshToken: async (token) => {
      await sleep(40);
      stored.askedWhenStored = p.calls.map((call) => call.path);
      stored.history.push(token);
      stored.token = token;
    },
  };
  p.calls = [];
  assert.equal((await platform.company(link)).number, '000000001');
  assert.deepEqual(stored.askedWhenStored, ['/oauth2/token']);
  assert.equal(stored.history.length, 1);
  assert.notEqual(stored.token, refreshToken);
  assert.equal(p.calls[0].body.toString(), `grant_type=refresh_token&refresh_token=${refreshToken}`);

  // Many requests at once share one new key
  platform.forget(link.id);
  p.calls = [];
  const answers = await Promise.all(Array.from({ length: 8 }, () => platform.company(link)));
  assert.equal(answers.filter((company) => company.number === '000000001').length, 8);
  assert.equal(keysAsked(), 1);
  assert.equal(stored.history.length, 2);

  // The consent is read where it is stored, each time: a link that was made earlier still works
  const earlier = { ...link, id: 'consent-1' };
  platform.forget(link.id);
  await platform.company(earlier);
  assert.equal(stored.history.length, 3);

  // Without a stored consent nothing is asked
  p.calls = [];
  await assert.rejects(platform.company({ ...link, id: 'consent-none', refreshToken: () => null }), PlatformUnlinked);
  assert.deepEqual(p.calls, []);

  // A consent that is given back no longer works
  await platform.endConsent(application, stored.token);
  platform.forget(link.id);
  await assert.rejects(platform.company(link), (err) => err instanceof PlatformUnlinked && err.message === 'invalid_grant');
  assert.equal(p.calls.at(-1).path, '/oauth2/token');
});

test('hands an invoice over as a Factur-X file or as XML, and reads it back', async () => {
  const link = linkOf(seller);
  const sent = await platform.send(link, PDF, { externalId: 'e-invoice-1' });
  assert.match(sent.id, /^\d+$/);
  assert.equal(sent.direction, 'out');
  assert.equal(sent.external_id, 'e-invoice-1');
  assert.deepEqual(sent.events.map((event) => [event.status_code, event.invoice_id]), [['api:uploaded', sent.id]]);
  let [call] = sends();
  assert.equal(call.type, 'application/pdf');
  assert.equal(call.query, '?external_id=e-invoice-1');
  assert.ok(call.body.equals(PDF));

  p.calls = [];
  await platform.send(link, XML);
  [call] = sends();
  assert.equal(call.type, 'application/xml');
  assert.equal(call.query, '');
  assert.ok(call.body.equals(XML));

  assert.equal((await platform.invoice(link, sent.id)).external_id, 'e-invoice-1');
  const { file, type } = await platform.fileOf(link, sent.id);
  assert.ok(file.equals(PDF));
  assert.equal(type, 'application/pdf');
  assert.equal(p.calls.at(-1).query, '?format=original');
  // Only a number of the platform goes into an address
  for (const wrong of ['12/../companies/me', '', '0', 12, null, '1'.repeat(20)]) await assert.rejects(platform.invoice(link, wrong), TypeError);

  // Where the company itself receives invoices
  assert.deepEqual((await platform.addresses(link)).data.map((entry) => entry.identifier), ['0225:315143296_000000001']);

  // In its test mode the platform makes an invoice up
  const made = await platform.testInvoice(link, { format: 'cii', b2c: true });
  assert.equal(made.type, 'application/xml');
  assert.equal(p.calls.at(-1).query, '?format=cii&b2c=true');
  assert.equal((await platform.testInvoice(link)).type, 'application/pdf');
  assert.equal(p.calls.at(-1).query, '?format=factur-x');
});

test('asks the platform\'s checker about a file without sending it, and without a key', async () => {
  const [report] = await platform.reportOn(PDF);
  assert.equal(report.is_valid, true);
  assert.equal(report.file_name, 'invoice.pdf');
  assert.equal(report.file_size > PDF.length, true); // the file inside a form
  const [call] = p.calls;
  assert.equal(`${call.method} ${call.path}`, 'POST /v1.beta/validation_reports');
  assert.equal(call.authorization, undefined);
  assert.ok(call.body.includes(PDF));
  assert.match(call.agent, new RegExp(`^${APP}/\\d`));

  p.failures.push({ rule: 'BR-FR-12_BT-49', message: 'BR-FR-12/BT-49 : Le BT-49 est obligatoire.' });
  const [bad] = await platform.reportOn(XML, 'facture.xml');
  assert.equal(bad.is_valid, false);
  assert.equal(bad.file_name, 'facture.xml');
  assert.deepEqual(bad.subreports.flatMap((part) => part.failures.map((failure) => failure.rule)), ['BR-FR-12_BT-49']);

  for (const fault of [{ status: 500 }, { status: 429 }, { html: true }, { raw: '{"data":null}' }, { drop: 'before' }]) {
    p.faults.push(fault);
    await assert.rejects(platform.reportOn(PDF), PlatformUnavailable, JSON.stringify(fault));
  }
  p.faults.push({ status: 400, message: 'unsupported file' });
  await assert.rejects(platform.reportOn(PDF), (err) => err instanceof PlatformRefused && err.message === 'unsupported file');
});

test('says why the platform refuses an invoice', async () => {
  const link = linkOf(seller);
  const before = p.invoices.length;
  p.refuse = () => 'pre-check: receiver address does not exist in peppol directory';
  await assert.rejects(platform.send(link, PDF, { externalId: 'refused' }), (err) => err instanceof PlatformRefused
    && err.status === 400 && err.code === 1042 && err.message === 'pre-check: receiver address does not exist in peppol directory');
  assert.equal(sends().length, 1); // a refused invoice is not sent again
  assert.equal(p.invoices.length, before);
  // A refusal without words still says that it is one
  p.refuse = null;
  p.faults.push({ raw: '', status: 404 });
  await assert.rejects(platform.company(link), (err) => err instanceof PlatformRefused && err.status === 404);
});

test('waits when the platform is asked too often, and gives up after a while', async () => {
  const link = linkOf(seller);
  await platform.company(link);
  p.calls = [];
  p.faults.push({ status: 429, retryAfter: '0.05' }, { status: 429, retryAfter: '0' });
  const sent = await platform.send(link, PDF, { externalId: 'after-a-wait' });
  // The file went out three times, whole each time, and the platform holds one invoice
  assert.equal(sends().length, 3);
  assert.ok(sends().every((call) => call.body.equals(PDF)));
  assert.equal(p.invoices.filter((invoice) => invoice.external_id === 'after-a-wait').length, 1);
  assert.equal(sent.external_id, 'after-a-wait');

  p.calls = [];
  p.faults.push({ status: 429, retryAfter: '0.05' }, { status: 429, retryAfter: '0.05' }, { status: 429, retryAfter: '0.05' });
  await assert.rejects(platform.company(link), (err) => err instanceof PlatformUnavailable && err.message === 'asked too often');
  assert.equal(p.calls.length, 3);

  // A long wait is not sat out: whoever asked is told at once
  p.calls = [];
  p.faults.push({ status: 429, retryAfter: '120' });
  const started = Date.now();
  await assert.rejects(platform.company(link), PlatformUnavailable);
  assert.equal(p.calls.length, 1);
  assert.ok(Date.now() - started < 1000);
});

test('does not claim to know what became of a request when the platform fails', async () => {
  const link = linkOf(seller);
  await platform.company(link);
  for (const fault of [{ status: 500 }, { status: 503 }, { drop: 'before' }, { html: true }, { raw: 'not json' }, { raw: '[]' }, { raw: 'null' }, { raw: '"text"' }]) {
    p.faults.push(fault);
    await assert.rejects(platform.company(link), PlatformUnavailable, JSON.stringify(fault));
  }
  for (const raw of ['{}', '{"data":{}}', '{"data":null,"has_after":false}']) {
    p.faults.push({ raw }, { raw });
    await assert.rejects(platform.invoices(link), PlatformUnavailable, raw);
    await assert.rejects(platform.events(link), PlatformUnavailable, raw);
  }
  // A file is asked for and something else comes
  const sent = await platform.send(link, PDF);
  for (const fault of [{ html: true }, { raw: '{"id":1}' }, { raw: '' }]) {
    p.faults.push(fault);
    await assert.rejects(platform.fileOf(link, sent.id), PlatformUnavailable, JSON.stringify(fault));
  }
  // No key either when the platform is down
  for (const fault of [{ status: 500 }, { status: 503 }, { drop: true }]) {
    p.tokenFaults.push(fault);
    await assert.rejects(platform.company(linkOf(seller)), PlatformUnavailable, JSON.stringify(fault));
  }

  // The platform took an invoice but its answer was lost: the invoice is found again by our own name for it
  p.faults.push({ drop: 'after' });
  await assert.rejects(platform.send(link, PDF, { externalId: 'answer-lost' }), PlatformUnavailable);
  await platform.send(link, PDF, { externalId: 'one-more' });
  const { data } = await platform.lastSent(link, { limit: 2 });
  assert.deepEqual(data.map((invoice) => invoice.external_id), ['one-more', 'answer-lost']); // newest first
  assert.equal(p.calls.at(-1).query, '?direction=out&order=desc&limit=2');

  // A platform that cannot be reached at all
  const { SUPERPDP_URL: url } = process.env;
  process.env.SUPERPDP_URL = 'http://127.0.0.1:9';
  try {
    await assert.rejects(platform.company(link), (err) => err instanceof PlatformUnavailable && err.message === 'not reachable');
    await assert.rejects(platform.company(linkOf(seller)), (err) => err instanceof PlatformUnavailable && err.message === 'not reachable');
  } finally {
    process.env.SUPERPDP_URL = url;
  }
});

test('lists invoices and events page by page, from the last one that is known', async () => {
  const link = linkOf(buyer);
  const details = { number: 'FA-2026-014', issue_date: '2026-12-05', type_code: '380', currency_code: 'EUR', seller: { name: 'BURGER QUEEN' } };
  const [a, b, c] = [1, 2, 3].map(() => p.receive('000000002', { file: PDF, en: details }));

  let page = await platform.invoices(link, { direction: 'in', limit: 2 });
  assert.deepEqual(page.data.map((invoice) => invoice.id), [a.id, b.id]);
  assert.equal(page.more, true);
  assert.equal(page.data[0].en_invoice, undefined);
  assert.equal(p.calls.at(-1).query, '?direction=in&limit=2');
  page = await platform.invoices(link, { direction: 'in', limit: 2, after: b.id, whole: true });
  assert.deepEqual(page.data.map((invoice) => invoice.id), [c.id]);
  assert.equal(page.more, false);
  assert.equal(page.data[0].en_invoice.number, 'FA-2026-014');
  assert.equal(p.calls.at(-1).query, `?starting_after_id=${b.id}&direction=in&limit=2&expand%5B%5D=en_invoice`);

  // Events: what happened to these invoices, in order, and only what is new
  const all = await platform.events(link);
  assert.deepEqual(all.data.map((event) => [event.invoice_id, event.status_code]), [[a.id, 'fr:202'], [b.id, 'fr:202'], [c.id, 'fr:202']]);
  const last = all.data.at(-1).id;
  assert.deepEqual((await platform.events(link, { after: last })).data, []);
  const made = p.addEvent(b.id, 'fr:203', 'Made available');
  assert.deepEqual((await platform.events(link, { after: last })).data.map((event) => event.id), [made.id]);
  assert.deepEqual((await platform.events(link, { invoiceId: a.id })).data.map((event) => event.invoice_id), [a.id]);
  assert.equal((await platform.events(link, { limit: 1 })).more, true);

  // The company answers: the invoice is accepted. The number of the invoice arrives whole.
  const added = await platform.addEvent(link, a.id, 'fr:205');
  assert.equal(added.status_code, 'fr:205');
  assert.equal(added.invoice_id, a.id);
  assert.equal(p.calls.at(-1).body.toString(), `{"invoice_id":${a.id},"status_code":"fr:205"}`);
  assert.equal(p.calls.at(-1).type, 'application/json');

  // A company sees its own invoices only
  const others = await platform.invoices(linkOf(seller), { direction: 'in' });
  assert.deepEqual(others.data, []);
  await assert.rejects(platform.invoice(linkOf(seller), a.id), PlatformRefused);
});
