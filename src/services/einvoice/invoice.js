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

const address = { street: text(200), postcode: digits(10), city: text(100) };
const party = { name: text(200), siren: digits(20), vatId: digits(20), ...address };

const invoiceSchema = z.strictObject({
  type: z.enum(['invoice', 'credit']).default('invoice'),
  number: text(100),
  issueDate: date,
  dueDate: date,
  deliveryDate: date,
  currency: text(3),
  operation: choice(Object.keys(BILLING_MODES)),
  paid: z.boolean().default(false),
  onDebits: z.boolean().default(false),
  originalNumber: text(100),
  originalDate: date,
  seller: z.strictObject({ ...party, legal: text(300) }).prefault({}),
  buyer: z.strictObject(party).prefault({}),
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
  // The total printed on the file that was uploaded, and the total the customer accepted instead
  statedTotal: z.number().nullable().default(null),
  // The seller's SIREN on that file. A different one can mean that it was added to the wrong company.
  statedSiren: digits(20),
  sellerConfirmed: z.boolean().default(false),
  acceptedTotal: z.number().nullable().default(null),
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
  return { vat, net, vatTotal, gross: net + vatTotal };
}

const lineIsComplete = (l) => l.quantity !== null && l.unitPrice !== null && VAT_RATES.includes(l.vatRate);

// === QUESTIONS ===
const isSiren = (s) => /^\d{9}$/.test(s) && passesLuhn(s);

/** The usual VAT number of a French company: its key is worked out from the SIREN. */
const vatIdFor = (siren) => (isSiren(siren) ? `FR${String((12 + 3 * (Number(siren) % 97)) % 97).padStart(2, '0')}${siren}` : null);

function isIban(iban) {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const numbers = (iban.slice(4) + iban.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
  return BigInt(numbers) % 97n === 1n;
}

/**
 * What the customer still has to answer, as { field, reason }. An empty list means that the
 * e-invoice can be made. Reasons: missing, invalid, unsupported, before, mixed, negative, mismatch, differs.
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
    if (need(`${side}.siren`, siren) && !isSiren(siren)) ask(`${side}.siren`, 'invalid');
    need(`${side}.street`, street);
    if (need(`${side}.postcode`, postcode) && !/^\d{5}$/.test(postcode)) ask(`${side}.postcode`, 'invalid');
    need(`${side}.city`, city);
    const needsVatId = invoice.exemption === 'reverse' || (side === 'seller' && chargesVat);
    if (vatId && !(/^FR[0-9A-Z]{2}\d{9}$/.test(vatId) && vatId.endsWith(siren))) ask(`${side}.vatId`, 'invalid', { suggestion: vatIdFor(siren) });
    else if (!vatId && needsVatId) ask(`${side}.vatId`, 'missing', { suggestion: vatIdFor(siren) });
  }
  if (invoice.seller.siren && invoice.seller.siren === invoice.buyer.siren) ask('buyer.siren', 'invalid');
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
    const { gross } = totals(invoice);
    const stated = invoice.statedTotal === null ? null : Math.round(invoice.statedTotal * 100);
    if (gross < 0) ask('total', 'negative');
    else if (stated !== null && stated !== gross && Math.round((invoice.acceptedTotal ?? NaN) * 100) !== gross) {
      ask('total', 'mismatch', { stated: stated / 100, calculated: gross / 100 });
    }
  }
  return list;
}

module.exports = { invoiceSchema, questions, totals, lineCents, lineIsComplete, vatIdFor, isSiren };
