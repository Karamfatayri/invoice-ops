const Client = require('../models/client');

/**
 * Lets an accounting office work in the account of a client, named in the X-Client-Id header.
 * Only the routes that use this accept the header: `auth` refuses it everywhere else, so
 * settings, payment and keys of a client stay out of reach.
 */
function clientAccess(req, res, next) {
  const clientId = req.headers['x-client-id'];
  if (!clientId) return next();
  if (!Client.hasAccess(req.user.tenantId, clientId)) {
    return res.status(403).json({ error: 'You do not have access to this client', code: 'client_access' });
  }
  // The office pays for what it does for its clients
  req.user = { ...req.user, tenantId: clientId, billingTenantId: req.user.tenantId };
  next();
}

module.exports = clientAccess;
