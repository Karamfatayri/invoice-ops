// The invoice a customer sends: what it holds, what is still missing, and its totals.
const { z } = require('zod');
const { passesLuhn } = require('../reader/text');
const { VAT_RATES, UNITS, BILLING_MODES, EXEMPTIONS } = require('./codes');

// === FORM ===
// A draft may have gaps, so everything can be null. `questions` finds the gaps.
// Control characters are not allowed in XML, and invisible ones cannot be drawn on the page.
const text = (max) => z.string().max(max).transform((s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b-\u200d\u2060\ufeff\ufffe\uffff]/g, '').trim() || null).nullable().default(null);
const digits = (max) => z.string().max(max).transform((s) => s.replace(/[\s.\u00a0\u202f]/g, '').toUpperCase() || null).nullable().default(null);
const date = z.iso.date().or(z.literal('').transform(() => null)).nullable().default(null);
const quantity = (limit) => z.number().min(-limit).max(limit).nullable().default(null);
const choice = (values) => z.enum(values).nullable().default(null);

const amount = z.number().nullable().default(null);
const amounts = z.strictObject({ net: amount, vat: amount, gross: amount, due: amount }).nullable().default(null);

const address = { street: text(200), postcode: digits(10), city: text(100) };
const party = { name: text(200), siren: digits(20), vatId: digits(20), ...address };

const invoiceSchema = z.object({
  type: z.enum(['invoice', 'deposit', 'credit']).default('invoice'),
  number: text(100),
  issueDate: date,
  dueDate: date,
  deliveryDate: date,
  currency: text(3),
  operation: choice(Object.keys(BILLING_MODES)),
  paid: z.boolean().default(false),
  onDebits: z.boolean().default(false),
  // What was paid before this invoice, for which the seller made a deposit invoice
  deposit: z.strictObject({ amount: quantity(1e8), number: text(100), date }).nullable().default(null),
  originalNumber: text(100),
  originalDate: date,
  seller: z.strictObject({ ...party, legal: text(300) }).prefault({}),
  // `person` is a private person, who has no company number. `electronicAddress` is where the
  // customer receives its e-invoices, when that is not its SIREN alone.
  buyer: z.strictObject({ ...party, electronicAddress: text(125), person: z.boolean().default(false) }).prefault({}),
  delivery: z.strictObject(address).nullable().default(null),
  lines: z.array(z.strictObject({
    description: text(1000),
    quantity: quantity(1e8),
    unit: z.enum(Object.keys(UNITS)).default('C62'),
    unitPrice: quantity(1e8),
    vatRate: z.number().nullable().default(null),
  })).max(500).default([]),
  exemption: choice(Object.keys(EXEMPTIONS)),
  exemptionText: text(300),
  iban: digits(50),
  latePenalty: text(500),
  earlyPayment: text(500),
  // The totals printed on the uploaded file, and the ones of these lines if the customer accepted them instead
  stated: amounts,
  accepted: amounts,
  // The seller's SIREN on that file. A different one can mean that it was added to the wrong company.
  statedSiren: digits(20),
  sellerConfirmed: z.boolean().default(false),
  // Which page the file shows: the one that was uploaded or ours. `layoutFor` says for which changes that was chosen.
  layout: choice(['own', 'standard']),
  layoutFor: text(5000),
});

// === TOTALS ===
// Money is counted in whole cents with integers, because 1.005 * 100 is not 100.5 in floating point
const toInteger = (n, decimals) => BigInt(Math.round(n * 10 ** decimals));
function divideRounded(value, divisor) {
  const half = divisor / 2n;
  return value < 0n ? -((-value + half) / divisor) : (value + half) / divisor;
}

const lineCents = (line) => Number(divideRounded(toInteger(line.quantity, 4) * toInteger(line.unitPrice, 6), 100000000n));

/** Totals in cents. VAT is worked out once for each rate, as the standard asks. */
function totals(invoice) {
  const byRate = new Map();
  for (const line of invoice.lines) byRate.set(line.vatRate, (byRate.get(line.vatRate) || 0) + lineCents(line));
  const vat = [...byRate].sort(([a], [b]) => b - a).map(([rate, base]) => ({
    rate, base, amount: Number(divideRounded(BigInt(base) * toInteger(rate, 2), 10000n)),
  }));
  const net = vat.reduce((sum, v) => sum + v.base, 0);
  const vatTotal = vat.reduce((sum, v) => sum + v.amount, 0);
  const gross = net + vatTotal;
  const prepaid = invoice.paid ? gross : Math.round((invoice.deposit?.amount || 0) * 100);
  return { vat, net, vatTotal, gross, prepaid, due: gross - prepaid };
}

/** The totals as the customer sees them, in euros. */
function amountsOf(invoice) {
  const { net, vatTotal, gross, due } = totals(invoice);
  return { net: net / 100, vat: vatTotal / 100, gross: gross / 100, due: due / 100 };
}

/** The totals on the uploaded file that are not those of the lines, as { key, stated, calculated }. */
function differences({ stated, ...invoice }) {
  if (!stated || !invoice.lines.length || !invoice.lines.every(lineIsComplete)) return [];
  const calculated = amountsOf(invoice);
  return Object.keys(calculated).filter((key) => stated[key] !== null && Math.round(stated[key] * 100) !== Math.round(calculated[key] * 100))
    .map((key) => ({ key, stated: stated[key], calculated: calculated[key] }));
}

const lineIsComplete = (l) => l.quantity !== null && l.unitPrice !== null && VAT_RATES.includes(l.vatRate);

// === QUESTIONS ===
const isSiren = (s) => /^\d{9}$/.test(s) && passesLuhn(s);

/**
 * Whether this is an e-invoice address of the company with this SIREN. Such an address is the
 * SIREN, or starts with it: 123456789_12345678900012 for one site, 123456789_ACHATS for one department.
 */
const isAddressOf = (siren, address) => typeof address === 'string' && typeof siren === 'string' && address.length <= 125
  && /^[A-Za-z0-9+\-_.]+$/.test(address) && (address === siren || address.startsWith(`${siren}_`));

/** Where a company receives its e-invoices: at its SIREN, unless the invoice names another of its addresses. */
const electronicAddressOf = ({ siren, electronicAddress }) => (isAddressOf(siren, electronicAddress) ? electronicAddress : siren);

/** The usual VAT number of a French company: its key is worked out from the SIREN. */
const vatIdFor = (siren) => (isSiren(siren) ? `FR${String((12 + 3 * (Number(siren) % 97)) % 97).padStart(2, '0')}${siren}` : null);

function isIban(iban) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const numbers = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
  return BigInt(numbers) % 97n === 1n;
}

/**
 * What the customer still has to answer, as { field, reason }. An empty list means that the
 * e-invoice can be made. Reasons: missing, invalid, unsupported, before, mixed, negative, above, mismatch, differs, person.
 */
function questions(invoice) {
  const list = [];
  const ask = (field, reason, extra) => list.push({ field, reason, ...extra });
  const need = (field, value) => { if (value === null) ask(field, 'missing'); return value !== null; };

  // First, because the rest does not matter if this is the wrong company
  if (invoice.statedSiren && isSiren(invoice.seller.siren) && invoice.statedSiren !== invoice.seller.siren && !invoice.sellerConfirmed) {
    ask('seller.siren', 'differs', { stated: invoice.statedSiren });
  }
  if (need('number', invoice.number) && !/^[A-Za-z0-9+\-_/]{1,35}$/.test(invoice.number)) ask('number', 'invalid');
  for (const field of ['issueDate', 'dueDate', 'deliveryDate', 'originalDate']) {
    if (invoice[field] && !/^20/.test(invoice[field])) ask(field, 'invalid');
  }
  need('issueDate', invoice.issueDate);
  if (need('dueDate', invoice.dueDate) && !invoice.paid && invoice.issueDate && invoice.dueDate < invoice.issueDate) ask('dueDate', 'before');
  need('operation', invoice.operation);
  if (need('currency', invoice.currency) && invoice.currency !== 'EUR') ask('currency', 'unsupported');
  if (invoice.type === 'credit') {
    need('originalNumber', invoice.originalNumber);
    need('originalDate', invoice.originalDate);
  }

  const chargesVat = invoice.lines.some((l) => l.vatRate > 0);
  for (const side of ['seller', 'buyer']) {
    const { name, siren, vatId, street, postcode, city } = invoice[side];
    need(`${side}.name`, name);
    if (invoice[side].person ? siren !== null && !isSiren(siren) : need(`${side}.siren`, siren) && !isSiren(siren)) ask(`${side}.siren`, 'invalid');
    need(`${side}.street`, street);
    if (need(`${side}.postcode`, postcode) && !/^\d{5}$/.test(postcode)) ask(`${side}.postcode`, 'invalid');
    need(`${side}.city`, city);
    if (invoice[side].person) continue;
    const needsVatId = invoice.exemption === 'reverse' || (side === 'seller' && chargesVat);
    if (vatId && !(/^FR[0-9A-Z]{2}\d{9}$/.test(vatId) && vatId.endsWith(siren))) ask(`${side}.vatId`, 'invalid', { suggestion: vatIdFor(siren) });
    else if (!vatId && needsVatId) ask(`${side}.vatId`, 'missing', { suggestion: vatIdFor(siren) });
  }
  if (invoice.seller.siren && invoice.seller.siren === invoice.buyer.siren) ask('buyer.siren', 'invalid');
  if (invoice.exemption === 'reverse' && invoice.buyer.person) ask('exemption', 'person');
  if (invoice.deposit) {
    if (need('deposit.amount', invoice.deposit.amount) && invoice.deposit.amount <= 0) ask('deposit.amount', 'invalid');
    if (invoice.deposit.date && !/^20/.test(invoice.deposit.date)) ask('deposit.date', 'invalid');
  }
  if (invoice.delivery) {
    need('delivery.street', invoice.delivery.street);
    if (need('delivery.postcode', invoice.delivery.postcode) && !/^\d{5}$/.test(invoice.delivery.postcode)) ask('delivery.postcode', 'invalid');
    need('delivery.city', invoice.delivery.city);
  }

  if (!invoice.lines.length) ask('lines', 'missing');
  invoice.lines.forEach((line, i) => {
    need(`lines.${i}.description`, line.description);
    if (need(`lines.${i}.quantity`, line.quantity) && line.quantity === 0) ask(`lines.${i}.quantity`, 'invalid');
    if (need(`lines.${i}.unitPrice`, line.unitPrice) && line.unitPrice < 0) ask(`lines.${i}.unitPrice`, 'negative');
    if (need(`lines.${i}.vatRate`, line.vatRate) && !VAT_RATES.includes(line.vatRate)) ask(`lines.${i}.vatRate`, 'invalid');
  });

  if (invoice.lines.some((l) => l.vatRate === 0) && need('exemption', invoice.exemption)) {
    if (invoice.exemption === 'other') need('exemptionText', invoice.exemptionText);
    if (invoice.exemption === 'franchise' && chargesVat) ask('exemption', 'mixed');
  }
  if (invoice.iban && !isIban(invoice.iban)) ask('iban', 'invalid');
  need('latePenalty', invoice.latePenalty);
  need('earlyPayment', invoice.earlyPayment);

  if (invoice.lines.length && invoice.lines.every(lineIsComplete)) {
    const { gross, due } = totals(invoice);
    const different = differences(invoice);
    if (gross < 0) ask('total', 'negative');
    else if (due < 0) ask('deposit.amount', 'above');
    else if (different.length && JSON.stringify(invoice.accepted) !== JSON.stringify(amountsOf(invoice))) {
      ask('total', 'mismatch', { differences: different, calculated: amountsOf(invoice) });
    }
  }
  return list;
}

module.exports = { invoiceSchema, questions, totals, amountsOf, differences, lineCents, lineIsComplete, vatIdFor, isSiren, isAddressOf, electronicAddressOf };
