const express = require('express');
const router = express.Router();

// ── Admin target protection middleware ────────────────────────
// Prevents ANY operation on admin accounts from the admin panel.
// Applied to all routes that take a :id param targeting a user.
// This is defence-in-depth — individual routes also check role,
// but this middleware catches any future routes automatically.
const protectAdminTarget = async (req, res, next) => {
  const targetId = req.params.id;
  if (!targetId) return next();
  try {
    const result = await pool.query(
      'SELECT role, deleted_at FROM users WHERE id = $1',
      [targetId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    if (result.rows[0].role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts cannot be modified or deleted.' });
    }
    next();
  } catch (err) { next(err); }
};

const { authenticate, requireAdmin } = require('../middleware/auth');
const pool = require('../../config/db');
const { generateWeeklyContent } = require('../services/contentService');

// ── PUBLIC: no auth — LandingPage polls this on mount ──────────
router.get('/announcement-public', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT key, value FROM app_settings WHERE key IN ('announcement_enabled','announcement_text')`
    );
    const map = Object.fromEntries(result.rows.map(r => [r.key, r.value]));
    res.json({
      enabled: map['announcement_enabled'] === 'true',
      text:    map['announcement_text'] || '',
    });
  } catch (err) {
    console.error('[Announcement] DB error:', err.message);
    res.json({ enabled: false, text: '' });
  }
});

router.use(authenticate, requireAdmin);

// GET /api/admin/stats
router.get('/stats', async (req, res, next) => {
  try {
    const [users, subs, content, websites, revenueINR, revenueUSD] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM users'),
      pool.query(`SELECT plan, COUNT(*) FROM subscriptions WHERE status='active' GROUP BY plan`),
      pool.query('SELECT COUNT(*) FROM generated_content'),
      pool.query('SELECT COUNT(*) FROM websites WHERE is_active=TRUE'),
      pool.query(`SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE status='captured' AND currency='INR'`),
      pool.query(`SELECT COALESCE(SUM(amount),0) as total FROM payments WHERE status='captured' AND currency='USD'`)
    ]);

    // Payment health queries
    const [pastDue, expired, failedPayments, recentFailed] = await Promise.all([
      // Users with past_due subscription
      pool.query(`
        SELECT u.id, u.email, u.full_name, s.plan, s.updated_at as failed_at
        FROM subscriptions s
        JOIN users u ON s.user_id = u.id
        WHERE s.status = 'past_due'
        ORDER BY s.updated_at DESC
      `),
      // Users with expired paid subscriptions (not trial) in last 30 days
      pool.query(`
        SELECT u.id, u.email, u.full_name, s.plan, s.current_period_end as expired_at
        FROM subscriptions s
        JOIN users u ON s.user_id = u.id
        WHERE s.status = 'expired'
          AND s.plan != 'trial'
          AND s.current_period_end > NOW() - INTERVAL '30 days'
        ORDER BY s.current_period_end DESC
      `),
      // Total failed payment attempts
      pool.query(`SELECT COUNT(*) FROM payments WHERE status IN ('failed','refunded')`),
      // Recent failed payments (last 7 days) with user info
      pool.query(`
        SELECT p.id, p.amount, p.currency, p.status, p.created_at,
               u.email, u.full_name, s.plan
        FROM payments p
        JOIN users u ON p.user_id = u.id
        LEFT JOIN subscriptions s ON s.user_id = u.id
          AND s.id = (SELECT id FROM subscriptions WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1)
        WHERE p.status IN ('failed','refunded')
          AND p.created_at > NOW() - INTERVAL '7 days'
        ORDER BY p.created_at DESC
        LIMIT 20
      `)
    ]);

    // Posts generated this week
    const weeklyPosts = await pool.query(`
      SELECT COUNT(*) FROM generated_content 
      WHERE created_at > NOW() - INTERVAL '7 days'
    `);

    // New users this week
    const weeklyUsers = await pool.query(`
      SELECT COUNT(*) FROM users 
      WHERE created_at > NOW() - INTERVAL '7 days'
    `);

    // Content by status
    const contentStatus = await pool.query(`
      SELECT status, COUNT(*) FROM generated_content GROUP BY status
    `);

    res.json({
      total_users: parseInt(users.rows[0].count),
      active_subscriptions: subs.rows,
      total_posts_generated: parseInt(content.rows[0].count),
      active_websites: parseInt(websites.rows[0].count),
      total_revenue_inr: parseInt(revenueINR.rows[0].total),
      total_revenue_usd: parseInt(revenueUSD.rows[0].total),
      weekly_posts: parseInt(weeklyPosts.rows[0].count),
      weekly_new_users: parseInt(weeklyUsers.rows[0].count),
      content_by_status: contentStatus.rows,
      // Payment health
      payment_health: {
        past_due_users:      pastDue.rows,
        expired_paid_users:  expired.rows,
        total_failed_payments: parseInt(failedPayments.rows[0].count),
        recent_failed:       recentFailed.rows,
      }
    });
  } catch (err) { next(err); }
});

// GET /api/admin/users
router.get('/users', async (req, res, next) => {
  try {
    const days  = parseInt(req.query.days)  || 0;
    const limit = Math.min(parseInt(req.query.limit) || 50, 500);
    const dateFilter = days > 0 ? `AND u.created_at >= NOW() - INTERVAL '${days} days'` : '';
    const result = await pool.query(`
      SELECT u.id, u.email, u.full_name, u.role, u.created_at,
        s.plan, s.status as sub_status, s.trial_ends_at, s.current_period_end,
        (SELECT COUNT(*) FROM websites WHERE user_id = u.id AND is_active=TRUE) as website_count,
        (SELECT COUNT(*) FROM generated_content WHERE user_id = u.id) as post_count,
        (SELECT COUNT(*) FROM generated_content WHERE user_id = u.id AND status='delivered') as delivered_count
      FROM users u
      LEFT JOIN subscriptions s ON s.user_id = u.id AND s.id = (
        SELECT id FROM subscriptions WHERE user_id = u.id ORDER BY created_at DESC LIMIT 1
      )
      WHERE 1=1 ${dateFilter}
      ORDER BY u.created_at DESC
      LIMIT ${limit}
    `);
    res.json({ users: result.rows, filters: { days, limit } });
  } catch (err) { next(err); }
});

// GET /api/admin/websites
router.get('/websites', async (req, res, next) => {
  try {
    const days  = parseInt(req.query.days)  || 0;
    const limit = Math.min(parseInt(req.query.limit) || 50, 500);
    const dateFilter = days > 0 ? `AND w.created_at >= NOW() - INTERVAL '${days} days'` : '';
    const result = await pool.query(`
      SELECT w.*, u.email as user_email, u.full_name as user_name,
        (SELECT COUNT(*) FROM generated_content gc WHERE gc.website_id = w.id) as post_count,
        (SELECT MAX(created_at) FROM generated_content gc WHERE gc.website_id = w.id) as last_generated
      FROM websites w
      JOIN users u ON w.user_id = u.id
      WHERE w.is_active = TRUE ${dateFilter}
      ORDER BY w.created_at DESC
      LIMIT ${limit}
    `);
    res.json({ websites: result.rows, filters: { days, limit } });
  } catch (err) { next(err); }
});

// GET /api/admin/content?days=7&limit=50
router.get('/content', async (req, res, next) => {
  try {
    const days  = parseInt(req.query.days)  || 0;   // 0 = all time
    const limit = parseInt(req.query.limit) || 50;
    const safeLimit = Math.min(Math.max(limit, 10), 500);

    const dateFilter = days > 0
      ? `AND gc.created_at >= NOW() - INTERVAL '${days} days'`
      : '';

    const result = await pool.query(`
      SELECT gc.*, w.url as website_url, w.name as website_name, u.email as user_email
      FROM generated_content gc
      JOIN websites w ON gc.website_id = w.id
      JOIN users u ON gc.user_id = u.id
      WHERE 1=1 ${dateFilter}
      ORDER BY gc.created_at DESC
      LIMIT ${safeLimit}
    `);
    res.json({ content: result.rows, filters: { days, limit: safeLimit } });
  } catch (err) { next(err); }
});

// GET /api/admin/payments
router.get('/payments', async (req, res, next) => {
  try {
    const days  = parseInt(req.query.days)  || 0;
    const limit = Math.min(parseInt(req.query.limit) || 50, 500);
    const dateFilter = days > 0 ? `AND p.created_at >= NOW() - INTERVAL '${days} days'` : '';
    const result = await pool.query(`
      SELECT p.*, u.email as user_email, u.full_name as user_name
      FROM payments p
      JOIN users u ON p.user_id = u.id
      WHERE 1=1 ${dateFilter}
      ORDER BY p.created_at DESC
      LIMIT ${limit}
    `);
    res.json({ payments: result.rows, filters: { days, limit } });
  } catch (err) { next(err); }
});

// POST /api/admin/generate/:websiteId — trigger content generation
router.post('/generate/:websiteId', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM websites WHERE id = $1', [req.params.websiteId]);
    if (!result.rows[0]) return res.status(404).json({ error: 'Website not found' });
    generateWeeklyContent(result.rows[0]).catch(console.error);
    res.json({ message: 'Generation triggered for ' + result.rows[0].url });
  } catch (err) { next(err); }
});

// POST /api/admin/users/:id/role — change user role
router.post('/users/:id/role', protectAdminTarget, async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    await pool.query('UPDATE users SET role = $1 WHERE id = $2', [role, req.params.id]);
    res.json({ message: 'Role updated' });
  } catch (err) { next(err); }
});

// POST /api/admin/users/:id/extend-trial — extend a user's trial
router.post('/users/:id/extend-trial', protectAdminTarget, async (req, res, next) => {
  try {
    const { days = 7 } = req.body;
    await pool.query(`
      UPDATE subscriptions SET trial_ends_at = GREATEST(trial_ends_at, NOW()) + ($1 || ' days')::interval,
      current_period_end = GREATEST(current_period_end, NOW()) + ($1 || ' days')::interval
      WHERE user_id = $2 AND plan = 'trial'
    `, [days, req.params.id]);
    res.json({ message: `Trial extended by ${days} days` });
  } catch (err) { next(err); }
});

// DELETE /api/admin/users/:id — soft-delete user
// Mirrors the user self-deletion flow: anonymises PII, cancels subscription,
// deactivates websites, revokes tokens. Payment history preserved for compliance.
router.delete('/users/:id', protectAdminTarget, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const targetId = req.params.id;
    if (targetId === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });

    const target = await pool.query(
      'SELECT id, role, email FROM users WHERE id = $1',
      [targetId]
    );
    if (target.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    if (target.rows[0].role === 'admin') return res.status(403).json({ error: 'Cannot delete an admin account' });
    if (target.rows[0].deleted_at) return res.status(400).json({ error: 'Account already deleted' });

    // Cancel Razorpay subscription (non-fatal) before transaction
    try {
      const subResult = await pool.query(
        `SELECT razorpay_subscription_id FROM subscriptions
         WHERE user_id = $1
           AND status IN ('active', 'trialing')
           AND razorpay_subscription_id IS NOT NULL
         ORDER BY created_at DESC LIMIT 1`,
        [targetId]
      );
      if (subResult.rows[0]?.razorpay_subscription_id) {
        const Razorpay = require('razorpay');
        const razorpay = new Razorpay({
          key_id:     process.env.RAZORPAY_KEY_ID,
          key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
        await razorpay.subscriptions.cancel(subResult.rows[0].razorpay_subscription_id, false);
        console.log(`[Admin] Cancelled Razorpay sub for user ${targetId}`);
      }
    } catch (rzErr) {
      console.warn(`[Admin] Razorpay cancel failed (non-fatal): ${rzErr?.error?.description || rzErr.message}`);
    }

    await client.query('BEGIN');

    await client.query(
      `UPDATE subscriptions
       SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
       WHERE user_id = $1 AND status NOT IN ('cancelled', 'expired')`,
      [targetId]
    );

    await client.query(
      `UPDATE websites SET is_active = FALSE, updated_at = NOW() WHERE user_id = $1`,
      [targetId]
    );

    await client.query(
      `UPDATE users SET
         email              = $1,
         full_name          = 'Deleted User',
         password_hash      = 'DELETED',
         verification_token = NULL,
         reset_token        = NULL,
         reset_token_expires = NULL,
         token_invalidated_at = NOW(),
         deleted_at         = NOW(),
         updated_at         = NOW()
       WHERE id = $2`,
      [`deleted_${targetId}@deleted.invalid`, targetId]
    );

    await client.query('COMMIT');
    console.log(`[Admin] ✅ Account soft-deleted by admin: ${targetId} (was ${target.rows[0].email})`);
    res.json({ message: 'User account deleted successfully.' });

  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// ── GET /api/admin/invoice/:paymentId — admin view invoice ──────
router.get('/invoice/:paymentId', async (req, res, next) => {
  try {
    // Reuse the same invoice logic as user endpoint — just no ownership check
    const { getInvoice: getUserInvoice } = require('../controllers/paymentController');
    // Override req.user.id check by patching query
    const p = await pool.query(
      `SELECT p.*, u.email as user_email, u.full_name as user_name,
              pl.name as plan_name, pl.description as plan_desc
       FROM payments p
       JOIN users u ON p.user_id = u.id
       LEFT JOIN subscriptions s ON s.user_id = p.user_id
         AND s.id = (SELECT id FROM subscriptions WHERE user_id = p.user_id ORDER BY created_at DESC LIMIT 1)
       LEFT JOIN plans pl ON s.plan_id = pl.id
       WHERE p.id = $1`,
      [req.params.paymentId]
    );
    if (!p.rows[0]) return res.status(404).json({ error: 'Payment not found' });

    const pay       = p.rows[0];
    const date      = new Date(pay.created_at);
    const symbol    = pay.currency === 'USD' ? '$' : '₹';
    const divisor   = pay.currency === 'USD' ? 100 : 100;
    const amount    = (pay.amount / divisor).toLocaleString(pay.currency === 'USD' ? 'en-US' : 'en-IN');
    const invoiceNum = `BC-${date.getFullYear()}-${String(pay.razorpay_payment_id || pay.id).slice(-6).toUpperCase()}`;
    const invoiceDate = date.toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' });

    res.setHeader('Content-Type', 'text/html');
    res.send(`<!DOCTYPE html><html><head>
      <title>Invoice ${invoiceNum} — BlogCadence</title>
      <meta charset="UTF-8">
      <style>
        body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;margin:0;padding:40px;background:#f8fafc;color:#1e293b}
        .invoice-wrap{max-width:700px;margin:0 auto;background:#fff;border-radius:12px;padding:48px;box-shadow:0 1px 3px rgba(0,0,0,.1)}
        .header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:40px;padding-bottom:32px;border-bottom:2px solid #e2e8f0}
        .brand{font-size:24px;font-weight:800;color:#0f172a}.brand span{color:#6366f1}
        .inv-label{font-size:28px;font-weight:800;color:#0f172a;text-align:right}
        .inv-num{font-size:12px;color:#64748b;font-family:monospace;text-align:right;margin-top:4px}
        .parties{display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-bottom:32px}
        .party-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#94a3b8;margin-bottom:8px}
        .party-name{font-size:14px;font-weight:700;color:#0f172a}.party-info{font-size:13px;color:#64748b;margin-top:2px}
        .details{background:#f8fafc;border-radius:8px;padding:20px;margin-bottom:28px}
        .detail-row{display:flex;justify-content:space-between;padding:6px 0;font-size:13px}
        .detail-key{color:#64748b}.detail-val{font-weight:600;color:#1e293b}
        .item{border:1px solid #e2e8f0;border-radius:8px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
        .item-name{font-size:14px;font-weight:700;color:#0f172a}.item-sub{font-size:12px;color:#64748b;margin-top:2px}
        .item-price{font-size:16px;font-weight:800;color:#0f172a}
        .total-section{margin-top:20px;padding-top:16px;border-top:2px solid #e2e8f0}
        .total-row{display:flex;justify-content:space-between;padding:4px 0;font-size:13px}
        .total-row.final{font-size:16px;font-weight:800;color:#0f172a;margin-top:8px;padding-top:8px;border-top:1px solid #e2e8f0}
        .status-badge{display:inline-flex;padding:4px 12px;border-radius:99px;font-size:12px;font-weight:700;background:${pay.status==='captured'?'#dcfce7':'#fee2e2'};color:${pay.status==='captured'?'#166534':'#991b1b'}}
        .footer{margin-top:40px;padding-top:24px;border-top:1px solid #e2e8f0;text-align:center;font-size:12px;color:#94a3b8}
        @media print{body{background:#fff;padding:0}.invoice-wrap{box-shadow:none}}
      </style>
    </head><body>
      <div class="invoice-wrap">
        <div class="header">
          <div><div class="brand">Blog<span>Cadence</span></div><div style="font-size:12px;color:#64748b;margin-top:4px">AI-Powered SEO Content</div></div>
          <div><div class="inv-label">INVOICE</div><div class="inv-num">${invoiceNum}</div></div>
        </div>
        <div class="parties">
          <div><div class="party-label">Billed To</div>
            <div class="party-name">${pay.user_name || 'Customer'}</div>
            <div class="party-info">${pay.user_email}</div>
          </div>
          <div><div class="party-label">Issued By</div>
            <div class="party-name">BlogCadence</div>
            <div class="party-info">contact@blogcadence.com</div>
            <div class="party-info">blogcadence.com</div>
          </div>
        </div>
        <div class="details">
          <div class="detail-row"><span class="detail-key">Invoice Date</span><span class="detail-val">${invoiceDate}</span></div>
          <div class="detail-row"><span class="detail-key">Invoice Number</span><span class="detail-val" style="font-family:monospace;font-size:11px">${invoiceNum}</span></div>
          <div class="detail-row"><span class="detail-key">Payment ID</span><span class="detail-val" style="font-family:monospace;font-size:11px">${pay.razorpay_payment_id || '—'}</span></div>
          <div class="detail-row"><span class="detail-key">Status</span><span class="detail-val"><span class="status-badge">${pay.status}</span></span></div>
        </div>
        <div class="item">
          <div>
            <div class="item-name">BlogCadence ${pay.plan ? pay.plan.charAt(0).toUpperCase()+pay.plan.slice(1) : ''} Plan</div>
            <div class="item-sub">AI SEO Content Generation · Monthly subscription · ${invoiceDate}</div>
          </div>
          <div class="item-price">${symbol}${amount}</div>
        </div>
        <div class="total-section">
          <div class="total-row"><span>Subtotal</span><span>${symbol}${amount}</span></div>
          <div class="total-row"><span>Tax</span><span>Included</span></div>
          <div class="total-row final"><span>Total Paid</span><span>${symbol}${amount} ${pay.currency}</span></div>
        </div>
        <div class="footer">Thank you for your business! · blogcadence.com · contact@blogcadence.com<br>
          <button onclick="window.print()" style="margin-top:12px;padding:8px 20px;background:#6366f1;color:#fff;border:none;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer">Print / Save as PDF</button>
        </div>
      </div>
    </body></html>`);
  } catch (err) { next(err); }
});

// ── GET /api/admin/plans — list all plans ───────────────────────
router.get('/plans', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT * FROM plans ORDER BY sort_order, currency`
    );
    res.json({ plans: result.rows });
  } catch (err) { next(err); }
});

// ── PUT /api/admin/plans/:id — update plan pricing & offer ──────
router.put('/plans/:id', async (req, res, next) => {
  try {
    const { amount, amount_usd, offer_pct, offer_label, is_active, billing_interval_days } = req.body;

    // Build dynamic update
    const fields = [];
    const vals   = [];
    let   idx    = 1;

    const priceChanged = amount !== undefined || amount_usd !== undefined || offer_pct !== undefined || billing_interval_days !== undefined;

    if (amount     !== undefined) { fields.push(`amount = $${idx++}`);     vals.push(Math.round(Number(amount))); }
    if (amount_usd !== undefined) { fields.push(`amount_usd = $${idx++}`); vals.push(Math.round(Number(amount_usd))); }
    if (offer_pct  !== undefined) { fields.push(`offer_pct = $${idx++}`);  vals.push(offer_pct === '' ? null : Number(offer_pct)); }
    if (offer_label!== undefined) { fields.push(`offer_label = $${idx++}`);vals.push(offer_label || null); }
    if (is_active  !== undefined) { fields.push(`is_active = $${idx++}`);  vals.push(Boolean(is_active)); }
    if (billing_interval_days !== undefined) {
      const allowed = [7, 15, 30, 90];
      const days = parseInt(billing_interval_days);
      if (!allowed.includes(days)) return res.status(400).json({ error: 'billing_interval_days must be 1, 15, 30, or 90' });
      fields.push(`billing_interval_days = $${idx++}`);
      vals.push(days);
    }

    // When price or offer changes, clear cached Razorpay plan IDs so new plans
    // are created at checkout with the updated amount.
    if (priceChanged) {
      fields.push(`razorpay_plan_id = $${idx++}`);
      vals.push(null);
      fields.push(`razorpay_plan_id_usd = $${idx++}`);
      vals.push(null);
    }

    if (!fields.length) return res.status(400).json({ error: 'No fields to update' });

    vals.push(req.params.id);
    const result = await pool.query(
      `UPDATE plans SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
      vals
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Plan not found' });
    res.json({ plan: result.rows[0], message: 'Plan updated — Razorpay plan will be recreated at next checkout' });
  } catch (err) { next(err); }
});


// ── Announcement Banner ────────────────────────────────────────
// GET  /api/admin/announcement        — admin: get current state
// POST /api/admin/announcement        — admin: update text + enabled
// GET  /api/announcement              — PUBLIC: frontend polls this (no auth)

// Admin GET — view current announcement settings
router.get('/announcement', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT key, value FROM app_settings WHERE key IN ('announcement_enabled','announcement_text')`
    );
    const map = Object.fromEntries(result.rows.map(r => [r.key, r.value]));
    res.json({
      enabled: map['announcement_enabled'] === 'true',
      text:    map['announcement_text'] || '',
    });
  } catch (err) { next(err); }
});

// Admin POST — update announcement
router.post('/announcement', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { enabled, text } = req.body;
    if (typeof enabled !== 'boolean') return res.status(400).json({ error: '`enabled` must be boolean' });
    if (typeof text !== 'string')     return res.status(400).json({ error: '`text` must be string' });
    if (text.length > 300)            return res.status(400).json({ error: 'Announcement text max 300 characters' });

    await pool.query(
      `INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES ('announcement_enabled', $1, NOW(), $2)
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW(), updated_by = $2`,
      [enabled ? 'true' : 'false', req.user.id]
    );
    await pool.query(
      `INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES ('announcement_text', $1, NOW(), $2)
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW(), updated_by = $2`,
      [text.trim(), req.user.id]
    );

    res.json({ success: true, enabled, text: text.trim() });
  } catch (err) { next(err); }
});

// ── GET /api/admin/settings/registration ──────────────────────
router.get('/settings/registration', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT value FROM app_settings WHERE key = 'registration_enabled'`
    );
    // Default to enabled if setting doesn't exist yet
    const enabled = result.rows.length === 0 || result.rows[0].value !== 'false';
    res.json({ registration_enabled: enabled });
  } catch (err) { next(err); }
});

// ── POST /api/admin/settings/registration ─────────────────────
router.post('/settings/registration', async (req, res, next) => {
  try {
    const { enabled } = req.body;
    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled must be a boolean' });
    }
    await pool.query(
      `INSERT INTO app_settings (key, value, updated_at, updated_by)
       VALUES ('registration_enabled', $1, NOW(), $2)
       ON CONFLICT (key) DO UPDATE SET value = $1, updated_at = NOW(), updated_by = $2`,
      [String(enabled), req.user.id]
    );
    console.log(`[Admin] Registration ${enabled ? 'enabled' : 'disabled'} by ${req.user.email}`);
    res.json({ registration_enabled: enabled });
  } catch (err) { next(err); }
});


module.exports = router;

// ── Notifications ─────────────────────────────────────────────

// GET /api/admin/notifications — list all
router.get('/notifications', async (req, res, next) => {
  try {
    const r = await pool.query(`
      SELECT n.*, u.full_name as created_by_name,
        (SELECT COUNT(*) FROM notification_reads WHERE notification_id = n.id) as read_count
      FROM notifications n
      LEFT JOIN users u ON n.created_by = u.id
      ORDER BY n.created_at DESC LIMIT 100
    `);
    res.json({ notifications: r.rows });
  } catch(e) { next(e); }
});

// POST /api/admin/notifications — create and send
router.post('/notifications', async (req, res, next) => {
  try {
    const { title, message, target_segment = 'all', send_email = false } = req.body;
    if (!title?.trim() || !message?.trim())
      return res.status(400).json({ error: 'Title and message are required' });

    const validSegments = ['all','trial','starter','growth','pro','agency'];
    if (!validSegments.includes(target_segment))
      return res.status(400).json({ error: 'Invalid target segment' });

    // Insert notification
    const notif = await pool.query(
      `INSERT INTO notifications (title, message, target_segment, send_email, created_by, sent_at)
       VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
      [title.trim(), message.trim(), target_segment, send_email, req.user.id]
    );

    // Count recipients
    const recipientQ = await pool.query(
      buildRecipientQuery(target_segment, 'COUNT(*) as count')
    );
    const count = parseInt(recipientQ.rows[0]?.count || 0);

    // Send emails if requested
    if (send_email && count > 0) {
      const recipients = await pool.query(
        buildRecipientQuery(target_segment, 'u.email, u.full_name')
      );
      const { sendNotificationEmail } = require('../services/emailService');
      let sent = 0;
      for (const user of recipients.rows) {
        try {
          await sendNotificationEmail({
            to: user.email,
            full_name: user.full_name,
            title: title.trim(),
            message: message.trim(),
          });
          sent++;
        } catch(e) {
          console.error('[Notifications] Email failed for', user.email, e.message);
        }
      }
      console.log(`[Notifications] Sent email to ${sent}/${count} users`);
    }

    res.json({
      notification: notif.rows[0],
      recipient_count: count,
      email_sent: send_email,
    });
  } catch(e) { next(e); }
});

// DELETE /api/admin/notifications/:id
router.delete('/notifications/:id', async (req, res, next) => {
  try {
    await pool.query('DELETE FROM notifications WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch(e) { next(e); }
});

// ── Notification recipient query builder ──────────────────────
function buildRecipientQuery(segment, select) {
  const baseJoin = `
    FROM users u
    JOIN subscriptions s ON s.user_id = u.id
      AND s.status IN ('active','trialing')
      AND (s.current_period_end > NOW() OR s.trial_ends_at > NOW())
    WHERE u.email_verified = TRUE
  `;
  if (segment === 'all') {
    return `SELECT ${select} FROM users u WHERE u.email_verified = TRUE AND u.role != 'admin'`;
  }
  if (segment === 'trial') {
    return `SELECT ${select} ${baseJoin} AND s.plan = 'trial'`;
  }
  return `SELECT ${select} ${baseJoin} AND s.plan = '${segment}'`;
}

// ── Website analysis lock (admin override) ────────────────────
// PUT /api/admin/websites/:id/lock
router.put('/websites/:id/lock', async (req, res, next) => {
  try {
    const { locked } = req.body;
    const r = await pool.query(
      `UPDATE websites SET analysis_locked = $1, updated_at = NOW()
       WHERE id = $2 RETURNING id, url, analysis_locked`,
      [Boolean(locked), req.params.id]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Website not found' });
    res.json({ website: r.rows[0] });
  } catch(e) { next(e); }
});
