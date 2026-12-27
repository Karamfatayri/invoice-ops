// Writes an invoice as Cross Industry Invoice XML, in the EN 16931 profile of Factur-X.
// The numbers in the comments (BT-1, BG-4) are the names that the standard gives to each detail.
const { BILLING_MODES, EXEMPTIONS } = require('./codes');
const { totals, lineCents, electronicAddressOf } = require('./invoice');

const TYPE_CODES = { invoice: '380', deposit: '386', credit: '381' };
const FRENCH_DIRECTORY = '0225'; // electronic addresses in the French directory start with the SIREN
const RECOVERY_FEE = 'Indemnité forfaitaire pour frais de recouvrement en cas de retard de paiement : 40 €.';
const ON_DEBITS = 'Option pour le paiement de la taxe d’après les débits.';
const OPERATIONS = { goods: 'livraison de biens', services: 'prestation de services', mixed: 'livraison de biens et prestation de services' };

const esc = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (name, content, attributes = '') => (content === null || content === undefined || content === '' || content === false ? '' : `<${name}${attributes}>${content}</${name}>`);
const txt = (name, value, attributes) => el(name, value === null || value === undefined ? null : esc(value), attributes);
const day = (iso) => (iso ? `<udt:DateTimeString format="102">${iso.replace(/-/g, '')}</udt:DateTimeString>` : null);
const cents = (n) => (n / 100).toFixed(2);
const decimal = (n, max) => n.toFixed(max).replace(/\.?0+$/, '');

function vatCategory(invoice, rate) {
  if (rate > 0) return { category: 'S' };
  const exemption = EXEMPTIONS[invoice.exemption];
  return { ...exemption, text: exemption.text || invoice.exemptionText };
}

const addressXml = ({ street, postcode, city }) => el('ram:PostalTradeAddress',
  txt('ram:PostcodeCode', postcode) + txt('ram:LineOne', street) + txt('ram:CityName', city) + txt('ram:CountryID', 'FR'));

function partyXml(name, party) {
  // Without a VAT number, the SIREN is the tax registration (BT-32)
  const tax = party.vatId ? txt('ram:ID', party.vatId, ' schemeID="VA"') : name === 'ram:SellerTradeParty' && txt('ram:ID', party.siren, ' schemeID="FC"');
  return el(name, [
    txt('ram:Name', party.name),
    txt('ram:Description', party.legal),
    el('ram:SpecifiedLegalOrganization', !party.person && txt('ram:ID', party.siren, ' schemeID="0002"')),
    addressXml(party),
    el('ram:URIUniversalCommunication', !party.person && txt('ram:URIID', electronicAddressOf(party), ` schemeID="${FRENCH_DIRECTORY}"`)),
    el('ram:SpecifiedTaxRegistration', tax || null),
  ].join(''));
}

function lineXml(invoice, line, i) {
  return el('ram:IncludedSupplyChainTradeLineItem', [
    el('ram:AssociatedDocumentLineDocument', txt('ram:LineID', i + 1)),
    el('ram:SpecifiedTradeProduct', txt('ram:Name', line.description)),
    el('ram:SpecifiedLineTradeAgreement', el('ram:NetPriceProductTradePrice', txt('ram:ChargeAmount', decimal(line.unitPrice, 6)))),
    el('ram:SpecifiedLineTradeDelivery', txt('ram:BilledQuantity', decimal(line.quantity, 4), ` unitCode="${line.unit}"`)),
    el('ram:SpecifiedLineTradeSettlement', [
      el('ram:ApplicableTradeTax', txt('ram:TypeCode', 'VAT') + txt('ram:CategoryCode', vatCategory(invoice, line.vatRate).category)
        + txt('ram:RateApplicablePercent', line.vatRate.toFixed(2))),
      el('ram:SpecifiedTradeSettlementLineMonetarySummation', txt('ram:LineTotalAmount', cents(lineCents(line)))),
    ].join('')),
  ].join(''));
}

const earlierInvoice = (number, date) => el('ram:InvoiceReferencedDocument', txt('ram:IssuerAssignedID', number)
  + el('ram:FormattedIssueDateTime', day(date)?.replace(/udt:/g, 'qdt:')));

/** The notes that French law asks for (BG-1), as [code, wording]. */
function notes(invoice) {
  return [
    ['PMD', invoice.latePenalty],
    ['PMT', RECOVERY_FEE],
    ['AAB', invoice.earlyPayment],
    ...(invoice.onDebits ? [['AAI', ON_DEBITS]] : []),
  ];
}

function toXml(invoice) {
  const { vat, net, vatTotal, gross, prepaid, due } = totals(invoice);
  const mode = invoice.paid ? 1 : prepaid && invoice.type === 'invoice' ? 2 : 0;
  const note = ([code, content]) => el('ram:IncludedNote', txt('ram:Content', content) + txt('ram:SubjectCode', code));

  const context = el('rsm:ExchangedDocumentContext', [
    el('ram:BusinessProcessSpecifiedDocumentContextParameter', txt('ram:ID', BILLING_MODES[invoice.operation][mode])),
    el('ram:GuidelineSpecifiedDocumentContextParameter', txt('ram:ID', 'urn:cen.eu:en16931:2017')),
  ].join(''));

  const document = el('rsm:ExchangedDocument', [
    txt('ram:ID', invoice.number),
    txt('ram:TypeCode', TYPE_CODES[invoice.type]),
    el('ram:IssueDateTime', day(invoice.issueDate)),
    ...[...notes(invoice), ['BAR', invoice.buyer.person ? 'B2C' : 'B2B']].map(note),
  ].join(''));

  const settlement = el('ram:ApplicableHeaderTradeSettlement', [
    txt('ram:InvoiceCurrencyCode', invoice.currency),
    invoice.iban && el('ram:SpecifiedTradeSettlementPaymentMeans', txt('ram:TypeCode', '30')
      + el('ram:PayeePartyCreditorFinancialAccount', txt('ram:IBANID', invoice.iban))),
    ...vat.map((v) => {
      const { category, code, text } = vatCategory(invoice, v.rate);
      return el('ram:ApplicableTradeTax', [
        txt('ram:CalculatedAmount', cents(v.amount)), txt('ram:TypeCode', 'VAT'), txt('ram:ExemptionReason', text),
        txt('ram:BasisAmount', cents(v.base)), txt('ram:CategoryCode', category), txt('ram:ExemptionReasonCode', code),
        txt('ram:DueDateTypeCode', invoice.onDebits && category === 'S' ? '5' : null), txt('ram:RateApplicablePercent', v.rate.toFixed(2)),
      ].join(''));
    }),
    el('ram:SpecifiedTradePaymentTerms', el('ram:DueDateDateTime', day(invoice.dueDate))),
    el('ram:SpecifiedTradeSettlementHeaderMonetarySummation', [
      txt('ram:LineTotalAmount', cents(net)), txt('ram:TaxBasisTotalAmount', cents(net)),
      txt('ram:TaxTotalAmount', cents(vatTotal), ` currencyID="${esc(invoice.currency)}"`), txt('ram:GrandTotalAmount', cents(gross)),
      prepaid !== 0 && txt('ram:TotalPrepaidAmount', cents(prepaid)), txt('ram:DuePayableAmount', cents(due)),
    ].filter(Boolean).join('')),
    invoice.type === 'credit' && earlierInvoice(invoice.originalNumber, invoice.originalDate),
    invoice.type !== 'credit' && invoice.deposit?.number && earlierInvoice(invoice.deposit.number, invoice.deposit.date),
  ].filter(Boolean).join(''));

  const transaction = el('rsm:SupplyChainTradeTransaction', [
    ...invoice.lines.map((line, i) => lineXml(invoice, line, i)),
    el('ram:ApplicableHeaderTradeAgreement', partyXml('ram:SellerTradeParty', invoice.seller) + partyXml('ram:BuyerTradeParty', invoice.buyer)),
    `<ram:ApplicableHeaderTradeDelivery>${
      invoice.delivery ? el('ram:ShipToTradeParty', txt('ram:Name', invoice.buyer.name) + addressXml(invoice.delivery)) : ''
    }${el('ram:ActualDeliverySupplyChainEvent', el('ram:OccurrenceDateTime', day(invoice.deliveryDate)))}</ram:ApplicableHeaderTradeDelivery>`,
    settlement,
  ].join(''));

  const names = { rsm: 'data:standard:CrossIndustryInvoice', ram: 'data:standard:ReusableAggregateBusinessInformationEntity', udt: 'data:standard:UnqualifiedDataType', qdt: 'data:standard:QualifiedDataType' };
  const namespaces = Object.entries(names).map(([prefix, name]) => ` xmlns:${prefix}="urn:un:unece:uncefact:${name}:100"`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n${el('rsm:CrossIndustryInvoice', context + document + transaction, namespaces)}\n`;
}

module.exports = { toXml, notes, vatCategory, cents, decimal, RECOVERY_FEE, ON_DEBITS, OPERATIONS };
