const express = require('express');
const db = require('../config/database');

const router = express.Router();

// Only invoices the customer has confirmed count as spend, and only in euros, so currencies are never added up
const CONFIRMED = "tenant_id = ? AND status = 'processed' AND currency = 'EUR'";

// KPI overview
router.get('/overview', (req, res) => {
  const tenantId = req.user.tenantId;
  const spendIn = db.prepare(`SELECT COALESCE(SUM(amount), 0) as s FROM invoices WHERE ${CONFIRMED} AND strftime('%Y-%m', date) = strftime('%Y-%m', 'now', 'start of month', ?)`);
  const count = (condition) => db.prepare(`SELECT COUNT(*) as c FROM invoices WHERE tenant_id = ? AND ${condition}`).get(tenantId).c;

  res.json({
    totalInvoices: count('1 = 1'),
    toConfirm: count("status = 'pending'"),
    possibleDuplicates: count('is_duplicate = 1'),
    monthlySpend: spendIn.get(tenantId, '+0 months').s,
    lastMonthSpend: spendIn.get(tenantId, '-1 months').s,
  });
});

// Spend trend (monthly)
router.get('/spend-trend', (req, res) => {
  const months = Math.min(Math.max(parseInt(req.query.months) || 12, 1), 60);
  const data = db.prepare(`
    SELECT strftime('%Y-%m', date) as month, COALESCE(SUM(amount), 0) as total
    FROM invoices WHERE ${CONFIRMED} AND date IS NOT NULL
    GROUP BY month ORDER BY month DESC LIMIT ?
  `).all(req.user.tenantId, months).reverse();
  res.json(data);
});

// Vendor breakdown
router.get('/vendor-breakdown', (req, res) => {
  const data = db.prepare(`
    SELECT vendor_name as vendor, COALESCE(SUM(amount), 0) as spend
    FROM invoices WHERE ${CONFIRMED} AND vendor_name IS NOT NULL
    GROUP BY vendor_name ORDER BY spend DESC LIMIT 10
  `).all(req.user.tenantId);

  const totalSpend = db.prepare(`SELECT COALESCE(SUM(amount), 0) as s FROM invoices WHERE ${CONFIRMED}`).get(req.user.tenantId).s;
  const result = data.map(d => ({
    vendor: d.vendor,
    spend: d.spend,
    percentage: totalSpend > 0 ? Math.round((d.spend / totalSpend) * 100) : 0
  }));
  res.json(result);
});

// Spend by category
router.get('/spend-by-category', (req, res) => {
  const data = db.prepare(`
    SELECT COALESCE(category, 'other') as category, COALESCE(SUM(amount), 0) as total
    FROM invoices WHERE ${CONFIRMED}
    GROUP BY category ORDER BY total DESC
  `).all(req.user.tenantId);
  res.json(data);
});

// Invoice volume trend
router.get('/volume-trend', (req, res) => {
  const data = db.prepare(`
    SELECT strftime('%Y-%m', created_at) as month, COUNT(*) as count
    FROM invoices WHERE tenant_id = ?
    GROUP BY month ORDER BY month DESC LIMIT 12
  `).all(req.user.tenantId).reverse();
  res.json(data);
});

// Value of possible duplicates over time
router.get('/savings', (req, res) => {
  const data = db.prepare(`
    SELECT strftime('%Y-%m', created_at) as month, COALESCE(SUM(amount), 0) as savings
    FROM invoices WHERE tenant_id = ? AND is_duplicate = 1 AND currency = 'EUR'
    GROUP BY month ORDER BY month DESC LIMIT 12
  `).all(req.user.tenantId).reverse();
  res.json(data);
});

// Processing time
router.get('/processing-time', (req, res) => {
  const data = db.prepare(`
    SELECT strftime('%Y-%m', created_at) as month,
      AVG(JULIANDAY(updated_at) - JULIANDAY(created_at)) as avg_days
    FROM invoices WHERE tenant_id = ? AND status = 'processed'
    GROUP BY month ORDER BY month DESC LIMIT 12
  `).all(req.user.tenantId).reverse();
  res.json(data.map(d => ({ month: d.month, avgDays: Math.round(d.avg_days * 10) / 10 })));
});

module.exports = router;
