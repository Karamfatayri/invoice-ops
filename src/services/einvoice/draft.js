// Fills an invoice from what was read in a file and from what the customer told us before.
const { invoiceSchema, isSiren } = require('./invoice');

// The rules that apply by law when an invoice does not set other ones (art. L441-10, Code de commerce)
const DEFAULT_LATE_PENALTY = 'Pénalités de retard : taux de la Banque centrale européenne majoré de 10 points, exigibles sans rappel.';
const DEFAULT_EARLY_PAYMENT = 'Pas d’escompte pour paiement anticipé.';

const daysAfter = (date, days) => (date && days !== null ? new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10) : null);

/** The totals printed on the page, without a sign. The VAT counts only if it fits the other two, because it is the hardest to find. */
function statedAmounts({ netAmount: net, vatAmount: vat, amount: gross }, { due }) {
  const [n, v, g, d] = [net, vat, gross, due].map((a) => (a === null ? null : Math.abs(a)));
  const fits = n === null || g === null || v === null || Math.abs(n + v - g) < 0.011;
  return { net: n, vat: fits ? v : null, gross: g, due: d };
}

const cut = (value, max) => (value ? String(value).slice(0, max) : null);

function readLines(document, fields) {
  if (document.lines.length) {
    return document.lines.slice(0, 500).map((l) => ({ ...l, description: cut(l.description, 1000) }));
  }
  // The lines were not found: start with one for the whole amount, without a description
  const rate = document.exemption ? 0 : fields.vatRate;
  return [{ quantity: 1, unitPrice: fields.netAmount === null ? null : Math.abs(fields.netAmount), vatRate: rate }];
}

/** What the uploaded page shows, in the form of an invoice. What it does not show is null. */
function printedFrom({ fields, document, payment, mentions }) {
  const isPaid = Boolean(payment.paid) && !payment.deposit;
  return {
    type: document.isCreditNote ? 'credit' : document.isDeposit ? 'deposit' : 'invoice',
    number: fields.invoiceNumber,
    issueDate: fields.date,
    dueDate: payment.paid?.date || fields.dueDate,
    deliveryDate: payment.deliveryDate,
    paid: isPaid,
    deposit: isPaid || document.isDeposit ? null : payment.deposit,
    seller: document.seller,
    buyer: document.buyer,
    lines: document.lines,
    operation: document.operation,
    exemption: document.exemption,
    onDebits: document.onDebits,
    iban: document.iban,
    latePenalty: document.latePenalty,
    earlyPayment: document.earlyPayment,
    recoveryFee: mentions.recoveryFee,
  };
}

/** What we know about the seller comes first. The file only fills gaps, and only if it is the same company. */
function mergeSeller(known, read, ownName) {
  if (!known) return { ...read, name: read.name || ownName };
  if (known.siren && read.siren && known.siren !== read.siren) return known;
  return Object.fromEntries(Object.keys({ ...read, ...known }).map((key) => [key, known[key] ?? read[key]]));
}

/**
 * @param {object|null} read - the result of readInvoice with `withLines`
 * @param {object|null} profile - the seller details of the last e-invoice of this account
 * @param {string} ownName - the company name of the account
 */
function draftFrom(read, profile, ownName) {
  const saved = profile || { seller: { name: ownName } };
  if (!read) {
    return invoiceSchema.parse({
      currency: 'EUR', lines: [{ quantity: 1 }],
      latePenalty: DEFAULT_LATE_PENALTY, earlyPayment: DEFAULT_EARLY_PAYMENT, ...saved,
    });
  }

  const { fields, document, payment } = read;
  const printed = printedFrom(read);
  const lines = readLines(document, fields);
  // A credit note is written with positive amounts: its type says that the money goes back
  if (document.isCreditNote && lines.every((l) => l.quantity <= 0)) lines.forEach((l) => { l.quantity = Math.abs(l.quantity ?? 1); });

  const { seller } = document;
  const buyer = { ...document.buyer };
  if (buyer.siren && buyer.siren === (profile?.seller.siren || seller.siren)) buyer.siren = null;
  const party = (p) => ({ ...p, name: cut(p.name, 200), street: cut(p.street, 200), city: cut(p.city, 100) });

  return invoiceSchema.parse({
    type: printed.type,
    number: cut(fields.invoiceNumber, 100),
    issueDate: fields.date,
    dueDate: printed.dueDate || daysAfter(fields.date, payment.termDays),
    deliveryDate: payment.deliveryDate,
    paid: printed.paid,
    deposit: printed.deposit && { ...printed.deposit, number: cut(printed.deposit.number, 100) },
    currency: fields.currency,

    buyer: party(buyer),
    lines,
    stated: statedAmounts(fields, payment),
    ...saved,
    operation: document.operation || saved.operation,
    seller: party(mergeSeller(profile?.seller, seller, ownName)),
    statedSiren: seller.siren === buyer.siren ? null : seller.siren,
    exemption: document.exemption || (lines.some((l) => l.vatRate === 0) ? saved.exemption : null),
    onDebits: document.onDebits,
    iban: document.iban || saved.iban,
    latePenalty: document.latePenalty || saved.latePenalty || DEFAULT_LATE_PENALTY,
    earlyPayment: document.earlyPayment || saved.earlyPayment || DEFAULT_EARLY_PAYMENT,
  });
}

/** What to remember for the next invoice. */
const profileFrom = ({ seller, operation, iban, latePenalty, earlyPayment, exemption, exemptionText }) => (
  { seller, operation, iban, latePenalty, earlyPayment, exemption, exemptionText });

module.exports = { draftFrom, printedFrom, profileFrom, isSiren };
