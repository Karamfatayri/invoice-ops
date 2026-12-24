// A company decides here which accounting office may work in its account
const express = require('express');
const { z } = require('zod');
const Client = require('../models/client');
const validate = require('../middleware/validate');
const rateLimiter = require('../middleware/rateLimiter');
const AuditService = require('../services/auditService');

const router = express.Router();
const codeSchema = z.strictObject({ code: z.string().trim().min(1).max(50), agree: z.boolean().default(false) });

router.get('/', (req, res) => res.json(Client.findOffices(req.user.tenantId)));

// Without `agree` this only says whose code it is, so the company can check the name first
router.post('/', rateLimiter({ maxRequests: 20, windowMs: 60000 }), validate(codeSchema), (req, res) => {
  const { tenantId, id: userId } = req.user;
  const office = Client.findOfficeByCode(req.body.code);
  if (!office || office.id === tenantId) return res.status(404).json({ error: 'No accounting office has this code' });
  if (req.body.agree) {
    Client.link(office.id, tenantId);
    AuditService.log(tenantId, userId, 'accountant.added', 'accountant', office.id, { office: office.name }, req);
    AuditService.log(office.id, null, 'client.agreed', 'client', tenantId, null, req);
  }
  res.status(req.body.agree ? 201 : 200).json({ name: office.name });
});

// The company gives the office a billing mandate: the office may make out its invoices in its name.
// What the company agrees to is the text on the screen, `MANDATE_TEXT` says which one.
const MANDATE_TEXT = '2026-12';
router.put('/:id/mandate', (req, res) => {
  const { tenantId, id: userId } = req.user;
  const now = new Date().toISOString();
  if (!Client.hasAccess(req.params.id, tenantId) || !Client.setMandate(req.params.id, tenantId, { date: now.slice(0, 10), by: 'client', recordedAt: now, recordedBy: userId, text: MANDATE_TEXT })) {
    return res.status(404).json({ error: 'This office does not have access' });
  }
  AuditService.log(tenantId, userId, 'mandate.given', 'accountant', req.params.id, null, req);
  AuditService.log(req.params.id, null, 'mandate.given', 'client', tenantId, null, req);
  res.json(Client.findOffices(tenantId));
});

router.delete('/:id/mandate', (req, res) => {
  const { tenantId, id: userId } = req.user;
  if (!Client.setMandate(req.params.id, tenantId, null)) return res.status(404).json({ error: 'This office does not have access' });
  AuditService.log(tenantId, userId, 'mandate.removed', 'accountant', req.params.id, null, req);
  AuditService.log(req.params.id, null, 'mandate.removed', 'client', tenantId, null, req);
  res.json(Client.findOffices(tenantId));
});

router.delete('/:id', (req, res) => {
  const { tenantId, id: userId } = req.user;
  if (!Client.unlink(req.params.id, tenantId)) return res.status(404).json({ error: 'This office does not have access' });
  AuditService.log(tenantId, userId, 'accountant.removed', 'accountant', req.params.id, null, req);
  res.json({ success: true });
});

module.exports = router;
