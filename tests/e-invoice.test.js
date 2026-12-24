const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { PDFDocument, StandardFonts } = require('pdf-lib');
const { startApp, invoicePng, CII } = require('./helpers');
const { docx, xlsx } = require('./office-files');
const { invoiceSchema, questions, totals } = require('../src/services/einvoice/invoice');
const { toXml } = require('../src/services/einvoice/xml');
const { checkXml } = require('../src/services/einvoice/check');
const { toPdf } = require('../src/services/einvoice/pdf');
const { parseXml } = require('../src/services/reader/xml');

let app;
before(async () => { app = await startApp(); });
after(() => app.stop());

const COMPLETE = {
  number: 'FA-2026-014', issueDate: '2026-12-05', dueDate: '2027-01-04', currency: 'EUR', operation: 'services',
  latePenalty: 'Pénalités : taux de la BCE majoré de 10 points.', earlyPayment: 'Pas d’escompte.',
  seller: { name: 'Atelier <Durand> & Fils', siren: '732 829 320', vatId: 'FR 44 732829320', street: '12 rue des Lilas', postcode: '69003', city: 'Lyon' },
  buyer: { name: 'Boulangerie Martin', siren: '552100554', street: '3 place du Marché', postcode: '75011', city: 'Paris' },
  lines: [{ description: 'Pose de parquet', quantity: 12.5, unit: 'MTK', unitPrice: 48.333333, vatRate: 10 }, { description: 'Remise', quantity: -1, unitPrice: 20, vatRate: 10 }, { description: 'Vis', quantity: 3, unitPrice: 0.335, vatRate: 20 }],
};
const invoice = (changes = {}) => invoiceSchema.parse({ ...COMPLETE, ...changes });
const asked = (changes) => questions(invoice(changes)).map((q) => `${q.field} ${q.reason}`);

// The invoice that the Word, Excel and PDF files below hold
const EXPECTED_LINES = [
  { description: 'Pose de parquet en chêne', quantity: 12.5, unit: 'MTK', unitPrice: 48, vatRate: 10 },
  { description: 'Déplacement', quantity: 2, unit: 'C62', unitPrice: 35.5, vatRate: 20 },
];
const WORDING = ['Pénalités de retard : trois fois le taux d’intérêt légal', 'Pas d’escompte pour paiement anticipé'];

async function upload(token, name, data) {
  const res = await app.call('POST', '/api/e-invoices', { token, file: { name, data } });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body;
}

function assertRead({ data }) {
  assert.deepEqual(data.lines, EXPECTED_LINES);
  assert.equal(data.number, 'FA-2026-021');
  assert.equal(data.issueDate, '2026-12-05');
  assert.equal(data.dueDate, '2027-01-04');
  assert.equal(data.statedTotal, 745.2);
  assert.equal(data.seller.siren, '732829320');
  assert.equal(data.seller.vatId, 'FR44732829320');
  assert.deepEqual([data.seller.street, data.seller.postcode, data.seller.city], ['12 rue des Lilas', '69003', 'Lyon']);
  assert.deepEqual(data.buyer, { name: 'Boulangerie Martin', siren: '552100554', vatId: null, street: '3 place du Marché', postcode: '75011', city: 'Paris' });
  assert.equal(data.latePenalty, WORDING[0]);
}

const WORD = docx([
  [['Atelier Durand SARL\n12 rue des Lilas\n69003 Lyon\nSIREN 732 829 320\nTVA FR44732829320', 'Client :\nBoulangerie Martin\n3 place du Marché\n75011 Paris\nSIREN 552 100 554']],
  'Facture n° FA-2026-021', 'Date de facture : 05/12/2026\tÉchéance : 04/01/2027',
  [['Désignation', 'Qté', 'Unité', 'P.U. HT', 'TVA', 'Total HT'],
    ['Pose de parquet\nen chêne', '12,5', 'm²', '48,00 €', '10 %', '600,00 €'],
    ['Déplacement', '2', '', '35,50 €', '20 %', '71,00 €']],
  'Total HT\t671,00 €', 'Total TVA\t74,20 €', 'Total TTC\t745,20 €', ...WORDING,
]);

test('reads the lines and addresses of a Word file', async () => {
  const created = await upload(await app.register(), 'facture.docx', WORD);
  assert.equal(created.readFrom, 'word');
  assertRead(created);
  assert.deepEqual(created.questions, [{ field: 'operation', reason: 'missing' }]);
});

test('reads the lines and addresses of an Excel file', async () => {
  const created = await upload(await app.register(), 'facture.xlsx', xlsx([
    ['Atelier Durand SARL', null, null, 'Client : Boulangerie Martin'],
    ['12 rue des Lilas', null, null, '3 place du Marché'],
    ['69003 Lyon', null, null, '75011 Paris'],
    ['SIREN 732 829 320', null, null, 'SIREN 552 100 554'],
    ['TVA FR44732829320'],
    ['Facture n°', 'FA-2026-021'], ['Date de facture', { v: 46361, s: 3 }], ['Échéance', { v: 46391, s: 3 }], [],
    ['Désignation', 'Quantité', 'Unité', 'Prix unitaire HT', 'TVA', 'Montant HT'],
    ['Pose de parquet en chêne', 12.5, 'm²', { v: 48, s: 1 }, { v: 0.1, s: 2 }, { v: 600, s: 1 }],
    ['Déplacement', 2, null, { v: 35.5, s: 1 }, { v: 0.2, s: 2 }, { v: 71, s: 1 }], [],
    [null, null, null, null, 'Total HT', 671], [null, null, null, null, 'Total TVA', 74.2], [null, null, null, null, 'Total TTC', 745.2],
    ...WORDING.map((w) => [w]),
  ]));
  assert.equal(created.readFrom, 'excel');
  assertRead(created);
});

test('reads the lines and addresses of a PDF', async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([595, 842]);
  const write = (y, ...cells) => cells.forEach(([x, text]) => page.drawText(text, { x, y, size: 10, font }));
  const right = (x, text) => [x - font.widthOfTextAtSize(text, 10), text];
  // Without a "Client" label: the customer is on the right, as in a letter
  write(790, [50, 'Atelier Durand SARL']); write(776, [50, '12 rue des Lilas']); write(762, [50, '69003 Lyon']);
  write(748, [50, 'SIREN 732 829 320']); write(734, [50, 'TVA FR44732829320']);
  write(700, [330, 'Boulangerie Martin']); write(686, [330, '3 place du Marché']); write(672, [330, '75011 Paris']); write(658, [330, 'SIREN 552 100 554']);
  write(620, [50, 'Facture n° FA-2026-021']); write(606, [50, 'Date de facture : 05/12/2026']); write(592, [50, 'Échéance : 04/01/2027']);
  write(560, [50, 'Désignation'], right(330, 'Qté'), [350, 'Unité'], right(440, 'P.U. HT'), right(480, 'TVA'), right(545, 'Total HT'));
  write(544, [50, 'Pose de parquet'], right(330, '12,5'), [350, 'm²'], right(440, '48,00'), right(480, '10 %'), right(545, '600,00'));
  write(532, [50, 'en chêne']);
  write(516, [50, 'Déplacement'], right(330, '2'), right(440, '35,50'), right(480, '20 %'), right(545, '71,00'));
  write(490, right(480, 'Total HT'), right(545, '671,00 €')); write(476, right(480, 'Total TVA'), right(545, '74,20 €')); write(462, right(480, 'Total TTC'), right(545, '745,20 €'));
  write(430, [50, WORDING[0]]); write(416, [50, WORDING[1]]);
  assertRead(await upload(await app.register(), 'facture.pdf', Buffer.from(await pdf.save())));
});

test('asks for the lines when they cannot be read, instead of guessing', async () => {
  const { data, questions: open } = await upload(await app.register(), 'photo.png', invoicePng());
  assert.equal(data.lines.length, 1);
  assert.equal(data.lines[0].unitPrice, 99.17);
  const fields = open.map((q) => q.field);
  for (const field of ['lines.0.description', 'operation', 'buyer.siren', 'buyer.street']) assert.ok(fields.includes(field), field);
});

test('from a Word file to a legal file, and the next one is quicker', async () => {
  const token = await app.register();
  const { id, data } = await upload(token, 'facture.docx', WORD);
  let res = await app.call('POST', `/api/e-invoices/${id}/issue`, { token });
  assert.equal(res.status, 422);
  assert.deepEqual(res.body.questions, [{ field: 'operation', reason: 'missing' }]);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}/pdf`, { token })).status, 409);

  res = await app.call('PUT', `/api/e-invoices/${id}`, { token, json: { ...data, operation: 'mixed', statedTotal: 1 } });
  assert.deepEqual(res.body.questions, []);
  assert.equal(res.body.data.statedTotal, 745.2, 'the total on the file stays what it was');
  res = await app.call('POST', `/api/e-invoices/${id}/issue`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.status, 'ready');
  res = await app.call('GET', `/api/e-invoices/${id}/pdf`, { token });
  assert.equal(res.status, 200);
  assert.ok(res.body.startsWith('%PDF-'));

  // The same number cannot be used twice, and the seller is remembered
  const second = await upload(token, 'facture.docx', WORD);
  assert.deepEqual(second.questions.map((q) => `${q.field} ${q.reason}`), ['operation missing', 'number used']);
  assert.equal(second.data.seller.name, 'Atelier Durand SARL');
  const blank = await app.call('POST', '/api/e-invoices', { token });
  assert.equal(blank.body.data.seller.siren, '732829320');

  // A change removes the file, because it no longer fits
  res = await app.call('PUT', `/api/e-invoices/${id}`, { token, json: { ...data, operation: 'goods' } });
  assert.equal(res.body.status, 'draft');
  assert.equal((await app.call('GET', `/api/e-invoices/${id}/pdf`, { token })).status, 409);
});

test('an account cannot reach the e-invoices of another', async () => {
  const owner = await app.register();
  const { id, data } = await upload(owner, 'facture.docx', WORD);
  const token = await app.register('Other Company');
  const calls = [['GET', ''], ['PUT', '', data], ['POST', '/issue'], ['GET', '/pdf'], ['GET', '/original'], ['DELETE', '']];
  for (const [method, path, json] of calls) {
    assert.equal((await app.call(method, `/api/e-invoices/${id}${path}`, { token, json })).status, 404, `${method} ${path}`);
  }
  assert.equal((await app.call('GET', '/api/e-invoices', { token })).body.total, 0);
  assert.equal((await app.call('GET', `/api/e-invoices/${id}`)).status, 401);
});

test('refuses e-invoice data and files that only look like Office files', async () => {
  const token = await app.register();
  const send = (name, data) => app.call('POST', '/api/e-invoices', { token, file: { name, data } });
  assert.equal((await send('a.xml', CII)).status, 400);
  assert.equal((await send('a.docx', Buffer.from('PK\x03\x04 word/document.xml broken'))).status, 422);
  assert.equal((await send('a.doc', Buffer.from('old'))).status, 400);
});

test('asks about what is wrong', () => {
  assert.deepEqual(asked(), []);
  assert.deepEqual(asked({ number: 'FA 14' }), ['number invalid']);
  assert.deepEqual(asked({ dueDate: '2026-12-01' }), ['dueDate before']);
  assert.deepEqual(asked({ dueDate: '2026-12-01', paid: true }), []);
  assert.deepEqual(asked({ currency: 'USD' }), ['currency unsupported']);
  assert.deepEqual(asked({ type: 'credit' }), ['originalNumber missing', 'originalDate missing']);
  assert.deepEqual(asked({ buyer: { ...COMPLETE.buyer, siren: '552100555' } }), ['buyer.siren invalid']);
  assert.deepEqual(asked({ iban: 'FR7630006000011234567890188' }), ['iban invalid']);
  assert.deepEqual(asked({ lines: [] }), ['lines missing']);
  assert.deepEqual(asked({ lines: [{ description: 'A', quantity: 1, unitPrice: 5, vatRate: 0 }] }), ['exemption missing']);
  assert.deepEqual(asked({ exemption: 'reverse', lines: [{ description: 'A', quantity: 1, unitPrice: 5, vatRate: 0 }] }), ['buyer.vatId missing']);
  assert.deepEqual(asked({ statedTotal: 700 }), ['total mismatch']);
  assert.deepEqual(asked({ statedTotal: 700, acceptedTotal: 643.8 }), []);
  const [vat] = questions(invoice({ seller: { ...COMPLETE.seller, vatId: null } }));
  assert.deepEqual(vat, { field: 'seller.vatId', reason: 'missing', suggestion: 'FR44732829320' });
});

test('counts in whole cents', () => {
  // 3 × 0.335 is 1.005, which rounds up to 1.01 and which floating point gets wrong
  assert.deepEqual(totals(invoice()), {
    vat: [{ rate: 20, base: 101, amount: 20 }, { rate: 10, base: 58417, amount: 5842 }], net: 58518, vatTotal: 5862, gross: 64380,
  });
});

const KINDS = {
  'a plain invoice': { iban: 'FR7630006000011234567890189', onDebits: true, deliveryDate: '2026-12-01', delivery: { street: '5 quai Nord', postcode: '69009', city: 'Lyon' } },
  'an invoice already paid': { paid: true, dueDate: '2026-12-01' },
  'a credit note': { type: 'credit', originalNumber: 'FA-1', originalDate: '2026-11-01' },
  'a small business without VAT': { exemption: 'franchise', seller: { ...COMPLETE.seller, vatId: null }, lines: [{ description: 'Cours', quantity: 2, unit: 'HUR', unitPrice: 45, vatRate: 0 }] },
  'VAT paid by the customer': { exemption: 'reverse', buyer: { ...COMPLETE.buyer, vatId: 'FR11552100554' }, lines: [{ description: 'Gros œuvre', quantity: 1, unitPrice: 900, vatRate: 0 }] },
  'another exemption beside VAT': { exemption: 'other', exemptionText: 'Exonération, art. 261-4-4° du CGI', lines: [{ description: 'Formation', quantity: 1, unitPrice: 900, vatRate: 0 }, { description: 'Livre', quantity: 1, unitPrice: 9, vatRate: 5.5 }] },
};
for (const [name, changes] of Object.entries(KINDS)) {
  test(`${name} passes the official rules`, () => {
    assert.deepEqual(asked(changes), []);
    assert.deepEqual(checkXml(toXml(invoice(changes))), []);
  });
}

test('the official rules do refuse a wrong invoice', () => {
  const xml = toXml(invoice());
  const rules = (text) => checkXml(text).map((p) => p.rule).join(' ');
  assert.match(rules(xml.replace(/<ram:GrandTotalAmount>[^<]*/, '<ram:GrandTotalAmount>1.00')), /BR-CO-15/);
  assert.match(rules(xml.replace('<ram:SubjectCode>PMT', '<ram:SubjectCode>AAI')), /BR-FR-05/);
});

test('the PDF shows the invoice and holds the same details as data', async () => {
  const data = invoice({ lines: [...COMPLETE.lines, ...Array.from({ length: 60 }, (_, i) => ({ description: `Article ${i} 漢字`, quantity: 1, unitPrice: 1, vatRate: 20 }))] });
  const { readPdf } = require('../src/services/reader/pdf');
  const pdf = await readPdf(await toPdf(data, toXml(data)));
  for (const text of ['Atelier <Durand> & Fils', 'SIREN 552 100 554', 'Pose de parquet', '12,5 m²', 'Article 59 ??', 'Total TTC  715,80 €', 'frais de recouvrement']) {
    assert.ok(pdf.text.includes(text), `${text} is missing from:\n${pdf.text}`);
  }
  const { fields } = parseXml(pdf.xml);
  assert.equal(fields.vendorName, 'Atelier <Durand> & Fils');
  assert.equal(fields.amount, 715.8);
});

test('every letter on the page is drawn', async () => {
  // Reading the text is not enough: a font can name a letter and leave its shape out
  const data = invoice();
  const { readPdf } = require('../src/services/reader/pdf');
  const [png] = await (await readPdf(await toPdf(data, toXml(data)))).renderPages();
  const { recognize } = require('../src/services/reader/ocr');
  const seen = await recognize([png]);
  for (const text of ['Facture', 'Boulangerie Martin', '12 rue des Lilas', 'FA-2026-014', '643,80']) assert.ok(seen.includes(text), `${text} is not visible in:\n${seen}`);
});
