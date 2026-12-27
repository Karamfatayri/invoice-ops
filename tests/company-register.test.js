const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startApp } = require('./helpers');
const { findCompanies, RegisterUnavailable, hasName, departmentOf } = require('../src/services/companyRegister');
const { name: APP } = require('../package.json');

// Companies in the shape the state's register gave them in December 2026, when it is asked for the
// names and the addresses only. They are made up. An open company or shop is 'A', a closed company 'C', a closed shop 'F'.
const place = (adresse, code, town, more = {}) => ({ adresse, code_postal: code, libelle_commune: town, etat_administratif: 'A', nom_commercial: null, liste_enseignes: null, ...more });
const company = (siren, name, siege, more = {}) => ({
  siren, nom_complet: name, nom_raison_sociale: name, sigle: null, etat_administratif: 'A', nature_juridique: '5499', statut_diffusion: 'O',
  siege: { ...siege, est_siege: true }, matching_etablissements: [{ ...siege, est_siege: true }], ...more,
});
const MARTIN = company('552100554', 'BOULANGERIE MARTIN', place('12 RUE DES LILAS 69003 LYON 3EME', '69003', 'LYON 3EME'));
// The register also finds a company by its town: this baker is in Saint-Martin, and is not called Martin
const OTHER = company('900000017', 'BOULANGERIE PATISSERIE DU ROCHER', place('3 GRANDE RUE 69850 SAINT-MARTIN-EN-HAUT', '69850', 'SAINT-MARTIN-EN-HAUT'));

let app;
let token;
let register;

test.before(async () => {
  // A register of our own, which notes what it is asked
  register = { calls: [], answer: () => [] };
  register.server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://register');
    const params = Object.fromEntries(url.searchParams);
    register.calls.push({ path: url.pathname, ...params });
    register.agent = req.headers['user-agent'];
    const answer = register.answer(params);
    if (typeof answer === 'number') return res.writeHead(answer, { 'Content-Type': 'application/json' }).end('{"erreur":"refused"}');
    if (answer.busy !== undefined) return res.writeHead(429, { 'Content-Type': 'application/json', ...(answer.busy === null ? {} : { 'Retry-After': answer.busy }) }).end('{"erreur":"busy"}');
    if (typeof answer === 'string') return res.writeHead(200, { 'Content-Type': 'text/html' }).end(answer);
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ results: answer, total_results: answer.length, page: 1, per_page: 10, total_pages: 1 }));
  });
  await new Promise((resolve) => { register.server.listen(0, '127.0.0.1', resolve); });
  process.env.COMPANY_REGISTER_URL = `http://127.0.0.1:${register.server.address().port}`;
  app = await startApp();
  token = await app.register();
});
test.after(async () => {
  await app.stop();
  await new Promise((resolve) => { register.server.close(resolve); });
});

const find = (name, postcode, who = token) => {
  register.calls = [];
  return app.call('GET', `/api/e-invoices/companies?${new URLSearchParams({ name, ...(postcode ? { postcode } : {}) })}`, { token: who });
};
// The same search without the website, which lets one address search 20 times a minute only
const search = (name, postcode) => {
  register.calls = [];
  return findCompanies({ name, postcode });
};

test('finds the company of a customer in the postcode of the invoice', async () => {
  register.answer = () => [OTHER, MARTIN];
  const res = await find('Boulangerie Martin', '69003');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body, {
    near: 'postcode',
    companies: [{ siren: '552100554', name: 'BOULANGERIE MARTIN', sign: null, street: '12 RUE DES LILAS', postcode: '69003', city: 'LYON 3EME', closed: false, dormant: false }],
  });
  // Only the names and the addresses are asked for, and the register is told which program asks
  assert.deepEqual(register.calls, [{ path: '/search', q: 'Boulangerie Martin', code_postal: '69003', minimal: 'true', include: 'siege,matching_etablissements', page: '1', per_page: '25' }]);
  assert.match(register.agent, new RegExp(`^${APP}/\\d`));
});

test('looks in the department and then in all of France when the postcode has no such company', async () => {
  register.answer = ({ departement }) => (departement === '69' ? [MARTIN] : []);
  const near = await find('Boulangerie Martin', '69441');
  assert.equal(near.body.near, 'department');
  assert.equal(near.body.companies[0].postcode, '69003');
  assert.deepEqual(register.calls.map(({ code_postal: code, departement }) => code || departement || 'France'), ['69441', '69']);

  register.answer = (params) => (params.code_postal || params.departement ? [OTHER] : [MARTIN]);
  const far = await find('Boulangerie Martin', '33000');
  assert.equal(far.body.near, 'country');
  assert.deepEqual(register.calls.map(({ code_postal: code, departement }) => code || departement || 'France'), ['33000', '33', 'France']);

  register.answer = () => [MARTIN];
  assert.equal((await find('Martin Boulangerie SARL')).body.near, 'country', 'an invoice without a postcode');
  assert.equal(register.calls.length, 1);
});

test('shows the shop in the postcode of the invoice with the name on its door, and companies that are dormant or closed last', async () => {
  const shop = place('STAND DES GALERIES 2 RUE DE BIR-HAKEIM 13001 MARSEILLE', '13001', 'MARSEILLE', { liste_enseignes: ['CHEZ LOUISE'] });
  const chain = company('732829320', 'LES FOURNILS DU NORD', place('BATIMENT D 344 AVENUE DE LA MARNE 59700 MARCQ-EN-BARŒUL', '59700', 'MARCQ-EN-BARŒUL'), { matching_etablissements: [shop] });
  const closed = company('529474488', 'CHEZ LOUISE', place('4 RUE PARADIS 13001 MARSEILLE', '13001', 'MARSEILLE', { etat_administratif: 'F' }), { etat_administratif: 'C' });
  // A company that still exists but has no open shop left: the state's own site calls it dormant
  const dormant = company('900000074', 'CHEZ LOUISE ET FILS', place('6 RUE PARADIS 13001 MARSEILLE', '13001', 'MARSEILLE', { etat_administratif: 'F' }), { nombre_etablissements_ouverts: 0 });
  register.answer = () => [closed, dormant, chain];
  const res = await find('Chez Louise', '13001');
  assert.deepEqual(res.body.companies, [
    { siren: '732829320', name: 'LES FOURNILS DU NORD', sign: 'CHEZ LOUISE', street: 'STAND DES GALERIES 2 RUE DE BIR-HAKEIM', postcode: '13001', city: 'MARSEILLE', closed: false, dormant: false },
    { siren: '900000074', name: 'CHEZ LOUISE ET FILS', sign: null, street: '6 RUE PARADIS', postcode: '13001', city: 'MARSEILLE', closed: false, dormant: true },
    { siren: '529474488', name: 'CHEZ LOUISE', sign: null, street: '4 RUE PARADIS', postcode: '13001', city: 'MARSEILLE', closed: true, dormant: false },
  ]);
});

test('does not show a company in a postcode that it has left', async () => {
  // The register also gives the companies whose shop in the postcode is closed
  const gone = company('900000025', 'TRANSPORTS LOUISE SUD', place('78 BOULEVARD DU PORT 06300 NICE', '06300', 'NICE'), {
    matching_etablissements: [place('9 RUE DES ARTS 93200 SAINT-DENIS', '93200', 'SAINT-DENIS', { etat_administratif: 'F' })],
  });
  const there = company('900000033', 'TRANSPORTS LOUISE', place('1 RUE DU CANAL 93210 SAINT-DENIS', '93210', 'SAINT-DENIS'), {
    matching_etablissements: [place('148 RUE DES ARTS 93200 SAINT-DENIS', '93200', 'SAINT-DENIS')],
  });
  register.answer = () => [gone, there];
  const found = await search('Transports Louise', '93200');
  assert.deepEqual([found.near, found.companies.map((c) => `${c.name}, ${c.street}, ${c.postcode}`)], ['postcode', ['TRANSPORTS LOUISE, 148 RUE DES ARTS, 93200']]);

  // Alone, it has moved: it is shown where it is now, and the screen says that this is elsewhere
  register.answer = () => [gone];
  const moved = await search('Transports Louise Sud', '93200');
  assert.deepEqual([moved.near, moved.companies.map((c) => `${c.name}, ${c.postcode} ${c.city}`)], ['country', ['TRANSPORTS LOUISE SUD, 06300 NICE']]);
  assert.equal(register.calls.length, 1, 'the search in the postcode has found it');

  // A company that has closed altogether is shown where it was, so that the customer learns it
  const closed = company('900000041', 'TRANSPORTS LOUISE EST', place('2 RUE DES ARTS 93200 SAINT-DENIS', '93200', 'SAINT-DENIS', { etat_administratif: 'F' }), { etat_administratif: 'C' });
  register.answer = () => [closed];
  const dead = await search('Transports Louise Est', '93200');
  assert.deepEqual([dead.near, dead.companies.map((c) => [c.name, c.postcode, c.closed])], ['postcode', [['TRANSPORTS LOUISE EST', '93200', true]]]);
});

test('writes the numbers of a building once in the address', async () => {
  // The register gives the numbers of a building and then the first of them again
  const at = (numbers, number, street) => place(`${street} 75008 PARIS`, '75008', 'PARIS', { complement_adresse: numbers, numero_voie: number });
  register.answer = () => [
    company('900000025', 'ATELIER WAGRAM UN', at('22-30', '22', '22-30 22 AVENUE DE WAGRAM')),
    company('900000033', 'ATELIER WAGRAM DEUX', at('49/51', '51', '49/51 51 RUE DE PONTHIEU')),
    company('900000041', 'ATELIER WAGRAM TROIS', at('BATIMENT B', '22', 'BATIMENT B 22 AVENUE DE WAGRAM')), // not numbers
    company('900000058', 'ATELIER WAGRAM QUATRE', at('22-30', '7', '22-30 7 AVENUE DE WAGRAM')), // not one of these numbers
    company('900000066', 'ATELIER WAGRAM CINQ', at(null, '22', '22 AVENUE DE WAGRAM')),
  ];
  const { companies } = await search('Atelier Wagram', '75008');
  assert.deepEqual(companies.map((c) => c.street),
    ['22-30 AVENUE DE WAGRAM', '49/51 RUE DE PONTHIEU', 'BATIMENT B 22 AVENUE DE WAGRAM', '22-30 7 AVENUE DE WAGRAM', '22 AVENUE DE WAGRAM']);
});

test('asks the register for the name without the legal form or the title, which it mostly does not have', async () => {
  // Seen with the real register: a name with "SARL" or "Monsieur" in front found nothing, the name alone found the company
  register.answer = ({ q }) => (/sarl|madame|s\.a\.s|ets|eurl/i.test(q) ? [] : [company('900000082', q.replace('-', ' ').toUpperCase(), place('1 RUE X 75001 PARIS', '75001', 'PARIS'))]);
  for (const [name, asked] of [['Madame Dupont Fleurs SARL', 'Dupont Fleurs'], ['S.A.S. Durand-Fleurs', 'Durand-Fleurs'], ['Ets Martin Fleurs (EURL)', 'Martin Fleurs']]) {
    assert.equal((await search(name, '75001')).companies.length, 1, name);
    assert.deepEqual(register.calls.map((c) => c.q), [asked], name);
  }

  // A property company mostly has "SCI" in its name: asked for with it, and without it only if that finds nothing
  register.answer = ({ q }) => (q.includes('SCI') ? [] : [company('900000090', 'LES ACACIAS', place('2 RUE X 75001 PARIS', '75001', 'PARIS'))]);
  assert.equal((await search('SCI Les Acacias', '75001')).companies[0].name, 'LES ACACIAS');
  assert.deepEqual(register.calls.map((c) => c.q), ['SCI Les Acacias', 'Les Acacias']);
  register.answer = () => [company('900000108', 'SCI DES LILAS', place('3 RUE X 75001 PARIS', '75001', 'PARIS'))];
  await search('SCI des Lilas', '75001');
  assert.equal(register.calls.length, 1);
});

test('shows only companies that have the name of the customer', () => {
  const named = (name, more, town = 'PARIS') => company('552100554', name, place(`1 RUE X 75001 ${town}`, '75001', town, more));
  assert.equal(hasName(OTHER, 'Boulangerie Martin'), false, 'found by its town, not by its name');
  assert.equal(hasName(named('BOULANGERIE DURAND'), 'Boulangerie Martin'), false);
  assert.equal(hasName(named('MARTIN'), 'SARL'), false, 'a legal form is not a name');
  for (const [asked, registered, more, town] of [
    ['Hôtel du Parc SARL', 'HOTEL DU PARC'],
    ['L’Atelier d’Émilie', 'ATELIER D EMILIE'],
    ['Durand & Fils', 'S.A.S. DURAND ET FILS'],
    ['Chez Paul', 'SOCIETE DES DELICES', { liste_enseignes: ['PAUL'] }],
    ['Jean Dupont', 'JEAN DUPONT (PLOMBERIE DUPONT)'],
    ['Boulangerie Louise', 'BOULANGERIES LOUISE', null, 'PARIS'],
    ['Au Cœur du Pain', 'AU COEUR DU PAIN'],
    ['Durand', 'SODIVAL', { liste_enseignes: ['E.DURAND'] }],
    // The name of the customer on an invoice is often a name of the company and its town
    ['Boulangerie Martin Lyon 3', 'BOULANGERIE MARTIN', null, 'LYON 3EME'],
    ['Mairie de Villeneuve-sur-Lot', 'COMMUNE DE VILLENEUVE SUR LOT', { liste_enseignes: ['MAIRIE'] }, 'VILLENEUVE-SUR-LOT'],
  ]) assert.equal(hasName(named(registered, more, town), asked), true, `${asked} is ${registered}`);

  // Seen in the real register: these came up for the manager's name or for the town of another shop
  for (const [asked, registered, more, town] of [
    ['Mairie de Villeneuve-sur-Lot', 'COMMUNE DE BIAS', { liste_enseignes: ['MAIRIE'] }, 'BIAS'],
    ['Menuiserie Bernard', 'B G MENUISERIE'],
    ['Boulangerie Martin', 'LUCIE PETIT (M & J BOULANGERIE)', { liste_enseignes: ['M & J BOULANGERIE'] }, 'FONTAINES-SAINT-MARTIN'],
    ['Boulangerie Martin Lyon', 'BOULANGERIE MARTIN', null, 'PARIS'],
  ]) assert.equal(hasName(named(registered, more, town), asked), false, `${asked} is not ${registered}`);
  assert.equal(departmentOf('97410'), '974');
  assert.equal(departmentOf('20200'), null, 'Corsica has two departments for one start of postcode');
});

test('keeps an answer, so that the register is asked once', async () => {
  register.answer = () => [company('900000066', 'MARTIN TRAITEUR', place('5 RUE DES LILAS 69003 LYON 3EME', '69003', 'LYON 3EME'))];
  await find('Martin Traiteur SARL', '69003');
  assert.equal(register.calls.length, 1);
  await find('traiteurs MARTIN', '69003');
  assert.equal(register.calls.length, 0, 'the same name in other letters');
  await find('Martin Traiteur SARL', '69007');
  assert.equal(register.calls[0].code_postal, '69007', 'another postcode is another search');
});

test('says so when the register does not answer, and finds nothing when it refuses the search', async () => {
  for (const [answer, name] of [[500, 'Garage Un'], [429, 'Garage Deux'], ['<html>', 'Garage Trois']]) {
    register.answer = () => answer;
    const res = await find(name, '69003');
    assert.equal(res.status, 503, `${answer}: ${JSON.stringify(res.body)}`);
    assert.equal(res.body.code, 'register_unavailable');
  }
  register.answer = () => 400;
  const refused = await find('Garage Quatre');
  assert.deepEqual([refused.status, refused.body], [200, { companies: [], near: null }]);

  // Nothing is kept from a failure: the next search asks again
  register.answer = () => [company('552100554', 'GARAGE UN', place('1 RUE X 69003 LYON', '69003', 'LYON'))];
  assert.equal((await find('Garage Un', '69003')).body.companies.length, 1);
});

test('waits and asks once more when the register is busy', async () => {
  // The register answers 429 and the seconds to wait when it is asked too much, by us or by others at the same host
  const garage = (name) => [company('900000058', name, place('1 RUE X 69003 LYON', '69003', 'LYON'))];
  let asked = 0;
  register.answer = () => (asked++ ? garage('GARAGE CINQ') : { busy: '0' });
  assert.equal((await search('Garage Cinq', '69003')).companies.length, 1);
  assert.equal(register.calls.length, 2);

  // Once only, and not when the wait is long or not said
  for (const [busy, name] of [['0', 'Garage Six'], ['60', 'Garage Sept'], [null, 'Garage Huit']]) {
    register.answer = () => ({ busy });
    await assert.rejects(search(name, '69003'), RegisterUnavailable, `wait ${busy}`);
    assert.equal(register.calls.length, busy === '0' ? 2 : 1, `wait ${busy}`);
  }

  // Who asks can be set where the app runs
  process.env.OUTBOUND_AGENT = 'Ma Facture/2 (+https://example.test)';
  register.answer = () => garage('GARAGE NEUF');
  await search('Garage Neuf', '69003');
  delete process.env.OUTBOUND_AGENT;
  assert.equal(register.agent, 'Ma Facture/2 (+https://example.test)');
});

test('needs an account and a name, and is not asked without end', async () => {
  assert.equal((await app.call('GET', '/api/e-invoices/companies?name=Boulangerie')).status, 401);
  assert.equal((await find('ab')).status, 400);
  assert.equal(register.calls.length, 0);
  const other = await app.register('Autre Société');
  register.answer = () => [];
  let last;
  for (let i = 0; i < 21; i++) last = await find('Boulangerie Sans Fin', '69003', other);
  assert.equal(last.status, 429);
});
