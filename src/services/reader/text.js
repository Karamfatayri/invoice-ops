// Finds invoice details in plain text. A detail that is not found stays null: it is never guessed
// from the file name or filled with a default, and the customer confirms the result.

// Capital letters and scans often lose their accents, so labels are compared without them.
// The length stays the same, so a position in one is the same position in the other.
const bare = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');

const COLUMN_GAP = /\s{2,}/;

// === AMOUNTS ===
// 1 234,56 | 1.234,56 | 1,234.56 | 1'234.56 | 1234.56
const AMOUNT = /(?<![\d.,/-])(-\s?)?(\d{1,3}(?:([ .,'’])\d{3})(?:\3\d{3})*|\d+)[.,](\d{2})(?![\d%]|[.,]\d|\s?%|\/)/g;

function amountsIn(line) {
  return [...line.matchAll(AMOUNT)].map((m) => {
    const value = Number(`${m[2].replace(/\D/g, '')}.${m[4]}`);
    return m[1] ? -value : value;
  });
}

const GROSS = [
  /\b(?:total|montant)(?: general| net| a payer)? (?:t\.?t\.?c\.?|toutes taxes comprises)/i,
  /\bt\.?t\.?c\.?(?![a-z])/i,
  /\b(?:grand total|total (?:incl|including|inc)\b|invoice total|amount due|total due|balance due|total amount)/i,
  /\b(?:gesamtbetrag|rechnungsbetrag|bruttobetrag|gesamtsumme|endbetrag|zahlbetrag|brutto)\b/i,
  /\b(?:total factura|importe total|total a pagar|total con iva|total iva incl)/i,
  /^total\b(?!.*(?:\bh\.?t\b|hors|tva|vat|tax|net|excl|ust|mwst|iva|qty|quantit))/i,
];
// What is still to pay. It is less than the total when a part was paid before.
const DUE_AMOUNT = [
  /\b(?:net|total|reste|montant|solde)(?: restant)? a (?:payer|regler)\b/i,
  /\b(?:reste|solde|montant)(?: restant)? du\b(?=\s*(?::|\d|€|\s{2}|$))/i,
];
const DEPOSIT = /\b(?:acomptes?|arrhes|avances? (?:versee?|recue?)s?|deja (?:regle|paye|verse)e?s?|deposit|prepaid)\b/i;
const NOT_PAID_YET = /\b(?:a (?:verser|regler|payer)|demandes?|sera|seront)\b/i;
const NET = [
  /\b(?:total|montant|sous-total)(?: net)? (?:h\.?t\.?(?![a-z])|hors taxes?)/i,
  /\b(?:sub-?\s?total|sous-total|net total|total net|net amount|total (?:excl|before))/i,
  /\b(?:nettobetrag|zwischensumme|summe netto|gesamt netto|netto)\b/i,
  /\b(?:base imponible|total sin iva)\b/i,
];
const VAT_TOTAL = /\b(?:total|montant)(?: de la| des?)? (?:t\.?v\.?a\.?|vat|tax|taxes|iva|mwst)(?![a-z])/i;
const VAT = /\b(?:t\.?v\.?a|vat|sales tax|mwst|ust|umsatzsteuer|mehrwertsteuer|iva)\b/i;
const NOT_VAT_AMOUNT = /\b(?:intra|n°|no\.?|number|numero|id|nr|non applicable|incl|excl|ttc|ht|taux)\b|\b(?:FR|DE|ES|BE|IT|NL)\s?[0-9A-Z]{2}\s?\d/i;

/** The amount that belongs to a label: on its own line, or under it when labels are column headings. */
function amountFor(lines, pattern) {
  for (let i = lines.length - 1; i >= 0; i--) {
    const match = bare(lines[i]).match(pattern);
    if (!match) continue;
    const after = amountsIn(lines[i].slice(match.index));
    if (after.length) {
      // "Total HT 100,00  TVA 20,00  Total TTC 120,00" keeps each amount next to its label
      const cells = lines[i].slice(match.index).split(COLUMN_GAP);
      const labels = lines[i].split(COLUMN_GAP).filter((c) => /[a-z]{2}/i.test(c)).length;
      if (labels > 1) {
        const nearest = cells.slice(0, 2).flatMap(amountsIn);
        if (nearest.length) return nearest[0];
      }
      return after[after.length - 1];
    }
    const below = lines[i + 1] ? amountsIn(lines[i + 1]) : [];
    const headings = lines[i].split(COLUMN_GAP);
    if (below.length === 1 && headings.length === 1 && !/[a-z]{3}/i.test(lines[i + 1])) return below[0];
    if (below.length > 1 && below.length === headings.length) {
      return below[headings.findIndex((h) => pattern.test(bare(h)))] ?? null;
    }
  }
  return null;
}

function firstAmount(lines, patterns) {
  for (const pattern of patterns) {
    const amount = amountFor(lines, pattern);
    if (amount !== null) return amount;
  }
  return null;
}

/**
 * What was paid before this invoice. Several deposits are added up. When the total and the rest
 * to pay are known, only an amount that explains the difference counts.
 */
function findDeposit(lines, gross, due) {
  const found = lines.filter((l) => DEPOSIT.test(bare(l)) && !NOT_PAID_YET.test(bare(l)) && !DUE_AMOUNT.some((p) => p.test(bare(l))))
    .map((l) => ({ line: l, amount: Math.abs(amountsIn(l).pop() ?? 0) })).filter((d) => d.amount);
  if (!found.length || (gross !== null && due !== null && round(gross - due) === 0)) return null;
  const sum = round(found.reduce((total, d) => total + d.amount, 0));
  const paid = gross !== null && due !== null ? round(gross - due) : null;
  const one = paid !== null && sum !== paid && found.find((d) => d.amount === paid);
  const { line } = one || found[0];
  const number = bare(line).match(/factures?(?: d['’]acompte)?\s*(?:n\s?[°ºo]\.?)?\s*((?=\S*\d)[A-Z0-9][\w/-]*)/i)?.[1] || null;
  return { amount: one ? one.amount : sum, number, date: datesIn(line)[0] || null };
}

/** "Payée le 22/12/2026", "Facture acquittée". */
function findPaid(lines) {
  const line = lines.find((l) => /\b(?:facture )?(?:payee|acquittee|reglee)\b/i.test(bare(l)) && !DEPOSIT.test(bare(l))
    && (datesIn(l).length || /^\W*(?:facture )?(?:payee|acquittee|reglee)\W*$/i.test(bare(l))));
  return line ? { date: datesIn(line)[0] || null } : null;
}

/** "à réception" is 0 days, "à 30 jours" is 30. The end of a month is left to the customer. */
function findTermDays(lines) {
  const line = lines.map(bare).find((l) => /paiement|reglement|virement|payable|echeance/i.test(l) && /reception|comptant|\b\d{1,2} jours\b/i.test(l) && !/fin de mois|penalite|retard/i.test(l));
  if (!line) return null;
  return Number(line.match(/\b(\d{1,2}) jours\b/i)?.[1] ?? 0);
}

function percentagesIn(line) {
  return [...line.matchAll(/(\d{1,2}(?:[.,]\d{1,2})?)\s?%/g)].map((m) => Number(m[1].replace(',', '.')));
}

function findVat(lines) {
  const rows = lines.filter((l) => VAT.test(l) && !NOT_VAT_AMOUNT.test(bare(l)) && amountsIn(l).length);
  const rates = [...new Set(lines.filter((l) => VAT.test(l)).flatMap(percentagesIn))];
  const total = amountFor(lines, VAT_TOTAL);
  const perRate = rows.filter((l) => percentagesIn(l).length === 1);
  let amount = total;
  if (amount === null && perRate.length > 1) {
    amount = round(perRate.reduce((sum, l) => sum + amountsIn(l).pop(), 0));
  }
  if (amount === null && rows.length) amount = amountsIn(rows[rows.length - 1]).pop();
  return { amount, rate: rates.length === 1 ? rates[0] : null };
}

const round = (n) => Math.round(n * 100) / 100;
const CURRENCIES = [[/€|\bEUR\b|\beuros?\b/i, 'EUR'], [/£|\bGBP\b/, 'GBP'], [/\bCHF\b/, 'CHF'], [/\bPLN\b|\bzł/, 'PLN'], [/\$|\bUSD\b/, 'USD']];

// === DATES ===
const MONTHS = [
  ['jan', 'ene'], ['feb', 'fev', 'fev'], ['mar', 'mar'], ['apr', 'avr', 'abr'], ['may', 'mai'],
  ['jun', 'juin'], ['jul', 'juil'], ['aug', 'aou', 'aou', 'ago'], ['sep'], ['oct', 'okt'], ['nov'], ['dec', 'dec', 'dez', 'dic'],
];
const DATE = /(\d{4})-(\d{2})-(\d{2})|(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)|(\d{1,2})(?:er|st|nd|rd|th|\.)?\s+(?:de\s+)?(\p{L}{3,10})\.?,?\s+(?:de\s+)?(\d{4})|(\p{L}{3,10})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/giu;

function monthNumber(word) {
  const w = bare(word.toLowerCase());
  // "juin" and "juil" share their first letters with other months, so the longest name wins
  let best = 0;
  let length = 0;
  MONTHS.forEach((names, i) => names.forEach((name) => {
    if (w.startsWith(name) && name.length > length) { best = i + 1; length = name.length; }
  }));
  return best;
}

function datesIn(line) {
  return [...line.matchAll(DATE)].map((m) => {
    if (m[1]) return isoDate(+m[1], +m[2], +m[3]);
    if (m[4]) {
      const year = m[6].length === 2 ? 2000 + +m[6] : +m[6];
      // Day first, as everywhere in Europe, unless that cannot be a date
      return isoDate(year, +m[5], +m[4]) || isoDate(year, +m[4], +m[5]);
    }
    if (m[7]) return isoDate(+m[9], monthNumber(m[8]), +m[7]);
    return isoDate(+m[12], monthNumber(m[10]), +m[11]);
  }).filter(Boolean);
}

function isoDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 2000 || year > 2100 || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

const DUE = /echeance|echeance|due date|\bdue\b|date limite|a regler|payer avant|payable|fallig|zahlbar|vencimiento/i;
const DONE = /date (?:d['’]intervention|(?:de |d['’])(?:la )?(?:livraison|prestation|execution|realisation|fin (?:de|des) \w+)|des travaux)|\blivree? le\b/i;
const ISSUED = /date (?:de (?:la )?facture|d['’]emission|de facturation|facture)|(?:invoice|issue|billing) date|date of issue|emise? le|rechnungsdatum|fecha de (?:factura|emision)|^\s*(?:date|datum|fecha)\b/i;
const OTHER_DATE = /livraison|prestation|periode|period|delivery|commande|order|liefer|leistung|entrega/i;

/** The date next to a label, or under it. */
function dateFor(lines, pattern) {
  for (let i = 0; i < lines.length; i++) {
    const match = bare(lines[i]).match(pattern);
    if (!match) continue;
    const after = datesIn(lines[i].slice(match.index));
    if (after.length) return after[0];
    const headings = lines[i].split(COLUMN_GAP);
    const below = datesIn(lines[i + 1] || '');
    if (below.length === 1) return below[0];
    if (below.length > 1) {
      const dated = headings.filter((h) => /dat|echeance|due|fecha/i.test(bare(h)));
      return below[dated.findIndex((h) => pattern.test(bare(h)))] ?? null;
    }
  }
  return null;
}

// === INVOICE NUMBER ===
const NUMBER_LABEL = /(?:(?:num[ee]ro|n\s?[°ºo]\.?|ref(?:erence)?\.?)\s*(?:de\s*(?:la\s*)?)?facture|(?:facture|avoir|invoice|rechnung|factura|credit note)s?\s*(?:num[ee]ro|number|n\s?[°ºo]\.?|nr\.?|num\.?(?![a-z])|num\.?(?![a-z])|#|id\b)|rechnungs-?\s?(?:nummer|nr\.?)|numero de factura)\s*[:#.]?\s*/i;
const NUMBER = /^(?=[\w\-/.]*\d)[A-Z0-9][\w\-/.]{0,29}/i;

function findNumber(lines) {
  for (let i = 0; i < lines.length; i++) {
    const match = bare(lines[i]).match(NUMBER_LABEL);
    if (!match) continue;
    const after = numberAt(lines[i].slice(match.index + match[0].length));
    if (after) return after;
    // Column headings: take the value in the same column of the next line
    const headings = lines[i].split(COLUMN_GAP);
    const below = (lines[i + 1] || '').split(COLUMN_GAP);
    const column = headings.findIndex((h) => NUMBER_LABEL.test(bare(h)));
    if (below.length === headings.length) {
      const value = numberAt(below[column]);
      if (value) return value;
    }
  }
  // "FACTURE" with "N° F-2026-031" beside it or below it
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].split(COLUMN_GAP).map((c) => bare(c).match(/^(?:numero|num\.?|n\s?[°º])\s*[:.]?\s*(\S*\d\S*)$/i)).find(Boolean);
    const value = match && /\b(?:facture|avoir)\b/i.test(bare(`${lines[i - 1] || ''} ${lines[i]}`)) && numberAt(match[1]);
    if (value) return value;
  }
  // "Facture FA-2026-014" or "INVOICE 2026-014"
  for (const line of lines) {
    const match = line.match(/^(?:facture|avoir|invoice|rechnung|factura)\s+(?=\S*\d)(\S+)/i);
    const value = match && numberAt(match[1]);
    if (value) return value;
  }
  return null;
}

function numberAt(value) {
  const match = value.trim().match(NUMBER);
  if (!match || datesIn(match[0]).length) return null;
  return match[0].replace(/[.\-/]+$/, '');
}

// === COMPANIES ===
const BUYER = /^(?:client|facturee? a|adressee? a|destinataire|acheteur|bill(?:ed)? to|invoice to|customer|sold to|kunde|rechnungsempfanger|rechnung an|facturar a|cliente)\b\s*:?/i;
const LEGAL_FORM = /\b(?:SARL|SASU?|EURL|SCOP|SNC|SCI|GmbH|AG|UG|KG|Ltd|Limited|LLC|Inc|PLC|S\.?L\.?U?|S\.A\.?|SA|SRL|SRLS|SpA|BV|NV|EI|Entrepreneur individuel|Auto-?entrepreneur)\b\.?/;
const NOT_A_NAME = /facture|invoice|rechnung|factura|\bavoir\b|\bdate\b|datum|fecha|\bpage\b|\btel\b|phone|e-?mail|@|www\.|https?:|siren|siret|\btva\b|\bvat\b|iban|total|devis|echeance|client|number|\bdue\b|^designation|^description/i;

function clean(name) {
  return name.replace(/^(?:de|from|von|emetteur|vendeur|seller|fournisseur|prestataire)\s*:\s*/i, '').replace(/\s*[-–|,;:]\s*$/, '').trim();
}

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

function findBuyer(lines) {
  for (let i = 0; i < lines.length; i++) {
    const cells = lines[i].split(COLUMN_GAP);
    const column = cells.findIndex((c) => BUYER.test(bare(c)));
    if (column === -1) continue;
    const same = clean(cells[column].slice(bare(cells[column]).match(BUYER)[0].length));
    if (/\p{L}{2}/u.test(same) && !NOT_A_NAME.test(bare(same))) return same;
    const below = (lines[i + 1] || '').split(COLUMN_GAP);
    const name = clean(below.length > 1 ? below[Math.min(column, below.length - 1)] : below[0]);
    if (/\p{L}{2}/u.test(name) && !NOT_A_NAME.test(bare(name))) return name;
  }
  return null;
}

function findVendor(lines, buyerName, ownName) {
  const others = [buyerName, ownName].filter(Boolean).map(plain).filter(Boolean);
  const candidates = [];
  let inBuyer = 0;
  for (const line of lines.slice(0, 40)) {
    for (const cell of line.split(COLUMN_GAP)) {
      if (BUYER.test(bare(cell))) { inBuyer = 3; continue; }
      const name = clean(cell.split(/\s[-–|]\s|,/)[0]);
      if (inBuyer > 0 || name.length < 2 || name.length > 60 || NOT_A_NAME.test(bare(name))) continue;
      if (!/\p{L}{2}/u.test(name) || /^\d/.test(name)) continue;
      if (others.some((o) => plain(name).includes(o))) continue;
      candidates.push(name);
    }
    if (inBuyer > 0) inBuyer--;
  }
  return candidates.find((c) => LEGAL_FORM.test(c)) || candidates[0] || null;
}

function passesLuhn(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = +digits[digits.length - 1 - i];
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

/** French company numbers (SIREN), taken from SIREN, SIRET and VAT numbers, in the order they appear. */
function findSirens(text) {
  const found = [];
  const pattern = /\bFR\s?[0-9A-Z]{2}\s?(\d{3}\s?\d{3}\s?\d{3})\b|(?<![\d.,])(\d{3}[ .]?\d{3}[ .]?\d{3})(?:[ .]?\d{5})?(?![\d.,]\d|\d)/g;
  for (const match of text.matchAll(pattern)) {
    const digits = (match[1] || match[2]).replace(/\D/g, '');
    if (passesLuhn(digits) && digits !== '000000000' && !found.includes(digits)) found.push(digits);
  }
  return found;
}

function findVatIds(text) {
  const pattern = /\b(?:FR\s?[0-9A-Z]{2}\s?\d{3}\s?\d{3}\s?\d{3}|DE\s?\d{9}|BE\s?[01]\d{3}[. ]?\d{3}[. ]?\d{3}|ES\s?[A-Z0-9]\d{7}[A-Z0-9]|IT\s?\d{11}|NL\s?\d{9}B\d{2}|LU\s?\d{8}|ATU\d{8}|PT\s?\d{9}|PL\s?\d{10}|IE\s?\d{7}[A-Z]{1,2})\b/g;
  return [...new Set([...text.matchAll(pattern)].map((m) => m[0].replace(/[\s.]/g, '')))];
}

// === WORDING REQUIRED IN FRANCE ===
const MENTIONS = {
  vatExempt: /293\s?B|non applicable|autoliquidation|auto-liquidation|exoner|reverse charge/i,
  operationType: /livraisons? de biens?|prestations? de services?|vente de biens?|nature de l['’]operation|categorie de l['’]operation/i,
  latePenalty: /penalites?(?: de retard)?|penalites|interets? de retard|late payment/i,
  recoveryFee: /40\s?(?:,00)?\s?(?:€|euros?|EUR)|frais de recouvrement/i,
  earlyPayment: /escompte|early payment/i,
};

function parseText(raw, { ownName } = {}) {
  const text = raw.normalize('NFC').replace(/[\u00a0\u202f\u2009]/g, ' ').replace(/\t/g, '  ');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  const vat = findVat(lines);
  const net = firstAmount(lines, NET);
  const due = firstAmount(lines, DUE_AMOUNT);
  let gross = firstAmount(lines, GROSS.slice(0, -1));
  const deposit = findDeposit(lines, gross, due);
  if (gross === null && due !== null) gross = round(due + (deposit?.amount || 0));
  gross ??= firstAmount(lines, GROSS.slice(-1));
  const dueDate = dateFor(lines, DUE);
  const date = dateFor(lines.map((l) => ((DUE.test(bare(l)) && !ISSUED.test(bare(l))) || DONE.test(bare(l)) ? '' : l)), ISSUED)
    ?? lines.filter((l) => !DUE.test(bare(l)) && !OTHER_DATE.test(bare(l))).flatMap(datesIn)[0] ?? null;
  const buyerName = findBuyer(lines);
  const sirens = findSirens(text);

  return {
    fields: {
      invoiceNumber: findNumber(lines),
      date,
      dueDate,
      vendorName: findVendor(lines, buyerName, ownName),
      vendorCompanyId: null,
      vendorVatId: null,
      buyerName,
      buyerCompanyId: null,
      amount: gross,
      netAmount: net,
      vatAmount: vat.amount,
      vatRate: vat.rate,
      currency: CURRENCIES.find(([pattern]) => pattern.test(text))?.[1] ?? null,
    },
    payment: { due, deposit, paid: findPaid(lines), termDays: findTermDays(lines), deliveryDate: dateFor(lines, DONE) },
    mentions: {
      companyIds: sirens,
      vatIds: findVatIds(text),
      ...Object.fromEntries(Object.entries(MENTIONS).map(([key, pattern]) => [key, pattern.test(bare(text))])),
    },
  };
}

module.exports = { parseText, bare, datesIn, findSirens, findVatIds, passesLuhn, MENTIONS, BUYER };
