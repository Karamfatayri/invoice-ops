// Pages that work without an account: the free invoice check and the waiting list
const express = require('express');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { z } = require('zod');
const db = require('../config/database');
const validate = require('../middleware/validate');
const rateLimiter = require('../middleware/rateLimiter');
const invoiceUpload = require('../middleware/invoiceUpload');
const { readInvoice } = require('../services/reader');
const { checkInvoice } = require('../services/invoiceCheck');

const router = express.Router();

const upload = invoiceUpload({
  getDir: () => path.join(os.tmpdir(), 'invoice-ops-check'),
  maxBytes: 5 * 1024 * 1024,
});

router.post('/check', rateLimiter({ maxRequests: 10, windowMs: 10 * 60000 }), upload, async (req, res, next) => {
  if (!req.file) return res.status(400).json({ error: 'Please choose an invoice file' });
  try {
    res.json(checkInvoice(await readInvoice(req.file.path)));
  } catch (err) {
    next(err);
  } finally {
    // The check never keeps the invoice
    fs.rm(req.file.path, { force: true }, () => {});
  }
});

const waitlistSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  profile: z.enum(['business', 'accountant', 'software', 'association', 'other']),
  clients: z.number().int().min(0).max(1000000).nullish(),
  language: z.enum(['en', 'fr']).optional(),
});

router.post('/waitlist', rateLimiter({ maxRequests: 5, windowMs: 10 * 60000 }), validate(waitlistSchema), (req, res) => {
  const { email, profile, clients, language } = req.body;
  // The answer is the same for a new and a known address, so nobody can test who is on the list
  db.prepare(`INSERT INTO waitlist (email, profile, clients, language) VALUES (?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET profile = excluded.profile, clients = excluded.clients, language = excluded.language`)
    .run(email, profile, clients ?? null, language ?? null);
  res.status(201).json({ success: true });
});

module.exports = router;
