const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http');
const { startApp } = require('./helpers');
const { hasName, departmentOf } = require('../src/services/companyRegister');

// Companies in the shape the state's register gave them in December 2026. They are made up.
const place = (adresse, code, town, more = {}) => ({ adresse, code_postal: code, libelle_commune: town, etat_administratif: 'A', nom_commercial: null, liste_enseignes: null, ...more });
const company = (siren, name, siege, more = {}) => ({
  siren, nom_complet: name, nom_raison_sociale: name, sigle: null, etat_administratif: 'A', nature_juridique: '5499', statut_diffusion: 'O',
  tva: [`FR00${siren}`], siege: { ...siege, est_siege: true }, matching_etablissements: [{ ...siege, est_siege: true }], ...more,
});
const MARTIN = company('552100554', 'BOULANGERIE MARTIN', place('12 RUE DES LILAS 69003 LYON 3EME', '69003', 'LYON 3EME'));
// The register also finds a company by its town: this baker is in Saint-Martin, and is not called Martin
const OTHER = company('831882931', 'BOULANGERIE PATISSERIE O2L', place('57 GRANDE RUE 69850 SAINT-MARTIN-EN-HAUT', '69850', 'SAINT-MARTIN-EN-HAUT'));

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
    const answer = register.answer(params);
    if (typeof answer === 'number') return res.writeHead(answer, { 'Content-Type': 'application/json' }).end('{"erreur":"refused"}');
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

test('finds the company of a customer in the postcode of the invoice', async () => {
  register.answer = () => [OTHER, MARTIN];
  const res = await find('Boulangerie Martin', '69003');
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body, {
    near: 'postcode',
    companies: [{ siren: '552100554', name: 'BOULANGERIE MARTIN', sign: null, street: '12 RUE DES LILAS', postcode: '69003', city: 'LYON 3EME', closed: false }],
  });
  assert.deepEqual(register.calls, [{ path: '/search', q: 'Boulangerie Martin', code_postal: '69003', page: '1', per_page: '10' }]);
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

test('shows the shop in the postcode of the invoice with the name on its door, and closed companies last', async () => {
  const shop = place('STAND DES GALERIES 2 RUE DE BIR-HAKEIM 13001 MARSEILLE', '13001', 'MARSEILLE', { liste_enseignes: ['CHEZ LOUISE'] });
  const chain = company('732829320', 'LES FOURNILS DU NORD', place('BATIMENT D 344 AVENUE DE LA MARNE 59700 MARCQ-EN-BARŒUL', '59700', 'MARCQ-EN-BARŒUL'), { matching_etablissements: [shop] });
  const closed = company('529474488', 'CHEZ LOUISE', place('4 RUE PARADIS 13001 MARSEILLE', '13001', 'MARSEILLE'), { etat_administratif: 'C' });
  register.answer = () => [closed, chain];
  const res = await find('Chez Louise', '13001');
  assert.deepEqual(res.body.companies, [
    { siren: '732829320', name: 'LES FOURNILS DU NORD', sign: 'CHEZ LOUISE', street: 'STAND DES GALERIES 2 RUE DE BIR-HAKEIM', postcode: '13001', city: 'MARSEILLE', closed: false },
    { siren: '529474488', name: 'CHEZ LOUISE', sign: null, street: '4 RUE PARADIS', postcode: '13001', city: 'MARSEILLE', closed: true },
  ]);
});

test('shows only companies that have the name of the customer', () => {
  const named = (name, more) => company('552100554', name, place('1 RUE X 75001 PARIS', '75001', 'PARIS', more));
  assert.equal(hasName(OTHER, 'Boulangerie Martin'), false, 'found by its town, not by its name');
  assert.equal(hasName(named('BOULANGERIE DURAND'), 'Boulangerie Martin'), false);
  assert.equal(hasName(named('MARTIN'), 'SARL'), false, 'a legal form is not a name');
  for (const [asked, registered, more] of [
    ['Hôtel du Parc SARL', 'HOTEL DU PARC'],
    ['L’Atelier d’Émilie', 'ATELIER D EMILIE'],
    ['Durand & Fils', 'S.A.S. DURAND ET FILS'],
    ['Boulangerie Martin Lyon 3', 'BOULANGERIE MARTIN'],
    ['Chez Paul', 'SOCIETE DES DELICES', { liste_enseignes: ['PAUL'] }],
    ['Jean Dupont', 'JEAN DUPONT (PLOMBERIE DUPONT)'],
  ]) assert.equal(hasName(named(registered, more), asked), true, `${asked} is ${registered}`);
  assert.equal(departmentOf('97410'), '974');
  assert.equal(departmentOf('20200'), null, 'Corsica has two departments for one start of postcode');
});

test('keeps an answer, so that the register is asked once', async () => {
  register.answer = () => [MARTIN];
  await find('Martin Traiteur Boulangerie', '69003');
  assert.equal(register.calls.length, 1);
  await find('boulangerie MARTIN traiteur', '69003');
  assert.equal(register.calls.length, 0, 'the same name in other letters');
  await find('Martin Traiteur Boulangerie', '69007');
  assert.equal(register.calls.length, 1, 'another postcode is another search');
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
