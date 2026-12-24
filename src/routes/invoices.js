const express = require('express');
const path = require('path');
const fs = require('fs');
const { z } = require('zod');
const { Invoice, Vendor, Tenant, Subscription, UsageLog } = require('../models');
const { readInvoice } = require('../services/reader');
const classificationService = require('../services/classificationService');
const duplicateDetection = require('../services/duplicateDetection');
const planLimits = require('../middleware/planLimits');
const invoiceUpload = require('../middleware/invoiceUpload');
const validate = require('../middleware/validate');
const AuditService = require('../services/auditService');
const WebhookService = require('../services/webhookService');

const router = express.Router();

const uploadDir = process.env.UPLOAD_DIR || './data/uploads';
const upload = invoiceUpload({
  getDir: (req) => path.join(uploadDir, req.user.tenantId),
  maxBytes: 10 * 1024 * 1024,
});

const text = z.string().trim().max(200);
const money = z.coerce.number().min(-1e12).max(1e12);
const detailFields = {
  vendorName: text.min(1),
  supplierInvoiceNumber: text.nullable(),
  amount: money.refine((n) => n !== 0, 'The amount cannot be zero'),
  currency: z.string().regex(/^[A-Z]{3}$/, 'Use a three-letter currency code, such as EUR'),
  vatAmount: money,
  vatRate: z.coerce.number().min(0).max(100),
  date: z.iso.date(),
  dueDate: z.iso.date().nullable(),
};
const createSchema = z.object(detailFields).partial();
const updateSchema = z.strictObject({
  ...detailFields,
  category: text,
  costCenter: text,
  project: text,
  team: text,
  environment: text,
  notes: z.string().max(5000),
  status: z.enum(['pending', 'flagged', 'rejected']),
}).partial();
const approveSchema = z.strictObject(detailFields).partial();
const flagSchema = z.object({ reason: z.string().trim().max(500).optional() });

// Express leaves the body undefined when a request has none
const withBody = (req, res, next) => { req.body = req.body || {}; next(); };

/** What still has to be filled in before an invoice can be confirmed. */
function missingDetails(invoice) {
  const missing = [];
  if (!invoice.vendor_name) missing.push('vendorName');
  if (!invoice.amount) missing.push('amount');
  if (!invoice.date) missing.push('date');
  return missing;
}

function present(invoice) {
  const { file_path: filePath, ocr_raw_data: raw, ...rest } = invoice;
  return {
    ...rest,
    has_file: Boolean(filePath),
    read_from: raw ? JSON.parse(raw).source : null,
    missing: missingDetails(invoice),
  };
}

function findOrCreateVendor(tenantId, name) {
  if (!name) return null;
  return Vendor.findByName(tenantId, name)
    || Vendor.create({ tenantId, name, category: classificationService.classify(name).category });
}

/** Saves changed details, and keeps the supplier and its totals in step with them. */
function applyChanges(tenantId, invoice, changes) {
  const update = { ...changes };
  if (changes.vendorName && changes.vendorName !== invoice.vendor_name) {
    update.vendorId = findOrCreateVendor(tenantId, changes.vendorName).id;
    if (!changes.category) Object.assign(update, classificationService.classify(changes.vendorName));
  }
  const updated = Invoice.update(tenantId, invoice.id, update);
  for (const vendorId of new Set([invoice.vendor_id, updated.vendor_id])) {
    if (vendorId) Vendor.updateSpend(tenantId, vendorId);
  }
  return updated;
}

function findDuplicate(tenantId, invoice) {
  return duplicateDetection.check(tenantId, {
    vendorName: invoice.vendor_name,
    amount: invoice.amount,
    date: invoice.date,
    invoiceNumber: invoice.supplier_invoice_number,
  }, invoice.id);
}

// Load the invoice for every route that names one
router.param('id', (req, res, next, id) => {
  req.invoice = Invoice.findById(req.user.tenantId, id);
  if (!req.invoice) return res.status(404).json({ error: 'Invoice not found' });
  next();
});

// List invoices
router.get('/', (req, res) => {
  const { status, vendor_id, category, search, date_from, date_to, page, limit, sort, order } = req.query;
  const result = Invoice.findAll(req.user.tenantId, {
    status, vendorId: vendor_id, category, search,
    dateFrom: date_from, dateTo: date_to,
    page: Math.max(parseInt(page) || 1, 1),
    limit: Math.min(Math.max(parseInt(limit) || 20, 1), 100),
    sort, order
  });
  res.json({ ...result, items: result.items.map(present) });
});

// Get single invoice
router.get('/:id', (req, res) => res.json(present(req.invoice)));

// Get the original file
router.get('/:id/file', (req, res, next) => {
  if (!req.invoice.file_path) return res.status(404).json({ error: 'This invoice has no file' });
  res.download(path.resolve(req.invoice.file_path), req.invoice.original_filename || 'invoice', (err) => {
    if (err && !res.headersSent) next(err);
  });
});

// Upload an invoice file, or enter an invoice by hand
router.post('/', planLimits, upload, withBody, validate(createSchema), async (req, res, next) => {
  const { file, body } = req;
  const tenantId = req.user.tenantId;
  try {
    if (!file && !(body.vendorName && body.amount && body.date)) {
      return res.status(400).json({ error: 'Add an invoice file, or enter the supplier, amount and date' });
    }

    let read = null;
    if (file) read = await readInvoice(file.path, { ownName: Tenant.findById(tenantId).name });
    const found = read ? read.fields : {};

    const vendorName = body.vendorName || found.vendorName || null;
    const vendor = findOrCreateVendor(tenantId, vendorName);

    let invoice = Invoice.create({
      tenantId,
      vendorId: vendor?.id,
      vendorName,
      supplierInvoiceNumber: body.supplierInvoiceNumber ?? found.invoiceNumber,
      amount: body.amount ?? found.amount,
      currency: body.currency ?? found.currency,
      vatAmount: body.vatAmount ?? found.vatAmount,
      vatRate: body.vatRate ?? found.vatRate,
      date: body.date ?? found.date,
      dueDate: body.dueDate ?? found.dueDate,
      // What was read from a file waits until the customer has confirmed it
      status: file ? 'pending' : 'processed',
      ...classificationService.classify(vendorName),
      source: file ? 'upload' : 'manual',
      originalFilename: file?.originalname,
      filePath: file?.path,
    });
    if (read) Invoice.update(tenantId, invoice.id, { ocrRawData: JSON.stringify(read) });

    const duplicate = findDuplicate(tenantId, invoice);
    if (duplicate.isDuplicate) {
      Invoice.update(tenantId, invoice.id, {
        status: 'flagged',
        isDuplicate: 1,
        duplicateOf: duplicate.duplicateOf,
        fraudFlags: JSON.stringify(duplicate.reasons),
      });
    }

    if (vendor) Vendor.updateSpend(tenantId, vendor.id);
    Subscription.incrementInvoiceCount(req.user.billingTenantId || tenantId);
    UsageLog.log(tenantId, invoice.id, 'invoice_processed');

    invoice = present(Invoice.findById(tenantId, invoice.id));
    AuditService.log(tenantId, req.user.id, 'invoice.created', 'invoice', invoice.id, { vendorName, amount: invoice.amount, status: invoice.status }, req);
    WebhookService.trigger(tenantId, 'invoice.created', invoice);
    res.status(201).json(invoice);
  } catch (err) {
    if (file) fs.rm(file.path, { force: true }, () => {});
    next(err);
  }
});

// Update invoice
router.patch('/:id', withBody, validate(updateSchema), (req, res) => {
  const updated = present(applyChanges(req.user.tenantId, req.invoice, req.body));

  AuditService.log(req.user.tenantId, req.user.id, 'invoice.updated', 'invoice', req.params.id, { changes: Object.keys(req.body) }, req);
  WebhookService.trigger(req.user.tenantId, 'invoice.updated', updated);
  res.json(updated);
});

// Delete invoice and its file
router.delete('/:id', (req, res) => {
  const { invoice } = req;
  Invoice.delete(req.user.tenantId, req.params.id);
  if (invoice.vendor_id) Vendor.updateSpend(req.user.tenantId, invoice.vendor_id);
  if (invoice.file_path) fs.rm(invoice.file_path, { force: true }, () => {});

  AuditService.log(req.user.tenantId, req.user.id, 'invoice.deleted', 'invoice', req.params.id, { invoiceNumber: invoice.invoice_number }, req);
  WebhookService.trigger(req.user.tenantId, 'invoice.deleted', { id: req.params.id, invoiceNumber: invoice.invoice_number });
  res.json({ success: true });
});

// Confirm an invoice, with any corrections to what was read
router.post('/:id/approve', withBody, validate(approveSchema), (req, res) => {
  const tenantId = req.user.tenantId;
  let invoice = applyChanges(tenantId, req.invoice, req.body);

  const missing = missingDetails(invoice);
  if (missing.length) {
    return res.status(400).json({ error: 'Fill in the missing details first', missing });
  }

  // A correction can reveal a duplicate. The customer sees that once, and can then confirm anyway.
  const duplicate = findDuplicate(tenantId, invoice);
  if (duplicate.isDuplicate && !invoice.is_duplicate) {
    invoice = Invoice.update(tenantId, invoice.id, {
      status: 'flagged',
      isDuplicate: 1,
      duplicateOf: duplicate.duplicateOf,
      fraudFlags: JSON.stringify(duplicate.reasons),
    });
    AuditService.log(tenantId, req.user.id, 'invoice.flagged', 'invoice', invoice.id, { reason: duplicate.reasons[0] }, req);
    WebhookService.trigger(tenantId, 'invoice.flagged', present(invoice));
    return res.json(present(invoice));
  }

  invoice = Invoice.update(tenantId, invoice.id, { status: 'processed', isDuplicate: 0, duplicateOf: null, fraudFlags: null });
  if (invoice.vendor_id) Vendor.updateSpend(tenantId, invoice.vendor_id);

  AuditService.log(tenantId, req.user.id, 'invoice.approved', 'invoice', invoice.id, null, req);
  WebhookService.trigger(tenantId, 'invoice.approved', present(invoice));
  res.json(present(invoice));
});

// Flag invoice
router.post('/:id/flag', withBody, validate(flagSchema), (req, res) => {
  const existingFlags = req.invoice.fraud_flags ? JSON.parse(req.invoice.fraud_flags) : [];
  if (req.body.reason) existingFlags.push(req.body.reason);

  const updated = present(Invoice.update(req.user.tenantId, req.params.id, {
    status: 'flagged',
    fraudFlags: JSON.stringify(existingFlags),
  }));
  if (updated.vendor_id) Vendor.updateSpend(req.user.tenantId, updated.vendor_id);

  AuditService.log(req.user.tenantId, req.user.id, 'invoice.flagged', 'invoice', req.params.id, { reason: req.body.reason }, req);
  WebhookService.trigger(req.user.tenantId, 'invoice.flagged', updated);
  res.json(updated);
});

module.exports = router;
