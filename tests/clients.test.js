const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startApp, invoicePdf } = require('./helpers');

let app;
before(async () => { app = await startApp(); });
after(() => app.stop());

const DURAND = { name: 'Atelier Durand SARL', siren: '732829320', vatId: 'FR44732829320', street: '12 rue des Lilas', postcode: '69003', city: 'Lyon' };
const newOffice = (name = 'Cabinet Petit') => app.register(name, { isOffice: true });

async function addClients(token, clients) {
  const res = await app.call('POST', '/api/clients', { token, json: { clients } });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
}
const list = async (token, query = '') => (await app.call('GET', `/api/clients${query}`, { token })).body;

/** An office, and a company with its own account that agreed to give it access. */
async function linked() {
  const office = await newOffice();
  const company = await app.register('Boulangerie Martin');
  const { code } = await list(office);
  assert.equal((await app.call('POST', '/api/accountants', { token: company, json: { code, agree: true } })).status, 201);
  const [client] = (await list(office)).items;
  return { office, company, code, client };
}

test('only an accounting office has a client list', async () => {
  const token = await app.register();
  assert.equal((await app.call('GET', '/api/clients', { token })).status, 403);
  await app.call('PATCH', '/api/settings/account', { token, json: { isOffice: true } });
  assert.equal((await app.call('GET', '/api/clients', { token })).status, 200);
  assert.equal((await app.call('GET', '/api/auth/me', { token })).body.tenant.isOffice, true);
});

test('adds a list of clients and leaves out the ones already there', async () => {
  const token = await newOffice();
  const first = await addClients(token, [DURAND, { name: 'Martin', siren: '552 100 554 00013' }, { name: 'Durand again', siren: '732829320' }, { name: 'No number yet' }]);
  assert.equal(first.added.length, 3);
  assert.deepEqual(first.skipped, [{ index: 2, name: 'Durand again', reason: 'known' }]);
  assert.equal((await addClients(token, [{ name: 'Martin', siren: '552100554' }])).added.length, 0);
  assert.equal((await list(token)).items.find((c) => c.name === 'Martin').siren, '552100554');

  const wrong = await app.call('POST', '/api/clients', { token, json: { clients: [{ name: 'A', siren: '123456789' }] } });
  assert.equal(wrong.status, 400);
  assert.equal((await list(token)).total, 3);
});

test('shows what each client needs, the most urgent first', async () => {
  const token = await newOffice();
  const { added: [ready, busy, bare] } = await addClients(token, [DURAND, { ...DURAND, name: 'Zoo', siren: '552100554', vatId: null }, { name: '50% off_' }]);
  await app.call('POST', '/api/e-invoices', { token, client: busy });
  await app.call('POST', '/api/invoices', { token, client: busy, file: { name: 'a.pdf', data: await invoicePdf() } });

  const all = await list(token);
  assert.deepEqual(all.items.map((c) => [c.id, c.state, c.drafts, c.toConfirm]), [[busy, 'todo', 1, 1], [bare, 'setup', 0, 0], [ready, 'ok', 0, 0]]);
  assert.deepEqual(all.counts, { all: 3, setup: 1, todo: 1, ok: 1 });
  assert.deepEqual((await list(token, '?state=setup')).items.map((c) => c.id), [bare]);
  assert.deepEqual((await list(token, '?search=732%20829')).items.map((c) => c.id), [ready]);
  assert.deepEqual((await list(token, '?search=%25')).items.map((c) => c.id), [bare]);
});

test('the work for a client stays in the account of that client', async () => {
  const token = await newOffice();
  const { added: [one, two] } = await addClients(token, [DURAND, { name: 'Martin' }]);
  const draft = await app.call('POST', '/api/e-invoices', { token, client: one });
  assert.equal(draft.status, 201);
  assert.equal(draft.body.data.seller.siren, '732829320', 'the details of the client are filled in');

  const seen = async (client) => (await app.call('GET', '/api/e-invoices', { token, client })).body.total;
  assert.deepEqual([await seen(one), await seen(two), await seen(undefined)], [1, 0, 0]);
  assert.equal((await app.call('GET', `/api/e-invoices/${draft.body.id}`, { token, client: two })).status, 404);
  // The office pays, because the client has no subscription of its own
  const { subscription } = (await app.call('GET', '/api/auth/me', { token })).body;
  assert.equal(subscription.invoicesThisPeriod, 1);
});

test('no office reaches a client of another, or a company that did not agree', async () => {
  const mine = await newOffice();
  const { added: [client] } = await addClients(mine, [DURAND]);
  const other = await newOffice('Cabinet Autre');
  const company = await app.register('No Accountant');
  const companyId = (await app.call('GET', '/api/auth/me', { token: company })).body.tenant.id;

  for (const target of [client, companyId, 'nothing']) {
    for (const path of ['/api/invoices', '/api/e-invoices', '/api/vendors', '/api/analytics/overview']) {
      assert.equal((await app.call('GET', path, { token: other, client: target })).status, 403, path);
    }
    assert.equal((await app.call('POST', '/api/e-invoices', { token: other, client: target })).status, 403);
    assert.equal((await app.call('GET', `/api/clients/${target}`, { token: other })).status, 404);
    assert.equal((await app.call('PUT', `/api/clients/${target}`, { token: other, json: { seller: DURAND } })).status, 404);
    assert.equal((await app.call('DELETE', `/api/clients/${target}`, { token: other })).status, 404);
  }
  assert.equal((await list(other)).total, 0);
  assert.equal((await app.call('GET', '/api/invoices', { client })).status, 401, 'signing in is still needed');
});

test('an account that is no longer an office loses access until it is one again', async () => {
  const { office: token, client: { id: client } } = await linked();
  const status = async (isOffice) => {
    await app.call('PATCH', '/api/settings/account', { token, json: { isOffice } });
    return (await app.call('GET', '/api/e-invoices', { token, client })).status;
  };
  assert.deepEqual([await status(false), await status(true)], [403, 200]);
});

test('settings, keys, payment and history of a client stay out of reach', async () => {
  const { office: token, client: { id: client } } = await linked();
  const paths = ['/api/settings', '/api/api-keys', '/api/billing/usage', '/api/audit', '/api/customer-webhooks', '/api/approvals/rules', '/api/compliance', '/api/clients', '/api/accountants', '/api/auth/me'];
  for (const path of paths) assert.equal((await app.call('GET', path, { token, client })).status, 403, path);
  assert.equal((await app.call('PATCH', '/api/settings/account', { token, client, json: { companyName: 'X' } })).status, 403);
});

test('a company agrees to give access, sees what was done, and takes it back', async () => {
  const office = await newOffice();
  const company = await app.register('Boulangerie Martin');
  const { code } = await list(office);
  const send = (json) => app.call('POST', '/api/accountants', { token: company, json });

  assert.deepEqual((await send({ code: code.toLowerCase() })).body, { name: 'Cabinet Petit' });
  assert.equal((await list(office)).total, 0, 'asking whose code it is gives no access yet');
  assert.equal((await send({ code: 'WRONG' })).status, 404);
  assert.equal((await app.call('POST', '/api/accountants', { token: office, json: { code, agree: true } })).status, 404, 'an office is not its own client');

  await send({ code, agree: true });
  const [client] = (await list(office)).items;
  assert.equal(client.managed, false);
  assert.equal((await app.call('POST', '/api/e-invoices', { token: office, client: client.id })).status, 201);
  assert.equal((await app.call('GET', '/api/e-invoices', { token: company })).body.total, 1);
  const log = (await app.call('GET', '/api/audit', { token: company })).body.items;
  assert.equal(log.find((e) => e.action === 'e_invoice.created').office_name, 'Cabinet Petit');

  const [{ id }] = (await app.call('GET', '/api/accountants', { token: company })).body;
  assert.equal((await app.call('DELETE', `/api/accountants/${id}`, { token: company })).status, 200);
  assert.equal((await app.call('GET', '/api/e-invoices', { token: office, client: client.id })).status, 403);
  assert.equal((await list(office)).total, 0);
  assert.equal((await app.call('GET', '/api/e-invoices', { token: company })).body.total, 1, 'the company keeps its invoices');
});

test('an office records the billing mandate of a client, and gets one to sign', async () => {
  const office = await newOffice('Cabinet Petit & Associés');
  const { added: [id] } = await addClients(office, [DURAND]);
  assert.equal((await list(office)).items[0].mandate, null);

  const recorded = await app.call('PUT', `/api/clients/${id}/mandate`, { token: office, json: { date: '2026-11-03' } });
  assert.deepEqual([recorded.status, recorded.body.mandate], [200, { date: '2026-11-03', by: 'office' }]);
  assert.deepEqual((await list(office)).items[0].mandate, { date: '2026-11-03', by: 'office' });
  for (const date of ['2099-01-01', '1999-12-31', '03/11/2026', '']) {
    assert.equal((await app.call('PUT', `/api/clients/${id}/mandate`, { token: office, json: { date } })).status, 400, `${date} is not the day a mandate was signed`);
  }

  // The mandate to sign is a Word file with both names in it
  const { unzipSync, strFromU8 } = require('fflate');
  const file = await app.call('GET', `/api/clients/${id}/mandate/template`, { token: office, binary: true });
  assert.equal(file.status, 200);
  assert.match(file.headers.get('content-disposition'), /mandat-de-facturation\.docx/);
  const text = strFromU8(unzipSync(file.body)['word/document.xml']);
  for (const part of ['MANDAT DE FACTURATION', 'Le mandant : Atelier Durand SARL, SIREN 732 829 320, 12 rue des Lilas, 69003 Lyon', 'Le mandataire : Cabinet Petit &amp; Associés, SIREN ……', 'Facture établie par Cabinet Petit &amp; Associés au nom et pour le compte de Atelier Durand SARL']) {
    assert.ok(text.includes(part), `${part} is missing`);
  }

  const other = await newOffice('Autre Cabinet');
  assert.equal((await app.call('PUT', `/api/clients/${id}/mandate`, { token: other, json: { date: '2026-11-03' } })).status, 404);
  assert.equal((await app.call('GET', `/api/clients/${id}/mandate/template`, { token: other })).status, 404);
  assert.equal((await app.call('DELETE', `/api/clients/${id}/mandate`, { token: office })).body.mandate, null);
  const log = (await app.call('GET', '/api/audit', { token: office })).body.items.map((e) => e.action);
  assert.ok(log.includes('mandate.recorded') && log.includes('mandate.removed'));
});

test('a company gives the billing mandate in its own account, and takes it back', async () => {
  const { office, company, client } = await linked();
  const [{ id, mandate }] = (await app.call('GET', '/api/accountants', { token: company })).body;
  assert.equal(mandate, null);
  const today = new Date().toISOString().slice(0, 10);

  const given = await app.call('PUT', `/api/accountants/${id}/mandate`, { token: company });
  assert.deepEqual([given.status, given.body[0].mandate], [200, { date: today, by: 'client' }]);
  assert.deepEqual((await list(office)).items[0].mandate, { date: today, by: 'client' }, 'the office sees it');

  // The office holds a signed paper instead: the company sees that, and can still take the mandate back
  await app.call('PUT', `/api/clients/${client.id}/mandate`, { token: office, json: { date: '2026-10-01' } });
  assert.deepEqual((await app.call('GET', '/api/accountants', { token: company })).body[0].mandate, { date: '2026-10-01', by: 'office' });
  assert.ok((await app.call('GET', '/api/audit', { token: company })).body.items.some((e) => e.action === 'mandate.recorded'));
  assert.equal((await app.call('DELETE', `/api/accountants/${id}/mandate`, { token: company })).body[0].mandate, null);
  assert.equal((await list(office)).items[0].mandate, null);

  // No mandate without access, and none is left when the access is taken back
  const stranger = await app.register('Garage Lumière');
  assert.equal((await app.call('PUT', `/api/accountants/${id}/mandate`, { token: stranger })).status, 404);
  assert.equal((await app.call('DELETE', `/api/accountants/${id}/mandate`, { token: stranger })).status, 404);
  await app.call('PUT', `/api/accountants/${id}/mandate`, { token: company });
  await app.call('DELETE', `/api/accountants/${id}`, { token: company });
  const { code } = await list(office);
  await app.call('POST', '/api/accountants', { token: company, json: { code, agree: true } });
  assert.equal((await app.call('GET', '/api/accountants', { token: company })).body[0].mandate, null);
});

test('company details can be completed, and are used on the next invoice', async () => {
  const { office: token, company, client } = await linked();
  assert.equal(client.state, 'setup');
  const res = await app.call('PUT', `/api/clients/${client.id}`, { token, json: { seller: { ...DURAND, name: 'Martin SARL' }, iban: 'FR76 3000 6000 0112 3456 7890 189' } });
  assert.equal(res.body.state, 'ok');
  assert.equal(res.body.name, 'Boulangerie Martin', 'the company chose the name of its own account');
  const { data } = (await app.call('POST', '/api/e-invoices', { token: company })).body;
  assert.deepEqual([data.seller.name, data.iban], ['Martin SARL', 'FR7630006000011234567890189']);
  assert.ok(data.latePenalty);
});

test('removing a client never deletes invoices', async () => {
  const token = await newOffice();
  const { added: [empty, used] } = await addClients(token, [{ name: 'Empty' }, { name: 'Used' }]);
  await app.call('POST', '/api/e-invoices', { token, client: used });
  assert.equal((await app.call('DELETE', `/api/clients/${empty}`, { token })).status, 200);
  const refused = await app.call('DELETE', `/api/clients/${used}`, { token });
  assert.deepEqual([refused.status, refused.body.code], [409, 'has_invoices']);
  assert.deepEqual((await list(token)).items.map((c) => c.id), [used]);

  const { office, company, client } = await linked();
  await app.call('POST', '/api/e-invoices', { token: company });
  assert.equal((await app.call('DELETE', `/api/clients/${client.id}`, { token: office })).status, 200);
  assert.equal((await app.call('GET', '/api/e-invoices', { token: company })).body.total, 1);
});

test('asks when a file seems to belong to another client', async () => {
  const token = await newOffice();
  const { added: [right, wrong] } = await addClients(token, [{ name: 'Atelier Durand', siren: '732829320' }, { name: 'Martin', siren: '552100554' }]);
  const upload = async (client) => (await app.call('POST', '/api/e-invoices', { token, client, file: { name: 'a.pdf', data: await invoicePdf() } })).body;
  const about = ({ questions }) => questions.filter((q) => q.reason === 'differs');

  const good = await upload(right);
  assert.deepEqual(about(good), []);
  assert.deepEqual([good.data.seller.name, good.data.seller.city], ['Atelier Durand', 'Lyon'], 'the file fills what was missing');

  const bad = await upload(wrong);
  assert.deepEqual(about(bad), [{ field: 'seller.siren', reason: 'differs', stated: '732829320' }]);
  assert.equal(bad.data.seller.city, null, 'nothing of another company is filled in');
  const saved = await app.call('PUT', `/api/e-invoices/${bad.id}`, { token, client: wrong, json: { ...bad.data, sellerConfirmed: true } });
  assert.deepEqual(about(saved.body), []);
});

test('an API key keeps its limits when it works for a client', async () => {
  const token = await newOffice();
  const { added: [client] } = await addClients(token, [DURAND]);
  const { key } = (await app.call('POST', '/api/api-keys', { token, json: { name: 'k', permissions: ['read'] } })).body;
  assert.equal((await app.call('GET', '/api/clients', { key })).status, 200);
  assert.equal((await app.call('POST', '/api/clients', { key, json: { clients: [DURAND] } })).status, 403);
  assert.equal((await app.call('GET', '/api/e-invoices', { key, client })).status, 200, 'a read key may read for a client');
  assert.equal((await app.call('POST', '/api/e-invoices', { key, client })).status, 403);
});
