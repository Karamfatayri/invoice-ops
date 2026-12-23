const fs = require('fs');
const os = require('os');
const path = require('path');

// The language files are installed with the app, so no page ever leaves the server.
const LANGUAGES = ['fra', 'eng', 'deu'];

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

async function recognize(images) {
  const { createWorker } = require('tesseract.js');
  const langPath = languageFolder();
  let worker;
  try {
    worker = await createWorker(LANGUAGES, 1, { langPath, cacheMethod: 'none' });
    // Keep the gaps between columns, which separate a label from its amount
    await worker.setParameters({ preserve_interword_spaces: '1' });
    const pages = [];
    for (const image of images) pages.push((await worker.recognize(image)).data.text);
    return pages.join('\n');
  } finally {
    if (worker) await worker.terminate();
    fs.rmSync(langPath, { recursive: true, force: true });
  }
}

module.exports = { recognize };
