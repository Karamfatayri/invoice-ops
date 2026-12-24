// Reads Word (.docx) and Excel (.xlsx) files. Both are ZIP files that hold XML.
// The result has the same form as a PDF page: rows of cells, with the place of each cell.
const { unzipSync } = require('fflate');
const { XMLParser } = require('fast-xml-parser');

const MAX_PART_BYTES = 30 * 1024 * 1024;
const MAX_ROWS = 2000;

const parser = new XMLParser({
  preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: '', removeNSPrefix: true,
  parseTagValue: false, trimValues: false, processEntities: true,
});

function openZip(data, wanted) {
  const files = unzipSync(new Uint8Array(data), {
    filter: (file) => {
      if (!wanted.test(file.name)) return false;
      if (file.originalSize > MAX_PART_BYTES) throw new Error('A part of this file is too large');
      return true;
    },
  });
  return {
    names: Object.keys(files),
    xml: (name) => {
      if (!files[name]) return [];
      const xml = Buffer.from(files[name]).toString('utf8');
      // Office never writes a DOCTYPE. One can define entities that fill the memory.
      if (/<!DOCTYPE/i.test(xml)) throw new Error('Unexpected DOCTYPE');
      return parser.parse(xml);
    },
  };
}

const tag = (node) => Object.keys(node).find((key) => key !== ':@');
const children = (node) => { const c = node[tag(node)]; return Array.isArray(c) ? c : []; };
const attr = (node, name) => node?.[':@']?.[name];

/** All elements with this name, at any depth. */
function all(nodes, name, found = []) {
  for (const node of nodes) {
    if (tag(node) === name) found.push(node);
    all(children(node), name, found);
  }
  return found;
}

const textOf = (nodes) => nodes.map((n) => (n['#text'] !== undefined ? String(n['#text']) : textOf(children(n)))).join('');
const cell = (text, column) => ({ text: text.trim(), x0: column, x1: column + 0.9 });

// === WORD ===
function paragraphLines(paragraph) {
  const read = (nodes) => nodes.map((node) => {
    switch (tag(node)) {
      case 't': return textOf(children(node));
      case 'tab': return '\t';
      case 'br': case 'cr': return '\n';
      case 'p': return `\n${read(children(node))}\n`; // inside a text box
      // Settings, removed text, and the older copy that Word keeps of a text box
      case 'pPr': case 'del': case 'Fallback': return '';
      default: return read(children(node));
    }
  }).join('');
  return read(children(paragraph)).split('\n');
}

function wordRows(nodes, rows = []) {
  for (const node of nodes) {
    if (tag(node) === 'p') {
      for (const line of paragraphLines(node)) rows.push(line.split(/\t+/).map(cell).filter((c) => c.text));
    } else if (tag(node) === 'tbl') {
      for (const row of children(node).filter((n) => tag(n) === 'tr')) rows.push(...tableRows(row));
    } else {
      wordRows(children(node), rows);
    }
  }
  return rows;
}

/** A table row whose cells hold several lines becomes several rows with the same columns. */
function tableRows(row) {
  let column = 0;
  const cells = children(row).filter((n) => tag(n) === 'tc').map((node) => {
    const place = column;
    column += Number(attr(all([node], 'gridSpan')[0], 'val')) || 1;
    const lines = wordRows(children(node)).filter((l) => l.length).map((l) => l.map((c) => c.text).join('  '));
    return { place, lines };
  });
  const height = Math.max(0, ...cells.map((c) => c.lines.length));
  return Array.from({ length: height }, (_, i) => cells.filter((c) => c.lines[i]).map((c) => cell(c.lines[i], c.place)));
}

function readWord(data) {
  const zip = openZip(data, /^word\/(document|header\d*|footer\d*)\.xml$/);
  const part = (pattern) => zip.names.filter((n) => pattern.test(n)).sort().flatMap((n) => wordRows(zip.xml(n)));
  return [...part(/header/), ...part(/document/), ...part(/footer/)];
}

// === EXCEL ===
const DATE_FORMATS = [14, 15, 16, 17, 22];
const AMOUNT_FORMATS = [2, 4, 7, 8, 39, 40, 44];

function columnNumber(reference) {
  let n = 0;
  for (const letter of reference.match(/^[A-Z]*/)[0]) n = n * 26 + letter.charCodeAt(0) - 64;
  return n - 1;
}

/** What each cell style shows: a date, a percentage, an amount with cents (in euros when the style says so), or any other number. */
function numberKinds(styles) {
  const formats = new Map(all(styles, 'numFmt').map((f) => [Number(attr(f, 'numFmtId')), attr(f, 'formatCode') || '']));
  const cellStyles = all(styles, 'cellXfs')[0];
  return (cellStyles ? children(cellStyles) : []).filter((n) => tag(n) === 'xf').map((style) => {
    const id = Number(attr(style, 'numFmtId'));
    const written = formats.get(id) || '';
    const code = written.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '');
    if (DATE_FORMATS.includes(id) || /[dy]/i.test(code)) return 'date';
    if (id === 9 || id === 10 || code.includes('%')) return 'percent';
    if (/€|\bEUR\b/.test(written)) return 'euros';
    if (AMOUNT_FORMATS.includes(id) || /0[.,]00/.test(code)) return 'amount';
    return 'number';
  });
}

function showNumber(value, kind, from1904) {
  if (kind === 'date' && value >= 1) {
    const days = Math.floor(value) + (from1904 ? 1462 : 0);
    return new Date(Date.UTC(1899, 11, 30) + days * 864e5).toISOString().slice(0, 10);
  }
  if (kind === 'percent') return `${Number((value * 100).toFixed(4))} %`;
  // The cell shows the euro sign, which is not part of what was typed into it
  if (kind === 'euros') return `${showNumber(value, 'amount')} €`;
  if (kind !== 'amount' && Number.isInteger(value)) return String(value);
  const exact = String(Number(value.toFixed(6)));
  // Two decimals make it an amount. A price with more decimals keeps them.
  return /\.\d{3,}$/.test(exact) ? exact : value.toFixed(2);
}

function readExcel(data) {
  const zip = openZip(data, /^xl\/(workbook\.xml|styles\.xml|sharedStrings\.xml|worksheets\/[^/]+\.xml|_rels\/workbook\.xml\.rels)$/);
  const workbook = zip.xml('xl/workbook.xml');
  const targets = new Map(all(zip.xml('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [attr(r, 'Id'), attr(r, 'Target')]));
  const book = {
    from1904: /^(1|true)$/.test(attr(all(workbook, 'workbookPr')[0], 'date1904') || ''),
    strings: all(zip.xml('xl/sharedStrings.xml'), 'si').map((si) => all([si], 't').map((t) => textOf(children(t))).join('')),
    kinds: numberKinds(zip.xml('xl/styles.xml')),
  };

  for (const sheet of all(workbook, 'sheet')) {
    if (/hidden/i.test(attr(sheet, 'state') || '')) continue;
    const target = targets.get(attr(sheet, 'id')) || '';
    const rows = sheetRows(zip.xml(target.startsWith('/') ? target.slice(1) : `xl/${target}`), book);
    if (rows.some((r) => r.length)) return rows;
  }
  throw new Error('This workbook is empty');
}

function readCell(node, index, { strings, kinds }) {
  const type = attr(node, 't');
  const column = attr(node, 'r') ? columnNumber(attr(node, 'r')) : index;
  const value = textOf(all([node], type === 'inlineStr' ? 't' : 'v').flatMap(children));
  if (type === 'e' || value === '') return { column, text: '' };
  if (type === 's') return { column, text: strings[Number(value)] || '' };
  if (type && type !== 'n') return { column, text: value };
  return { column, number: Number(value), kind: kinds[Number(attr(node, 's')) || 0] || 'number' };
}

function sheetRows(sheet, book) {
  const rows = [];
  for (const row of all(sheet, 'row').slice(0, MAX_ROWS)) {
    if (attr(row, 'hidden') === '1') continue;
    const cells = children(row).filter((n) => tag(n) === 'c').map((node, i) => readCell(node, i, book));
    // "Total | 120" is an amount, even when the cell has no format
    const isTotal = cells.some((c) => /total|montant|tva|payer/i.test(c.text || ''));
    for (const c of cells) {
      if (c.number !== undefined) c.text = showNumber(c.number, isTotal && c.kind === 'number' ? 'amount' : c.kind, book.from1904);
    }
    // A cell with line breaks becomes several rows, like in Word
    const height = Math.max(1, ...cells.map((c) => c.text.split('\n').length));
    for (let i = 0; i < height; i++) {
      rows.push(cells.map((c) => cell(c.text.split('\n')[i] || '', c.column)).filter((c) => c.text));
    }
  }
  return rows;
}

/** Which kind of Office file this is, from the names of the parts in it. */
function officeType(data) {
  if (data.includes('word/document.xml')) return 'word';
  if (data.includes('xl/workbook.xml')) return 'excel';
  return null;
}

module.exports = { readWord, readExcel, officeType };
