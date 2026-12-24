const fs = require('fs');
const { readPdf } = require('./pdf');
const { recognize } = require('./ocr');
const { parseXml } = require('./xml');
const { parseText } = require('./text');
const { readWord, readExcel, officeType } = require('./office');
const { rowsToText } = require('./rows');
const { readDocument } = require('./document');
const { preparePage } = require('./page');

function detectType(data) {
  if (data.subarray(0, 1024).includes('%PDF-')) return 'pdf';
  if (data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image';
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image';
  if (/^[\s\uFEFF]*</.test(data.subarray(0, 200).toString('utf8'))) return 'xml';
  if (data.subarray(0, 4).equals(Buffer.from('PK\x03\x04')) && officeType(data)) return officeType(data);
  throw new Error('Unknown file type');
}

async function read({ filePath, ownName, withLines, pageDir }) {
  const data = fs.readFileSync(filePath);
  const type = detectType(data);
  if (pageDir) return { page: await preparePage(data, type, pageDir) };

  // The rows are only worked out when the caller needs the lines and addresses as well
  const fromRows = (source, rows, text = rowsToText(rows)) => {
    const parsed = parseText(text, { ownName });
    return { source, ...parsed, ...(withLines && { document: readDocument(rows, { ...parsed, source }) }) };
  };

  if (type === 'xml') return { source: 'xml', ...parseXml(data.toString('utf8')) };
  if (type === 'word') return fromRows('word', readWord(data));
  if (type === 'excel') return fromRows('excel', readExcel(data));
  if (type === 'image') return { ...await fromPicture([data]), source: 'photo' };

  const pdf = await readPdf(data);
  if (pdf.xml) {
    try {
      const { mentions, document } = fromRows('pdf-text', pdf.rows);
      return { source: 'pdf-xml', ...parseXml(pdf.xml), mentions, ...(document && { document }) };
    } catch { /* the attached XML is not a usable invoice, so read the page instead */ }
  }
  if (pdf.text) return fromRows('pdf-text', pdf.rows, pdf.text);
  return fromPicture(await pdf.renderPages());

  async function fromPicture(images) {
    return fromRows('ocr', await recognize(images));
  }
}

process.on('message', (request) => {
  read(request)
    .then((result) => process.send({ result }))
    .catch((err) => process.send({ error: String(err && err.message) }));
});
