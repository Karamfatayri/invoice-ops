// Codes from the European standard (EN 16931) and the French rules (BR-FR)

// VAT rates in use in France, overseas departments and Corsica included
const VAT_RATES = [0, 0.9, 1.05, 1.75, 2.1, 5.5, 8.5, 10, 13, 20];

// Units of measure (UN/ECE recommendation 20), with the word printed on the invoice
const UNITS = { C62: '', HUR: 'h', DAY: 'j', MON: 'mois', MTR: 'm', MTK: 'm²', KGM: 'kg', LTR: 'l', LS: 'forfait' };

// Kind of sale, for an invoice still to pay and for one already paid (BT-23)
const BILLING_MODES = { goods: ['B1', 'B2'], services: ['S1', 'S2'], mixed: ['M1', 'M2'] };

// Why a line has no VAT: category, code and wording
const EXEMPTIONS = {
  franchise: { category: 'E', code: 'VATEX-FR-FRANCHISE', text: 'TVA non applicable, art. 293 B du CGI' },
  reverse: { category: 'AE', code: 'VATEX-EU-AE', text: 'Autoliquidation de la TVA par le preneur' },
  other: { category: 'E' },
};

module.exports = { VAT_RATES, UNITS, BILLING_MODES, EXEMPTIONS };
