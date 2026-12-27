// Finds the invoice lines and the two addresses in rows of cells. As in text.js, what is not
// found stays null, so the customer is asked for it.
const { bare, findSirens, findVatIds, MENTIONS, BUYER } = require('./text');
const { VAT_RATES } = require('../einvoice/codes');

// === INVOICE LINES ===
// The first pattern that fits a column heading gives its role. Amounts that include VAT are left out.
const COLUMNS = [
  [null, /ttc|toutes taxes|montant (?:de la )?tva|incl/i],
  ['vat', /\btva\b|t\.v\.a|\bvat\b/i],
  ['discount', /remise|rabais|discount/i],
  ['price', /\bp\.?\s?u\b|prix|unit price|tarif|taux (?:horaire|jour)|\brate\b/i],
  ['quantity', /^(?:qte|qt|quantite|qty|quantity|nb|nbre|nombre)\b/i],
  ['unit', /^unite?s?$|^u\.?$/i],
  ['total', /total|montant|amount/i],
  ['description', /designation|description|libelle|article|produit|prestation|intitule|detail|objet|\bitem\b/i],
];
const TOTALS = /^(?:sous-?\s?total|sub-?\s?total|total|montant|net a payer|base|tva|vat|acompte|reste|arrete)\b/i;
const UNITS = [
  [/^h(?:eures?|rs?|ours?)?\b/i, 'HUR'], [/^j(?:ours?|rs?)?\b|^days?\b/i, 'DAY'], [/^mois\b|^months?\b/i, 'MON'],
  [/^(?:m2|m²)/i, 'MTK'], [/^(?:ml|m|metres?)\b/i, 'MTR'], [/^kgs?\b|^kilos?\b/i, 'KGM'],
  [/^l(?:itres?)?\b/i, 'LTR'], [/^(?:forfait|ft)\b/i, 'LS'],
];

function role(heading) {
  const found = COLUMNS.find(([, pattern]) => pattern.test(bare(heading)));
  return found && found[0];
}

/** Reads one number: 1 234,56 | 1.234,56 | 1,234.56 | 2,5 | 120 */
function number(text) {
  const raw = (text || '').replace(/[\s\u00a0\u202f'’]/g, '').match(/-?\d[\d.,]*/)?.[0].replace(/[.,]+$/, '');
  if (!raw) return null;
  const marks = raw.replace(/[^.,]/g, '');
  const digits = raw.replace(/[.,]/g, '');
  if (!marks) return Number(digits);
  // The same mark more than once separates thousands. Otherwise the last mark is the decimal one.
  if (marks.length > 1 && new Set(marks).size === 1) return Number(digits);
  const decimals = raw.length - 1 - Math.max(raw.lastIndexOf('.'), raw.lastIndexOf(','));
  return Number(`${digits.slice(0, digits.length - decimals)}.${digits.slice(digits.length - decimals)}`);
}

function findColumns(row) {
  const columns = row.map((c) => ({ ...c, role: role(c.text) })).filter((c) => c.role !== undefined);
  const roles = columns.map((c) => c.role);
  const useful = ['quantity', 'price', 'total', 'vat'].filter((r) => roles.includes(r)).length;
  return roles.includes('description') && useful >= 2 ? columns : null;
}

/** Puts each cell of a row under the column that is nearest to it. */
function underColumns(row, columns) {
  const values = {};
  for (const c of row) {
    const gap = (column) => Math.max(column.x0, c.x0) - Math.min(column.x1, c.x1);
    const near = columns.reduce((best, column) => (gap(column) < gap(best) ? column : best));
    if (near.role) values[near.role] = values[near.role] ? `${values[near.role]} ${c.text}` : c.text;
  }
  return values;
}

const round = (n, digits) => Number(n.toFixed(digits));

function toLine(values, documentRate) {
  let quantity = number(values.quantity);
  let unitPrice = number(values.price);
  const total = number(values.total);
  if (quantity === null && total !== null) quantity = unitPrice ? round(total / unitPrice, 4) : 1;
  // With a discount, the price that counts is the one that gives the line total
  if (total !== null && quantity && (unitPrice === null || number(values.discount))) unitPrice = round(total / quantity, 6);
  // The format has no negative prices, so a discount line gets a negative quantity
  if (unitPrice < 0) { unitPrice = -unitPrice; quantity = -Math.abs(quantity); }

  const rate = number(values.vat);
  const unit = bare(values.unit || (values.quantity || '').replace(/^[\s\d.,-]+/, ''));
  return {
    description: values.description,
    quantity,
    unit: UNITS.find(([pattern]) => pattern.test(unit))?.[1] || 'C62',
    unitPrice,
    vatRate: VAT_RATES.includes(rate) ? rate : documentRate,
  };
}

function findLines(rows, documentRate) {
  const start = rows.findIndex(findColumns);
  if (start === -1) return { start, lines: [] };
  const columns = findColumns(rows[start]);
  const lines = [];
  for (const row of rows.slice(start + 1)) {
    if (!row.length || findColumns(row)) continue; // the headings come back on each page
    const values = underColumns(row, columns);
    if (TOTALS.test(bare(row[0].text)) && !(values.quantity && values.price)) break;
    const hasNumbers = [values.quantity, values.price, values.total].some((v) => number(v) !== null);
    if (hasNumbers && !values.description) break;
    if (hasNumbers) lines.push(toLine(values, documentRate));
    else if (values.description && lines.length) lines[lines.length - 1].description += ` ${values.description}`;
  }
  return { start, lines };
}

// === ADDRESSES ===
const TOWN = /^(.*?)[\s,–-]*\b(?:F-)?(\d{5})\s+(\p{L}[\p{L}'’ -]*(?:\d{1,2}(?!\d))?)/u;
const STREET = /^\d|\b(?:rue|avenue|boulevard|place|chemin|route|bp|zone|za|zi|allee|impasse|quai|cours|lieu-dit)\b/i;
const NOT_AN_ADDRESS = /siren|siret|\btva\b|@|www\.|\btel\b|phone|facture|\bdate\b|\brcs\b|iban|capital/i;
const isTown = (c) => TOWN.test(c.text) && !NOT_AN_ADDRESS.test(bare(c.text));

function readAddress(block) {
  const i = block.findIndex(isTown);
  if (i === -1) return { street: null, postcode: null, city: null };
  const [, inline, postcode, city] = block[i].text.match(TOWN);
  const above = block[i - 1]?.text || '';
  const street = inline.trim() || (STREET.test(bare(above)) && !NOT_AN_ADDRESS.test(bare(above)) ? above : null);
  return { street, postcode, city: city.trim() };
}

function readParty(block, name) {
  const text = block.map((c) => c.text).join('\n');
  return { name, siren: findSirens(text)[0] || null, vatId: findVatIds(text)[0] || null, ...readAddress(block) };
}

/** The cells above and below one cell that start at the same place on the line. */
function column(rows, index, cell, { up, down, tolerance }) {
  return rows.slice(Math.max(0, index - up), index + down + 1)
    .map((row) => (row.includes(cell) ? cell : row.find((c) => Math.abs(c.x0 - cell.x0) <= tolerance)))
    .filter(Boolean);
}

function findParties(rows, tableStart, { vendorName, buyerName }) {
  const head = tableStart === -1 ? rows : rows.slice(0, tableStart);
  // Places are counted in columns in Office files, and in points on a page
  const tolerance = Math.max(0, ...rows.flat().map((c) => c.x1)) > 60 ? 12 : 0.5;

  let name = buyerName;
  let block = [];
  const labelled = head.findIndex((row) => row.some((c) => BUYER.test(bare(c.text))));
  if (labelled !== -1) {
    const label = head[labelled].find((c) => BUYER.test(bare(c.text)));
    block = column(head, labelled, label, { up: 0, down: 7, tolerance });
    // "Client : | Boulangerie Martin" keeps the details in the next column
    const beside = head[labelled][head[labelled].indexOf(label) + 1];
    if (beside && !block.some(isTown)) block = [label, ...column(head, labelled, beside, { up: 0, down: 7, tolerance })];
  } else {
    // Without a label, the customer is the second address on the page, as in a letter
    const towns = head.flatMap((row, index) => row.filter(isTown).map((cell) => ({ cell, index })));
    if (towns.length === 2) {
      block = column(head, towns[1].index, towns[1].cell, { up: 3, down: 3, tolerance });
      if (!isTown(block[0])) name = block[0].text;
    }
  }
  const others = rows.flat().filter((c) => !block.includes(c));
  return { seller: readParty(others, vendorName), buyer: readParty(block, name), buyerCells: block };
}

// === WORDING ===
/** The text of the page as whole sentences. One that goes on in the next row is put together again. */
function sentences(rows) {
  const paragraphs = [];
  let open = false; // the last row was one cell of text without an end
  for (const row of rows) {
    if (open && row.length === 1 && /^[\p{Ll}\d(]/u.test(row[0].text)) paragraphs.push(`${paragraphs.pop()} ${row[0].text}`);
    else paragraphs.push(...row.map((c) => c.text));
    open = row.length === 1 && !/[.!?:;]$/.test(row[0].text);
  }
  return paragraphs.flatMap((p) => p.split(/(?<=[.!?])\s+(?=[\p{Lu}«])/u));
}

/** The sentence on the invoice that covers one of the notes required in France. */
function sentence(all, pattern) {
  const found = all.find((s) => pattern.test(bare(s)) && s.length > 10);
  return found ? found.slice(0, 500) : null;
}

/** "SARL au capital de 8 000 € – RCS Lyon 781 286 570" */
function findLegal(rows, buyerRows) {
  const found = rows.flat().find((c) => !buyerRows.includes(c) && /\bcapital (?:social )?de\b|\brcs\b|\brne\b/i.test(bare(c.text)));
  return found ? found.text.slice(0, 300) : null;
}

const PERSON = /^(?:m\.?|mr\.?|mme\.?|mlle\.?|monsieur|madame|mademoiselle)\s+(?:et\s+\S+\s+)?\p{L}/iu;

function findOperation(text) {
  const goods = /livraisons? de biens?|vente de biens?/i.test(text);
  const services = /prestations? de services?/i.test(text);
  if (goods && services) return 'mixed';
  return goods ? 'goods' : services ? 'services' : null;
}

/** A camera can miss the comma of "35,00". The total of the lines shows which price lost it. */
function repairPrices(lines, net) {
  const sum = (list) => Math.round(list.reduce((t, l) => t + l.quantity * l.unitPrice * 100, 0));
  if (net === null || lines.some((l) => l.quantity === null || l.unitPrice === null) || sum(lines) === Math.round(net * 100)) return lines;
  const repaired = lines.map((l) => (l.unitPrice >= 100 && Number.isInteger(l.unitPrice) ? { ...l, unitPrice: l.unitPrice / 100 } : l));
  for (let i = 0; i < lines.length; i++) {
    const one = lines.map((l, k) => (k === i ? repaired[k] : l));
    if (sum(one) === Math.round(net * 100)) return one;
  }
  return sum(repaired) === Math.round(net * 100) ? repaired : lines;
}

function readDocument(rows, { fields, source }) {
  const text = bare(rows.flat().map((c) => c.text).join('\n'));
  const exemption = /293\s?B/i.test(text) ? 'franchise' : /auto-?liquidation/i.test(text) ? 'reverse' : null;
  const { start, lines } = findLines(rows, exemption ? 0 : fields.vatRate);
  const { seller, buyer, buyerCells } = findParties(rows, start, fields);
  const all = sentences(rows);
  return {
    isDeposit: /^\s*facture d['’]acompte\b/im.test(text),
    isCreditNote: /^\s*(?:facture d['’]avoir|avoir|note de credit|credit note)\b/im.test(text),
    seller: { ...seller, legal: findLegal(rows, buyerCells) },
    buyer: { ...buyer, person: !buyer.siren && !buyer.vatId && PERSON.test(buyer.name || '') },
    lines: source === 'ocr' ? repairPrices(lines, fields.netAmount) : lines,
    exemption,
    operation: findOperation(text),
    onDebits: /d['’]apres les debits/i.test(text),
    iban: text.match(/\bFR\d{2}(?:\s?[0-9A-Z]{4}){5}\s?[0-9A-Z]{3}\b/)?.[0].replace(/\s/g, '') || null,
    latePenalty: sentence(all, MENTIONS.latePenalty),
    earlyPayment: sentence(all, MENTIONS.earlyPayment),
  };
}

module.exports = { readDocument };
