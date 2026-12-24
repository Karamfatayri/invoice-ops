// Finds a French company in the state's register of companies: the "Recherche d'entreprises"
// service of the DINUM, with the data of the Insee and the INPI. It is free and needs no account.
// It allows 7 requests a second from one address, which is this whole server, so answers are kept.
const SERVICE = 'https://recherche-entreprises.api.gouv.fr';
const TIMEOUT_MS = 6000;
const KEEP_MS = 60 * 60 * 1000;
const KEPT_AT_MOST = 500;
const ASKED = 10; // companies asked for in one search
const SHOWN = 5; // companies shown to the customer

const kept = new Map();

/** The register does not answer, or not in a way that we can read. */
class RegisterUnavailable extends Error {}

// Names are compared word by word, without capitals, accents and signs. Legal forms and small words say nothing.
const NO_WORDS = new Set(['sarl', 'sas', 'sasu', 'eurl', 'sa', 'sci', 'snc', 'scop', 'ei', 'eirl', 'societe', 'ste', 'ets', 'etablissement', 'etablissements',
  'de', 'du', 'des', 'la', 'le', 'les', 'et', 'au', 'aux', 'en', 'chez']);
const wordsOf = (name) => new Set((name || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\b[a-z]['’]/g, ' ').replace(/\./g, '')
  .split(/[^a-z0-9]+/).filter((word) => word.length > 1 && !NO_WORDS.has(word)));
const within = (words, others) => words.size > 0 && [...words].every((word) => others.has(word));

const text = (value) => (typeof value === 'string' && value.trim() && !value.includes('NON-DIFFUSIBLE') ? value.trim() : null);
const list = (value) => (Array.isArray(value) ? value : []);
const isOpen = (place) => place?.etat_administratif === 'A';

/** The department of a postcode, or null where the two do not go together simply (Corsica). */
function departmentOf(postcode) {
  if (!/^\d{5}$/.test(postcode || '') || postcode.startsWith('20')) return null;
  return postcode.slice(0, /^9[78]/.test(postcode) ? 3 : 2);
}

/** The register writes an address as one line that ends with the postcode and the town. */
function streetOf(place) {
  const address = text(place.adresse);
  const postcode = text(place.code_postal);
  const end = address && postcode ? address.lastIndexOf(postcode) : -1;
  return end > 0 ? address.slice(0, end).trim() || null : null;
}

/** Every name the register has for a company: its own, its short name and those of its shops. */
function namesOf(item) {
  const places = [item.siege, ...list(item.matching_etablissements)].filter(Boolean);
  return [item.nom_raison_sociale, item.nom_complet, item.sigle, ...places.flatMap((p) => [p.nom_commercial, ...list(p.liste_enseignes)])].map(text).filter(Boolean);
}

/**
 * The search also finds companies by their street or town, so "Boulangerie Martin" brings up a
 * baker in Saint-Martin. A company is only shown if one of its names holds every word of the
 * name that was asked for, or the other way round.
 */
function hasName(item, asked) {
  const wanted = wordsOf(asked);
  return namesOf(item).some((name) => {
    const words = wordsOf(name);
    return within(wanted, words) || within(words, wanted);
  });
}

function toCompany(item, postcode) {
  // A customer's shop can be in one town and its head office in another: the address in the postcode of the invoice is shown
  const place = list(item.matching_etablissements).find((p) => postcode && p.code_postal === postcode && isOpen(p)) || item.siege || {};
  const name = text(item.nom_complet) || text(item.nom_raison_sociale);
  // The name on the door of that shop, when it says more than the name of the company
  const sign = [place.nom_commercial, ...list(place.liste_enseignes)].map(text).find((s) => s && !within(wordsOf(s), wordsOf(name)));
  return {
    siren: item.siren,
    name,
    sign: sign || null,
    street: streetOf(place),
    postcode: text(place.code_postal),
    city: text(place.libelle_commune),
    closed: !isOpen(item),
  };
}

async function ask(params) {
  const url = `${(process.env.COMPANY_REGISTER_URL || SERVICE).replace(/\/+$/, '')}/search?${new URLSearchParams({ ...params, page: 1, per_page: ASKED })}`;
  let res;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    throw new RegisterUnavailable(err.name === 'TimeoutError' ? 'no answer in time' : 'not reachable');
  }
  // The register refuses a search that it finds too short or too vague: nothing is found then
  if (res.status === 400) return [];
  if (!res.ok) throw new RegisterUnavailable(`status ${res.status}`);
  const body = await res.json().catch(() => null);
  if (!Array.isArray(body?.results)) throw new RegisterUnavailable('an answer that cannot be read');
  return body.results.filter((item) => /^\d{9}$/.test(item?.siren || ''));
}

/**
 * Companies that have this name: in the postcode of the invoice, else in its department, else
 * anywhere in France. Open companies come first. `near` says where they were found.
 */
async function findCompanies({ name, postcode }) {
  const wanted = wordsOf(name);
  const place = /^\d{5}$/.test(postcode || '') ? postcode : null;
  if (!wanted.size) return { companies: [], near: null };
  const key = `${[...wanted].sort().join(' ')}|${place || ''}`;
  const known = kept.get(key);
  if (known && known.until > Date.now()) return known.answer;

  const q = String(name).trim().slice(0, 100);
  const department = departmentOf(place);
  const steps = [place && ['postcode', { code_postal: place }], department && ['department', { departement: department }], ['country', {}]].filter(Boolean);
  let answer = { companies: [], near: null };
  for (const [near, filter] of steps) {
    const found = (await ask({ q, ...filter })).filter((item) => hasName(item, q)).map((item) => toCompany(item, place));
    if (!found.length) continue;
    // The order of the register stays, but a closed company is rarely the customer
    answer = { companies: [...found.filter((c) => !c.closed), ...found.filter((c) => c.closed)].slice(0, SHOWN), near };
    break;
  }

  if (kept.size >= KEPT_AT_MOST) kept.delete(kept.keys().next().value);
  kept.set(key, { answer, until: Date.now() + KEEP_MS });
  return answer;
}

module.exports = { findCompanies, RegisterUnavailable, departmentOf, hasName, toCompany };
