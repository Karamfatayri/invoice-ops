const express = require('express');
const fs = require('fs');
const path = require('path');
const { Tenant, Subscription, UsageLog } = require('../models');
const EInvoice = require('../models/eInvoice');
const os = require('os');
const { readInvoice, preparePage } = require('../services/reader');
const { invoiceSchema, questions, totals, amountsOf, lineCents, lineIsComplete, isSiren, isAddressOf } = require('../services/einvoice/invoice');
const { draftFrom, printedFrom, profileFrom } = require('../services/einvoice/draft');
const { pagePlan } = require('../services/einvoice/page');
const { toXml } = require('../services/einvoice/xml');
const { checkXml } = require('../services/einvoice/check');
const { toPdf, toPdfWithPage } = require('../services/einvoice/pdf');
const { findCompanies, RegisterUnavailable } = require('../services/companyRegister');
const { addressesOf, DirectoryUnavailable } = require('../services/platform/directory');
const logger = require('../utils/logger');
const planLimits = require('../middleware/planLimits');
const invoiceUpload = require('../middleware/invoiceUpload');
const validate = require('../middleware/validate');
const rateLimiter = require('../middleware/rateLimiter');
const AuditService = require('../services/auditService');

const router = express.Router();

const uploadDir = process.env.UPLOAD_DIR || './data/uploads';
const folder = (tenantId) => path.join(uploadDir, tenantId, 'e-invoices');
const upload = invoiceUpload({ getDir: (req) => folder(req.user.tenantId), maxBytes: 10 * 1024 * 1024 });
const remove = (file) => { if (file) fs.rm(file, { force: true }, () => {}); };

function openQuestions(record) {
  const list = questions(record.data);
  if (record.data.number && EInvoice.numberIsUsed(record.tenant_id, record.id, record.data)) list.push({ field: 'number', reason: 'used' });
  const plan = pagePlan(record);
  if (plan.ask) list.push({ field: 'layout', reason: 'changed', changed: plan.changed });
  return list;
}

function summary({ id, status, data, created_at: createdAt }) {
  const complete = data.lines.length > 0 && data.lines.every(lineIsComplete);
  return {
    id, status, createdAt, type: data.type, number: data.number, issueDate: data.issueDate, buyerName: data.buyer.name,
    currency: data.currency, total: complete ? totals(data).gross / 100 : null,
  };
}

function present(record) {
  const { data } = record;
  const complete = data.lines.every(lineIsComplete);
  const sums = complete ? amountsOf(data) : null;
  const { possible, keep, changed, added } = pagePlan(record);
  return {
    ...summary(record),
    data,
    readFrom: record.read_from,
    originalFilename: record.original_filename,
    questions: record.status === 'ready' ? [] : openQuestions(record),
    lineTotals: data.lines.map((l) => (lineIsComplete(l) ? lineCents(l) / 100 : null)),
    totals: sums,
    // Which page the file shows, or will show: the customer's own with `added` under it, or ours
    page: record.status === 'ready' ? { possible, keep: record.page_kind === 'own', wanted: keep }
      : { possible, keep, changed, added: keep && complete ? added : [] },
  };
}

router.param('id', (req, res, next, id) => {
  req.record = EInvoice.findById(req.user.tenantId, id);
  if (!req.record) return res.status(404).json({ error: 'E-invoice not found' });
  next();
});

router.get('/', (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const result = EInvoice.findAll(req.user.tenantId, { page, limit });
  res.json({ ...result, items: result.items.map(summary) });
});

// Companies that have a customer's name, from the state's register, so that nobody has to look a
// SIREN up and type it. Only when asked for: the name and the postcode leave this server.
router.get('/companies', rateLimiter({ maxRequests: 20, windowMs: 60000 }), async (req, res, next) => {
  const name = typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 200) : '';
  const postcode = typeof req.query.postcode === 'string' ? req.query.postcode.replace(/\s/g, '') : '';
  if (name.length < 3) return res.status(400).json({ error: 'Give the name of the company' });
  try {
    res.json(await findCompanies({ name, postcode }));
  } catch (err) {
    if (!(err instanceof RegisterUnavailable)) return next(err);
    logger.warn('The register of companies could not be asked', { reason: err.message });
    res.status(503).json({ error: 'The register of companies does not answer at the moment', code: 'register_unavailable' });
  }
});

// Whether a customer can receive e-invoices, and at which address, from the state's directory of
// e-invoice addresses. Only when asked for: the SIREN of the customer leaves this server.
router.get('/directory', rateLimiter({ maxRequests: 20, windowMs: 60000 }), async (req, res, next) => {
  const siren = typeof req.query.siren === 'string' ? req.query.siren.replace(/[\s.]/g, '') : '';
  if (!isSiren(siren)) return res.status(400).json({ error: 'Give the SIREN of the company' });
  try {
    res.json(await addressesOf(siren));
  } catch (err) {
    if (!(err instanceof DirectoryUnavailable)) return next(err);
    logger.warn('The directory of e-invoice addresses could not be asked', { reason: err.message });
    res.status(503).json({ error: 'The directory of e-invoice addresses does not answer at the moment', code: 'directory_unavailable' });
  }
});

router.get('/:id', (req, res) => res.json(present(req.record)));

// Start from an uploaded invoice, or from an empty one when there is no file
router.post('/', planLimits, upload, async (req, res, next) => {
  const { file } = req;
  const { tenantId } = req.user;
  try {
    const read = file ? await readInvoice(file.path, { withLines: true }) : null;
    if (read && !read.document) {
      remove(file.path);
      return res.status(400).json({ error: 'This file is already e-invoice data. Add the invoice as a PDF, Word or Excel file.' });
    }
    const data = draftFrom(read, EInvoice.getProfile(tenantId), Tenant.findById(tenantId).name);
    const known = data.buyer.name || data.buyer.siren ? EInvoice.findBuyer(tenantId, data.buyer) : null;
    if (known) {
      for (const key of Object.keys(known)) data.buyer[key] ??= known[key];
      data.buyer.person = known.person && !data.buyer.siren;
    }

    const record = EInvoice.create({ tenantId, data, printed: read && printedFrom(read), readFrom: read?.source, originalFilename: file?.originalname, originalPath: file?.path });
    Subscription.incrementInvoiceCount(req.user.billingTenantId || tenantId);
    UsageLog.log(tenantId, null, 'e_invoice_created');
    AuditService.log(tenantId, req.user.id, 'e_invoice.created', 'e_invoice', record.id, { number: data.number }, req);
    res.status(201).json(present(record));
  } catch (err) {
    remove(file?.path);
    next(err);
  }
});

/** The file with the customer's own page, or null when that page cannot be kept. Our page is used then. */
async function withOwnPage(record, xml) {
  const work = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'invoice-ops-page-'));
  try {
    const page = await preparePage(record.original_path, work);
    return page && await toPdfWithPage(record.data, xml, page, pagePlan(record).added);
  } catch (err) {
    logger.warn('The uploaded page could not be kept', { reason: String(err.message) });
    return null;
  } finally {
    fs.rm(work, { recursive: true, force: true }, () => {});
  }
}

// Save the answers. An e-invoice that was already made goes back to a draft, because its file no longer fits.
router.put('/:id', validate(invoiceSchema), (req, res) => {
  const { record } = req;
  const data = { ...req.body, stated: record.data.stated, statedSiren: record.data.statedSiren };
  if (data.buyer.person) Object.assign(data.buyer, { siren: null, vatId: null });
  // An address that was chosen for another company does not follow a new SIREN
  if (!isAddressOf(data.buyer.siren, data.buyer.electronicAddress)) data.buyer.electronicAddress = null;
  const updated = EInvoice.update(record.tenant_id, record.id, { data, status: 'draft', pdfPath: null });
  remove(record.pdf_path);
  AuditService.log(record.tenant_id, req.user.id, 'e_invoice.updated', 'e_invoice', record.id, { number: data.number }, req);
  res.json(present(updated));
});

// Make the legal file, once nothing is missing and the official rules are met
router.post('/:id/issue', async (req, res, next) => {
  try {
    const { record } = req;
    if (record.status === 'ready') return res.json(present(record));
    const open = openQuestions(record);
    if (open.length) return res.status(422).json({ error: 'Some answers are still needed', questions: open });

    const xml = toXml(record.data);
    const problems = checkXml(xml, record.data.buyer);
    if (problems.length) return res.status(422).json({ error: 'This invoice does not meet the official rules yet', problems });

    const pdfPath = path.join(folder(record.tenant_id), `${record.id}-${Date.now()}.pdf`);
    await fs.promises.mkdir(path.dirname(pdfPath), { recursive: true });
    const own = pagePlan(record).keep ? await withOwnPage(record, xml) : null;
    await fs.promises.writeFile(pdfPath, own || await toPdf(record.data, xml));

    // Someone may have changed the invoice, or used its number, while the file was being written
    const current = EInvoice.findById(record.tenant_id, record.id);
    if (!current || JSON.stringify(current.data) !== JSON.stringify(record.data) || current.status !== 'draft' || openQuestions(current).length) {
      remove(pdfPath);
      return res.status(409).json({ error: 'This invoice was changed at the same time. Please open it again.' });
    }
    const ready = EInvoice.update(record.tenant_id, record.id, { status: 'ready', pdfPath, pageKind: own ? 'own' : 'standard' });
    EInvoice.saveProfile(record.tenant_id, profileFrom(record.data));
    AuditService.log(record.tenant_id, req.user.id, 'e_invoice.ready', 'e_invoice', record.id, { number: record.data.number }, req);
    res.json(present(ready));
  } catch (err) {
    next(err);
  }
});

router.get('/:id/pdf', (req, res, next) => {
  const { record } = req;
  if (record.status !== 'ready') return res.status(409).json({ error: 'The e-invoice file has not been made yet' });
  const name = `${record.data.number.replace(/[^\w+-]/g, '_')}.pdf`;
  res.download(path.resolve(record.pdf_path), name, (err) => { if (err && !res.headersSent) next(err); });
});

// The file that was uploaded, to compare with
router.get('/:id/original', (req, res, next) => {
  const { record } = req;
  if (!record.original_path) return res.status(404).json({ error: 'This invoice has no uploaded file' });
  res.download(path.resolve(record.original_path), record.original_filename || 'invoice', (err) => { if (err && !res.headersSent) next(err); });
});

router.delete('/:id', (req, res) => {
  const { record } = req;
  EInvoice.delete(record.tenant_id, record.id);
  remove(record.pdf_path);
  remove(record.original_path);
  AuditService.log(record.tenant_id, req.user.id, 'e_invoice.deleted', 'e_invoice', record.id, { number: record.data.number }, req);
  res.json({ success: true });
});

module.exports = router;
