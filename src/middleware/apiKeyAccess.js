const LEVELS = { read: 1, write: 2, admin: 3 };
const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Checks what an API key may do. People who are logged in are not affected.
 * @param {object} options
 * @param {'read'|'write'|'admin'} options.read - needed to read
 * @param {'read'|'write'|'admin'} options.write - needed to change anything
 */
function apiKeyAccess({ read = 'read', write = 'write' } = {}) {
  return (req, res, next) => {
    if (!req.apiKey) return next();

    const needed = READ_METHODS.includes(req.method) ? read : write;
    const granted = Math.max(0, ...req.apiKey.permissions.map((p) => LEVELS[p] || 0));
    if (granted < LEVELS[needed]) {
      return res.status(403).json({ error: `This API key does not have the "${needed}" permission` });
    }
    next();
  };
}

module.exports = apiKeyAccess;
