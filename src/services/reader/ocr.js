const fs = require('fs');
const os = require('os');
const path = require('path');
const { piecesToRows } = require('./rows');

// The language files are installed with the app, so no page ever leaves the server.
const LANGUAGES = ['fra', 'eng', 'deu'];
const SIZE = 2340; // about 200 dots per inch on A4: small print in a photo is hard to read below that

// Tesseract looks for all languages in one folder, and each is installed in its own
function languageFolder() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'invoice-ops-ocr-'));
  for (const code of LANGUAGES) {
    const file = `${code}.traineddata.gz`;
    const installed = path.dirname(require.resolve(`@tesseract.js-data/${code}/package.json`));
    fs.symlinkSync(path.join(installed, '4.0.0_best_int', file), path.join(folder, file));
  }
  return folder;
}

/** Enlarges a small photo. A larger one is made smaller, so it does not take minutes. */
async function resize(image) {
  const { createCanvas, loadImage } = require('@napi-rs/canvas');
  const picture = await loadImage(image);
  const scale = SIZE / Math.max(picture.width, picture.height);
  if (Math.abs(scale - 1) < 0.05) return image;
  const canvas = createCanvas(Math.round(picture.width * scale), Math.round(picture.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toBuffer('image/png');
}

/** The words on a page and their places. Lines of a table and stains come out as very small, very high or doubtful signs. */
function pieces({ blocks }) {
  const words = (blocks || []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).flatMap((l) => l.words)
    .map(({ text, confidence, bbox }) => ({ text: text.replace(/^[|[\]]+|[|[\]]+$/g, ''), confidence, ...bbox, height: bbox.y1 - bbox.y0 }))
    .filter((w) => /[\p{L}\p{N}€%&/:–-]/u.test(w.text) && w.confidence > 30);
  const usual = words.map((w) => w.height).sort((a, b) => a - b)[Math.floor(words.length / 2)];
  return words
    .filter((w) => w.height < usual * 3 && !(/^[\p{L}\p{N}]{1,2}$/u.test(w.text) && (w.height > usual * 2 || w.height < usual * 0.6)))
    .map(({ text, x0, x1, y0, y1 }) => ({ text, x0, x1, y: (y0 + y1) / 2, size: usual * 1.4 }));
}

/** Reads pictures of pages into rows of cells. */
async function recognize(images) {
  const { createWorker } = require('tesseract.js');
  const langPath = languageFolder();
  let worker;
  try {
    worker = await createWorker(LANGUAGES, 1, { langPath, cacheMethod: 'none' });
    // Look for text anywhere on the page: by default, Tesseract leaves out cells of a table
    await worker.setParameters({ tessedit_pageseg_mode: '11' });
    const rows = [];
    for (const image of images) {
      const { data } = await worker.recognize(await resize(image), { rotateAuto: true }, { blocks: true, text: false });
      rows.push(...piecesToRows(pieces(data)));
    }
    return rows;
  } finally {
    if (worker) await worker.terminate();
    fs.rmSync(langPath, { recursive: true, force: true });
  }
}

module.exports = { recognize };
