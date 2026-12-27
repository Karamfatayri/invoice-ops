// Links an account of this app to one of OUR OWN test companies at the platform, so that
// sending can be tried from the screen. It only takes a company in the platform's test mode,
// where nothing reaches a real company. A customer never links this way: its keys are its own,
// and the platform's terms forbid handing them to someone else.
//
//   node scripts/platform-link-test.js <email of the account> [seller|buyer]
//   node scripts/platform-link-test.js <email of the account> remove
//
// It reads the keys of the company's application from SUPERPDP_SELLER_CLIENT_ID and
// SUPERPDP_SELLER_CLIENT_SECRET (or ..._BUYER_...), and needs the same SECRETS_KEY as the server.
require('dotenv').config();
const { User } = require('../src/models');
const Platform = require('../src/models/platform');
const platform = require('../src/services/platform/superpdp');

async function main() {
  const [email, which = 'seller'] = process.argv.slice(2);
  if (!email || !['seller', 'buyer', 'remove'].includes(which)) throw new Error('Use: node scripts/platform-link-test.js <email of the account> [seller|buyer|remove]');
  const user = User.findByEmail(email.trim().toLowerCase());
  if (!user) throw new Error(`No account has the email ${email}`);
  const tenantId = user.tenant_id;

  if (which === 'remove') {
    Platform.removeLink(tenantId);
    console.log('This account is no longer linked to the platform.');
    return;
  }
  if ((process.env.SECRETS_KEY || '').length < 32) throw new Error('Set SECRETS_KEY to the value that the server uses: the keys are stored sealed with it.');
  const name = which.toUpperCase();
  const application = { clientId: process.env[`SUPERPDP_${name}_CLIENT_ID`], clientSecret: process.env[`SUPERPDP_${name}_CLIENT_SECRET`] };
  if (!application.clientId || !application.clientSecret) throw new Error(`SUPERPDP_${name}_CLIENT_ID and SUPERPDP_${name}_CLIENT_SECRET are not set.`);

  const company = await platform.company({ id: `link-test:${tenantId}`, ...application });
  if (company.env !== 'sandbox') throw new Error(`${company.formal_name} is not in the platform's test mode. This script only links test companies.`);
  Platform.saveLink(tenantId, { kind: 'application', secret: application, company: { id: company.id, number: company.number, name: company.formal_name, test: true } });
  console.log(`This account now sends through the platform as ${company.formal_name} (${company.number}), in test mode.`);
  console.log('The seller on an invoice must have this number as its SIREN for the platform to take it.');
}

main().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
