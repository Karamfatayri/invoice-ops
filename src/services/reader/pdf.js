const path = require('path');
const { rowsToText, piecesToRows } = require('./rows');

const MAX_PAGES = 10;
const MAX_OCR_PAGES = 3;
const MIN_TEXT = 40; // fewer characters than this means the pages are pictures

const assets = path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), '/');

async function openPdf(data) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjs.getDocument({
    data: new Uint8Array(data),
    verbosity: 0,
    standardFontDataUrl: path.join(assets, 'standard_fonts/'),
    cMapUrl: path.join(assets, 'cmaps/'),
    cMapPacked: true,
    wasmUrl: path.join(assets, 'wasm/'),
    maxImageSize: 50e6,
  }).promise;
}

async function readPdf(data) {
  const doc = await openPdf(data);

  const rows = [];
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
    const page = await doc.getPage(n);
    rows.push(...toRows((await page.getTextContent()).items));
  }
  const text = rowsToText(rows);

  return {
    xml: await findInvoiceXml(doc),
    rows,
    text: text.replace(/\s/g, '').length >= MIN_TEXT ? text : null,
    renderPages: () => renderPages(doc),
  };
}

/** The pieces of text on a page. PDF counts the height from the bottom, so it is turned around. */
function toRows(items) {
  return piecesToRows(items
    .filter((i) => i.str && i.str.trim())
    .map((i) => ({ text: i.str, x0: i.transform[4], x1: i.transform[4] + i.width, y: -i.transform[5], size: Math.abs(i.height) || 10 })));
}

async function findInvoiceXml(doc) {
  const attachments = await doc.getAttachments();
  if (!attachments) return null;
  const entries = attachments instanceof Map ? [...attachments.values()] : Object.values(attachments);
  for (const file of entries) {
    if (!/\.xml$/i.test(file.filename || '')) continue;
    const content = file.content || (doc.getAttachmentContent && await doc.getAttachmentContent(file.id ?? file.filename));
    if (!content) continue;
    const xml = Buffer.from(content).toString('utf8');
    if (/<(\w+:)?(CrossIndustryInvoice|CrossIndustryDocument|Invoice|CreditNote)[\s>]/.test(xml)) return xml;
  }
  return null;
}

async function renderPages(doc) {
  const { createCanvas } = require('@napi-rs/canvas');
  const images = [];
  for (let n = 1; n <= Math.min(doc.numPages, MAX_OCR_PAGES); n++) {
    const page = await doc.getPage(n);
    const size = page.getViewport({ scale: 1 });
    // About 200 dots per inch on A4, and never larger than that in pixels
    const viewport = page.getViewport({ scale: 2340 / Math.max(size.width, size.height) });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
    images.push(canvas.toBuffer('image/png'));
  }
  return images;
}

module.exports = { readPdf, openPdf };
