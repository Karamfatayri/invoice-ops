// Starts the app on a free port with its own empty database
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PDFDocument, StandardFonts } = require('pdf-lib');

async function startApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'invoice-ops-test-'));
  process.env.DATABASE_PATH = path.join(dir, 'test.db');
  process.env.UPLOAD_DIR = path.join(dir, 'uploads');
  process.env.TRUST_PROXY = '1';
  process.env.JWT_SECRET = 'a'.repeat(64);
  process.env.SECRETS_KEY = 'b'.repeat(64);
  const log = console.log;
  console.log = () => {};
  const app = require('../server');
  const db = require('../src/config/database');
  const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;

  let n = 0;
  const addresses = new Map();

  async function call(method, url, { token, key, client, json, file, fields, binary } = {}) {
    // Each account comes from its own address, so the request limits don't add up across tests
    const headers = { 'X-Forwarded-For': addresses.get(token) || '192.0.2.1' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (key) headers['X-API-Key'] = key;
    if (client) headers['X-Client-Id'] = client;
    let body;
    if (file) {
      body = new FormData();
      body.append('file', new Blob([file.data]), file.name);
      for (const [k, v] of Object.entries(fields || {})) body.append(k, v);
    } else if (json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    }
    const res = await fetch(base + url, { method, headers, body });
    const type = res.headers.get('content-type') || '';
    const answer = type.includes('json') ? await res.json() : binary ? Buffer.from(await res.arrayBuffer()) : await res.text();
    return { status: res.status, headers: res.headers, body: answer };
  }

  async function register(companyName = 'Test Company', details = {}) {
    const address = `198.51.100.${n + 1}`;
    addresses.set(`new-${n + 1}`, address);
    const res = await call('POST', '/api/auth/register', {
      token: `new-${++n}`,
      json: { email: `user${n}@example.com`, password: 'long-password', fullName: 'Test User', companyName, ...details },
    });
    addresses.set(res.body.token, address);
    return res.body.token;
  }

  async function stop() {
    await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
    db.close();
    console.log = log;
    fs.rmSync(dir, { recursive: true, force: true });
  }

  return { call, register, stop, db, dir };
}

const INVOICE = [
  [50, 'Atelier Durand SARL'], [50, '12 rue des Lilas, 69003 Lyon'],
  [50, 'SIRET 732 829 320 00074'], [50, 'TVA intracommunautaire FR44732829320'],
  [50, 'FACTURE N° FA-2026-014'], [50, 'Date de facture : 05/12/2026'], [50, 'Échéance : 04/01/2027'],
  [50, 'Client : Boulangerie Martin'],
  [50, 'Total HT', '99,17 €'], [50, 'TVA 20 %', '19,83 €'], [50, 'Total TTC', '119,00 €'],
];

async function invoicePdf({ xml } = {}) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([595, 842]);
  INVOICE.forEach(([x, label, amount], i) => {
    page.drawText(label, { x, y: 780 - i * 24, size: 12, font });
    if (amount) page.drawText(amount, { x: 420, y: 780 - i * 24, size: 12, font });
  });
  if (xml) await pdf.attach(Buffer.from(xml), 'factur-x.xml', { mimeType: 'text/xml' });
  return Buffer.from(await pdf.save());
}

/** The same invoice as a picture, as a scanner or phone would give it. */
function invoicePng() {
  const { createCanvas } = require('@napi-rs/canvas');
  const canvas = createCanvas(1240, 1000);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 1240, 1000);
  ctx.fillStyle = '#000';
  ctx.font = '28px sans-serif';
  INVOICE.forEach(([, label, amount], i) => {
    ctx.fillText(label, 80, 90 + i * 60);
    if (amount) ctx.fillText(amount, 800, 90 + i * 60);
  });
  return canvas.toBuffer('image/png');
}

async function scannedPdf() {
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(invoicePng());
  pdf.addPage([595, 480]).drawImage(image, { x: 0, y: 0, width: 595, height: 480 });
  return Buffer.from(await pdf.save());
}

const CII = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocument><ram:ID>FX-77</ram:ID><ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261201</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty><ram:Name>Durand &amp; Fils</ram:Name>
        <ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">732829320</ram:ID></ram:SpecifiedLegalOrganization>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR44732829320</ram:ID></ram:SpecifiedTaxRegistration></ram:SellerTradeParty>
      <ram:BuyerTradeParty><ram:Name>Boulangerie Martin</ram:Name>
        <ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">552100554</ram:ID></ram:SpecifiedLegalOrganization></ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:ApplicableTradeTax><ram:RateApplicablePercent>20.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>
      <ram:SpecifiedTradePaymentTerms><ram:DueDateDateTime><udt:DateTimeString format="102">20261231</udt:DateTimeString></ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:TaxBasisTotalAmount>500.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">100.00</ram:TaxTotalAmount><ram:GrandTotalAmount>600.00</ram:GrandTotalAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

const UBL = `<?xml version="1.0"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:cac" xmlns:cbc="urn:cbc">
  <cbc:ID>UBL-5</cbc:ID><cbc:IssueDate>2026-11-02</cbc:IssueDate><cbc:DueDate>2026-12-02</cbc:DueDate>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty><cac:Party><cac:PartyLegalEntity><cbc:RegistrationName>Bakkerij BV</cbc:RegistrationName><cbc:CompanyID>0123456789</cbc:CompanyID></cac:PartyLegalEntity></cac:Party></cac:AccountingSupplierParty>
  <cac:TaxTotal><cbc:TaxAmount currencyID="EUR">21.00</cbc:TaxAmount></cac:TaxTotal>
  <cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount currencyID="EUR">100.00</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="EUR">121.00</cbc:TaxInclusiveAmount></cac:LegalMonetaryTotal>
</Invoice>`;

module.exports = { startApp, invoicePdf, invoicePng, scannedPdf, CII, UBL };
