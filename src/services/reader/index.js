// Reads an invoice file. The file comes from outside, so it is opened in a separate
// process with limited memory and time, and without access to the app's secrets.
const { fork } = require('child_process');
const path = require('path');
const logger = require('../../utils/logger');

const TIMEOUT_MS = 60000;
const MAX_RUNNING = 2;
const MAX_WAITING = 10;

let running = 0;
const waiting = [];

function fail(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

/** Reads the main details, and with `withLines` also the invoice lines and addresses. */
function readInvoice(filePath, { ownName, withLines = false, pageDir } = {}) {
  return new Promise((resolve, reject) => {
    if (waiting.length >= MAX_WAITING) {
      return reject(fail('Many invoices are being read right now. Please try again in a minute.', 503));
    }
    waiting.push({ filePath, ownName, withLines, pageDir, resolve, reject });
    next();
  });
}

function next() {
  if (running >= MAX_RUNNING || waiting.length === 0) return;
  running++;
  const { filePath, ownName, withLines, pageDir, resolve, reject } = waiting.shift();

  const child = fork(path.join(__dirname, 'worker.js'), [], {
    env: { PATH: process.env.PATH },
    execArgv: ['--max-old-space-size=512'],
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });

  let settled = false;
  const finish = (settle, value) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    child.kill('SIGKILL');
    running--;
    settle(value);
    next();
  };

  const timer = setTimeout(() => {
    finish(reject, fail('This file took too long to read. Try a smaller or clearer file.', 422));
  }, TIMEOUT_MS);

  child.on('message', (message) => {
    if (message.result) return finish(resolve, message.result);
    logger.warn('Invoice could not be read', { reason: message.error });
    finish(reject, fail('This file could not be opened. Check that it is a valid PDF, Word (.docx), Excel (.xlsx), PNG, JPG or XML file without a password.', 422));
  });
  child.on('error', (err) => finish(reject, err));
  child.on('exit', () => finish(reject, fail('This file could not be read.', 422)));

  child.send({ filePath: path.resolve(filePath), ownName, withLines, pageDir: pageDir && path.resolve(pageDir) });
}

/** Gets the page of an uploaded invoice ready to be kept as the visible page. See page.js. */
const preparePage = async (filePath, pageDir) => (await readInvoice(filePath, { pageDir })).page;

module.exports = { readInvoice, preparePage };
