const fs = require('fs');
const { readPdf } = require('./pdf');
const { recognize } = require('./ocr');
const { parseXml } = require('./xml');
const { parseText } = require('./text');

function detectType(data) {
  if (data.subarray(0, 1024).includes('%PDF-')) return 'pdf';
  if (data.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image';
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image';
  if (/^[\s\uFEFF]*</.test(data.subarray(0, 200).toString('utf8'))) return 'xml';
  throw new Error('Unknown file type');
}

async function read({ filePath, ownName }) {
  const data = fs.readFileSync(filePath);
  const type = detectType(data);

  if (type === 'xml') return { source: 'xml', ...parseXml(data.toString('utf8')) };
  if (type === 'image') return { source: 'ocr', ...parseText(await recognize([data]), { ownName }) };

  const pdf = await readPdf(data);
  if (pdf.xml) {
    try {
      const parsed = parseText(pdf.text, { ownName });
      return { source: 'pdf-xml', ...parseXml(pdf.xml), mentions: parsed.mentions };
    } catch { /* the attached XML is not a usable invoice, so read the page instead */ }
  }
  if (pdf.text) return { source: 'pdf-text', ...parseText(pdf.text, { ownName }) };
  return { source: 'ocr', ...parseText(await recognize(await pdf.renderPages()), { ownName }) };
}

process.on('message', (request) => {
  read(request)
    .then((result) => process.send({ result }))
    .catch((err) => process.send({ error: String(err && err.message) }));
});
