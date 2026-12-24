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
// The workbook holds a date and an amount in euros, as cells with a format: the page has to write
// them the French way whatever the country of the server, or it is not the customer's page.
const SHEET = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const text = (ref, value) => `<c r="${ref}" t="inlineStr"><is><t>${value}</t></is></c>`;
const EXCEL = zip({
  '[Content_Types].xml': `${TYPES}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
  '_rels/.rels': rels('xl/workbook.xml'),
  'xl/workbook.xml': `<workbook ${SHEET} xmlns:r="${REL}"><sheets><sheet name="Facture" sheetId="1" r:id="rId1"/></sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml': `<styleSheet ${SHEET}><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts><fonts count="1"><font><sz val="10"/><name val="Arial"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`,
  'xl/worksheets/sheet1.xml': `<worksheet ${SHEET}><cols><col min="1" max="2" width="26" customWidth="1"/></cols><sheetData><row r="1">${text('A1', 'Facture n° FA-2026-001')}</row><row r="2">${text('A2', 'Date')}<c r="B2" s="2"><v>46376</v></c></row><row r="3">${text('A3', 'Total TTC')}<c r="B3" s="1"><v>1234.5</v></c></row></sheetData></worksheet>`,
});

async function main() {
  // Every part of the app loads with the packages that the image holds
  for (const file of fs.readdirSync(path.join(__dirname, '../src/routes'))) require(`../src/routes/${file}`);
  const { preparePage } = require('../src/services/reader');
  const { readPdf } = require('../src/services/reader/pdf');
  const { rowsToText } = require('../src/services/reader/rows');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'check-image-'));
  for (const [name, data, shown] of [['facture.docx', WORD, ['FA-2026-001']], ['facture.xlsx', EXCEL, ['FA-2026-001', '20/12/2026', '1 234,50 €']]]) {
    const file = path.join(work, name);
    fs.writeFileSync(file, data);
    const page = await preparePage(file, work);
    if (!page?.pdf) throw new Error(`${name} was not laid out`);
    const laidOut = rowsToText((await readPdf(fs.readFileSync(page.pdf))).rows).replace(/[\u00a0\u202f]/g, ' ');
    for (const part of shown) if (!laidOut.includes(part)) throw new Error(`${name} was laid out without "${part}": ${laidOut}`);
    console.log(`${name}: laid out`);
  }
  fs.rmSync(work, { recursive: true, force: true });
}

main().then(() => process.exit(0), (err) => { console.error(err); process.exit(1); });
