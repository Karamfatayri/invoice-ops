const express = require('express');
const { z } = require('zod');
const { Tenant, Settings } = require('../models');
const Client = require('../models/client');
const validate = require('../middleware/validate');
const AuditService = require('../services/auditService');

const flag = z.boolean().transform((on) => (on ? 1 : 0)).optional();

const accountSchema = z.strictObject({
  companyName: z.string().trim().min(1).max(200).optional(),
  vatNumber: z.string().trim().max(30).optional(),
  isOffice: z.boolean().optional(),
});
const processingSchema = z.strictObject({
  autoClassify: flag,
  duplicateDetection: flag,
  autoApproveUnderThreshold: flag,
  autoApproveAmount: z.number().min(0).optional(),
  autoApproveConfidence: z.number().min(0).max(100).optional(),
});
const complianceSchema = z.strictObject({
  en16931Generation: flag,
  peppolRouting: flag,
  wormArchiving: flag,
});

const router = express.Router();

router.get('/', (req, res) => {
  const tenant = Tenant.findById(req.user.tenantId);
  const settings = Settings.findByTenant(req.user.tenantId);
  res.json({ tenant, settings });
});

router.patch('/account', validate(accountSchema), (req, res) => {
  const { companyName, vatNumber, isOffice } = req.body;
  if (isOffice !== undefined) Client.setOffice(req.user.tenantId, isOffice);
  const tenant = Tenant.update(req.user.tenantId, { name: companyName, vatNumber });
  AuditService.log(req.user.tenantId, req.user.id, 'settings.updated', 'settings', null, { changes: Object.keys(req.body) }, req);
  res.json(tenant);
});

router.patch('/processing', validate(processingSchema), (req, res) => {
  const settings = Settings.update(req.user.tenantId, req.body);
  res.json(settings);
});

router.patch('/compliance', validate(complianceSchema), (req, res) => {
  const settings = Settings.update(req.user.tenantId, req.body);
  res.json(settings);
});

module.exports = router;
