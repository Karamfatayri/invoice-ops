// Asks the state's directory of e-invoice addresses (the "annuaire de la facturation électronique"
// of the tax office) whether a company can receive e-invoices, and at which address. Only
// registered platforms read that directory. One of them, SUPER PDP, lets anyone look a company up
// without an account: https://www.superpdp.tech/documentation/7
// It allows 20 requests a second from one address, which is this whole server, so answers are kept.
const { agent } = require('../../utils/agent');
const { isAddressOf } = require('../einvoice/invoice');

const SERVICE = 'https://api.superpdp.tech';
const TIMEOUT_MS = 6000;
const KEEP_MS = 15 * 60 * 1000; // not for long: a company can change its platform any day
const KEEP_NONE_MS = 60 * 1000; // and shorter without an address: the customer may be choosing one right now
const KEPT_AT_MOST = 500;
const SHOWN = 200; // addresses given to choose from. A large group has many: one for each site or department.
const FRENCH = '0225:'; // how the network of the platforms names the French directory

const kept = new Map();

/** The directory does not answer, or not in a way that we can read. */
class DirectoryUnavailable extends Error {}

const text = (value) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 200) : null);

async function ask(list, siren) {
  const url = `${(process.env.E_DIRECTORY_URL || SERVICE).replace(/\/+$/, '')}/v1.beta/french_directory/${list}?${new URLSearchParams({ number: siren })}`;
  let res;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': agent() }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw new DirectoryUnavailable(err.name === 'TimeoutError' ? 'no answer in time' : 'not reachable');
  }
  if (!res.ok) throw new DirectoryUnavailable(`status ${res.status}`);
  const body = await res.json().catch(() => null);
  if (!Array.isArray(body?.data)) throw new DirectoryUnavailable('an answer that cannot be read');
  return body.data;
}

const rank = (siren, address) => (address === siren ? 0 : /^\d{9}_\d{14}$/.test(address) ? 1 : 2);

/**
 * Where the company with this SIREN receives its e-invoices.
 * `listed`: the directory knows the company, so it has to receive e-invoices.
 * `addresses`: its addresses in use. The SIREN alone comes first: it is the usual one.
 * `more`: how many addresses are left out of a very long list.
 * A listed company without an address has not chosen its platform yet, and cannot receive one.
 */
async function addressesOf(siren) {
  const known = kept.get(siren);
  if (known && known.until > Date.now()) return known.answer;

  const entries = (await ask('entries', siren)).filter((entry) => entry?.company?.number === siren);
  // A company without any address may still be in the directory
  const company = entries[0]?.company || (await ask('companies', siren)).find((c) => c?.number === siren) || null;
  const addresses = [...new Set(entries
    .filter((entry) => entry.is_active === true && typeof entry.identifier === 'string' && entry.identifier.startsWith(FRENCH))
    .map((entry) => entry.identifier.slice(FRENCH.length))
    .filter((address) => isAddressOf(siren, address)))]
    .sort((a, b) => rank(siren, a) - rank(siren, b));

  const answer = { listed: Boolean(company), name: text(company?.formal_name), addresses: addresses.slice(0, SHOWN), more: Math.max(addresses.length - SHOWN, 0) };
  kept.delete(siren);
  if (kept.size >= KEPT_AT_MOST) kept.delete(kept.keys().next().value);
  kept.set(siren, { until: Date.now() + (addresses.length ? KEEP_MS : KEEP_NONE_MS), answer });
  return answer;
}

module.exports = { addressesOf, DirectoryUnavailable };
