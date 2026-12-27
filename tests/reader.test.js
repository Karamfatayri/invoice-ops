const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readInvoice } = require('../src/services/reader');
const { invoicePdf, invoicePng, scannedPdf, CII, UBL } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-test-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

function read(name, data) {
  const file = path.join(dir, name);
  fs.writeFileSync(file, data);
  return readInvoice(file);
}

function assertInvoice(fields) {
  assert.equal(fields.amount, 119);
  assert.equal(fields.netAmount, 99.17);
  assert.equal(fields.vatAmount, 19.83);
  assert.equal(fields.date, '2026-12-05');
  assert.equal(fields.dueDate, '2027-01-04');
  assert.equal(fields.invoiceNumber, 'FA-2026-014');
  assert.equal(fields.vendorName, 'Atelier Durand SARL');
}

test('reads the same amount from the same PDF every time', async () => {
  const pdf = await invoicePdf();
  for (let i = 0; i < 3; i++) {
    const result = await read('invoice.pdf', pdf);
    assert.equal(result.source, 'pdf-text');
    assertInvoice(result.fields);
  }
});

test('reads a photo', async () => {
  const result = await read('photo.png', invoicePng());
  assert.equal(result.source, 'photo');
  assertInvoice(result.fields);
});

test('reads a scanned PDF', async () => {
  const result = await read('scan.pdf', await scannedPdf());
  assert.equal(result.source, 'ocr');
  assertInvoice(result.fields);
});

test('prefers the e-invoice inside a Factur-X PDF', async () => {
  const { source, fields } = await read('facturx.pdf', await invoicePdf({ xml: CII }));
  assert.equal(source, 'pdf-xml');
  assert.equal(fields.invoiceNumber, 'FX-77');
  assert.equal(fields.vendorName, 'Durand & Fils');
  assert.equal(fields.amount, 600);
  assert.equal(fields.vatRate, 20);
  assert.equal(fields.date, '2026-12-01');
  assert.equal(fields.dueDate, '2026-12-31');
  assert.equal(fields.buyerCompanyId, '552100554');
});

test('reads a UBL e-invoice', async () => {
  const { source, fields } = await read('peppol.xml', UBL);
  assert.equal(source, 'xml');
  assert.equal(fields.vendorName, 'Bakkerij BV');
  assert.equal(fields.amount, 121);
  assert.equal(fields.date, '2026-11-02');
});

test('shows a credit note as a negative amount', async () => {
  const { fields } = await read('credit.xml', CII.replace('>380<', '>381<'));
  assert.equal(fields.amount, -600);
});

test('refuses files it cannot open', async () => {
  await assert.rejects(read('broken.pdf', '%PDF-1.7 nothing here'), { statusCode: 422 });
  await assert.rejects(read('fake.pdf', 'just text'), { statusCode: 422 });
  await assert.rejects(read('entities.xml', '<!DOCTYPE a [<!ENTITY b "c">]><Invoice><ID>1</ID></Invoice>'), { statusCode: 422 });
});
