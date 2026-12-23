// Compares an invoice with what French rules ask for.
// Source: https://entreprendre.service-public.gouv.fr/vosdroits/F31808 (read in December 2026)
//
// Each result has an id, which the page turns into words, and a status:
//   found   - it is there
//   missing - it was not found
//   review  - it depends on the sale, or the customer has to look

function checkInvoice({ source, fields, mentions }) {
  const structured = source === 'xml' || source === 'pdf-xml';
  const has = (value) => (value !== null && value !== undefined ? 'found' : 'missing');
  const results = [];
  const add = (id, status, value = null) => results.push({ id, status, value });

  const companyIds = mentions?.companyIds || [];
  const vatIds = mentions?.vatIds || [];
  const net = fields.netAmount ?? (fields.amount !== null && fields.vatAmount !== null
    ? Math.round((fields.amount - fields.vatAmount) * 100) / 100 : null);

  add('number', has(fields.invoiceNumber), fields.invoiceNumber);
  add('date', has(fields.date), fields.date);
  add('seller', structured ? has(fields.vendorCompanyId) : has(companyIds[0]), structured ? fields.vendorCompanyId : companyIds[0] || null);

  const sellerVat = structured ? fields.vendorVatId : vatIds[0] || null;
  // The VAT number is not required up to 150 euros before VAT, or when no VAT is charged
  const vatNumberOptional = mentions?.vatExempt || (net !== null && Math.abs(net) <= 150);
  add('sellerVat', sellerVat ? 'found' : vatNumberOptional ? 'review' : 'missing', sellerVat);

  add('net', has(fields.netAmount), fields.netAmount);
  add('vat', fields.vatAmount !== null ? 'found' : mentions?.vatExempt ? 'review' : 'missing', fields.vatAmount);
  add('total', has(fields.amount), fields.amount);

  if (fields.netAmount !== null && fields.vatAmount !== null && fields.amount !== null) {
    const difference = Math.abs(fields.netAmount + fields.vatAmount - fields.amount);
    add('sums', difference < 0.02 ? 'found' : 'review');
  }

  add('dueDate', has(fields.dueDate), fields.dueDate);
  if (mentions) {
    add('latePenalty', mentions.latePenalty ? 'found' : 'missing');
    add('recoveryFee', mentions.recoveryFee ? 'found' : 'missing');
    add('earlyPayment', mentions.earlyPayment ? 'found' : 'missing');
  }

  // New in 2026 and 2027
  const buyerId = structured ? fields.buyerCompanyId : companyIds[1] || null;
  add('buyerId', has(buyerId), buyerId);
  if (mentions) add('operationType', mentions.operationType ? 'found' : 'missing');

  const NEW_RULES = ['buyerId', 'operationType'];
  return {
    source,
    structured,
    currency: fields.currency,
    results: results.map((r) => ({ ...r, group: NEW_RULES.includes(r.id) ? 'new' : 'current' })),
    missing: results.filter((r) => r.status === 'missing').length,
  };
}

module.exports = { checkInvoice };
