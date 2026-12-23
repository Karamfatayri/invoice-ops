const express = require('express');
const complianceService = require('../services/complianceService');
const { Invoice } = require('../models');

const router = express.Router();

router.get('/timeline', (req, res) => {
  res.json([
    { id: 'germany', date: '2025-01', status: 'active', title: 'Germany B2B E-Invoice', description: 'Mandatory reception of e-invoices for all B2B transactions.' },
    { id: 'france', date: '2026-09', status: 'active', title: 'France E-Invoicing Mandate', description: 'All businesses must be able to receive e-invoices, and large companies must send them. Small businesses must send them from September 2027.' },
    { id: 'eu_vida', date: '2028-01', status: 'planned', title: 'EU ViDA Regulation', description: 'EU-wide digital reporting & real-time e-invoicing requirements.' },
  ]);
});

// Checks that the basic details are there. This is not a full EN 16931 validation.
router.post('/validate/:invoiceId', (req, res) => {
  const invoice = Invoice.findById(req.user.tenantId, req.params.invoiceId);
  if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

  const result = complianceService.validateInvoice(invoice);

  res.json(result);
});

module.exports = router;
