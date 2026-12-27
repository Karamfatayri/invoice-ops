const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startApp } = require('./helpers');
const { docx } = require('./office-files');
const { addressesOf, DirectoryUnavailable } = require('../src/services/platform/directory');
const { invoiceSchema, questions, isAddressOf } = require('../src/services/einvoice/invoice');
const { toXml } = require('../src/services/einvoice/xml');
const { checkXml } = require('../src/services/einvoice/check');
const { readPdf } = require('../src/services/reader/pdf');
const { name: APP } = require('../package.json');

// Company numbers that pass the check of a SIREN. The companies are made up.
const passes = (digits) => [...digits].reverse().reduce((sum, d, i) => sum + (i % 2 ? (d * 2 > 9 ? d * 2 - 9 : d * 2) : Number(d)), 0) % 10 === 0;
const sirenNumber = (n) => [...Array(10).keys()].map((last) => `${90000000 + n}${last}`).find(passes);
const SIRENS = Array.from({ length: 12 }, (_, i) => sirenNumber(i + 1));

// The directory in the shape that SUPER PDP gave it in December 2026
const company = (number, name = 'ENTREPRISE UNE') => ({ number, formal_name: name, address: '1 RUE DU TEST', postcode: '75001', city: 'PARIS', country: 'FR' });
const entry = (number, address, more = {}) => ({ company: company(number), identifier: `0225:${address}`, is_active: true, ...more });

let app;
let token;
let directory;

test.before(async () => {
  // A directory of our own, which notes what it is asked
  directory = { calls: [], entries: () => [], companies: () => [] };
  directory.server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://directory');
    const list = url.pathname.split('/').pop();
    directory.calls.push(`${url.pathname}?${url.searchParams}`);
    directory.agent = req.headers['user-agent'];
    const answer = directory[list] ? directory[list](url.searchParams.get('number')) : 404;
    if (typeof answer === 'number') return res.writeHead(answer, { 'Content-Type': 'application/json' }).end('{"message":"refused"}');
    if (typeof answer === 'string') return res.writeHead(200, { 'Content-Type': 'text/html' }).end(answer);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(answer));
  });
  await new Promise((resolve) => { directory.server.listen(0, '127.0.0.1', resolve); });
  process.env.E_DIRECTORY_URL = `http://127.0.0.1:${directory.server.address().port}`;
  app = await startApp();
  token = await app.register();
});
test.after(async () => {
  await app.stop();
  await new Promise((resolve) => { directory.server.close(resolve); });
});

/** What the directory holds: the addresses of each company, and the companies that have none. */
function holds(addresses, withoutAddress = []) {
  directory.entries = (number) => ({ data: addresses[number] || [] });
  directory.companies = (number) => ({ data: [...Object.keys(addresses), ...withoutAddress].includes(number) ? [company(number)] : [], has_more: false });
  directory.calls = [];
}
const check = (siren, who = token) => app.call('GET', `/api/e-invoices/directory?${new URLSearchParams({ siren })}`, { token: who });

test('says at which addresses a customer receives its e-invoices', async () => {
  const [siren, other] = SIRENS;
  holds({
    [siren]: [
      entry(siren, `${siren}_ACHATS`), entry(siren, `${siren}_${siren}00012`), entry(siren, siren), entry(siren, `${siren}_ANCIEN`, { is_active: false }),
      entry(siren, `${siren}_ACHATS`), // twice
      { ...entry(siren, `${siren}_PEPPOL`), identifier: `0208:${siren}` }, // an address of another country's directory
      entry(siren, `${other}_ACHATS`), entry(siren, `${siren}0`), entry(siren, `${siren}_SERVICE ACHATS`), // not addresses of this company
      entry(other, `${other}`), // another company
    ],
  });
  const res = await check(`${siren.slice(0, 3)} ${siren.slice(3, 6)} ${siren.slice(6)}`);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  // The SIREN alone comes first, then the address of one site, then the others
  assert.deepEqual(res.body, { listed: true, name: 'ENTREPRISE UNE', addresses: [siren, `${siren}_${siren}00012`, `${siren}_ACHATS`], more: 0 });
  // Only the SIREN is sent, and the directory is told which program asks
  assert.deepEqual(directory.calls, [`/v1.beta/french_directory/entries?number=${siren}`]);
  assert.match(directory.agent, new RegExp(`^${APP}/\\d`));
});

test('tells a company that has not chosen its platform from one that the directory does not know', async () => {
  const [, , waiting, unknown] = SIRENS;
  holds({}, [waiting]);
  assert.deepEqual((await check(waiting)).body, { listed: true, name: 'ENTREPRISE UNE', addresses: [], more: 0 });
  assert.deepEqual(directory.calls, [`/v1.beta/french_directory/entries?number=${waiting}`, `/v1.beta/french_directory/companies?number=${waiting}`]);
  assert.deepEqual((await check(unknown)).body, { listed: false, name: null, addresses: [], more: 0 });

  // A company whose only address is no longer in use cannot receive either
  const closedAddress = SIRENS[4];
  holds({ [closedAddress]: [entry(closedAddress, closedAddress, { is_active: false })] });
  assert.deepEqual((await check(closedAddress)).body, { listed: true, name: 'ENTREPRISE UNE', addresses: [], more: 0 });
  assert.equal(directory.calls.length, 1);
});

test('keeps an answer for a while, and for less long when there is no address yet', async (t) => {
  const [ready, waiting] = ['900000101', '900000102'];
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  holds({ [ready]: [entry(ready, ready)] }, [waiting]);
  await addressesOf(ready);
  await addressesOf(waiting);
  assert.equal(directory.calls.length, 3);

  t.mock.timers.tick(30 * 1000);
  await addressesOf(ready);
  await addressesOf(waiting);
  assert.equal(directory.calls.length, 3, 'nothing is asked twice in half a minute');

  // The customer may be choosing its platform while the user waits
  t.mock.timers.tick(2 * 60 * 1000);
  holds({ [ready]: [entry(ready, `${ready}_NOUVEAU`)], [waiting]: [entry(waiting, waiting)] });
  assert.deepEqual((await addressesOf(waiting)).addresses, [waiting]);
  assert.deepEqual((await addressesOf(ready)).addresses, [ready], 'an address is kept longer');
  assert.equal(directory.calls.length, 1);

  t.mock.timers.tick(15 * 60 * 1000);
  assert.deepEqual((await addressesOf(ready)).addresses, [`${ready}_NOUVEAU`]);
});

test('shows the start of a very long list of addresses', async () => {
  const siren = '900000103';
  holds({ [siren]: [...Array.from({ length: 249 }, (_, i) => entry(siren, `${siren}_SITE${i}`)), entry(siren, siren)] });
  const { addresses, more } = await addressesOf(siren);
  assert.deepEqual([addresses.length, addresses[0], addresses[1], more], [200, siren, `${siren}_SITE0`, 50]);
});

test('says so when the directory cannot be asked', async () => {
  const sirens = SIRENS.slice(5, 9);
  const answers = [500, 429, '<html>maintenance</html>', { rows: [] }];
  for (const [i, answer] of answers.entries()) {
    directory.entries = () => answer;
    const res = await check(sirens[i]);
    assert.equal(res.status, 503, JSON.stringify(answer));
    assert.equal(res.body.code, 'directory_unavailable');
  }
  // Nothing is kept from a failure
  holds({ [sirens[0]]: [entry(sirens[0], sirens[0])] });
  assert.deepEqual((await check(sirens[0])).body.addresses, [sirens[0]]);

  process.env.E_DIRECTORY_URL = 'http://127.0.0.1:9'; // nothing listens there
  await assert.rejects(addressesOf('900000104'), DirectoryUnavailable);
  process.env.E_DIRECTORY_URL = `http://127.0.0.1:${directory.server.address().port}`;
});

test('needs an account and a SIREN, and is not asked without end', async () => {
  const siren = SIRENS[9];
  holds({ [siren]: [entry(siren, siren)] });
  assert.equal((await app.call('GET', `/api/e-invoices/directory?siren=${siren}`)).status, 401);
  const other = await app.register('Other Company');
  for (const wrong of ['', 'abc', '123', `${siren.slice(0, 8)}${(Number(siren[8]) + 1) % 10}`, `${siren}0`]) {
    assert.equal((await check(wrong, other)).status, 400, `"${wrong}"`);
  }
  assert.deepEqual(directory.calls, []);

  // 5 wrong ones were asked above: the 16th right one is the 21st in this minute
  for (let i = 0; i < 15; i++) assert.equal((await check(siren, other)).status, 200);
  assert.equal((await check(siren, other)).status, 429);
  assert.equal(directory.calls.length, 1, 'and the directory itself was asked once');
});

// === THE ADDRESS IN THE INVOICE ===
const COMPLETE = {
  number: 'FA-2026-031', issueDate: '2026-12-05', dueDate: '2027-01-04', currency: 'EUR', operation: 'services',
  latePenalty: 'Pénalités : taux de la BCE majoré de 10 points.', earlyPayment: 'Pas d’escompte.',
  seller: { name: 'Atelier Durand SARL', siren: '732829320', vatId: 'FR44732829320', street: '12 rue des Lilas', postcode: '69003', city: 'Lyon' },
  buyer: { name: 'Boulangerie Martin', siren: '552100554', street: '3 place du Marché', postcode: '75011', city: 'Paris' },
  lines: [{ description: 'Pose de parquet', quantity: 2, unitPrice: 100, vatRate: 20 }],
};
const SITE = '552100554_55210055400013';
const addressIn = (xml) => xml.match(/<ram:BuyerTradeParty>.*?<ram:URIID schemeID="0225">([^<]*)</s)?.[1];

test('writes the address of the customer in the invoice, which passes the official rules', () => {
  assert.equal(addressIn(toXml(invoiceSchema.parse(COMPLETE))), '552100554', 'the SIREN, when the invoice names no other address');
  const data = invoiceSchema.parse({ ...COMPLETE, buyer: { ...COMPLETE.buyer, electronicAddress: SITE } });
  assert.deepEqual(questions(data), []);
  const xml = toXml(data);
  assert.equal(addressIn(xml), SITE);
  assert.match(xml, /<ram:SellerTradeParty>.*?<ram:URIID schemeID="0225">732829320</s, 'the seller keeps its SIREN');
  assert.deepEqual(checkXml(xml, data.buyer), []);

  // Never the address of another company, or one that the rules would refuse
  for (const wrong of ['732829320_ACHATS', '5521005540', '552100554 ACHATS', '552100554_é']) {
    assert.equal(isAddressOf('552100554', wrong), false, wrong);
    assert.equal(addressIn(toXml(invoiceSchema.parse({ ...COMPLETE, buyer: { ...COMPLETE.buyer, electronicAddress: wrong } }))), '552100554', wrong);
  }
  assert.equal(isAddressOf('552100554', `552100554_${'A'.repeat(115)}`), true, '125 characters');
  assert.equal(isAddressOf('552100554', `552100554_${'A'.repeat(116)}`), false, '126 characters');
});

test('keeps the address with the customer, and drops it when the customer changes', async () => {
  const account = await app.register('Atelier Durand SARL');
  const save = (id, data) => app.call('PUT', `/api/e-invoices/${id}`, { token: account, json: data });
  const { body: blank } = await app.call('POST', '/api/e-invoices', { token: account });
  const withAddress = { ...blank.data, ...COMPLETE, buyer: { ...blank.data.buyer, ...COMPLETE.buyer, electronicAddress: SITE } };

  let res = await save(blank.id, withAddress);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.buyer.electronicAddress, SITE);
  assert.deepEqual(res.body.questions, []);

  // The file that is made holds it
  res = await app.call('POST', `/api/e-invoices/${blank.id}/issue`, { token: account });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const file = await app.call('GET', `/api/e-invoices/${blank.id}/pdf`, { token: account, binary: true });
  assert.equal(addressIn((await readPdf(file.body)).xml), SITE);

  // The next invoice for this customer has it without asking
  const next = await app.call('POST', '/api/e-invoices', {
    token: account,
    file: { name: 'facture.docx', data: docx(['Atelier Durand SARL', 'Client : Boulangerie Martin', 'Facture n° FA-2026-032', 'Date de facture : 06/12/2026']) },
  });
  assert.equal(next.status, 201, JSON.stringify(next.body));
  assert.deepEqual([next.body.data.buyer.siren, next.body.data.buyer.electronicAddress], ['552100554', SITE]);

  // Another SIREN, or a private person, is another customer
  res = await save(blank.id, { ...withAddress, buyer: { ...withAddress.buyer, siren: '853322915' } });
  assert.equal(res.body.data.buyer.electronicAddress, null);
  res = await save(blank.id, { ...withAddress, buyer: { ...withAddress.buyer, person: true } });
  assert.deepEqual([res.body.data.buyer.siren, res.body.data.buyer.electronicAddress], [null, null]);
});
