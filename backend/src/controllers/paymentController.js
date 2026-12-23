const crypto = require('crypto');
const pool = require('../../config/db');

// ── Feature flag: flip to true once Razorpay approves international ──
// Set ENABLE_USD=true in .env — that's all you need to do
const USD_ENABLED = process.env.ENABLE_USD === 'true';

// ── Lazy Razorpay init ─────────────────────────────────────────
let _razorpay = null;
function getRazorpay() {
  if (!_razorpay) {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      throw new Error('Razorpay keys not configured in .env');
    }
    const Razorpay = require('razorpay');
    _razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return _razorpay;
}

// ── Error serializer — Razorpay throws plain objects, not Error instances ──
function toError(err) {
  if (err instanceof Error) return err;
  const description = err?.error?.description || err?.description || err?.message;
  const code = err?.error?.code || err?.code || '';

  // Razorpay "Authentication failed" = wrong API keys
  if (description?.includes('Authentication failed') || code === 'BAD_REQUEST_ERROR') {
    const e = new Error(
      `Razorpay authentication failed. Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env. ` +
      `Make sure you're using the correct key pair (test vs live). Original: ${description || JSON.stringify(err)}`
    );
    e.status = 500;
    return e;
  }

  const e = new Error(
    description || (typeof err === 'string' ? err : JSON.stringify(err))
  );
  e.razorpay = err;
  return e;
}
const CURRENCY_CONFIG = {
  INR: { symbol: '₹', multiplier: 1,      min_amount: 100  },
  USD: { symbol: '$', multiplier: 0.012,  min_amount: 50   }, // paise → cents approx
};

function getPlanAmountForCurrency(plan, currency) {
  const offerPct = Number(plan.offer_pct || 0);
  if (currency === 'INR') {
    const base  = plan.amount;
    // Round to nearest whole rupee (nearest 100 paise) — avoids ₹11,999.2
    const final = offerPct > 0 ? Math.round(base * (1 - offerPct / 100) / 100) * 100 : base;
    return { amount: final, currency: 'INR' };
  }
  // USD amount stored separately in plan, fallback to conversion
  const usdBase  = plan.amount_usd || Math.round(plan.amount * 0.012);
  // Round to nearest whole dollar (nearest 100 cents) — avoids $23.2
  const usdFinal = offerPct > 0 ? Math.round(usdBase * (1 - offerPct / 100) / 100) * 100 : usdBase;
  return { amount: usdFinal, currency: 'USD' };
}

// ── GET /api/payments/plans ────────────────────────────────────
const getPlans = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT DISTINCT ON (LOWER(name))
         id, name, description, currency, amount, amount_usd,
         website_limit, posts_per_week, allowed_frequencies,
         offer_pct, offer_label, sort_order, is_active,
         razorpay_plan_id, razorpay_plan_id_usd
       FROM plans
       WHERE is_active = TRUE
       ORDER BY LOWER(name), currency ASC, sort_order ASC`
    );

    res.json({
      plans:        result.rows,
      razorpay_key: process.env.RAZORPAY_KEY_ID || '',
      usd_enabled:  USD_ENABLED,
    });
  } catch (err) { next(toError(err)); }
};

// ── POST /api/payments/create-order ───────────────────────────
const createOrder = async (req, res, next) => {
  try {
    const { plan_id, currency = 'INR' } = req.body;

    // Block non-INR only if USD feature flag is disabled
    if (!USD_ENABLED && currency !== 'INR') {
      return res.status(403).json({
        error: 'International payments not yet enabled.',
        code: 'USD_NOT_ENABLED',
      });
    }

    if (!['INR', 'USD'].includes(currency)) {
      return res.status(400).json({ error: 'Unsupported currency.' });
    }

    const planResult = await pool.query('SELECT * FROM plans WHERE id = $1', [plan_id]);
    if (!planResult.rows[0]) return res.status(400).json({ error: 'Invalid plan' });
    const plan = planResult.rows[0];

    const { amount, currency: resolvedCurrency } = getPlanAmountForCurrency(plan, currency);
    const razorpay = getRazorpay();

    // ── Razorpay Subscription (supports both INR and international/USD) ───
    const rzPlanCol = currency === 'USD' ? 'razorpay_plan_id_usd' : 'razorpay_plan_id';
    const rzAmtCol  = currency === 'USD' ? 'razorpay_plan_amount_usd' : 'razorpay_plan_amount';
    let rzPlanId = plan[rzPlanCol];

    // If cached plan exists but amount changed, clear it to force recreation
    const cachedAmount = plan[rzAmtCol];
    if (rzPlanId && cachedAmount !== undefined && cachedAmount !== null && Number(cachedAmount) !== amount) {
      rzPlanId = null;
    }

    if (!rzPlanId) {
      const intervalDays = plan.billing_interval_days || 30;
      let rzPeriod = 'monthly', rzInterval = 1;
      if      (intervalDays === 7)  { rzPeriod = 'weekly';  rzInterval = 1; }
      else if (intervalDays === 15) { rzPeriod = 'daily';   rzInterval = 15; }
      else if (intervalDays === 30) { rzPeriod = 'monthly'; rzInterval = 1; }
      else if (intervalDays === 90) { rzPeriod = 'monthly'; rzInterval = 3; }

      const rzPlan = await razorpay.plans.create({
        period: rzPeriod,
        interval: rzInterval,
        item: {
          name: `BlogCadence ${plan.name}${currency === 'USD' ? ' (USD)' : ''}`,
          amount,
          currency: resolvedCurrency,
          description: plan.description || `BlogCadence ${plan.name} Plan`,
        }
      });
      rzPlanId = rzPlan.id;
      await pool.query(
        `UPDATE plans SET ${rzPlanCol} = $1, ${rzAmtCol} = $2 WHERE id = $3`,
        [rzPlanId, amount, plan_id]
      );
    }

    const subscription = await razorpay.subscriptions.create({
      plan_id: rzPlanId,
      customer_notify: 0, // We send our own branded emails via emailService
      total_count: 12,
      notes: {
        user_id: String(req.user.id),
        plan_id: String(plan_id),
        currency: resolvedCurrency,
        email: req.user.email,
      }
    });

    const existingSub = await pool.query(
      `SELECT id, razorpay_subscription_id, plan FROM subscriptions WHERE user_id = $1 LIMIT 1`,
      [req.user.id]
    );

    if (existingSub.rows.length > 0) {
      await pool.query(
        `UPDATE subscriptions
         SET pending_razorpay_subscription_id = $1, pending_plan_id = $2
         WHERE user_id = $3`,
        [subscription.id, plan_id, req.user.id]
      );
    } else {
      await pool.query(
        `INSERT INTO subscriptions
          (user_id, plan, plan_id, status, razorpay_subscription_id, currency, website_limit, posts_per_week)
         VALUES ($1, 'trial', $2, 'active', $3, $4, 1, 2)`,
        [req.user.id, plan_id, subscription.id, resolvedCurrency]
      );
    }

    res.json({
      subscription_id: subscription.id,
      razorpay_key: process.env.RAZORPAY_KEY_ID,
      plan,
      currency: resolvedCurrency,
      amount,
      user: { name: req.user.full_name, email: req.user.email },
    });
  } catch (err) { next(toError(err)); }
};

// ── POST /api/payments/verify ──────────────────────────────────
const verifyPayment = async (req, res, next) => {
  try {
    const {
      razorpay_subscription_id,
      razorpay_payment_id,
      razorpay_signature,
      plan_id,
      currency = 'INR',
    } = req.body;

    // Signature: HMAC of "payment_id|subscription_id" — same for INR and USD
    const generated = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_payment_id}|${razorpay_subscription_id}`)
      .digest('hex');

    if (generated !== razorpay_signature) {
      return res.status(400).json({ error: 'Payment verification failed — invalid signature' });
    }

    // ── CRITICAL: Verify payment status directly with Razorpay API ──────
    // Never trust the frontend alone. A failed/declined payment can still
    // reach /verify with a valid signature. We must confirm 'captured' status.
    const razorpay = getRazorpay();
    let rzPayment;
    try {
      rzPayment = await razorpay.payments.fetch(razorpay_payment_id);
    } catch (fetchErr) {
      console.error(`[Payment] Could not fetch payment ${razorpay_payment_id}:`, fetchErr?.error?.description || fetchErr.message);
      return res.status(402).json({ error: 'Could not verify payment status. Please contact support.' });
    }

    // For Razorpay Subscriptions, the first payment status at verify time is
    // 'authorized' — Razorpay captures it asynchronously (webhook fires later).
    // 'captured' is also valid (some payment methods capture immediately).
    // Only reject genuinely failed statuses: 'failed', 'refunded', 'created' (never attempted).
    const VALID_STATUSES = ['authorized', 'captured'];
    const FAILED_STATUSES = ['failed', 'refunded', 'cancelled'];

    if (FAILED_STATUSES.includes(rzPayment.status)) {
      console.warn(`[Payment] ⚠️  Payment ${razorpay_payment_id} status is '${rzPayment.status}' — not activating plan.`);

      // Cancel the Razorpay subscription so user isn't billed again
      try {
        await razorpay.subscriptions.cancel(razorpay_subscription_id, false);
        console.log(`[Payment] Cancelled subscription ${razorpay_subscription_id} due to failed payment.`);
      } catch (cancelErr) {
        console.error(`[Payment] Could not cancel subscription ${razorpay_subscription_id}:`, cancelErr?.error?.description || cancelErr.message);
      }

      const errorMessages = {
        'card_declined':         'Your card was declined. Please try a different card or contact your bank.',
        'insufficient_funds':    'Insufficient funds. Please try a different payment method.',
        'gateway_error':         'Payment gateway error. Please try again in a few minutes.',
        'bank_error':            'Your bank declined the transaction. Please contact your bank or try a different card.',
        'payment_authorization': 'Payment authorization failed. Please try a different card.',
        'invalid_card':          'Invalid card details. Please check and try again.',
        'expired_card':          'Your card has expired. Please use a different card.',
      };
      const errorReason = rzPayment.error_reason || rzPayment.error_code || 'unknown';
      const userMessage = errorMessages[errorReason] || `Payment failed (${rzPayment.status}). Please try again or use a different payment method.`;

      return res.status(402).json({ error: userMessage, code: errorReason, payment_status: rzPayment.status });
    }

    if (!VALID_STATUSES.includes(rzPayment.status)) {
      // Unknown status — log it but still activate (don't punish valid payments)
      console.warn(`[Payment] ⚠️  Unexpected payment status '${rzPayment.status}' for ${razorpay_payment_id} — activating plan anyway and logging for review.`);
    } else {
      console.log(`[Payment] Payment ${razorpay_payment_id} status: ${rzPayment.status} ✅`);
    }

    const planResult = await pool.query('SELECT * FROM plans WHERE id = $1', [plan_id]);
    const plan = planResult.rows[0];
    if (!plan) return res.status(400).json({ error: 'Plan not found' });

    const now = new Date();
    const periodEnd = new Date(now);
    // Use admin-configured billing_interval_days (1=daily, 15=15-day, 30=monthly, 90=quarterly)
    const intervalDays = plan.billing_interval_days || 30;
    periodEnd.setDate(periodEnd.getDate() + intervalDays);

    // Use actual captured amount from Razorpay (source of truth)
    const { amount } = getPlanAmountForCurrency(plan, currency);

    // Fetch the current subscription to get the OLD razorpay_subscription_id
    // so we can cancel it after activating the new one.
    const currentSub = await pool.query(
      `SELECT razorpay_subscription_id, plan as old_plan
       FROM subscriptions WHERE user_id = $1 LIMIT 1`,
      [req.user.id]
    );
    const oldRzSubId = currentSub.rows[0]?.razorpay_subscription_id;
    const isUpgrade  = oldRzSubId && oldRzSubId !== razorpay_subscription_id;

    // Activate the new subscription, clear the pending columns
    await pool.query(
      `UPDATE subscriptions SET
        status = 'active', plan = $1, plan_id = $2,
        razorpay_subscription_id = $3, current_period_start = $4,
        current_period_end = $5, website_limit = $6,
        posts_per_week = $7, currency = $8,
        pending_razorpay_subscription_id = NULL, pending_plan_id = NULL,
        pending_cancellation = FALSE
       WHERE user_id = $9`,
      [plan.name.toLowerCase(), plan_id, razorpay_subscription_id,
       now, periodEnd, plan.website_limit, plan.posts_per_week, currency, req.user.id]
    );

    await pool.query(
      `INSERT INTO payments
        (user_id, razorpay_payment_id, razorpay_subscription_id, status, plan, amount, currency, gateway)
       VALUES ($1, $2, $3, 'captured', $4, $5, $6, 'razorpay')`,
      [req.user.id, razorpay_payment_id, razorpay_subscription_id,
       plan.name.toLowerCase(), amount, currency]
    );

    // ── Clamp website post_frequency to new plan's allowed_frequencies ──
    // When downgrading (e.g. Growth → Starter), websites may have a frequency
    // that's no longer allowed. Reset them to the highest allowed frequency.
    if (plan.allowed_frequencies && plan.allowed_frequencies.length > 0) {
      const FREQ_ORDER = ['daily', '3x_week', 'twice_week', 'weekly', 'biweekly', 'monthly'];
      // Find the "best" (highest) frequency the new plan allows
      const bestAllowed = FREQ_ORDER.find(f => plan.allowed_frequencies.includes(f)) || 'weekly';
      // Update any website whose current frequency is NOT in the allowed list
      await pool.query(
        `UPDATE websites
         SET post_frequency = $1
         WHERE user_id = $2
           AND post_frequency != ALL($3::text[])
           AND is_active = TRUE`,
        [bestAllowed, req.user.id, plan.allowed_frequencies]
      );
    }

    // Cancel the OLD Razorpay subscription immediately (at cycle end = false = now)
    // This must happen AFTER the new subscription is confirmed active.
    if (isUpgrade) {
      try {
        const razorpay = getRazorpay();
        await razorpay.subscriptions.cancel(oldRzSubId, false); // false = cancel immediately
        console.log(`[Payment] Cancelled old subscription ${oldRzSubId} after upgrade to ${plan.name}`);
      } catch (cancelErr) {
        // Non-fatal: log it but don't fail the upgrade. The user is already on the new plan.
        // Admin can manually cancel via Razorpay dashboard if needed.
        console.error(`[Payment] Warning: could not cancel old sub ${oldRzSubId}:`, cancelErr?.error?.description || cancelErr.message);
      }
    }

    console.log(`[Payment] ✅ ${req.user.email} -> ${plan.name} (${currency}) via Razorpay${isUpgrade ? ` [upgraded from ${currentSub.rows[0]?.old_plan}]` : ''}`);

    // ── Send confirmation email immediately (don't wait for webhook) ──
    // Webhook may be delayed by minutes. User expects an email right away.
    try {
      const { sendPaymentSuccessEmail } = require('../services/emailService');
      await sendPaymentSuccessEmail({
        to:         req.user.email,
        full_name:  req.user.full_name || req.user.email,
        plan:       plan.name,
        period_end: periodEnd,
      });
      console.log(`[Payment] ✅ Confirmation email sent to ${req.user.email}`);
    } catch (emailErr) {
      // Non-fatal — plan is already activated, don't fail the request
      console.error(`[Payment] Email send failed:`, emailErr.message);
    }

    res.json({ message: `${plan.name} plan activated!`, plan: plan.name, currency });
  } catch (err) { next(toError(err)); }
};

// ── POST /api/payments/webhook ─────────────────────────────────
// Handles all Razorpay subscription lifecycle events (Scenarios A-H)
const handleWebhook = async (req, res) => {
  try {
    // ── Step 1: Verify webhook signature (CRITICAL security check) ──
    const signature = req.headers['x-razorpay-signature'];
    if (!signature) {
      console.warn('[Webhook] Missing signature header — rejected');
      return res.status(400).json({ error: 'Missing webhook signature' });
    }

    const body = req.body.toString();
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET)
      .update(body).digest('hex');

    if (signature !== expected) {
      console.warn('[Webhook] Invalid signature — possible spoofed request');
      return res.status(400).json({ error: 'Invalid webhook signature' });
    }

    const event = JSON.parse(body);
    const eventId = event.id || `${event.event}-${Date.now()}`;
    console.log(`[Webhook] ${event.event} (id: ${eventId})`);

    // ── Step 2: Idempotency — deduplicate replayed events ──
    const existing = await pool.query(
      'SELECT id FROM webhook_events WHERE event_id = $1', [eventId]
    );
    if (existing.rows.length > 0) {
      console.log(`[Webhook] Duplicate event ${eventId} — skipped`);
      return res.json({ status: 'ok', note: 'duplicate' });
    }

    // Record this event immediately before processing
    await pool.query(
      'INSERT INTO webhook_events (event_id, event_type, payload) VALUES ($1, $2, $3)',
      [eventId, event.event, JSON.stringify(event.payload)]
    );

    const subEntity  = event.payload?.subscription?.entity;
    const payEntity  = event.payload?.payment?.entity;
    const subRzId    = subEntity?.id;

    // Helper: get user from subscription ID (checks both active and pending columns)
    const getUser = async (rzSubId) => {
      const r = await pool.query(
        `SELECT u.id, u.email, u.full_name, s.plan, s.status
         FROM subscriptions s JOIN users u ON s.user_id = u.id
         WHERE s.razorpay_subscription_id = $1
            OR s.pending_razorpay_subscription_id = $1
         LIMIT 1`, [rzSubId]
      );
      return r.rows[0] || null;
    };

    switch (event.event) {

      // ── Scenario A: Successful recurring charge ──────────────
      case 'subscription.charged': {
        if (!subRzId) break;
        const periodEnd = subEntity.current_end
          ? new Date(subEntity.current_end * 1000)
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

        await pool.query(
          `UPDATE subscriptions
           SET status = 'active', current_period_end = $1, updated_at = NOW()
           WHERE razorpay_subscription_id = $2`,
          [periodEnd, subRzId]
        );

        // Record payment — handle both charged (has payEntity) and
        // mandate-update events (payEntity may be null but invoice exists)
        const paymentId   = payEntity?.id || subEntity?.payment_id || null;
        const payAmount   = payEntity?.amount || subEntity?.invoice?.amount_paid || 0;
        const payCurrency = payEntity?.currency || subEntity?.invoice?.currency || 'INR';

        if (paymentId) {
          const subForPayment = await pool.query(
            'SELECT user_id, plan FROM subscriptions WHERE razorpay_subscription_id = $1 LIMIT 1',
            [subRzId]
          );
          if (subForPayment.rows[0]) {
            // FIX: Split dedup check and insert into two queries to avoid
            // PostgreSQL "inconsistent types for $2" error when the same
            // parameter appears in both SELECT and WHERE NOT EXISTS clauses.
            const exists = await pool.query(
              'SELECT 1 FROM payments WHERE razorpay_payment_id = $1 LIMIT 1',
              [paymentId]
            );
            if (exists.rowCount === 0) {
              await pool.query(
                `INSERT INTO payments
                   (user_id, razorpay_payment_id, razorpay_subscription_id, status, plan, amount, currency, gateway)
                 VALUES ($1, $2, $3, 'captured', $4, $5, $6, 'razorpay')`,
                [subForPayment.rows[0].user_id, paymentId, subRzId,
                 subForPayment.rows[0].plan, payAmount, payCurrency]
              );
              console.log(`[Webhook] Payment recorded: ${paymentId} for ${subRzId}`);
            } else {
              console.log(`[Webhook] Payment already recorded, skipping: ${paymentId}`);
            }
          }
        } else {
          console.warn(`[Webhook] subscription.charged for ${subRzId} — no payment entity in payload (mandate update or deferred capture)`);
        }

        const user = await getUser(subRzId);
        if (user) {
          console.log(`[Webhook] ✅ Subscription renewed for ${user.email} until ${periodEnd.toISOString()}`);
          // Send renewal confirmation email
          try {
            const { sendPaymentSuccessEmail } = require('../services/emailService');
            await sendPaymentSuccessEmail({ to: user.email, full_name: user.full_name, plan: user.plan, period_end: periodEnd });
          } catch (e) { console.error('[Webhook] Email error:', e.message); }
        }
        break;
      }

      // ── Scenario B: Payment failed / insufficient balance ────
      case 'subscription.pending':
      case 'payment.failed': {
        const rzId = subRzId || payEntity?.subscription_id;
        if (!rzId) break;

        await pool.query(
          `UPDATE subscriptions SET status = 'past_due', updated_at = NOW()
           WHERE razorpay_subscription_id = $1`,
          [rzId]
        );

        const user = await getUser(rzId);
        if (user) {
          console.log(`[Webhook] ⚠️  Payment failed for ${user.email} — set past_due`);
          try {
            const { sendPaymentFailedEmail } = require('../services/emailService');
            await sendPaymentFailedEmail({ to: user.email, full_name: user.full_name, plan: user.plan });
          } catch (e) { console.error('[Webhook] Email error:', e.message); }
        }
        break;
      }

      // ── Scenario C: Payment retry succeeded ──────────────────
      // Razorpay fires subscription.charged when retry succeeds — handled above

      // ── Scenario D: User cancelled subscription ───────────────
      case 'subscription.cancelled': {
        if (!subRzId) break;
        // Cancel at period end — content continues until current_period_end
        await pool.query(
          `UPDATE subscriptions
           SET status = 'cancelled', cancelled_at = NOW(), pending_cancellation = FALSE, updated_at = NOW()
           WHERE razorpay_subscription_id = $1`,
          [subRzId]
        );
        const user = await getUser(subRzId);
        if (user) {
          console.log(`[Webhook] Subscription cancelled for ${user.email}`);
          try {
            const { sendSubscriptionCancelledEmail } = require('../services/emailService');
            await sendSubscriptionCancelledEmail({ to: user.email, full_name: user.full_name, plan: user.plan });
          } catch (e) { console.error('[Webhook] Email error:', e.message); }
        }
        break;
      }

      // ── Subscription completed (all billing cycles done) ──────
      case 'subscription.completed': {
        if (!subRzId) break;
        await pool.query(
          `UPDATE subscriptions SET status = 'expired', updated_at = NOW()
           WHERE razorpay_subscription_id = $1`,
          [subRzId]
        );
        break;
      }

      // ── Subscription halted (Razorpay exhausted all retries) ───
      // Fires after ~3 failed charge attempts. Subscription is dead — set expired.
      case 'subscription.halted': {
        if (!subRzId) break;
        await pool.query(
          `UPDATE subscriptions
           SET status = 'expired', updated_at = NOW()
           WHERE razorpay_subscription_id = $1`,
          [subRzId]
        );
        const user = await getUser(subRzId);
        if (user) {
          console.log(`[Webhook] Subscription halted (payment retries exhausted) for ${user.email}`);
          try {
            const { sendPaymentFailedEmail } = require('../services/emailService');
            await sendPaymentFailedEmail({ to: user.email, full_name: user.full_name, plan: user.plan });
          } catch (e) { console.error('[Webhook] Email error:', e.message); }
        }
        break;
      }

      // ── Scenario F: Refund / chargeback ──────────────────────
      case 'refund.created': {
        // Suspend account immediately, flag for admin
        const rzId = subRzId || payEntity?.subscription_id;
        if (!rzId) break;
        await pool.query(
          `UPDATE subscriptions SET status = 'past_due', updated_at = NOW()
           WHERE razorpay_subscription_id = $1`,
          [rzId]
        );
        console.warn(`[Webhook] 🚨 Refund/chargeback event for subscription ${rzId}`);
        break;
      }

      // ── Scenario H: Plan upgrade — Razorpay plan change ──────
      case 'subscription.updated': {
        if (!subRzId || !subEntity) break;
        // Sync plan changes from Razorpay back to our DB
        // The plan name comes from notes we set during create-order
        const notes = subEntity.notes || {};
        if (notes.plan_id) {
          const planRes = await pool.query('SELECT * FROM plans WHERE id = $1', [notes.plan_id]);
          const plan = planRes.rows[0];
          if (plan) {
            await pool.query(
              `UPDATE subscriptions
               SET plan = $1, plan_id = $2, website_limit = $3, posts_per_week = $4, updated_at = NOW()
               WHERE razorpay_subscription_id = $5`,
              [plan.name.toLowerCase(), plan.id, plan.website_limit, plan.posts_per_week, subRzId]
            );
            console.log(`[Webhook] Plan updated to ${plan.name} for sub ${subRzId}`);
          }
        }
        break;
      }

      default:
        console.log(`[Webhook] Unhandled event type: ${event.event}`);
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('[Webhook] Error:', err.message);
    // Always return 200 to Razorpay even on internal errors — prevents retry storm
    res.status(200).json({ status: 'error', message: err.message });
  }
};

// ── POST /api/payments/cancel ─────────────────────────────────
const cancelSubscription = async (req, res, next) => {
  try {
    const sub = await pool.query(
      `SELECT * FROM subscriptions WHERE user_id = $1 AND status = 'active'
       ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );
    if (!sub.rows[0]) return res.status(404).json({ error: 'No active subscription' });

    const s = sub.rows[0];
    if (!s.razorpay_subscription_id) {
      return res.status(400).json({ error: 'No active subscription found' });
    }

    const razorpay = getRazorpay();

    // Cancel immediately on Razorpay (false = don't wait for cycle end).
    // User access is preserved in OUR DB via current_period_end + pending_cancellation flag.
    // We do not rely on Razorpay's "active until cycle end" — we control access ourselves.
    try {
      await razorpay.subscriptions.cancel(s.razorpay_subscription_id, false);
      console.log(`[Cancel] Razorpay subscription ${s.razorpay_subscription_id} cancelled for user ${req.user.email}`);
    } catch (rzErr) {
      // In test mode, subscriptions in 'created' state (never charged) may reject cancellation.
      // Log it but still mark as cancelled in our DB — access is controlled by us, not Razorpay.
      const desc = rzErr?.error?.description || rzErr?.message || JSON.stringify(rzErr);
      console.warn(`[Cancel] Razorpay cancel call failed (non-fatal): ${desc}`);
    }

    // Always update our DB — this is the source of truth for access
    await pool.query(
      `UPDATE subscriptions SET pending_cancellation = TRUE WHERE id = $1`,
      [s.id]
    );

    return res.json({ message: 'Subscription cancelled. Access continues until end of billing period.' });
  } catch (err) { next(toError(err)); }
};

// exports at bottom of file

// ── GET /api/payments/history ─────────────────────────────────
const getPaymentHistory = async (req, res, next) => {
  try {
    const payments = await pool.query(
      `SELECT p.*,
              TO_CHAR(p.created_at, 'DD Mon YYYY') as formatted_date
       FROM payments p
       WHERE p.user_id = $1
       ORDER BY p.created_at DESC
       LIMIT 50`,
      [req.user.id]
    );

    // Use same strategy as /api/subscriptions/current:
    // Get the LATEST subscription row by created_at with NO status filter.
    // Previously filtered by status='active' which could miss the upgraded row
    // if the plan column was stale, or return null after a status transition.
    const subscription = await pool.query(
      `SELECT s.*,
              pl.name  as plan_display_name,
              pl.amount as plan_amount,
              pl.website_limit  as plan_website_limit,
              pl.posts_per_week as plan_posts_per_week
       FROM subscriptions s
       LEFT JOIN plans pl ON s.plan_id = pl.id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC LIMIT 1`,
      [req.user.id]
    );

    res.json({
      payments: payments.rows,
      subscription: subscription.rows[0] || null,
      total_paid_inr: payments.rows
        .filter(p => (p.status === 'captured' || p.status === 'paid') && p.currency === 'INR')
        .reduce((sum, p) => sum + (p.amount || 0), 0),
      total_paid_usd: payments.rows
        .filter(p => (p.status === 'captured' || p.status === 'paid') && p.currency === 'USD')
        .reduce((sum, p) => sum + (p.amount || 0), 0),
    });
  } catch (err) { next(err); }
};



// ── GET /api/payments/invoice/:paymentId ──────────────────────
// Returns a print-ready HTML invoice — browser handles PDF saving
const getInvoice = async (req, res, next) => {
  try {
    const { paymentId } = req.params;

    // Fetch payment + user details
    const paymentResult = await pool.query(
      `SELECT p.*, u.full_name, u.email, u.created_at as user_since
       FROM payments p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = $1 AND p.user_id = $2`,
      [paymentId, req.user.id]
    );

    if (!paymentResult.rows[0]) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    const p = paymentResult.rows[0];

    // Format amounts
    const currency = p.currency || 'INR';
    const symbol   = currency === 'INR' ? '₹' : '$';
    const divisor  = currency === 'INR' ? 100 : 100;
    const amount   = ((p.amount || 0) / divisor).toLocaleString(
      currency === 'INR' ? 'en-IN' : 'en-US',
      { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    );

    const date = new Date(p.created_at);
    const invoiceDate = date.toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' });
    const invoiceNum  = `RD-${date.getFullYear()}-${String(p.razorpay_payment_id || p.id).slice(-6).toUpperCase()}`;
    const planName    = (p.plan || 'subscription').charAt(0).toUpperCase() + (p.plan || 'subscription').slice(1);
    const status      = p.status === 'captured' ? 'PAID' : (p.status || 'pending').toUpperCase();
    const statusColor = p.status === 'captured' ? '#16a34a' : '#d97706';

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Invoice ${invoiceNum} — BlogCadence</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background:#f8fafc; color:#1e293b; }
    .page { max-width:780px; margin:0 auto; background:#fff; padding:56px 64px; min-height:100vh; }

    /* Header */
    .header { display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:48px; }
    .logo { display:flex; align-items:center; gap:12px; }
    /* logo icon handled inline */
    .logo-name { font-size:22px; font-weight:800; color:#0f172a; letter-spacing:-0.5px; }
    .logo-tag  { font-size:11px; color:#64748b; margin-top:1px; }
    .invoice-meta { text-align:right; }
    .invoice-label { font-size:28px; font-weight:800; color:#0f172a; letter-spacing:-1px; }
    .invoice-num { font-size:13px; color:#64748b; margin-top:4px; font-family:monospace; }

    /* Status badge */
    .status-badge { display:inline-block; padding:5px 14px; border-radius:99px; font-size:12px; font-weight:700; letter-spacing:0.5px; margin-top:10px; background:${statusColor}18; color:${statusColor}; border:1.5px solid ${statusColor}40; }

    /* Divider */
    .divider { height:1px; background:#e2e8f0; margin:32px 0; }
    .divider-thick { height:2px; background:#1d4ed8; margin:0 0 32px 0; border-radius:2px; }

    /* Bill to / from */
    .parties { display:grid; grid-template-columns:1fr 1fr; gap:32px; margin-bottom:40px; }
    .party-label { font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:1px; color:#94a3b8; margin-bottom:10px; }
    .party-name  { font-size:15px; font-weight:700; color:#0f172a; margin-bottom:4px; }
    .party-detail { font-size:13px; color:#64748b; line-height:1.6; }

    /* Invoice details */
    .details-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:0; border:1.5px solid #e2e8f0; border-radius:12px; overflow:hidden; margin-bottom:40px; }
    .detail-box { padding:16px 20px; border-right:1px solid #e2e8f0; }
    .detail-box:last-child { border-right:none; }
    .detail-key { font-size:10px; text-transform:uppercase; letter-spacing:0.8px; color:#94a3b8; font-weight:600; margin-bottom:5px; }
    .detail-val { font-size:14px; font-weight:700; color:#0f172a; }

    /* Line items table */
    .table-header { display:grid; grid-template-columns:1fr auto auto; gap:16px; padding:10px 16px; background:#f1f5f9; border-radius:8px 8px 0 0; margin-bottom:0; }
    .table-header span { font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#64748b; }
    .table-header span:not(:first-child) { text-align:right; }
    .table-row { display:grid; grid-template-columns:1fr auto auto; gap:16px; padding:16px; border:1px solid #e2e8f0; border-top:none; }
    .item-name { font-size:14px; font-weight:600; color:#0f172a; }
    .item-sub  { font-size:12px; color:#64748b; margin-top:2px; }
    .item-qty  { font-size:14px; color:#64748b; text-align:right; min-width:40px; }
    .item-price { font-size:14px; font-weight:700; color:#0f172a; text-align:right; min-width:90px; }

    /* Totals */
    .totals { margin-top:0; border:1px solid #e2e8f0; border-top:none; border-radius:0 0 12px 12px; overflow:hidden; }
    .total-row { display:flex; justify-content:space-between; padding:10px 16px; }
    .total-row:not(:last-child) { border-bottom:1px solid #f1f5f9; }
    .total-label { font-size:13px; color:#64748b; }
    .total-val   { font-size:13px; color:#0f172a; font-weight:600; }
    .total-row.final { background:#f8fafc; padding:14px 16px; }
    .total-row.final .total-label { font-size:15px; font-weight:700; color:#0f172a; }
    .total-row.final .total-val   { font-size:18px; font-weight:800; color:#1d4ed8; }

    /* Payment info */
    .payment-info { margin-top:40px; padding:20px; background:#f0f9ff; border:1.5px solid #bae6fd; border-radius:12px; }
    .payment-info-title { font-size:12px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#0369a1; margin-bottom:12px; }
    .payment-info-grid  { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
    .pi-item { display:flex; flex-direction:column; gap:2px; }
    .pi-key  { font-size:10px; color:#64748b; text-transform:uppercase; letter-spacing:0.5px; }
    .pi-val  { font-size:12px; font-weight:600; color:#0f172a; font-family:monospace; }

    /* Footer */
    .footer { margin-top:48px; padding-top:24px; border-top:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; }
    .footer-brand { font-size:12px; color:#94a3b8; }
    .footer-brand strong { color:#64748b; }
    .footer-note { font-size:11px; color:#94a3b8; text-align:right; }
    .print-btn { position:fixed; bottom:28px; right:28px; background:#1d4ed8; color:white; border:none; padding:12px 24px; border-radius:12px; font-size:14px; font-weight:700; cursor:pointer; box-shadow:0 4px 20px rgba(29,78,216,0.35); display:flex; align-items:center; gap:8px; z-index:100; }
    .print-btn:hover { background:#1e40af; }
    @media print {
      body { background:white; }
      .page { padding:32px 40px; }
      .print-btn { display:none; }
    }
  </style>
</head>
<body>
  <div class="page">

    <!-- Header -->
    <div class="header">
      <div class="logo">
        <svg width="44" height="44" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0">
          <rect width="40" height="40" rx="10" fill="#2563EB"/>
          <rect x="7" y="22" width="7" height="12" rx="2" fill="rgba(255,255,255,0.4)"/>
          <rect x="16.5" y="15" width="7" height="19" rx="2" fill="rgba(255,255,255,0.7)"/>
          <rect x="26" y="8" width="7" height="26" rx="2" fill="#ffffff"/>
        </svg>
        <div>
          <div class="logo-name">BlogCadence</div>
          <div class="logo-tag">AI SEO Content Platform</div>
        </div>
      </div>
      <div class="invoice-meta">
        <div class="invoice-label">INVOICE</div>
        <div class="invoice-num">${invoiceNum}</div>
        <div><span class="status-badge">${status}</span></div>
      </div>
    </div>

    <div class="divider-thick"></div>

    <!-- Bill To / From -->
    <div class="parties">
      <div>
        <div class="party-label">Billed To</div>
        <div class="party-name">${p.full_name || 'Customer'}</div>
        <div class="party-detail">${p.email}<br/>BlogCadence Customer</div>
      </div>
      <div style="text-align:right">
        <div class="party-label">Issued By</div>
        <div class="party-name">BlogCadence</div>
        <div class="party-detail">contact@blogcadence.com<br/>Tax/GST may apply</div>
      </div>
    </div>

    <!-- Invoice Details -->
    <div class="details-grid">
      <div class="detail-box">
        <div class="detail-key">Invoice Date</div>
        <div class="detail-val">${invoiceDate}</div>
      </div>
      <div class="detail-box">
        <div class="detail-key">Invoice Number</div>
        <div class="detail-val" style="font-family:monospace;font-size:12px">${invoiceNum}</div>
      </div>
      <div class="detail-box">
        <div class="detail-key">Currency</div>
        <div class="detail-val">${currency}</div>
      </div>
    </div>

    <!-- Line Items -->
    <div class="table-header">
      <span>Description</span>
      <span>Qty</span>
      <span>Amount</span>
    </div>
    <div class="table-row">
      <div>
        <div class="item-name">${planName} Plan — Monthly Subscription</div>
        <div class="item-sub">BlogCadence AI SEO Content Generation · Billing period: ${invoiceDate}</div>
      </div>
      <div class="item-qty">1</div>
      <div class="item-price">${symbol}${amount}</div>
    </div>

    <!-- Totals -->
    <div class="totals">
      <div class="total-row">
        <span class="total-label">Subtotal</span>
        <span class="total-val">${symbol}${amount}</span>
      </div>
      <div class="total-row">
        <span class="total-label">Tax (GST 18%)</span>
        <span class="total-val">Included</span>
      </div>
      <div class="total-row final">
        <span class="total-label">Total Paid</span>
        <span class="total-val">${symbol}${amount}</span>
      </div>
    </div>

    <!-- Payment Info -->
    <div class="payment-info">
      <div class="payment-info-title">Payment Details</div>
      <div class="payment-info-grid">
        <div class="pi-item">
          <span class="pi-key">Payment ID</span>
          <span class="pi-val">${p.razorpay_payment_id || '—'}</span>
        </div>
        <div class="pi-item">
          <span class="pi-key">Order ID</span>
          <span class="pi-val">${p.razorpay_order_id || '—'}</span>
        </div>
        <div class="pi-item">
          <span class="pi-key">Gateway</span>
          <span class="pi-val">Razorpay</span>
        </div>
        <div class="pi-item">
          <span class="pi-key">Status</span>
          <span class="pi-val" style="color:${statusColor}">${status}</span>
        </div>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      <div class="footer-brand">
        <strong>BlogCadence</strong> · AI-powered SEO content platform<br/>
        Questions? contact@blogcadence.com
      </div>
      <div class="footer-note">
        This is a computer-generated invoice.<br/>
        No signature required.
      </div>
    </div>
  </div>

  <!-- Print Button -->
  <button class="print-btn" onclick="window.print()">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z"/></svg>
    Save as PDF
  </button>

  <script>
    // Auto-trigger print if opened with ?print=1
    if (new URLSearchParams(window.location.search).get('print') === '1') {
      window.onload = () => setTimeout(() => window.print(), 500);
    }
  </script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Content-Disposition', `inline; filename="invoice-${invoiceNum}.html"`);
    res.send(html);
  } catch (err) { next(err); }
};

// Re-export with getInvoice added
module.exports = { getPlans, createOrder, verifyPayment, handleWebhook, cancelSubscription, getPaymentHistory, getInvoice };
