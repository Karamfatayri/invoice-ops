// Seals small secrets before they are stored, such as the consent of a company at the platform
// that sends its invoices, so that a copy of the database alone does not give them away.
// The key comes from SECRETS_KEY. It is only needed once there is something to seal.
const crypto = require('crypto');
const logger = require('./logger');

const MIN_LENGTH = 32;
let key = null;

function theKey() {
  if (key) return key;
  const secret = process.env.SECRETS_KEY || '';
  if (secret.length >= MIN_LENGTH) {
    key = crypto.createHash('sha256').update(secret).digest();
  } else if (process.env.NODE_ENV === 'production') {
    throw new Error(`SECRETS_KEY must be set to a private random value of at least ${MIN_LENGTH} characters. Create one with: openssl rand -hex 32`);
  } else {
    logger.warn('SECRETS_KEY is not set. Using a temporary one, so what is sealed can no longer be read when the server restarts.');
    key = crypto.randomBytes(32);
  }
  return key;
}

/** Seals a text. `purpose` says what it is for: what was sealed for one use does not open for another. */
function seal(text, purpose) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', theKey(), iv);
  cipher.setAAD(Buffer.from(purpose));
  const sealed = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), sealed.toString('base64url')].join('.');
}

/** Opens a sealed text. Gives null when it was sealed with another key or for another purpose, or was changed since. */
function open(value, purpose) {
  const [version, iv, tag, sealed] = String(value ?? '').split('.');
  if (version !== 'v1' || !iv || !tag || sealed === undefined) return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', theKey(), Buffer.from(iv, 'base64url'));
    decipher.setAAD(Buffer.from(purpose));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(sealed, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

module.exports = { seal, open };
