// Decides whether the customer's own invoice page can stay the visible page of the e-invoice.
// It can when it shows the same invoice as the data. What the page lacks is added below it.
const { differences, totals } = require('./invoice');
const { EXEMPTIONS } = require('./codes');
const { RECOVERY_FEE, ON_DEBITS, OPERATIONS } = require('./xml');

const day = (iso) => iso.split('-').reverse().join('/');
const spaced = (value, size) => value.replace(new RegExp(`(.{${size}})(?=.)`, 'g'), '$1 ');
const money = (n) => `${new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n).replace(/[\u202f\u00a0]/g, ' ')} €`;

// The same text may be written with other capitals, accents, spaces and signs
const key = (value) => (typeof value === 'string' ? value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '') : value);
const same = (a, b) => key(a) === key(b);
const at = (object, path) => path.split('.').reduce((o, k) => o?.[k], object) ?? null;

const PARTY = ['name', 'siren', 'vatId', 'street', 'postcode', 'city'];
const FIELDS = ['number', 'issueDate', 'deliveryDate', ...PARTY.map((k) => `seller.${k}`), 'seller.legal', ...PARTY.map((k) => `buyer.${k}`),
  'operation', 'iban', 'latePenalty', 'earlyPayment', 'deposit.amount', 'deposit.number', 'deposit.date'];
const PARTY_WORDS = { name: 'nom', siren: 'SIREN', vatId: 'n° de TVA', street: 'adresse', postcode: 'code postal', city: 'ville' };

const lineKey = (l) => [key(l.description), l.quantity, l.unitPrice, l.vatRate].join('|');

/** How one detail is written under the page. */
function wording(path, invoice) {
  const value = at(invoice, path);
  const [group, field] = path.split('.');
  if (group === 'seller' && field === 'legal') return value;
  if (group === 'seller' || group === 'buyer') {
    const shown = field === 'siren' ? spaced(value, 3) : value;
    return `${group === 'seller' ? 'Vendeur' : 'Client'}, ${PARTY_WORDS[field]} : ${shown}`;
  }
  switch (path) {
    case 'number': return `Numéro de facture : ${value}`;
    case 'issueDate': return `Date de facture : ${day(value)}`;
    case 'deliveryDate': return `Date de livraison ou de fin de prestation : ${day(value)}`;
    case 'operation': return `Nature de l’opération : ${OPERATIONS[value]}.`;
    case 'iban': return `Paiement par virement : IBAN ${spaced(value, 4)}`;
    default: return value;
  }
}

/**
 * Compares the invoice with what its page shows.
 * `changed`: details that the page shows differently. `added`: lines to write under the page.
 */
function compare(invoice, printed) {
  const changed = [];
  const added = [];
  const person = invoice.buyer.person;

  if (invoice.type !== printed.type) changed.push('type');
  for (const path of FIELDS) {
    const now = at(invoice, path);
    const before = at(printed, path);
    if (path.startsWith('deposit.') && (!invoice.deposit || invoice.paid)) continue;
    if (person && ['latePenalty', 'earlyPayment', 'buyer.siren', 'buyer.vatId'].includes(path)) continue;
    if (now === null ? before !== null : before !== null && !same(now, before)) changed.push(path);
    else if (now !== null && before === null && !path.startsWith('deposit.')) added.push(wording(path, invoice));
  }

  if (Boolean(printed.deposit) !== Boolean(invoice.deposit && !invoice.paid)) {
    if (printed.deposit) changed.push('deposit.amount');
    else if (invoice.deposit.amount !== null) {
      const { number, date } = invoice.deposit;
      const source = number ? ` (facture d’acompte n° ${number}${date ? ` du ${day(date)}` : ''})` : '';
      added.push(`Acompte déjà versé : ${money(invoice.deposit.amount)}${source}. Reste à payer : ${money(totals(invoice).due / 100)}.`);
    }
  }
  if (invoice.paid !== printed.paid) {
    if (printed.paid) changed.push('paid');
    else if (invoice.dueDate) added.push(`Facture payée le ${day(invoice.dueDate)}.`);
  } else if (invoice.dueDate !== printed.dueDate) {
    if (printed.dueDate) changed.push('dueDate');
    else if (invoice.dueDate) added.push(`${invoice.paid ? 'Facture payée le' : 'Échéance :'} ${day(invoice.dueDate)}`);
  }

  if (printed.lines.length && printed.lines.map(lineKey).join('\n') !== invoice.lines.map(lineKey).join('\n')) changed.push('lines');
  if (differences(invoice).length) changed.push('total');

  if (invoice.lines.some((l) => l.vatRate === 0) && invoice.exemption) {
    if (printed.exemption && printed.exemption !== invoice.exemption) changed.push('exemption');
    else if (!printed.exemption) added.push(`${EXEMPTIONS[invoice.exemption].text || invoice.exemptionText}.`.replace(/\.\.$/, '.'));
  }
  if (!person && !printed.recoveryFee) added.push(RECOVERY_FEE);
  if (invoice.onDebits && !printed.onDebits) added.push(ON_DEBITS);
  if (invoice.delivery && invoice.delivery.street) added.push(`Adresse de livraison : ${invoice.delivery.street}, ${invoice.delivery.postcode} ${invoice.delivery.city}`);

  return { changed: [...new Set(changed)], added: added.filter(Boolean) };
}

/**
 * What the file will show. `keep`: the customer's page, with `added` under it. Otherwise our own
 * page. `ask`: the customer has to say whether the page already shows what was changed.
 */
function pagePlan({ data, printed, read_from: readFrom, original_path: original }) {
  if (!original || !printed) return { possible: false, keep: false, ask: false, changed: [], added: [] };
  const { changed, added } = compare(data, printed);
  // A phone photo is rarely a page to send to a customer, so it is kept only when asked for
  const wanted = data.layout ? data.layout === 'own' : readFrom !== 'photo';
  // "My page already shows this" holds for the details that differed when it was said
  const confirmed = data.layout === 'own' && (data.layoutFor || '') === changed.join(',');
  const fits = !changed.length || confirmed;
  return { possible: true, keep: wanted && fits, ask: wanted && !fits, changed, added };
}

module.exports = { pagePlan, compare };
