// Checks that the built image can do what a test run on a developer's machine cannot show:
// start without the development packages, and lay out a Word and an Excel file with LibreOffice.
// Usage: docker run --rm invoice-ops node scripts/check-image.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const { zipSync, strToU8 } = require('fflate');

const TYPES = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>';
const rels = (target) => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="${target}"/></Relationships>`;
const zip = (files) => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)]))));

const WORD = zip({
  '[Content_Types].xml': `${TYPES}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
  '_rels/.rels': rels('word/document.xml'),
  'word/document.xml': '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Facture n° FA-2026-001</w:t></w:r></w:p></w:body></w:document>',
});
const EXCEL = zip({
  '[Content_Types].xml': `${TYPES}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
  '_rels/.rels': rels('xl/workbook.xml'),
  'xl/workbook.xml': '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Facture" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml': '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Facture n° FA-2026-001</t></is></c></row></sheetData></worksheet>',
});

async function main() {
  // Every part of the app loads with the packages that the image holds
  for (const file of fs.readdirSync(path.join(__dirname, '../src/routes'))) require(`../src/routes/${file}`);
  const { preparePage } = require('../src/services/reader');
  const { readPdf } = require('../src/services/reader/pdf');
  const { rowsToText } = require('../src/services/reader/rows');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'check-image-'));
  for (const [name, data] of [['facture.docx', WORD], ['facture.xlsx', EXCEL]]) {
    const file = path.join(work, name);
    fs.writeFileSync(file, data);
    const page = await preparePage(file, work);
    if (!page?.pdf) throw new Error(`${name} was not laid out`);
    const text = rowsToText((await readPdf(fs.readFileSync(page.pdf))).rows);
    if (!text.includes('FA-2026-001')) throw new Error(`${name} was laid out without its text: ${text}`);
    console.log(`${name}: laid out`);
  }
  fs.rmSync(work, { recursive: true, force: true });
}

main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
