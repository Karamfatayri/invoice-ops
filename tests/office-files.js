// Builds small Word and Excel files, the way the two programs write them
const { zipSync, strToU8 } = require('fflate');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const zip = (files) => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(`<?xml version="1.0" encoding="UTF-8"?>${xml}`)]))));

const paragraph = (text) => `<w:p><w:pPr><w:tabs><w:tab w:val="left"/></w:tabs></w:pPr>${text.split('\t').map((t) => `<w:r><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`).join('<w:r><w:tab/></w:r>')}</w:p>`;
const table = (rows) => `<w:tbl>${rows.map((r) => `<w:tr>${r.map((c) => `<w:tc>${c.split('\n').map(paragraph).join('')}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;

/** Each part is a paragraph (text) or a table (rows of cells). */
function docx(parts) {
  const body = parts.map((p) => (Array.isArray(p) ? table(p) : paragraph(p))).join('');
  return zip({
    '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    '_rels/.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    'word/document.xml': `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  });
}

const SHEET_NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

/**
 * Cells are texts, numbers, or { v, s } with a style: 1 amount, 2 percentage, 3 date.
 * The workbook also has a hidden sheet of notes, and with `other` a second sheet that can be seen.
 */
function xlsx(rows, { other } = {}) {
  const strings = [];
  const cell = (value, r, c) => {
    if (value === null) return '';
    const ref = `r="${String.fromCharCode(65 + c)}${r + 1}"`;
    if (typeof value === 'string') return `<c ${ref} t="s"><v>${strings.push(value) - 1}</v></c>`;
    const { v, s = 0 } = typeof value === 'number' ? { v: value } : value;
    return `<c ${ref} s="${s}"><v>${v}</v></c>`;
  };
  // Excel widens a column for a date or an amount that is typed into it
  const sheet = (list) => `<worksheet ${SHEET_NS}><cols><col min="1" max="8" width="26" customWidth="1"/></cols><sheetData>${list.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, r, c)).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const sheets = [['Notes', [['Notes internes : marge 40 %']], ' state="hidden"'], ['Facture', rows, ''], ...(other ? [['Clients', other, '']] : [])];
  return zip({
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook ${SHEET_NS} xmlns:r="${REL}"><sheets>${sheets.map(([name, , state], i) => `<sheet name="${name}" sheetId="${i + 1}"${state} r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId8" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId9" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet ${SHEET_NS}><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts><fonts count="1"><font><sz val="10"/><name val="Arial"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="9" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    ...Object.fromEntries(sheets.map(([, list], i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(list)])),
    'xl/sharedStrings.xml': `<sst ${SHEET_NS}>${strings.map((t) => `<si><t>${esc(t)}</t></si>`).join('')}</sst>`,
  });
}

module.exports = { docx, xlsx };
