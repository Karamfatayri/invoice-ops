// How this program names itself to the outside services that it asks, which they request: the
// state's register of companies and the directory of e-invoice addresses.
const { name, version } = require('../../package.json');

/** The name of this app and, when it is an https address, APP_URL. OUTBOUND_AGENT replaces both. */
const agent = () => process.env.OUTBOUND_AGENT || `${name}/${version}${/^https:\/\//.test(process.env.APP_URL || '') ? ` (+${process.env.APP_URL})` : ''}`;

module.exports = { agent };
