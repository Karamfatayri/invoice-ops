// Builds small Word and Excel files, the way the two programs write them
const { zipSync, strToU8 } = require('fflate');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const zip = (files) => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(`<?xml version="1.0" encoding="UTF-8"?>${xml}`)]))));

const paragraph = (text) => `<w:p><w:pPr><w:tabs><w:tab w:val="left"/></w:tabs></w:pPr>${text.split('\t').map((t) => `<w:r><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`).join('<w:r><w:tab/></w:r>')}</w:p>`;
const table = (rows) => `<w:tbl>${rows.map((r) => `<w:tr>${r.map((c) => `<w:tc>${c.split('\n').map(paragraph).join('')}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`;

/** Each part is a paragraph (text) or a table (rows of cells). */
function docx(parts) {
  const body = parts.map((p) => (Array.isArray(p) ? table(p) : paragraph(p))).join('');
  return zip({ 'word/document.xml': `<w:document xmlns:w="urn:w"><w:body>${body}</w:body></w:document>` });
}

/** Cells are texts, numbers, or { v, s } with a style: 1 amount, 2 percentage, 3 date. */
function xlsx(rows) {
  const strings = [];
  const cell = (value, r, c) => {
    if (value === null) return '';
    const ref = `r="${String.fromCharCode(65 + c)}${r + 1}"`;
    if (typeof value === 'string') return `<c ${ref} t="s"><v>${strings.push(value) - 1}</v></c>`;
    const { v, s = 0 } = typeof value === 'number' ? { v: value } : value;
    return `<c ${ref} s="${s}"><v>${v}</v></c>`;
  };
  const data = rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => cell(v, r, c)).join('')}</row>`).join('');
  return zip({
    'xl/workbook.xml': '<workbook xmlns:r="urn:r"><sheets><sheet name="Notes" sheetId="1" state="hidden" r:id="rId9"/><sheet name="Facture" sheetId="2" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/styles.xml': '<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00\\ &quot;€&quot;"/></numFmts><cellXfs><xf numFmtId="0"/><xf numFmtId="164"/><xf numFmtId="9"/><xf numFmtId="14"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${data}</sheetData></worksheet>`,
    'xl/sharedStrings.xml': `<sst>${strings.map((s) => `<si><t>${esc(s)}</t></si>`).join('')}</sst>`,
  });
}

module.exports = { docx, xlsx };
