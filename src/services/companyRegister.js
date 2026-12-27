// Finds a French company in the state's register of companies: the "Recherche d'entreprises"
// service of the DINUM, with the data of the Insee and the INPI. It is free and needs no account.
// Its rules are at https://recherche-entreprises.api.gouv.fr/docs/ : 7 requests a second from one
// address, which is this whole server, and fewer when it is busy, so answers are kept.
const { setTimeout: sleep } = require('node:timers/promises');
const { agent } = require('../utils/agent');

const SERVICE = 'https://recherche-entreprises.api.gouv.fr';
const TIMEOUT_MS = 6000; // for one request
const SEARCH_MS = 12000; // for a whole search, which is several requests
const WAIT_AT_MOST_MS = 2000; // how long the register may ask us to wait before we give up
const KEEP_MS = 60 * 60 * 1000;
const KEPT_AT_MOST = 500;
const ASKED = 25; // companies asked for in one search, the most the register gives
const SHOWN = 5; // companies shown to the customer

const kept = new Map();

/** The register does not answer, or not in a way that we can read. */
class RegisterUnavailable extends Error {}

// An invoice often has the legal form of its customer or a title in the name. The register mostly has not, and
// finds nothing when it is asked for "SARL Dupont" or "Monsieur Dupont": these words are not sent to it.
const NOT_ASKED = ['sarl', 'sas', 'sasu', 'eurl', 'sa', 'snc', 'scop', 'ei', 'eirl', 'societe', 'ste', 'ets', 'etablissement', 'etablissements',
  'mr', 'mme', 'mlle', 'monsieur', 'madame', 'mademoiselle'];
// Names are compared word by word, without capitals, accents and signs. Legal forms, titles and small words say nothing.
const NO_WORDS = new Set([...NOT_ASKED, 'sci', 'de', 'du', 'des', 'la', 'le', 'les', 'et', 'au', 'aux', 'en', 'chez']);
const plain = (part) => part.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const without = (name, left) => String(name).trim().split(/\s+/).filter((part) => !left.includes(plain(part))).join(' ').slice(0, 100);
// One shop or several is the same name: "Boulangeries Paul" is "Boulangerie Paul"
const one = (word) => (word.length > 3 ? word.replace(/[sx]$/, '') : word);
const wordsOf = (name) => new Set((name || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .replace(/\b[a-z]['’]/g, ' ')
  // Letters with full stops are one word ("S.A.R.L."), but one letter before a name is not a part of it ("E.LECLERC")
  .replace(/\b(?:[a-z]\.)+(?:[a-z]\b)?/g, (letters) => `${letters.replace(/\./g, '')} `)
  .split(/[^a-z0-9]+/).map(one).filter((word) => word.length > 1 && !NO_WORDS.has(word)));
const within = (words, others) => words.size > 0 && [...words].every((word) => others.has(word));
const alike = (words, others) => within(words, others) || within(others, words);

// The register writes "[NON-DIFFUSIBLE]" or "[PROTÉGÉ]" in place of what a person has asked it not to show
const text = (value) => (typeof value === 'string' && value.trim() && !/NON.DIFFUSIBLE|\[PROT.G.E?S?\]/i.test(value) ? value.trim() : null);
const list = (value) => (Array.isArray(value) ? value : []);
// 'A' is open. A closed company is 'C' and a closed shop is 'F'
const isOpen = (place) => place?.etat_administratif === 'A';
// A company can still exist after its last shop has closed: the state's own site calls it dormant or presumed inactive
const isDormant = (item) => isOpen(item) && item.nombre_etablissements_ouverts === 0;
const placesOf = (item) => [item.siege, ...list(item.matching_etablissements)].filter(Boolean);
// The names on the door of a shop
const signsOf = (place) => [place.nom_commercial, ...list(place.liste_enseignes)].map(text).filter(Boolean);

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
  const street = end > 0 ? address.slice(0, end).trim() || null : null;
  // A building with several numbers is written "22-30 22 AVENUE DE WAGRAM" there: its numbers, then
  // the first of them once more. An address has it once: "22-30 AVENUE DE WAGRAM".
  const numbers = text(place.complement_adresse);
  const number = text(place.numero_voie);
  const twice = numbers && number && /^\d+ ?[-/] ?\d+$/.test(numbers) && numbers.split(/ ?[-/] ?/).includes(number) ? `${numbers} ${number} ` : null;
  return street && twice && street.startsWith(twice) ? `${numbers} ${street.slice(twice.length)}` : street;
}

/** Every name the register has for a company: its own, its short name and those of its shops. */
function namesOf(item) {
  return [...[item.nom_raison_sociale, item.nom_complet, item.sigle].map(text).filter(Boolean), ...placesOf(item).flatMap(signsOf)];
}

/** The words of the name of a town, without the number of a district ("LYON 3EME"). */
const townOf = (place) => new Set([...wordsOf(text(place.libelle_commune))].filter((word) => !/^\d+(er|e|eme)?$/.test(word)));

/**
 * The search also finds companies by their street, their town or their managers, so "Boulangerie
 * Martin" brings up a baker in Saint-Martin and one whose manager is called Martin. A company is
 * only shown if one of its names holds every word of the name that was asked for, or if that name
 * is one of its names and the town of one of its addresses: "Mairie de Blagnac" is the "Commune de
 * Blagnac", whose sign says "Mairie".
 */
function hasName(item, asked) {
  const wanted = wordsOf(asked);
  const towns = placesOf(item).map(townOf).filter((town) => within(town, wanted));
  return namesOf(item).some((name) => {
    const words = wordsOf(name);
    if (within(wanted, words)) return true;
    return within(words, wanted) && towns.some((town) => [...wanted].every((word) => words.has(word) || town.has(word)));
  });
}

/**
 * What is shown of a company, with its address in the place that was looked in, when one is given.
 * A postcode or a department also brings up the companies that have closed their shop there and
 * are open elsewhere: those are not there, and nothing is shown of them.
 */
function toCompany(item, isThere, asked) {
  const places = placesOf(item);
  const working = isOpen(item) && !isDormant(item);
  const wanted = wordsOf(asked);
  const known = (sign) => alike(wordsOf(sign), wanted);
  // Of several addresses there, the shop that has the name that was asked for on its door is the one the customer knows
  const best = (found) => found.find((p) => signsOf(p).some(known)) || found[0];
  let place;
  if (!isThere) place = places.find(isOpen) || places[0] || {};
  // A company that is closed or dormant has no open address: the one that it had there is shown
  else place = best(places.filter((p) => isThere(p) && isOpen(p))) || (working ? null : best(places.filter(isThere)));
  const name = text(item.nom_complet) || text(item.nom_raison_sociale);
  if (!place || !name) return null;
  // The name on the door of that shop, when it says more than the name of the company
  const signs = signsOf(place).filter((s) => !within(wordsOf(s), wordsOf(name)));
  return {
    siren: item.siren,
    name,
    sign: signs.find(known) || signs[0] || null,
    street: streetOf(place),
    postcode: text(place.code_postal),
    city: text(place.libelle_commune),
    closed: !isOpen(item),
    dormant: isDormant(item),
  };
}

async function ask(params, until) {
  // Only what is shown is asked for: the names and the addresses, not the managers or the accounts
  const query = new URLSearchParams({ ...params, minimal: 'true', include: 'siege,matching_etablissements', page: 1, per_page: ASKED });
  const url = `${(process.env.COMPANY_REGISTER_URL || SERVICE).replace(/\/+$/, '')}/search?${query}`;
  for (let again = false; ; again = true) {
    const left = until - Date.now();
    if (left <= 0) throw new RegisterUnavailable('no answer in time');
    let res;
    try {
      // The register asks every program to say who it is
      res = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': agent() }, signal: AbortSignal.timeout(Math.min(TIMEOUT_MS, left)) });
    } catch (err) {
      throw new RegisterUnavailable(err.name === 'TimeoutError' ? 'no answer in time' : 'not reachable');
    }
    // The register refuses a search that it finds too short or too vague: nothing is found then
    if (res.status === 400) return [];
    if (res.status === 429 && !again) {
      // Too many searches at once, from us or from others at the same host: it says how long to wait, and we ask once more
      const wait = Number.parseFloat(res.headers.get('retry-after')) * 1000;
      if (wait >= 0 && wait <= WAIT_AT_MOST_MS) {
        await res.arrayBuffer().catch(() => null);
        await sleep(Math.max(wait, 200));
        continue;
      }
    }
    if (!res.ok) throw new RegisterUnavailable(`status ${res.status}`);
    const body = await res.json().catch(() => null);
    if (!Array.isArray(body?.results)) throw new RegisterUnavailable('an answer that cannot be read');
    return body.results.filter((item) => /^\d{9}$/.test(item?.siren || ''));
  }
}

/**
 * Companies that have this name: in the postcode of the invoice, else in its department, else
 * anywhere in France. `near` says where they were found. Companies at work come first.
 */
async function findCompanies({ name, postcode }) {
  const wanted = wordsOf(name);
  const place = /^\d{5}$/.test(postcode || '') ? postcode : null;
  if (!wanted.size) return { companies: [], near: null };
  // A property company mostly has "SCI" in its name, which is then the surest way to find it: it is asked for with it first
  const asks = [...new Set([without(name, NOT_ASKED), without(name, [...NOT_ASKED, 'sci'])])].filter(Boolean);
  const key = `${[...wanted].sort().join(' ')}|${asks.length > 1 ? 'sci' : ''}|${place || ''}`;
  const known = kept.get(key);
  if (known && known.until > Date.now()) return known.answer;

  const department = departmentOf(place);
  const steps = [
    place && ['postcode', { code_postal: place }, (p) => p.code_postal === place],
    department && ['department', { departement: department }, (p) => departmentOf(p.code_postal) === department],
    ['country', {}, null],
  ].filter(Boolean);
  const until = Date.now() + SEARCH_MS;
  let answer = { companies: [], near: null };
  for (const [step, filter, isThere] of steps) {
    let named = [];
    for (const q of asks) {
      named = (await ask({ q, ...filter }, until)).filter((item) => hasName(item, name));
      if (named.length) break;
    }
    let near = step;
    let found = named.map((item) => toCompany(item, isThere, name)).filter(Boolean);
    if (!found.length && step === 'postcode') {
      // Nobody of this name is there, but one had a shop there: it has moved, and is likelier than a namesake
      near = 'country';
      found = named.map((item) => toCompany(item)).filter(Boolean);
    }
    if (!found.length) continue;
    // The order of the register stays, but a company that is dormant or closed is rarely the customer
    const rank = (c) => (c.closed ? 2 : c.dormant ? 1 : 0);
    answer = { companies: found.map((c, i) => [c, i]).sort(([a, i], [b, j]) => rank(a) - rank(b) || i - j).map(([c]) => c).slice(0, SHOWN), near };
    break;
  }

  if (kept.size >= KEPT_AT_MOST) kept.delete(kept.keys().next().value);
  kept.set(key, { answer, until: Date.now() + KEEP_MS });
  return answer;
}

module.exports = { findCompanies, RegisterUnavailable, departmentOf, hasName, toCompany };
