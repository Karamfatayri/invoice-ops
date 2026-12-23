// Reads the two e-invoice formats used in Europe: CII (Factur-X, ZUGFeRD) and UBL (Peppol).
const { XMLParser } = require('fast-xml-parser');

const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  parseTagValue: false,
  parseAttributeValue: false,
});

const list = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const first = (v) => list(v)[0];
const text = (v) => {
  const value = first(v);
  const raw = value && typeof value === 'object' ? value['#text'] : value;
  return raw === undefined || raw === null || String(raw).trim() === '' ? null : String(raw).trim();
};
const at = (node, ...keys) => keys.reduce((n, key) => first(n)?.[key], node);
const number = (v) => {
  const raw = text(v);
  return raw !== null && Number.isFinite(Number(raw)) ? Number(raw) : null;
};
const isoDate = (v) => {
  const digits = (text(v) || '').replace(/-/g, '');
  return /^\d{8}/.test(digits) ? `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}` : null;
};
const singleRate = (rates) => {
  const known = [...new Set(rates.filter((r) => r !== null))];
  return known.length === 1 ? known[0] : null;
};

function parseXml(xml) {
  if (/<!DOCTYPE/i.test(xml)) throw new Error('XML with a document type is not accepted');
  const doc = parser.parse(xml);
  const fields = doc.CrossIndustryInvoice ? fromCii(doc.CrossIndustryInvoice)
    : doc.Invoice || doc.CreditNote ? fromUbl(doc.Invoice || doc.CreditNote, Boolean(doc.CreditNote))
      : null;
  if (!fields || !fields.invoiceNumber) throw new Error('Not an invoice');
  return { fields, mentions: null };
}

function creditSign(fields, isCredit) {
  if (isCredit) {
    for (const key of ['amount', 'netAmount', 'vatAmount']) {
      if (fields[key] !== null) fields[key] = -Math.abs(fields[key]);
    }
  }
  return fields;
}

function fromCii(root) {
  const document = at(root, 'ExchangedDocument');
  const trade = at(root, 'SupplyChainTradeTransaction');
  const seller = at(trade, 'ApplicableHeaderTradeAgreement', 'SellerTradeParty');
  const buyer = at(trade, 'ApplicableHeaderTradeAgreement', 'BuyerTradeParty');
  const settlement = at(trade, 'ApplicableHeaderTradeSettlement');
  const totals = at(settlement, 'SpecifiedTradeSettlementHeaderMonetarySummation');
  const currency = text(at(settlement, 'InvoiceCurrencyCode'));
  const taxTotals = list(at(totals, 'TaxTotalAmount'));
  const taxTotal = taxTotals.find((t) => t?.['@_currencyID'] === currency) ?? taxTotals[0];
  const vatId = (party) => text(list(at(party, 'SpecifiedTaxRegistration'))
    .map((r) => first(r?.ID)).find((id) => id?.['@_schemeID'] === 'VA'));

  return creditSign({
    invoiceNumber: text(at(document, 'ID')),
    date: isoDate(at(document, 'IssueDateTime', 'DateTimeString')),
    dueDate: isoDate(at(settlement, 'SpecifiedTradePaymentTerms', 'DueDateDateTime', 'DateTimeString')),
    vendorName: text(at(seller, 'Name')),
    vendorCompanyId: text(at(seller, 'SpecifiedLegalOrganization', 'ID')),
    vendorVatId: vatId(seller),
    buyerName: text(at(buyer, 'Name')),
    buyerCompanyId: text(at(buyer, 'SpecifiedLegalOrganization', 'ID')),
    amount: number(at(totals, 'GrandTotalAmount')),
    netAmount: number(at(totals, 'TaxBasisTotalAmount')),
    vatAmount: number(taxTotal),
    vatRate: singleRate(list(at(settlement, 'ApplicableTradeTax')).map((t) => number(t?.RateApplicablePercent))),
    currency,
  }, text(at(document, 'TypeCode')) === '381');
}

function fromUbl(root, isCredit) {
  const party = (key) => at(root, key, 'Party');
  const seller = party('AccountingSupplierParty');
  const buyer = party('AccountingCustomerParty');
  const name = (p) => text(at(p, 'PartyLegalEntity', 'RegistrationName')) || text(at(p, 'PartyName', 'Name'));
  const totals = at(root, 'LegalMonetaryTotal');
  const currency = text(root.DocumentCurrencyCode);
  const taxAmounts = list(root.TaxTotal).map((t) => first(t?.TaxAmount));
  const taxTotal = taxAmounts.find((t) => t?.['@_currencyID'] === currency) ?? taxAmounts[0];
  const rates = list(root.TaxTotal).flatMap((t) => list(t?.TaxSubtotal)).map((s) => number(at(s, 'TaxCategory', 'Percent')));

  return creditSign({
    invoiceNumber: text(root.ID),
    date: isoDate(root.IssueDate),
    dueDate: isoDate(root.DueDate) || isoDate(at(root, 'PaymentMeans', 'PaymentDueDate')),
    vendorName: name(seller),
    vendorCompanyId: text(at(seller, 'PartyLegalEntity', 'CompanyID')),
    vendorVatId: text(at(seller, 'PartyTaxScheme', 'CompanyID')),
    buyerName: name(buyer),
    buyerCompanyId: text(at(buyer, 'PartyLegalEntity', 'CompanyID')),
    amount: number(at(totals, 'TaxInclusiveAmount')),
    netAmount: number(at(totals, 'TaxExclusiveAmount')),
    vatAmount: number(taxTotal),
    vatRate: singleRate(rates),
    currency,
  }, isCredit);
}

module.exports = { parseXml };
