// Gets the customer's own invoice page ready to become the visible page of the e-invoice.
// Runs in the reader's separate process, because the file comes from outside.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { unzipSync, zipSync, strFromU8, strToU8 } = require('fflate');
const { readWord, readExcel } = require('./office');
const { rowsToText } = require('./rows');
const { parseText, datesIn } = require('./text');

const MAX_PAGES = 10;
const PAGE_WIDTH = 595.28; // A4, in points
const PICTURE_SIZE = 1754; // about 150 dots per inch on A4: sharp on paper, and a small file
const OFFICE_TIMEOUT_MS = 45000;
const MAX_PART_BYTES = 30 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 60 * 1024 * 1024;

// Word and Excel files are laid out by LibreOffice, if it is installed
const OFFICE = ['soffice', 'libreoffice'];
const FILTERS = { word: 'writer_pdf_Export', excel: 'calc_pdf_Export' };
// Fit for archiving (PDF/A-3)
const option = (type, value) => `{"type":"${type}","value":"${value}"}`;
const PDF_A3 = `{"SelectPdfVersion":${option('long', 3)},"UseTaggedPDF":${option('boolean', false)},"ExportBookmarks":${option('boolean', false)}}`;

// A profile that runs no macros, follows no links out of the document, and shows the numbers
// that the file holds instead of working them out again. Excel writes dates and amounts in the
// way of the country of the computer. These are French invoices: 05/10/2026 and 1 234,50, on A4.
const setting = (folder, name, value) => `<item oor:path="/org.openoffice.${folder}"><prop oor:name="${name}" oor:op="fuse"><value>${value}</value></prop></item>`;
const PROFILE = `<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
${setting('Office.Common/Security/Scripting', 'MacroSecurityLevel', 3)}${setting('Office.Common/Security/Scripting', 'DisableMacrosExecution', 'true')}${setting('Office.Common/Security/Scripting', 'BlockUntrustedRefererLinks', 'true')}
${setting('Office.Calc/Content/Update', 'Link', 2)}${setting('Office.Writer/Content/Update', 'Link', 0)}${setting('Office.Calc/Formula/Load', 'OOXMLRecalcMode', 1)}
${setting('Setup/L10N', 'ooSetupSystemLocale', 'fr-FR')}
</oor:items>`;

const UNSAFE_PART = /vbaProject|activeX|oleObject|embeddings\//i;

/**
 * A file that fetches something from elsewhere when it is opened, or that holds a program or
 * another file, is not laid out. Links that a reader has to click are fine.
 */
function isSafeOfficeFile(data) {
  let safe = true;
  const parts = unzipSync(new Uint8Array(data), {
    filter: (f) => {
      if (UNSAFE_PART.test(f.name) || (f.name.endsWith('.rels') && f.originalSize > MAX_PART_BYTES)) safe = false;
      return safe && f.name.endsWith('.rels');
    },
  });
  return safe && Object.values(parts).every((content) => {
    const external = strFromU8(content).match(/<Relationship\b[^>]*TargetMode\s*=\s*["']External["'][^>]*>/gi) || [];
    return external.every((link) => /Type\s*=\s*["'][^"']*\/hyperlink["']/i.test(link));
  });
}

/**
 * Makes a sheet fit the width of the paper, as "fit to page" does in Excel, unless the file sets
 * its own scale. Without it, a sheet that is a little too wide loses its last column to another page.
 */
function fitToWidth(xml) {
  const root = /<((?:[\w.-]+:)?)worksheet\b[^>]*>/.exec(xml);
  if (!root) return xml;
  const p = root[1];
  const tag = (name) => new RegExp(`<${p}${name}\\b[^>]*?(/?)>`);
  const setup = tag('pageSetup').exec(xml);
  const scale = setup && /\sscale\s*=\s*["'](\d+)["']/.exec(setup[0]);
  const fits = new RegExp(`<${p}pageSetUpPr\\b[^>]*\\sfitToPage\\s*=\\s*["'](1|true)["']`).test(xml);
  if (fits || (scale && scale[1] !== '100')) return xml; // the file says how it is printed

  const flag = `<${p}pageSetUpPr fitToPage="1"/>`;
  let out = xml;
  if (tag('pageSetUpPr').test(out)) out = out.replace(tag('pageSetUpPr'), flag);
  else if (!tag('sheetPr').test(out)) out = out.replace(root[0], `${root[0]}<${p}sheetPr>${flag}</${p}sheetPr>`);
  else out = out.replace(tag('sheetPr'), (m, empty) => (empty ? `${m.slice(0, -2)}>${flag}</${p}sheetPr>` : m)).replace(new RegExp(`(?<!${flag})</${p}sheetPr>`), `${flag}</${p}sheetPr>`);

  const fit = ' fitToWidth="1" fitToHeight="0"';
  if (setup) {
    return out.replace(tag('pageSetup'), (m) => m.replace(/\s(scale|fitToWidth|fitToHeight)\s*=\s*(["'])[^"']*\2/g, '').replace(/\s*(\/?)>$/, `${fit}$1>`));
  }
  // The parts of a sheet come in a fixed order: the page set-up follows the margins
  const margins = tag('pageMargins').exec(out);
  const later = new RegExp(`<${p}(headerFooter|rowBreaks|colBreaks|customProperties|cellWatches|ignoredErrors|smartTags|drawing|legacyDrawing|legacyDrawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\\b|</${p}worksheet>`).exec(out);
  const at = margins ? margins.index + margins[0].length : later ? later.index : -1;
  // A sheet that says nothing about its paper is printed on that of the computer: A4 (9) in France
  return at < 0 ? xml : `${out.slice(0, at)}<${p}pageSetup paperSize="9"${fit}/>${out.slice(at)}`;
}

/**
 * A sheet shows what it showed when it was saved: the results stay and the formulas go. Otherwise
 * a date written as "today" would change, and so would anything that is looked up on another sheet.
 */
function withoutFormulas(xml) {
  const p = /<((?:[\w.-]+:)?)worksheet\b/.exec(xml)?.[1] ?? '';
  const cell = new RegExp(`<${p}c\\b(?:[^>/]|/(?!>))*>[^]*?</${p}c>`, 'g');
  const formula = new RegExp(`<${p}f\\b[^>]*/>|<${p}f\\b[^>]*>[^<]*</${p}f>`, 'g');
  const result = new RegExp(`<${p}v[\\s>]`);
  return xml.replace(cell, (c) => (result.test(c) ? c.replace(formula, '') : c));
}

const EMPTY_SHEET = '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData/></worksheet>';

/**
 * The Excel file as it is laid out, or null when its page cannot be kept. Every sheet that can be
 * seen is printed, so the workbook must hold the invoice on one sheet and nothing on the others.
 * Hidden sheets are emptied: notes or a list of customers must never reach an invoice.
 */
function excelForLayout(data) {
  let size = 0;
  const parts = unzipSync(new Uint8Array(data), { filter: (f) => { size += f.originalSize; return size <= MAX_UNPACKED_BYTES; } });
  if (size > MAX_UNPACKED_BYTES || !parts['xl/workbook.xml'] || !parts['xl/_rels/workbook.xml.rels']) return null;

  const attribute = (element, name) => new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`).exec(element)?.[1] ?? '';
  const targets = new Map((strFromU8(parts['xl/_rels/workbook.xml.rels']).match(/<Relationship\b[^>]*>/g) || []).map((r) => [attribute(r, 'Id'), attribute(r, 'Target')]));
  const sheets = strFromU8(parts['xl/workbook.xml']).match(/<(?:[\w.-]+:)?sheet\b[^>]*>/g) || [];
  let filled = 0;
  for (const sheet of sheets) {
    const target = targets.get(attribute(sheet, '[\\w.-]+:id')) || '';
    const name = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    if (!parts[name]) return null;
    const isWorksheet = /^xl\/worksheets\/[^/]+\.xml$/.test(name);
    const xml = isWorksheet ? strFromU8(parts[name]) : '';
    if (/hidden/i.test(attribute(sheet, 'state'))) {
      if (!isWorksheet) return null;
      parts[name] = strToU8(EMPTY_SHEET);
      continue;
    }
    // A chart on a sheet of its own, a cell with something in it, or a picture
    if (!isWorksheet || /<(?:[\w.-]+:)?(v|is|f|drawing|legacyDrawing|picture)\b/.test(xml)) filled++;
    if (isWorksheet) parts[name] = strToU8(fitToWidth(withoutFormulas(xml)));
  }
  return filled === 1 ? Buffer.from(zipSync(parts)) : null;
}

/** The Word file as it is laid out, or null when it would be printed with the marks of changes that are still tracked. */
function wordForLayout(data) {
  const { 'word/document.xml': body } = unzipSync(new Uint8Array(data), { filter: (f) => f.name === 'word/document.xml' && f.originalSize <= MAX_PART_BYTES });
  return body && !/<w:(ins|del|moveFrom|moveTo)\b/.test(strFromU8(body)) ? data : null;
}

/** Runs a program in its own group, so that a stop also reaches what it started. */
function run(command, args, { timeout, ...options }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, detached: true, stdio: 'ignore' });
    const stop = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { /* already gone */ } };
    const timer = setTimeout(() => { stop(); reject(new Error('The layout took too long')); }, timeout);
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('exit', (code) => { clearTimeout(timer); stop(); if (code === 0) resolve(); else reject(new Error(`Layout failed (${code})`)); });
  });
}

async function officeToPdf(data, type, outDir) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'invoice-ops-office-'));
  try {
    fs.mkdirSync(path.join(work, 'profile', 'user'), { recursive: true });
    fs.writeFileSync(path.join(work, 'profile', 'user', 'registrymodifications.xcu'), PROFILE);
    // The file gets a name of ours, with the ending that fits what it is
    const source = path.join(work, `invoice.${type === 'word' ? 'docx' : 'xlsx'}`);
    fs.writeFileSync(source, data);
    const args = [`-env:UserInstallation=file://${path.join(work, 'profile')}`, '--headless', '--norestore', '--nolockcheck', '--nodefault',
      '--convert-to', `pdf:${FILTERS[type]}:${PDF_A3}`, '--outdir', work, source];
    const options = { timeout: OFFICE_TIMEOUT_MS, env: { PATH: process.env.PATH, HOME: work, TMPDIR: work }, cwd: work };
    let missing = true;
    for (const command of OFFICE) {
      try { await run(command, args, options); missing = false; break; } catch (err) { if (err.code !== 'ENOENT') throw err; }
    }
    if (missing) return null;
    const target = path.join(outDir, 'page.pdf');
    fs.copyFileSync(path.join(work, 'invoice.pdf'), target);
    return target;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/** Every number in a text, read the French and the English way: 1 234,50 or 1,234.50 or 1234.5, in cents. */
function numbersIn(text) {
  const found = new Set();
  for (const [token] of text.matchAll(/\d{1,3}(?:[ \u00a0\u202f'’.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?/g)) {
    const digits = token.replace(/[ \u00a0\u202f'’]/g, '');
    // The last point or comma can be the decimal sign, or they can all stand between thousands
    const last = Math.max(digits.lastIndexOf(','), digits.lastIndexOf('.'));
    found.add(Number(digits.replace(/[.,]/g, '')) * 100);
    if (last > 0) found.add(Math.round(Number(`${digits.slice(0, last).replace(/[.,]/g, '')}.${digits.slice(last + 1)}`) * 100));
  }
  return found;
}

/**
 * LibreOffice lays a file out in its own way: a column can be too narrow for its amount, which
 * then shows as ###, and a date can be written anew. Its page is kept only if it shows the number,
 * the dates and the totals that we read in the file.
 */
function showsTheInvoice(pageText, fileText) {
  const { fields, payment } = parseText(fileText);
  if (pageText.includes('###') && !fileText.includes('###')) return false;
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
  const dates = new Set(pageText.split('\n').flatMap(datesIn));
  const numbers = numbersIn(pageText);
  const shown = (amount) => numbers.has(Math.round(Math.abs(amount) * 100));
  const found = (list) => list.filter((value) => value !== null && value !== undefined);
  // The VAT can be the sum of several lines, and the total can come from a deposit and what is left to pay
  const toPay = found([fields.amount, payment.due]);
  return (!fields.invoiceNumber || plain(pageText).includes(plain(fields.invoiceNumber)))
    && found([fields.date, fields.dueDate]).every((date) => dates.has(date))
    && found([fields.netAmount, payment.deposit?.amount]).every(shown)
    && (!toPay.length || toPay.some(shown));
}

/** How many pages a PDF has, and how much room is left under the last line of text, in points. */
async function measure(data) {
  const { openPdf } = require('./pdf');
  const doc = await openPdf(data);
  const page = await doc.getPage(doc.numPages);
  const lowest = Math.min(...(await page.getTextContent()).items.filter((i) => i.str.trim()).map((i) => i.transform[5]));
  const [, bottom, , top] = page.view;
  return { pages: doc.numPages, room: Number.isFinite(lowest) && page.rotate === 0 ? Math.max(0, lowest - bottom) : 0, height: top - bottom };
}

/** Each page of a PDF as a picture, with its words, so that they can still be searched and copied. */
async function pdfToPictures(data, outDir) {
  const { createCanvas } = require('@napi-rs/canvas');
  const { openPdf } = require('./pdf');
  const doc = await openPdf(data);
  if (doc.numPages > MAX_PAGES) return null;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const size = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: PICTURE_SIZE / Math.max(size.width, size.height) });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    const file = path.join(outDir, `page-${n}.jpg`);
    fs.writeFileSync(file, canvas.toBuffer('image/jpeg', 88));

    // Where each piece of text is, counted from the bottom left of the page as it is shown
    const words = (await page.getTextContent()).items.filter((i) => i.str.trim()).slice(0, 5000).map((i) => {
      const [x, y] = size.convertToViewportPoint(i.transform[4], i.transform[5]);
      return { text: i.str, x, y: size.height - y, size: Math.abs(i.height) || 10 };
    });
    const lowest = Math.min(size.height, ...words.map((w) => w.y));
    pages.push({ file, width: size.width, height: size.height, words, room: words.length ? Math.max(0, lowest) : 0 });
  }
  return pages;
}

/** A photo or scan, on a page as wide as A4. */
async function pictureToPage(data, outDir) {
  const { createCanvas, loadImage } = require('@napi-rs/canvas');
  const picture = await loadImage(data);
  const scale = Math.min(1, PICTURE_SIZE / Math.max(picture.width, picture.height));
  const canvas = createCanvas(Math.round(picture.width * scale), Math.round(picture.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const file = path.join(outDir, 'page-1.jpg');
  fs.writeFileSync(file, canvas.toBuffer('image/jpeg', 88));
  return [{ file, width: PAGE_WIDTH, height: PAGE_WIDTH * (canvas.height / canvas.width), words: [], room: 0 }];
}

/**
 * Writes the page into `outDir` and says what is there: { pdf, pages, room } for a PDF that is
 * already fit for archiving, { pictures } for pages to put into a new PDF, or null when the
 * page cannot be kept.
 */
async function preparePage(data, type, outDir) {
  if (type === 'image') return { pictures: await pictureToPage(data, outDir) };
  if (type === 'pdf') {
    const pictures = await pdfToPictures(data, outDir);
    return pictures && { pictures };
  }
  if (!FILTERS[type] || !isSafeOfficeFile(data)) return null;
  const file = type === 'excel' ? excelForLayout(data) : wordForLayout(data);
  const pdf = file && await officeToPdf(file, type, outDir);
  if (!pdf) return null;
  const laidOut = fs.readFileSync(pdf);
  const { readPdf } = require('./pdf');
  const fileText = rowsToText(type === 'excel' ? readExcel(data) : readWord(data));
  if (!showsTheInvoice(rowsToText((await readPdf(laidOut)).rows), fileText)) return null;
  const { pages, room, height } = await measure(laidOut);
  return pages > MAX_PAGES ? null : { pdf, room, height };
}

module.exports = { preparePage, isSafeOfficeFile, fitToWidth, excelForLayout, wordForLayout, showsTheInvoice };
