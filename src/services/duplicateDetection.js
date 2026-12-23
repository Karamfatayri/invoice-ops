const db = require('../config/database');

/**
 * Looks for an earlier invoice that is probably the same one.
 * @param {string} [ownId] - the invoice being checked, which never counts as its own duplicate
 */
function check(tenantId, extractedData, ownId = '') {
  const reasons = [];
  const { vendorName, amount, date, invoiceNumber } = extractedData;
  if (!vendorName || !amount) return { isDuplicate: false, duplicateOf: null, confidence: 0, reasons };

  // Check 1: Same vendor + same amount + same invoice number
  if (invoiceNumber) {
    const dup = db.prepare('SELECT id, invoice_number FROM invoices WHERE tenant_id = ? AND vendor_name = ? AND amount = ? AND supplier_invoice_number = ? AND id != ?')
      .get(tenantId, vendorName, amount, invoiceNumber, ownId);
    if (dup) {
      reasons.push(`Exact match: same vendor, amount, and invoice number as ${dup.invoice_number}`);
      return { isDuplicate: true, duplicateOf: dup.id, confidence: 99, reasons };
    }
  }

  // Check 2: Same vendor + same amount + date within 5 days, unless both have their own invoice number
  if (date) {
    const similar = db.prepare(`SELECT id, invoice_number FROM invoices WHERE tenant_id = ? AND vendor_name = ? AND amount = ?
        AND date BETWEEN date(?, '-5 days') AND date(?, '+5 days') AND id != ?
        AND (? IS NULL OR supplier_invoice_number IS NULL)`)
      .get(tenantId, vendorName, amount, date, date, ownId, invoiceNumber ?? null);
    if (similar) {
      reasons.push(`Similar invoice from same vendor with same amount within 5 days (${similar.invoice_number})`);
      return { isDuplicate: true, duplicateOf: similar.id, confidence: 85, reasons };
    }
  }

  // Check 3: Anomaly - amount significantly higher than average for this vendor
  const avg = db.prepare('SELECT AVG(amount) as avg_amount, COUNT(*) as count FROM invoices WHERE tenant_id = ? AND vendor_name = ? AND id != ?')
    .get(tenantId, vendorName, ownId);
  if (avg.count >= 3 && amount > avg.avg_amount * 2.5) {
    reasons.push(`Amount €${amount} is ${Math.round(amount / avg.avg_amount * 100)}% of average (€${Math.round(avg.avg_amount)})`);
  }

  return {
    isDuplicate: false,
    duplicateOf: null,
    confidence: 0,
    reasons
  };
}

module.exports = { check };
