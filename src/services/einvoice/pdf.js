// Draws the invoice as a PDF/A-3 page with its XML inside: a Factur-X file.
const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const fontkit = require('@pdf-lib/fontkit');
const {
  PDFDocument, PDFName, PDFHexString, PDFString, AFRelationship, rgb,
  pushGraphicsState, popGraphicsState, setTextRenderingMode, TextRenderingMode,
} = require('pdf-lib');
const { UNITS } = require('./codes');
const { totals, lineCents } = require('./invoice');
const { notes, vatCategory, OPERATIONS } = require('./xml');

const PRODUCER = 'Invoice Ops';
const asset = (name) => fs.readFileSync(path.join(__dirname, 'assets', name));

const PAGE = [595.28, 841.89]; // A4
const MARGIN = 45;
const RIGHT = PAGE[0] - MARGIN;
const BOTTOM = 60;
const INK = rgb(0.1, 0.12, 0.16);
const GREY = rgb(0.4, 0.44, 0.5);
const LINE = rgb(0.82, 0.84, 0.87);

const number = (n, options) => new Intl.NumberFormat('fr-FR', options).format(n).replace(/[\u202f\u00a0]/g, ' ');
const money = (cents) => `${number(cents / 100, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const price = (n) => `${number(n, { minimumFractionDigits: 2, maximumFractionDigits: 6 })} €`;
const day = (iso) => iso.split('-').reverse().join('/');
const spaced = (value, size) => value.replace(new RegExp(`(.{${size}})(?=.)`, 'g'), '$1 ');

/** Writes text down the page and starts a new page when one is full. */
class Writer {
  constructor(pdf, fonts, startPage = true) {
    Object.assign(this, { pdf, ...fonts });
    this.known = new Set(fonts.regular ? fonts.regular.getCharacterSet() : []);
    if (startPage) this.newPage();
  }

  newPage() {
    this.page = this.pdf.addPage(PAGE);
    this.y = PAGE[1] - MARGIN;
  }

  /** PDF/A allows no character that the font cannot draw. The XML keeps the original text. */
  drawable(text) {
    return [...String(text).normalize('NFC')].map((c) => (/\s/.test(c) ? ' ' : this.known.has(c.codePointAt(0)) ? c : '?')).join('');
  }

  text(value, x, y, { size = 9, bold = false, color = INK, right = false } = {}) {
    const text = this.drawable(value);
    const face = bold ? this.bold : this.regular;
    this.page.drawText(text, { x: right ? x - face.widthOfTextAtSize(text, size) : x, y, size, font: face, color });
  }

  wrap(value, width, size = 9, face = this.regular) {
    const lines = [];
    let line = '';
    for (let word of this.drawable(value).split(/ +/)) {
      while (face.widthOfTextAtSize(word, size) > width) { // a word wider than the column
        let end = word.length - 1;
        while (face.widthOfTextAtSize(word.slice(0, end), size) > width) end--;
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, end));
        word = word.slice(end);
      }
      const longer = line ? `${line} ${word}` : word;
      if (face.widthOfTextAtSize(longer, size) > width) { lines.push(line); line = word; } else line = longer;
    }
    return [...lines, line].filter(Boolean);
  }

  rule(y, right = RIGHT) {
    this.page.drawLine({ start: { x: MARGIN, y }, end: { x: right, y }, thickness: 0.6, color: LINE });
  }
}

const TITLES = { invoice: 'Facture', deposit: 'Facture d’acompte', credit: 'Avoir' };
const COLUMNS = { quantity: 345, price: 420, vat: 470, total: RIGHT };

function drawHeadings(w) {
  const style = { size: 8, bold: true, color: GREY };
  w.text('Désignation', MARGIN, w.y, style);
  w.text('Quantité', COLUMNS.quantity, w.y, { ...style, right: true });
  w.text('Prix unitaire HT', COLUMNS.price, w.y, { ...style, right: true });
  w.text('TVA', COLUMNS.vat, w.y, { ...style, right: true });
  w.text('Total HT', COLUMNS.total, w.y, { ...style, right: true });
  w.rule(w.y - 6);
  w.y -= 20;
}

function drawParty(w, title, party, x, width, extra = []) {
  let y = w.y;
  w.text(title, x, y, { size: 8, bold: true, color: GREY });
  y -= 14;
  for (const line of w.wrap(party.name, width, 10.5, w.bold)) { w.text(line, x, y, { size: 10.5, bold: true }); y -= 14; }
  const details = [party.street, `${party.postcode} ${party.city}`, party.legal, party.siren && `SIREN ${spaced(party.siren, 3)}`, party.vatId && `N° TVA ${party.vatId}`, ...extra];
  for (const detail of details.filter(Boolean)) {
    for (const line of w.wrap(detail, width)) { w.text(line, x, y); y -= 12; }
  }
  return y;
}

function draw(w, invoice) {
  const { vat, net, vatTotal, gross, prepaid, due } = totals(invoice);
  const isCredit = invoice.type === 'credit';
  const { deposit } = invoice;

  w.text(TITLES[invoice.type], MARGIN, w.y - 14, { size: 22, bold: true });
  const facts = [
    ['Numéro', invoice.number], ['Date', day(invoice.issueDate)],
    [invoice.paid ? 'Payée le' : 'Échéance', day(invoice.dueDate)],
    ...(invoice.deliveryDate ? [['Livraison ou fin de prestation', day(invoice.deliveryDate)]] : []),
    ...(isCredit ? [['Facture d’origine', `${invoice.originalNumber} du ${day(invoice.originalDate)}`]] : []),
  ];
  let y = w.y;
  for (const [label, value] of facts) {
    w.text(label, 390, y, { color: GREY, right: true });
    for (const line of w.wrap(value, RIGHT - 400)) { w.text(line, 400, y, { bold: true }); y -= 14; }
  }
  w.y = Math.min(y, w.y - 45) - 20;

  const { delivery } = invoice;
  const half = (RIGHT - MARGIN) / 2 - 15;
  const left = drawParty(w, 'VENDEUR', invoice.seller, MARGIN, half);
  const right = drawParty(w, 'CLIENT', invoice.buyer, MARGIN + half + 30, half,
    delivery ? [`Livré à : ${delivery.street}, ${delivery.postcode} ${delivery.city}`] : []);
  w.y = Math.min(left, right) - 22;

  drawHeadings(w);
  for (const line of invoice.lines) {
    const text = w.wrap(line.description, 225);
    text.forEach((part, i) => {
      if (w.y < BOTTOM) { w.newPage(); drawHeadings(w); }
      if (i === 0) {
        w.text(`${number(line.quantity, { maximumFractionDigits: 4 })} ${UNITS[line.unit]}`.trim(), COLUMNS.quantity, w.y, { right: true });
        w.text(price(line.unitPrice), COLUMNS.price, w.y, { right: true });
        w.text(`${number(line.vatRate)} %`, COLUMNS.vat, w.y, { right: true });
        w.text(money(lineCents(line)), COLUMNS.total, w.y, { right: true });
      }
      w.text(part, MARGIN, w.y);
      w.y -= 12;
    });
    w.y -= 6;
  }
  w.rule(w.y + 8);

  const amounts = [
    ['Total HT', money(net)],
    ...vat.map((v) => [`TVA ${number(v.rate)} % sur ${money(v.base)}`, money(v.amount)]),
    ...(vat.length > 1 ? [['Total TVA', money(vatTotal)]] : []),
    ['Total TTC', money(gross), true],
    ...(invoice.paid ? [['Déjà payé', money(gross)]] : []),
    ...(!invoice.paid && prepaid ? [[`Acompte versé${deposit.date ? ` le ${day(deposit.date)}` : ''}${deposit.number ? `, facture ${deposit.number}` : ''}`, money(-prepaid)]] : []),
    [isCredit ? 'Net à rembourser' : prepaid && !invoice.paid ? 'Reste à payer' : 'Net à payer', money(due), true],
  ];
  if (w.y - amounts.length * 15 < BOTTOM) w.newPage();
  w.y -= 8;
  for (const [label, value, bold] of amounts) {
    w.text(label, 470, w.y, { right: true, bold, color: bold ? INK : GREY });
    w.text(value, RIGHT, w.y, { right: true, bold });
    w.y -= 15;
  }

  const exempt = vat.some((v) => v.rate === 0) ? vatCategory(invoice, 0).text : null;
  // The customer's own sentence on late payment often names the 40 € fee already
  const saysFee = /recouvrement/i.test(`${invoice.latePenalty} ${invoice.earlyPayment}`);
  const small = [
    `Nature de l’opération : ${OPERATIONS[invoice.operation]}.`,
    exempt,
    invoice.iban && `Paiement par virement : IBAN ${spaced(invoice.iban, 4)}`,
    // The rules on late payment are for sales between businesses
    ...notes(invoice).filter(([code]) => (!invoice.buyer.person || code === 'AAI') && !(code === 'PMT' && saysFee)).map(([, wording]) => wording),
  ].filter(Boolean);
  w.y -= 14;
  for (const line of small.flatMap((s) => w.wrap(s, RIGHT - MARGIN, 8))) {
    if (w.y < BOTTOM) w.newPage();
    w.text(line, MARGIN, w.y, { size: 8, color: GREY });
    w.y -= 11;
  }

  const pages = w.pdf.getPages();
  pages.forEach((page, i) => {
    w.page = page;
    w.text(`${invoice.number}  ·  ${i + 1}/${pages.length}`, RIGHT, 30, { size: 8, color: GREY, right: true });
  });
}

// Title and author are written in the file twice, and both have to read the same
const plain = (value) => String(value).normalize('NFC').replace(/[^\x20-\x7e\u00a0-\u024f€’–]/g, '?');
const esc = (value) => value.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** Says that the file is a PDF/A-3 and a Factur-X invoice, in the words that both standards ask for. */
function metadata(title, author, date) {
  const property = (name, description) => `<rdf:li rdf:parseType="Resource"><pdfaProperty:name>${name}</pdfaProperty:name><pdfaProperty:valueType>Text</pdfaProperty:valueType><pdfaProperty:category>external</pdfaProperty:category><pdfaProperty:description>${description}</pdfaProperty:description></rdf:li>`;
  return `<?xpacket begin="\ufeff" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"><pdfaid:part>3</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance></rdf:Description>
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title><rdf:Alt><rdf:li xml:lang="x-default">${esc(title)}</rdf:li></rdf:Alt></dc:title><dc:creator><rdf:Seq><rdf:li>${esc(author)}</rdf:li></rdf:Seq></dc:creator></rdf:Description>
<rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/"><xmp:CreatorTool>${PRODUCER}</xmp:CreatorTool><xmp:CreateDate>${date}</xmp:CreateDate><xmp:ModifyDate>${date}</xmp:ModifyDate><pdf:Producer>${PRODUCER}</pdf:Producer></rdf:Description>
<rdf:Description rdf:about="" xmlns:pdfaExtension="http://www.aiim.org/pdfa/ns/extension/" xmlns:pdfaSchema="http://www.aiim.org/pdfa/ns/schema#" xmlns:pdfaProperty="http://www.aiim.org/pdfa/ns/property#"><pdfaExtension:schemas><rdf:Bag><rdf:li rdf:parseType="Resource"><pdfaSchema:schema>Factur-X PDFA Extension Schema</pdfaSchema:schema><pdfaSchema:namespaceURI>urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#</pdfaSchema:namespaceURI><pdfaSchema:prefix>fx</pdfaSchema:prefix><pdfaSchema:property><rdf:Seq>${
    property('DocumentFileName', 'name of the embedded XML invoice file')}${property('DocumentType', 'INVOICE')}${
    property('Version', 'The actual version of the Factur-X XML schema')}${property('ConformanceLevel', 'The conformance level of the embedded Factur-X data')
  }</rdf:Seq></pdfaSchema:property></rdf:li></rdf:Bag></pdfaExtension:schemas></rdf:Description>
<rdf:Description rdf:about="" xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"><fx:DocumentType>INVOICE</fx:DocumentType><fx:DocumentFileName>factur-x.xml</fx:DocumentFileName><fx:Version>1.0</fx:Version><fx:ConformanceLevel>EN 16931</fx:ConformanceLevel></rdf:Description>
</rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
}

async function fonts(pdf) {
  pdf.registerFontkit(fontkit);
  return {
    // The fonts are already small. The `subset` option of pdf-lib loses letters, so it stays off.
    regular: await pdf.embedFont(asset('NotoSans-Regular.ttf')),
    bold: await pdf.embedFont(asset('NotoSans-Bold.ttf')),
  };
}

/** Our own page. */
async function toPdf(invoice, xml, now = new Date()) {
  const pdf = await PDFDocument.create();
  const writer = new Writer(pdf, await fonts(pdf));
  draw(writer, invoice);
  return finish(pdf, writer, invoice, xml, now);
}

/** Puts the pictures of the customer's pages into a new file, with their words behind them. */
async function fromPictures(pictures) {
  const pdf = await PDFDocument.create();
  const writer = new Writer(pdf, await fonts(pdf), false);
  for (const { file, width, height, words } of pictures) {
    writer.page = pdf.addPage([width, height]);
    writer.page.drawImage(await pdf.embedJpg(await fs.promises.readFile(file)), { x: 0, y: 0, width, height });
    // Not shown: the picture already shows the words. This lets a reader search and copy them.
    writer.page.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible));
    for (const word of words) writer.text(word.text, word.x, word.y, { size: Math.min(Math.max(word.size, 4), 40) });
    writer.page.pushOperators(popGraphicsState());
  }
  return { pdf, writer };
}

/**
 * The customer's own page, as `page` from the reader gives it, with `added` written under it:
 * the lines that an e-invoice needs and the page lacks.
 */
async function toPdfWithPage(invoice, xml, page, added, now = new Date()) {
  let pdf;
  let writer;
  if (page.pictures) ({ pdf, writer } = await fromPictures(page.pictures));
  else {
    pdf = await PDFDocument.load(await fs.promises.readFile(page.pdf), { updateMetadata: false });
    writer = new Writer(pdf, added.length ? await fonts(pdf) : {}, false);
  }

  if (added.length) {
    const last = pdf.getPages().at(-1);
    const { width, height } = last.getSize();
    const room = page.pictures ? page.pictures.at(-1).room : page.room;
    const lines = added.flatMap((text) => writer.wrap(text, Math.min(width, PAGE[0]) - 2 * MARGIN, 8));
    const needed = (lines.length + 1) * 11 + 10;
    writer.page = last;
    writer.y = room - 18;
    if (needed > room - 18 - 18 || width < 400 || height < 400) { writer.newPage(); writer.y -= 10; }
    writer.rule(writer.y + 12, Math.min(writer.page.getWidth(), PAGE[0]) - MARGIN);
    writer.text(`Mentions complémentaires de la facture ${invoice.number}`, MARGIN, writer.y, { size: 8, bold: true, color: GREY });
    for (const line of lines) {
      writer.y -= 11;
      if (writer.y < 18) writer.newPage();
      writer.text(line, MARGIN, writer.y, { size: 8, color: GREY });
    }
  }
  return finish(pdf, writer, invoice, xml, now);
}

/** Says what the file is, puts the data inside, and makes it fit for archiving (PDF/A-3). */
async function finish(pdf, writer, invoice, xml, now) {

  // PDF dates have no fractions of a second, and both places must hold the same one
  const date = new Date(Math.floor(now.getTime() / 1000) * 1000);
  const title = plain(`${TITLES[invoice.type]} ${invoice.number}`);
  const author = plain(invoice.seller.name);
  pdf.setTitle(title);
  pdf.setAuthor(author);
  pdf.setCreator(PRODUCER);
  pdf.setProducer(PRODUCER);
  pdf.setCreationDate(date);
  pdf.setModificationDate(date);
  pdf.setLanguage('fr-FR');

  await pdf.attach(Buffer.from(xml), 'factur-x.xml', {
    mimeType: 'text/xml', description: 'Factur-X', creationDate: date, modificationDate: date, afRelationship: AFRelationship.Alternative,
  });

  const { context, catalog } = pdf;
  const xmp = context.stream(Buffer.from(metadata(title, author, date.toISOString().replace('.000Z', 'Z'))), { Type: 'Metadata', Subtype: 'XML' });
  catalog.set(PDFName.of('Metadata'), context.register(xmp));
  // A page that was laid out for archiving already says which colours it uses
  if (!catalog.has(PDFName.of('OutputIntents'))) {
    const profile = context.register(context.flateStream(asset('sRGB.icc'), { N: 3 }));
    catalog.set(PDFName.of('OutputIntents'), context.obj([{
      Type: 'OutputIntent', S: 'GTS_PDFA1', OutputConditionIdentifier: PDFString.of('sRGB'), Info: PDFString.of('sRGB'), DestOutputProfile: profile,
    }]));
  }
  const id = PDFHexString.of(createHash('sha256').update(xml).digest('hex').slice(0, 32));
  context.trailerInfo.ID = context.obj([id, id]);

  return Buffer.from(await pdf.save());
}

module.exports = { toPdf, toPdfWithPage };
