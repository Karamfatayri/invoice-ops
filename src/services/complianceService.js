function validateInvoice(invoice) {
  const errors = [];
  if (!invoice.vendor_name) errors.push('Missing vendor name');
  if (!invoice.amount) errors.push('Invalid amount');
  if (!invoice.date) errors.push('Missing invoice date');
  if (!invoice.currency) errors.push('Missing currency');
  if (invoice.vat_rate > 0 && (!invoice.vat_amount)) errors.push('VAT rate set but no VAT amount');

  return {
    valid: errors.length === 0,
    errors
  };
}

module.exports = { validateInvoice };
