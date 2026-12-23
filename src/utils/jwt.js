const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const logger = require('./logger');

const EXPIRES = process.env.JWT_EXPIRES_IN || '7d';
const MIN_LENGTH = 32;
// Values that have been published in this repository and can never be used.
const PUBLISHED = ['dev-fallback-secret', 'change-me-to-a-random-64-char-string-in-production'];

function loadSecret() {
  const secret = process.env.JWT_SECRET || '';
  if (secret.length >= MIN_LENGTH && !PUBLISHED.includes(secret)) return secret;

  if (process.env.NODE_ENV === 'production') {
    throw new Error(`JWT_SECRET must be set to a private random value of at least ${MIN_LENGTH} characters. Create one with: openssl rand -hex 32`);
  }
  logger.warn('JWT_SECRET is not set. Using a temporary one, so everyone is signed out when the server restarts.');
  return crypto.randomBytes(32).toString('hex');
}

const SECRET = loadSecret();

function signToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: EXPIRES, algorithm: 'HS256' });
}

function verifyToken(token) {
  return jwt.verify(token, SECRET, { algorithms: ['HS256'] });
}

module.exports = { signToken, verifyToken };
