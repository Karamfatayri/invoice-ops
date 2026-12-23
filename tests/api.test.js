const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { startApp, invoicePdf } = require('./helpers');

let app;
let pdf;
test.before(async () => { app = await startApp(); pdf = await invoicePdf(); });
test.after(() => app.stop());

const manual = { vendorName: 'Atelier Durand', amount: 50, date: '2026-12-01' };

async function apiKey(token, permissions, extra = {}) {
  const res = await app.call('POST', '/api/api-keys', { token, json: { name: 'Key', permissions, ...extra } });
  assert.equal(res.status, 201);
  return res.body.key;
}

// Uploads
test('an upload waits for confirmation, then counts as spend', async () => {
  const token = await app.register();
  const created = await app.call('POST', '/api/invoices', { token, file: { name: 'invoice.pdf', data: pdf } });
  assert.equal(created.status, 201);
  assert.equal(created.body.amount, 119);
  assert.equal(created.body.supplier_invoice_number, 'FA-2026-014');
  assert.equal(created.body.status, 'pending');
  assert.equal(created.body.file_path, undefined);
  assert.deepEqual(created.body.missing, []);
  assert.equal((await app.call('GET', '/api/vendors', { token })).body[0].total_spend, 0);

  const approved = await app.call('POST', `/api/invoices/${created.body.id}/approve`, { token, json: { amount: 120, vendorName: 'Durand' } });
  assert.equal(approved.body.status, 'processed');
  assert.equal(approved.body.amount, 120);
  const vendors = (await app.call('GET', '/api/vendors', { token })).body;
  assert.equal(vendors.find((v) => v.name === 'Durand').total_spend, 120);
  assert.equal(vendors.find((v) => v.name === 'Atelier Durand SARL').invoice_count, 0);

  const file = await app.call('GET', `/api/invoices/${created.body.id}/file`, { token });
  assert.equal(file.status, 200);
});

test('an invoice with missing details cannot be confirmed', async () => {
  const token = await app.register();
  const { PDFDocument } = require('pdf-lib');
  const doc = await PDFDocument.create();
  doc.addPage().drawText('Thank you for visiting our shop, we hope to see you again soon', { size: 10 });
  const { body } = await app.call('POST', '/api/invoices', { token, file: { name: 'a.pdf', data: Buffer.from(await doc.save()) } });
  assert.equal(body.amount, 0);
  assert.ok(body.missing.includes('amount'));
  const res = await app.call('POST', `/api/invoices/${body.id}/approve`, { token, json: {} });
  assert.equal(res.status, 400);
});

test('refuses unsupported and unreadable files without saving anything', async () => {
  const token = await app.register();
  assert.equal((await app.call('POST', '/api/invoices', { token, file: { name: 'a.exe', data: 'x' } })).status, 400);
  assert.equal((await app.call('POST', '/api/invoices', { token, file: { name: 'a.pdf', data: 'x' } })).status, 422);
  assert.equal((await app.call('POST', '/api/invoices', { token, json: {} })).status, 400);
  assert.equal((await app.call('GET', '/api/invoices', { token })).body.total, 0);
});

test('flags the same invoice the second time, and lets the customer keep it', async () => {
  const token = await app.register();
  const file = { name: 'invoice.pdf', data: pdf };
  await app.call('POST', '/api/invoices', { token, file });
  const second = (await app.call('POST', '/api/invoices', { token, file })).body;
  assert.equal(second.status, 'flagged');
  assert.equal(second.is_duplicate, 1);
  const kept = (await app.call('POST', `/api/invoices/${second.id}/approve`, { token })).body;
  assert.equal(kept.status, 'processed');
  assert.equal(kept.is_duplicate, 0);
});

test('deletes an invoice that other records point to, and its file', async () => {
  const token = await app.register();
  const file = { name: 'invoice.pdf', data: pdf };
  const first = (await app.call('POST', '/api/invoices', { token, file })).body;
  const second = (await app.call('POST', '/api/invoices', { token, file })).body;
  const stored = app.db.prepare('SELECT file_path FROM invoices WHERE id = ?').get(first.id).file_path;
  assert.ok(fs.existsSync(stored));

  assert.equal((await app.call('DELETE', `/api/invoices/${first.id}`, { token })).status, 200);
  assert.equal((await app.call('GET', `/api/invoices/${first.id}`, { token })).status, 404);
  assert.equal((await app.call('GET', `/api/invoices/${second.id}`, { token })).body.is_duplicate, 0);
  await new Promise((r) => setTimeout(r, 50));
  assert.ok(!fs.existsSync(stored));
});

// Separation and access
test('a new account is empty', async () => {
  const token = await app.register();
  const { body } = await app.call('GET', '/api/analytics/overview', { token });
  assert.deepEqual(body, { totalInvoices: 0, toConfirm: 0, possibleDuplicates: 0, monthlySpend: 0, lastMonthSpend: 0 });
  assert.deepEqual((await app.call('GET', '/api/vendors', { token })).body, []);
});

test("one company cannot reach another company's invoice", async () => {
  const [mine, other] = [await app.register(), await app.register()];
  const { body } = await app.call('POST', '/api/invoices', { token: mine, json: manual });
  for (const [method, url] of [['GET', ''], ['GET', '/file'], ['PATCH', ''], ['DELETE', ''], ['POST', '/approve'], ['POST', '/flag']]) {
    const res = await app.call(method, `/api/invoices/${body.id}${url}`, { token: other, json: method === 'GET' ? undefined : {} });
    assert.equal(res.status, 404, `${method} ${url}`);
  }
});

test('an update cannot change internal fields', async () => {
  const token = await app.register();
  const { body } = await app.call('POST', '/api/invoices', { token, json: manual });
  for (const json of [{ duplicateOf: 'x' }, { vendorId: 'x' }, { status: 'processed' }, { ocrRawData: '{}' }]) {
    assert.equal((await app.call('PATCH', `/api/invoices/${body.id}`, { token, json })).status, 400);
  }
  assert.equal((await app.call('PATCH', `/api/invoices/${body.id}`, { token, json: { notes: 'Paid' } })).body.notes, 'Paid');
});

test('API keys only do what they are allowed to do', async () => {
  const token = await app.register();
  const { body: invoice } = await app.call('POST', '/api/invoices', { token, json: manual });
  const url = `/api/invoices/${invoice.id}`;
  const read = await apiKey(token, ['read']);
  const write = await apiKey(token, ['write']);
  const admin = await apiKey(token, ['admin']);

  assert.equal((await app.call('GET', url, { key: read })).status, 200);
  assert.equal((await app.call('PATCH', url, { key: read, json: { notes: 'x' } })).status, 403);
  assert.equal((await app.call('DELETE', url, { key: read })).status, 403);
  assert.equal((await app.call('PATCH', url, { key: write, json: { notes: 'x' } })).status, 200);
  assert.equal((await app.call('POST', '/api/api-keys', { key: write, json: { name: 'a', permissions: ['admin'] } })).status, 403);
  assert.equal((await app.call('GET', '/api/api-keys', { key: read })).status, 403);
  assert.equal((await app.call('PATCH', '/api/settings/account', { key: write, json: { companyName: 'x' } })).status, 403);
  assert.equal((await app.call('GET', '/api/api-keys', { key: admin })).status, 200);

  assert.equal((await app.call('POST', '/api/api-keys', { token, json: { name: 'a', expiresAt: 'soon' } })).status, 400);
});

test('webhooks only go to public addresses', async () => {
  const token = await app.register();
  const create = (url) => app.call('POST', '/api/customer-webhooks', { token, json: { url, events: ['*'] } });
  for (const url of ['http://example.com', 'https://127.0.0.1', 'https://localhost', 'https://169.254.169.254/latest', 'https://[::1]/', 'https://[::ffff:10.0.0.1]/', 'https://2130706433/', 'https://user:pw@example.com']) {
    assert.equal((await create(url)).status, 400, url);
  }
  const created = await create('https://example.com/hook');
  assert.equal(created.status, 201);
  const changed = await app.call('PATCH', `/api/customer-webhooks/${created.body.id}`, { token, json: { isActive: false } });
  assert.equal(changed.body.secret, undefined);
});

test('a name that points at a private address is refused when connecting', async () => {
  const { publicLookup } = require('../src/utils/publicUrl');
  const err = await new Promise((resolve) => publicLookup('localhost', {}, resolve));
  assert.match(err.message, /public address/);
});

test('settings accept on and off, and refuse anything else', async () => {
  const token = await app.register();
  const res = await app.call('PATCH', '/api/settings/processing', { token, json: { duplicateDetection: false } });
  assert.equal(res.body.duplicate_detection, 0);
  assert.equal((await app.call('PATCH', '/api/settings/processing', { token, json: { duplicateDetection: 'x' } })).status, 400);
});

test('unknown API addresses and broken requests get a clear answer', async () => {
  assert.equal((await app.call('GET', '/api/nothing')).status, 404);
  const res = await app.call('GET', '/api/health');
  assert.match(res.headers.get('content-security-policy'), /frame-ancestors 'none'/);
});

test('the server does not start in production without a private secret', () => {
  for (const secret of ['', 'short', 'dev-fallback-secret', 'change-me-to-a-random-64-char-string-in-production']) {
    const run = spawnSync(process.execPath, ['-e', "require('./src/utils/jwt')"], {
      cwd: path.join(__dirname, '..'),
      env: { PATH: process.env.PATH, NODE_ENV: 'production', JWT_SECRET: secret },
      encoding: 'utf8',
    });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /JWT_SECRET must be set/);
  }
});

// Free check and waiting list
test('the free check works without an account and keeps nothing', async () => {
  const res = await app.call('POST', '/api/check', { file: { name: 'invoice.pdf', data: pdf } });
  assert.equal(res.status, 200);
  assert.equal(res.body.structured, false);
  const status = Object.fromEntries(res.body.results.map((r) => [r.id, r.status]));
  assert.equal(status.number, 'found');
  assert.equal(status.total, 'found');
  assert.equal(status.sums, 'found');
  assert.equal(status.buyerId, 'missing');
  assert.equal(status.recoveryFee, 'missing');
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(fs.readdirSync(path.join(os.tmpdir(), 'invoice-ops-check')), []);
  assert.equal((await app.call('POST', '/api/check', { json: {} })).status, 400);
});

test('the waiting list keeps one entry per address', async () => {
  const join = (json) => app.call('POST', '/api/waitlist', { json });
  assert.equal((await join({ email: 'Ana@Example.com ', profile: 'business' })).status, 201);
  assert.equal((await join({ email: 'ana@example.com', profile: 'accountant', clients: 40, language: 'fr' })).status, 201);
  assert.equal((await join({ email: 'nope', profile: 'business' })).status, 400);
  const rows = app.db.prepare('SELECT email, profile, clients FROM waitlist').all();
  assert.deepEqual(rows, [{ email: 'ana@example.com', profile: 'accountant', clients: 40 }]);
});

test('too many sign-in attempts are stopped', async () => {
  let status;
  for (let i = 0; i < 11; i++) {
    status = (await app.call('POST', '/api/auth/login', { json: { email: 'a@example.com', password: 'x' } })).status;
  }
  assert.equal(status, 429);
});
