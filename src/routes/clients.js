const express = require('express');
const { z } = require('zod');
const Client = require('../models/client');
const EInvoice = require('../models/eInvoice');
const { Tenant } = require('../models');
const { mandateTemplate } = require('../services/mandateTemplate');
const { invoiceSchema, isSiren } = require('../services/einvoice/invoice');
const validate = require('../middleware/validate');
const AuditService = require('../services/auditService');

const router = express.Router();

const { seller: sellerSchema, iban } = invoiceSchema.shape;
// Client lists often hold the SIRET, which starts with the SIREN
const companySchema = sellerSchema.unwrap()
  .transform((s) => ({ ...s, siren: /^\d{14}$/.test(s.siren || '') ? s.siren.slice(0, 9) : s.siren }))
  .refine((s) => s.name, { path: ['name'], message: 'Enter the name of the company' })
  .refine((s) => !s.siren || isSiren(s.siren), { path: ['siren'], message: 'This SIREN is not valid' });
const addSchema = z.strictObject({ clients: z.array(companySchema).min(1).max(1000) });
const detailsSchema = z.strictObject({ seller: companySchema, iban });
// A mandate is signed before it is recorded. The day after today is allowed, because the server may be in another time zone.
const mandateSchema = z.strictObject({
  date: z.iso.date().refine((d) => d >= '2000-01-01' && d <= new Date(Date.now() + 86400000).toISOString().slice(0, 10), { message: 'Give the day the mandate was signed' }),
});

router.use((req, res, next) => {
  if (!Client.isOffice(req.user.tenantId)) return res.status(403).json({ error: 'This account is not set up as an accounting office' });
  next();
});

router.param('id', (req, res, next, id) => {
  req.client = Client.find(req.user.tenantId, id);
  if (!req.client) return res.status(404).json({ error: 'Client not found' });
  next();
});

router.get('/', (req, res) => {
  const { state, search } = req.query;
  res.json({
    ...Client.findAll(req.user.tenantId, {
      state: ['setup', 'todo', 'ok'].includes(state) ? state : null,
      search: typeof search === 'string' ? search.trim().slice(0, 100) : '',
      page: Math.max(parseInt(req.query.page, 10) || 1, 1),
      limit: Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200),
    }),
    code: Client.officeCode(req.user.tenantId),
  });
});

router.post('/', validate(addSchema), (req, res) => {
  const result = Client.addAll(req.user.tenantId, req.body.clients);
  AuditService.log(req.user.tenantId, req.user.id, 'clients.added', 'client', null, { added: result.added.length }, req);
  res.status(201).json(result);
});

router.get('/:id', (req, res) => {
  const profile = EInvoice.getProfile(req.client.id) || {};
  res.json({ ...req.client, seller: profile.seller || { name: req.client.name }, iban: profile.iban || null });
});

// The details that go on every invoice the client sends
router.put('/:id', validate(detailsSchema), (req, res) => {
  const { client, body } = req;
  EInvoice.saveProfile(client.id, { ...EInvoice.getProfile(client.id), ...body });
  // The name of an account belongs to its owner, so it only changes for a company the office added
  if (client.managed) Client.rename(client.id, body.seller.name);
  const log = { client: client.name };
  AuditService.log(req.user.tenantId, req.user.id, 'client.updated', 'client', client.id, log, req);
  if (!client.managed) AuditService.log(client.id, req.user.id, 'company.updated', 'client', client.id, null, req);
  res.json(Client.find(req.user.tenantId, client.id));
});

// The billing mandate: the client lets the office make out invoices in its name (CGI art. 289 I-2).
// The office says here that it holds one that the client signed, and since when.
router.put('/:id/mandate', validate(mandateSchema), (req, res) => {
  const { client } = req;
  Client.setMandate(req.user.tenantId, client.id, { date: req.body.date, by: 'office', recordedAt: new Date().toISOString(), recordedBy: req.user.id });
  AuditService.log(req.user.tenantId, req.user.id, 'mandate.recorded', 'client', client.id, { client: client.name, date: req.body.date }, req);
  if (!client.managed) AuditService.log(client.id, req.user.id, 'mandate.recorded', 'accountant', req.user.tenantId, { date: req.body.date }, req);
  res.json(Client.find(req.user.tenantId, client.id));
});

router.delete('/:id/mandate', (req, res) => {
  const { client } = req;
  Client.setMandate(req.user.tenantId, client.id, null);
  AuditService.log(req.user.tenantId, req.user.id, 'mandate.removed', 'client', client.id, { client: client.name }, req);
  if (!client.managed) AuditService.log(client.id, req.user.id, 'mandate.removed', 'accountant', req.user.tenantId, null, req);
  res.json(Client.find(req.user.tenantId, client.id));
});

// A mandate to sign, with the names and addresses of both already in it
router.get('/:id/mandate/template', (req, res) => {
  // The name that is printed on invoices if there is one, otherwise the name of the account
  const details = (tenantId) => {
    const seller = EInvoice.getProfile(tenantId)?.seller || {};
    return { ...seller, name: seller.name || Tenant.findById(tenantId).name };
  };
  res.attachment('mandat-de-facturation.docx').send(mandateTemplate({ office: details(req.user.tenantId), client: details(req.client.id) }));
});

router.delete('/:id', (req, res) => {
  const { client } = req;
  if (client.managed && !Client.deleteManaged(client.id)) {
    return res.status(409).json({ error: 'This client has invoices, which have to be kept', code: 'has_invoices' });
  }
  if (!client.managed) {
    Client.unlink(req.user.tenantId, client.id);
    AuditService.log(client.id, req.user.id, 'accountant.removed', 'accountant', req.user.tenantId, null, req);
  }
  AuditService.log(req.user.tenantId, req.user.id, 'client.removed', 'client', client.id, { client: client.name }, req);
  res.json({ success: true });
});

module.exports = router;
