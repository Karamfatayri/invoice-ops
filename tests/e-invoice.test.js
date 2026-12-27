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
const { compare } = require('../src/services/einvoice/page');
const { isSafeOfficeFile, fitToWidth, excelForLayout, wordForLayout, showsTheInvoice } = require('../src/services/reader/page');
const { execFileSync } = require('child_process');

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
  assert.deepEqual(data.stated, { net: 671, vat: 74.2, gross: 745.2, due: null });
  assert.equal(data.seller.siren, '732829320');
  assert.equal(data.seller.vatId, 'FR44732829320');
  assert.deepEqual([data.seller.street, data.seller.postcode, data.seller.city], ['12 rue des Lilas', '69003', 'Lyon']);
  assert.deepEqual(data.buyer, { name: 'Boulangerie Martin', siren: '552100554', vatId: null, street: '3 place du Marché', postcode: '75011', city: 'Paris', electronicAddress: null, person: false });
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

const SHEET = [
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
];

test('reads the lines and addresses of an Excel file', async () => {
  const created = await upload(await app.register(), 'facture.xlsx', xlsx(SHEET));
  assert.equal(created.readFrom, 'excel');
  assertRead(created);
  // The euro sign of a cell's format counts: nobody types it
  assert.deepEqual([created.data.currency, created.questions], ['EUR', [{ field: 'operation', reason: 'missing' }]]);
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

  res = await app.call('PUT', `/api/e-invoices/${id}`, { token, json: { ...data, operation: 'mixed', stated: { net: 1, vat: 1, gross: 2, due: 2 } } });
  assert.deepEqual(res.body.questions, []);
  assert.equal(res.body.data.stated.gross, 745.2, 'the totals on the file stay what they were');
  res = await app.call('POST', `/api/e-invoices/${id}/issue`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.status, 'ready');
  res = await app.call('GET', `/api/e-invoices/${id}/pdf`, { token });
  assert.equal(res.status, 200);
  assert.ok(res.body.startsWith('%PDF-'));

  // The same number cannot be used twice, and the seller is remembered
  const second = await upload(token, 'facture.docx', WORD);
  assert.deepEqual(second.questions.map((q) => `${q.field} ${q.reason}`), ['number used'], 'what the company sells is not asked twice');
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
  const printed = { net: 585.18, vat: 58.62, gross: 643.8, due: 643.8 };
  assert.deepEqual(asked({ stated: printed }), []);
  assert.deepEqual(asked({ stated: { ...printed, gross: 700, due: null } }), ['total mismatch']);
  assert.deepEqual(asked({ stated: { ...printed, gross: 700 }, accepted: printed }), []);
  assert.deepEqual(asked({ stated: { ...printed, gross: 700 }, accepted: { ...printed, gross: 600 } }), ['total mismatch'], 'accepting holds for these amounts only');
  // Every total on the page counts, not only the last one
  const [vatOnly] = questions(invoice({ stated: { ...printed, vat: 60 } }));
  assert.deepEqual(vatOnly.differences, [{ key: 'vat', stated: 60, calculated: 58.62 }]);
  assert.deepEqual(asked({ stated: { ...printed, due: 143.8 } }), ['total mismatch'], 'a deposit on the page that is not in the invoice');
  assert.deepEqual(asked({ stated: { ...printed, due: 143.8 }, deposit: { amount: 500 } }), []);
  assert.deepEqual(asked({ deposit: { amount: 700 } }), ['deposit.amount above']);
  assert.deepEqual(asked({ deposit: {} }), ['deposit.amount missing']);
  assert.deepEqual(asked({ buyer: { ...COMPLETE.buyer, siren: null } }), ['buyer.siren missing']);
  assert.deepEqual(asked({ buyer: { ...COMPLETE.buyer, siren: null, person: true } }), []);
  const [vat] = questions(invoice({ seller: { ...COMPLETE.seller, vatId: null } }));
  assert.deepEqual(vat, { field: 'seller.vatId', reason: 'missing', suggestion: 'FR44732829320' });
});

test('counts in whole cents', () => {
  // 3 × 0.335 is 1.005, which rounds up to 1.01 and which floating point gets wrong
  assert.deepEqual(totals(invoice()), {
    vat: [{ rate: 20, base: 101, amount: 20 }, { rate: 10, base: 58417, amount: 5842 }], net: 58518, vatTotal: 5862, gross: 64380, prepaid: 0, due: 64380,
  });
  assert.deepEqual([totals(invoice({ deposit: { amount: 143.8 } })).due, totals(invoice({ paid: true, deposit: { amount: 143.8 } })).due], [50000, 0]);
});

const KINDS = {
  'a plain invoice': { iban: 'FR7630006000011234567890189', onDebits: true, deliveryDate: '2026-12-01', delivery: { street: '5 quai Nord', postcode: '69009', city: 'Lyon' } },
  'an invoice already paid': { paid: true, dueDate: '2026-12-01' },
  'the final invoice after a deposit': { deposit: { amount: 200, number: 'AC-2026-003', date: '2026-11-20' } },
  'a deposit invoice': { type: 'deposit' },
  'a sale to a private person': { buyer: { name: 'Mme Sophie Bernard', person: true, street: '27 rue des Lilas', postcode: '44100', city: 'Nantes' } },
  'a credit note': { type: 'credit', originalNumber: 'FA-1', originalDate: '2026-11-01' },
  'a small business without VAT': { exemption: 'franchise', seller: { ...COMPLETE.seller, vatId: null }, lines: [{ description: 'Cours', quantity: 2, unit: 'HUR', unitPrice: 45, vatRate: 0 }] },
  'VAT paid by the customer': { exemption: 'reverse', buyer: { ...COMPLETE.buyer, vatId: 'FR11552100554' }, lines: [{ description: 'Gros œuvre', quantity: 1, unitPrice: 900, vatRate: 0 }] },
  'another exemption beside VAT': { exemption: 'other', exemptionText: 'Exonération, art. 261-4-4° du CGI', lines: [{ description: 'Formation', quantity: 1, unitPrice: 900, vatRate: 0 }, { description: 'Livre', quantity: 1, unitPrice: 9, vatRate: 5.5 }] },
};
for (const [name, changes] of Object.entries(KINDS)) {
  test(`${name} passes the official rules`, () => {
    assert.deepEqual(asked(changes), []);
    const data = invoice(changes);
    assert.deepEqual(checkXml(toXml(data), data.buyer), []);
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
  const { rowsToText } = require('../src/services/reader/rows');
  const seen = rowsToText(await recognize([png]));
  for (const text of ['Facture', 'Boulangerie Martin', '12 rue des Lilas', 'FA-2026-014', '643,80']) assert.ok(seen.includes(text), `${text} is not visible in:\n${seen}`);
});

// === THE CUSTOMER'S OWN PAGE ===
const hasOffice = (() => { try { execFileSync('soffice', ['--version'], { stdio: 'ignore', timeout: 20000 }); return true; } catch { return false; } })();

/** A carpenter's invoice with a deposit, as a PDF. */
async function depositPdf() {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([595, 842]);
  const rows = [
    [[50, 'SAS Menuiserie Leroy'], [330, 'Hôtel du Parc SARL']], [[50, '5 chemin des Vignes'], [330, '12 quai de la Fosse']],
    [[50, '44300 Nantes'], [330, '44000 Nantes']], [[50, 'SIRET 732 829 320 00074'], [330, 'SIREN 552 100 554']], [[50, 'TVA FR44732829320']],
    [[50, 'Facture n° FA-2026-118']], [[50, 'Date : 20/12/2026']], [[50, 'Échéance : 19/01/2027']],
    [[50, 'Désignation'], [300, 'Qté'], [380, 'PU HT'], [480, 'Total HT']],
    [[50, 'Pose de portes en chêne'], [300, '6'], [380, '620,00 €'], [480, '3 720,00 €']],
    [[50, 'Remise commerciale 5 %'], [480, '-186,00 €']],
    [[50, 'Total HT'], [480, '3 534,00 €']], [[50, 'TVA 20 %'], [480, '706,80 €']], [[50, 'Total TTC'], [480, '4 240,80 €']],
    [[50, 'Acompte versé le 05/10/2026'], [480, '-1 500,00 €']], [[50, 'Reste à payer'], [480, '2 740,80 €']],
    [[50, 'Pénalités de retard : 3 fois le taux d’intérêt légal. Indemnité forfaitaire de recouvrement : 40 €.']], [[50, 'Pas d’escompte pour paiement anticipé.']],
  ];
  rows.forEach((cells, i) => cells.forEach(([x, text]) => page.drawText(text, { x, y: 790 - i * 20, size: 10, font })));
  return Buffer.from(await pdf.save());
}

test('reads a deposit, and the file says what is still to pay', async () => {
  const token = await app.register();
  const created = await upload(token, 'facture.pdf', await depositPdf());
  assert.deepEqual(created.data.deposit, { amount: 1500, number: null, date: '2026-10-05' });
  assert.deepEqual(created.data.stated, { net: 3534, vat: 706.8, gross: 4240.8, due: 2740.8 });
  assert.deepEqual(created.totals, { net: 3534, vat: 706.8, gross: 4240.8, due: 2740.8 });
  assert.deepEqual(created.questions, [{ field: 'operation', reason: 'missing' }]);
  assert.deepEqual([created.data.latePenalty, created.data.earlyPayment], ['Pénalités de retard : 3 fois le taux d’intérêt légal.', 'Pas d’escompte pour paiement anticipé.'], 'each sentence once');

  // Taking the deposit out makes the amounts differ from the page, which stops the invoice
  let res = await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...created.data, operation: 'mixed', deposit: null } });
  assert.deepEqual(res.body.questions.map((q) => q.reason), ['mismatch', 'changed']);
  assert.deepEqual(res.body.questions[0].differences, [{ key: 'due', stated: 2740.8, calculated: 4240.8 }]);
  assert.equal((await app.call('POST', `/api/e-invoices/${created.id}/issue`, { token })).status, 422);

  res = await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...created.data, operation: 'mixed' } });
  assert.deepEqual(res.body.questions, []);
  assert.deepEqual(res.body.page, { possible: true, keep: true, changed: [], added: ['Nature de l’opération : livraison de biens et prestation de services.'] });
  res = await app.call('POST', `/api/e-invoices/${created.id}/issue`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body.page, { possible: true, keep: true, wanted: true });

  // The file shows the page that was uploaded, with the missing line under it, and holds the data
  const { readPdf } = require('../src/services/reader/pdf');
  const pdf = await readPdf((await app.call('GET', `/api/e-invoices/${created.id}/pdf`, { token, binary: true })).body);
  for (const text of ['Remise commerciale 5 %', 'Reste à payer', 'Mentions complémentaires de la facture FA-2026-118', 'Nature de l’opération']) {
    assert.ok(pdf.text.includes(text), `${text} is missing from:\n${pdf.text}`);
  }
  assert.ok(!pdf.text.includes('VENDEUR'), 'our own page is not used');
  assert.match(pdf.xml, /<ram:TotalPrepaidAmount>1500.00<\/ram:TotalPrepaidAmount><ram:DuePayableAmount>2740.80</);
  assert.match(pdf.xml, /<ram:ID>M4<\/ram:ID>/);
  const [png] = await pdf.renderPages();
  const { recognize } = require('../src/services/reader/ocr');
  const { rowsToText } = require('../src/services/reader/rows');
  const seen = rowsToText(await recognize([png]));
  for (const text of ['Menuiserie Leroy', 'Acompte', '740,80', 'Mentions complémentaires']) assert.ok(seen.includes(text), `${text} is not visible in:\n${seen}`);
});

test('uses our page when the uploaded one no longer shows the invoice', async () => {
  const token = await app.register();
  const created = await upload(token, 'facture.pdf', await depositPdf());
  const changed = { ...created.data, operation: 'goods', dueDate: '2027-02-01' };
  let res = await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: changed });
  assert.deepEqual(res.body.questions, [{ field: 'layout', reason: 'changed', changed: ['dueDate'] }]);
  assert.equal(res.body.page.keep, false);

  // "My page already shows this" holds for this change, and is asked again after another one
  res = await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...changed, layout: 'own', layoutFor: 'dueDate' } });
  assert.deepEqual([res.body.questions, res.body.page.keep], [[], true]);
  res = await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...res.body.data, number: 'FA-2026-119' } });
  assert.deepEqual(res.body.questions.map((q) => q.changed), [['number', 'dueDate']]);

  res = await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...res.body.data, layout: 'standard' } });
  assert.deepEqual([res.body.questions, res.body.page.keep], [[], false]);
  res = await app.call('POST', `/api/e-invoices/${created.id}/issue`, { token });
  assert.deepEqual(res.body.page, { possible: true, keep: false, wanted: false });
  const { readPdf } = require('../src/services/reader/pdf');
  const pdf = await readPdf(Buffer.from((await app.call('GET', `/api/e-invoices/${created.id}/pdf`, { token, binary: true })).body));
  for (const text of ['VENDEUR', 'Acompte versé le 05/10/2026', 'Reste à payer  2 740,80 €']) assert.ok(pdf.text.includes(text), `${text} is missing from:\n${pdf.text}`);
});

test('keeps the page of a Word file when the server can lay it out', async () => {
  const token = await app.register();
  const created = await upload(token, 'facture.docx', WORD);
  await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...created.data, operation: 'mixed' } });
  const res = await app.call('POST', `/api/e-invoices/${created.id}/issue`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  // Without LibreOffice the file still comes out, with our page
  assert.deepEqual(res.body.page, { possible: true, keep: hasOffice, wanted: true });
  const { readPdf } = require('../src/services/reader/pdf');
  const pdf = await readPdf(Buffer.from((await app.call('GET', `/api/e-invoices/${created.id}/pdf`, { token, binary: true })).body));
  assert.equal(pdf.text.includes('VENDEUR'), !hasOffice);
  for (const text of ['Boulangerie Martin', 'Déplacement', '745,20']) assert.ok(pdf.text.includes(text), `${text} is missing from:\n${pdf.text}`);
  assert.match(pdf.xml, /<ram:GrandTotalAmount>745.20</);
});

test('does not lay out an Office file that fetches something or holds a program', () => {
  const { zipSync, strToU8 } = require('fflate');
  const file = (rels, more = {}) => Buffer.from(zipSync({ 'word/document.xml': strToU8('<w:document/>'), 'word/_rels/document.xml.rels': strToU8(`<Relationships>${rels}</Relationships>`), ...more }));
  const link = (type, mode = 'TargetMode="External"') => `<Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="https://example.com/x" ${mode}/>`;
  assert.equal(isSafeOfficeFile(WORD), true);
  assert.equal(isSafeOfficeFile(file(link('hyperlink'))), true);
  assert.equal(isSafeOfficeFile(file(link('image', ''))), true);
  assert.equal(isSafeOfficeFile(file(link('image'))), false);
  assert.equal(isSafeOfficeFile(file(link('attachedTemplate'))), false);
  assert.equal(isSafeOfficeFile(file('', { 'word/vbaProject.bin': strToU8('x') })), false);
  assert.equal(isSafeOfficeFile(file('', { 'word/embeddings/oleObject1.bin': strToU8('x') })), false);
  assert.equal(isSafeOfficeFile(file('', { 'xl/printerSettings/printerSettings1.bin': strToU8('x') })), true, 'Excel keeps the printer here');
});

test('keeps the page of an Excel file when the server can lay it out', async () => {
  const token = await app.register();
  const created = await upload(token, 'facture.xlsx', xlsx(SHEET));
  await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...created.data, operation: 'mixed' } });
  const res = await app.call('POST', `/api/e-invoices/${created.id}/issue`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body.page, { possible: true, keep: hasOffice, wanted: true });
  if (!hasOffice) return;
  const { readPdf } = require('../src/services/reader/pdf');
  const pdf = await readPdf((await app.call('GET', `/api/e-invoices/${created.id}/pdf`, { token, binary: true })).body);
  // Dates and amounts are written the French way, whatever the country of the server
  for (const text of ['Pose de parquet en chêne', '05/12/2026', '600,00 €', '10 %', 'Mentions complémentaires de la facture FA-2026-021']) {
    assert.ok(pdf.text.includes(text), `${text} is missing from:\n${pdf.text}`);
  }
  assert.ok(!pdf.text.includes('Notes internes'), 'a hidden sheet stays out of the invoice');
  assert.match(pdf.xml, /<ram:GrandTotalAmount>745.20</);
});

test('lays out an Excel file only when it holds one invoice and nothing else', () => {
  const { unzipSync, strFromU8 } = require('fflate');
  const sheets = (file) => Object.entries(unzipSync(file)).filter(([name]) => name.includes('worksheets/')).map(([, xml]) => strFromU8(xml));
  const ready = excelForLayout(xlsx(SHEET));
  const [hidden, invoice] = sheets(ready);
  assert.ok(invoice.includes('<pageSetUpPr fitToPage="1"/>') && invoice.includes('<pageSetup paperSize="9" fitToWidth="1" fitToHeight="0"/>'), 'no column goes to another page');
  assert.ok(!hidden.includes('<c '), 'a hidden sheet is emptied, because LibreOffice can print it');
  // Every sheet that can be seen is printed: a list of customers must not end up in an invoice
  assert.equal(excelForLayout(xlsx(SHEET, { other: [['Client', 'Chiffre d’affaires'], ['Boulangerie Martin', 12000]] })), null);
  assert.ok(excelForLayout(xlsx(SHEET, { other: [] })), 'an empty second sheet is not printed');

  const sheet = (inside) => `<worksheet xmlns="x">${inside}</worksheet>`;
  // The file's own choice of scale is kept
  for (const own of ['<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetData/><pageSetup fitToHeight="1"/>', '<sheetData/><pageSetup scale="85"/>']) {
    assert.equal(fitToWidth(sheet(own)), sheet(own));
  }
  assert.equal(fitToWidth(sheet('<sheetPr codeName="F"><tabColor rgb="FF0000"/></sheetPr><sheetData/><pageMargins left="1"/><pageSetup paperSize="8" scale="100" fitToHeight="1" orientation="landscape"/><headerFooter/>')),
    sheet('<sheetPr codeName="F"><tabColor rgb="FF0000"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetData/><pageMargins left="1"/><pageSetup paperSize="8" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter/>'));
});

test('lays out the results that an Excel file holds, not its formulas', () => {
  const { unzipSync, zipSync, strFromU8, strToU8 } = require('fflate');
  const parts = unzipSync(xlsx(SHEET));
  const name = 'xl/worksheets/sheet2.xml';
  const cells = '<row r="40"><c r="A40" s="3"><f>TODAY()</f><v>46361</v></c><c r="B40"><f t="shared" ref="B40:B41" si="0">A1*2</f><v>4</v></c><c r="C40"/><c r="D40"><f>SUM(A1:A2)</f></c></row>';
  parts[name] = strToU8(strFromU8(parts[name]).replace('</sheetData>', `${cells}</sheetData>`));
  const ready = strFromU8(unzipSync(excelForLayout(Buffer.from(zipSync(parts))))[name]);
  // A formula without a result is left for LibreOffice to work out
  assert.ok(ready.includes('<row r="40"><c r="A40" s="3"><v>46361</v></c><c r="B40"><v>4</v></c><c r="C40"/><c r="D40"><f>SUM(A1:A2)</f></c></row>'), ready.slice(-600));
});

test('keeps a laid-out page only if it shows the invoice that was read', () => {
  const file = 'Facture n° FA-2026-021\nDate de facture  2026-12-05\nÉchéance  2027-01-04\nTotal HT  671.00\nTVA 10 %  60.00\nTVA 20 %  14.20\nTotal TTC  745.20';
  const page = (date, total) => `Facture n°FA-2026-021\nDate de facture  ${date}\nÉchéance  04/01/2027\nTotal HT  671\nTVA 10 %  60\nTVA 20 %  14,2\nTotal TTC  ${total}`;
  assert.equal(showsTheInvoice(page('05/12/2026', '745,2'), file), true, 'the same invoice, written another way');
  assert.equal(showsTheInvoice(page('5 décembre 2026', '745,20 €'), file), true);
  assert.equal(showsTheInvoice(page('###', '745,2'), file), false, 'a column too narrow for the date');
  assert.equal(showsTheInvoice(page('24/12/2026', '745,2'), file), false, 'a date that was worked out again');
  assert.equal(showsTheInvoice(page('05/12/2026', '1 745,20'), file), false);
  assert.equal(showsTheInvoice(page('05/12/2026', '745,2').replace('FA-2026-021', 'FA-2026-02'), file), false);
});

test('does not lay out a Word file with changes that are still tracked', () => {
  const { zipSync, strToU8 } = require('fflate');
  const tracked = Buffer.from(zipSync({ 'word/document.xml': strToU8('<w:document><w:body><w:p><w:del w:id="1"><w:r><w:delText>980,60</w:delText></w:r></w:del><w:ins w:id="2"><w:r><w:t>890,60</w:t></w:r></w:ins></w:p></w:body></w:document>') }));
  assert.equal(wordForLayout(tracked), null);
  assert.equal(wordForLayout(WORD), WORD);
});

test('says what the page lacks and what it shows differently', () => {
  const shown = { ...invoice(), recoveryFee: true, exemption: null };
  assert.deepEqual(compare(invoice(), shown), { changed: [], added: [] });
  assert.deepEqual(compare(invoice({ seller: { ...COMPLETE.seller, name: 'ATELIER  «Durand» & fils' } }), shown), { changed: [], added: [] }, 'capitals and signs do not count');
  assert.deepEqual(compare(invoice(), { ...shown, operation: null, recoveryFee: false, buyer: { ...shown.buyer, siren: null } }).added,
    ['Client, SIREN : 552 100 554', 'Nature de l’opération : prestation de services.', 'Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : 40 €.']);
  assert.deepEqual(compare(invoice({ deposit: { amount: 143.8, number: 'AC-1', date: '2026-11-20' } }), shown).added,
    ['Acompte déjà versé : 143,80 € (facture d’acompte n° AC-1 du 20/11/2026). Reste à payer : 500,00 €.']);
  assert.deepEqual(compare(invoice({ paid: true, dueDate: '2026-12-06' }), shown).added, ['Facture payée le 06/12/2026.']);
  const lines = COMPLETE.lines.map((l, i) => (i ? l : { ...l, quantity: 13 }));
  assert.deepEqual(compare(invoice({ lines, iban: 'FR7630006000011234567890189' }), { ...shown, iban: 'FR7610278022000001234567890' }).changed, ['iban', 'lines']);
  // A private person needs no SIREN and no wording on late payment
  const person = invoice({ buyer: { ...COMPLETE.buyer, siren: null, person: true } });
  assert.deepEqual(compare(person, { ...shown, buyer: person.buyer, latePenalty: null, earlyPayment: null, recoveryFee: false }), { changed: [], added: [] });
});

test('a sale to a private person asks for no company number', async () => {
  const token = await app.register();
  const created = await upload(token, 'facture.docx', docx([
    [['Atelier Durand SARL\n12 rue des Lilas\n69003 Lyon\nSIRET 732 829 320 00074\nTVA FR44732829320', 'Mme Sophie Bernard\n27 rue des Lilas\n44100 Nantes']],
    'Facture n° FA-2026-120', 'Date : 22/12/2026', 'Payée par carte le 22/12/2026',
    [['Désignation', 'Qté', 'PU HT', 'Total HT'], ['Pose d’un placard', '1', '1 450,00 €', '1 450,00 €']],
    'Total HT\t1 450,00 €', 'TVA 10 %\t145,00 €', 'Total TTC\t1 595,00 €',
  ]));
  assert.deepEqual([created.data.buyer.name, created.data.buyer.person, created.data.paid, created.data.dueDate], ['Mme Sophie Bernard', true, true, '2026-12-22']);
  assert.deepEqual(created.questions, [{ field: 'operation', reason: 'missing' }]);
  await app.call('PUT', `/api/e-invoices/${created.id}`, { token, json: { ...created.data, operation: 'mixed', layout: 'standard' } });
  const res = await app.call('POST', `/api/e-invoices/${created.id}/issue`, { token });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const { readPdf } = require('../src/services/reader/pdf');
  const pdf = await readPdf(Buffer.from((await app.call('GET', `/api/e-invoices/${created.id}/pdf`, { token, binary: true })).body));
  assert.match(pdf.xml, /<ram:Content>B2C<\/ram:Content>/);
  assert.ok(!/Pénalités|recouvrement/.test(pdf.text), 'no wording on late payment for a private person');
  assert.ok(pdf.text.includes('Déjà payé'));
});

test('remembers a customer whose name is written another way', async () => {
  const token = await app.register();
  const first = await upload(token, 'facture.docx', WORD);
  await app.call('PUT', `/api/e-invoices/${first.id}`, { token, json: { ...first.data, operation: 'mixed', buyer: { ...first.data.buyer, name: 'Boulangerie Martin SARL' } , layout: 'standard' } });
  assert.equal((await app.call('POST', `/api/e-invoices/${first.id}/issue`, { token })).status, 200);
  const second = await upload(token, 'facture.docx', docx([
    'Atelier Durand SARL', 'Client : S.A.R.L. BOULANGERIE MARTIN',
    'Facture n° FA-2026-022', 'Date de facture : 06/12/2026\tÉchéance : 05/01/2027',
    [['Désignation', 'Qté', 'P.U. HT', 'TVA', 'Total HT'], ['Déplacement', '2', '35,50 €', '20 %', '71,00 €']],
    'Total HT\t71,00 €', 'Total TVA\t14,20 €', 'Total TTC\t85,20 €',
  ]));
  assert.deepEqual([second.data.buyer.siren, second.data.buyer.city, second.data.operation], ['552100554', 'Paris', 'mixed']);
  assert.deepEqual(second.questions, []);

  // The same name in another town can be another company: its number is asked for
  const third = await upload(token, 'facture.docx', docx([
    [['Atelier Durand SARL\n12 rue des Lilas\n69003 Lyon', 'Client :\nBoulangerie Martin\n5 quai du Port\n13002 Marseille']],
    'Facture n° FA-2026-023', 'Date de facture : 07/12/2026\tÉchéance : 06/01/2027',
    [['Désignation', 'Qté', 'P.U. HT', 'TVA', 'Total HT'], ['Déplacement', '2', '35,50 €', '20 %', '71,00 €']],
    'Total HT\t71,00 €', 'Total TVA\t14,20 €', 'Total TTC\t85,20 €',
  ]));
  assert.deepEqual([third.data.buyer.siren, third.data.buyer.city], [null, 'Marseille']);
  assert.deepEqual(third.questions, [{ field: 'buyer.siren', reason: 'missing' }]);
});
