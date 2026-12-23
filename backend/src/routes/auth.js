const express = require('express');
const pool = require('../../config/db');
const router = express.Router();
const {
  register, login, me, forgotPassword, resetPassword,
  updateProfile, changePassword, verifyEmail
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validateRegister, validateLogin, validateForgotPassword, validateResetPassword } = require('../middleware/validate');

router.post('/register', validateRegister, register);
router.post('/login', validateLogin, login);
router.get('/me', authenticate, me);
router.put('/profile', authenticate, updateProfile);
router.post('/change-password', authenticate, changePassword);
router.get('/verify-email', verifyEmail);
router.post('/forgot-password', validateForgotPassword, forgotPassword);
router.post('/reset-password', validateResetPassword, resetPassword);

// POST /api/auth/accept-tos
router.post('/accept-tos', authenticate, async (req, res, next) => {
  try {
    await pool.query(
      'UPDATE users SET tos_accepted = TRUE, tos_accepted_at = NOW() WHERE id = $1',
      [req.user.id]
    );
    res.json({ success: true });
  } catch (err) { next(err); }
});

// DELETE /api/auth/account — user self-deletion
// Soft-delete: anonymises PII, cancels subscription, revokes tokens.
// Payment history and audit records are preserved for compliance.
router.delete('/account', authenticate, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const userId = req.user.id;

    // ── Step 1: Cancel active Razorpay subscription (non-fatal) ──
    // Must happen BEFORE the transaction so Razorpay API call
    // doesn't hold the DB transaction open during a network call.
    try {
      const subResult = await pool.query(
        `SELECT razorpay_subscription_id FROM subscriptions
         WHERE user_id = $1
           AND status IN ('active', 'trialing')
           AND razorpay_subscription_id IS NOT NULL
         ORDER BY created_at DESC LIMIT 1`,
        [userId]
      );
      if (subResult.rows[0]?.razorpay_subscription_id) {
        const Razorpay = require('razorpay');
        const razorpay = new Razorpay({
          key_id:     process.env.RAZORPAY_KEY_ID,
          key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
        await razorpay.subscriptions.cancel(
          subResult.rows[0].razorpay_subscription_id,
          false // cancel immediately
        );
        console.log(`[DeleteAccount] Cancelled Razorpay sub for user ${userId}`);
      }
    } catch (rzErr) {
      // Non-fatal — log but continue with deletion
      console.warn(`[DeleteAccount] Razorpay cancel failed (non-fatal): ${rzErr?.error?.description || rzErr.message}`);
    }

    // ── Step 1b: Fetch name/email before PII scrub for the goodbye email ──
    const userInfo = await pool.query(
      'SELECT email, full_name FROM users WHERE id = $1',
      [userId]
    );
    const userEmail    = userInfo.rows[0]?.email;
    const userFullName = userInfo.rows[0]?.full_name;

    // ── Step 2: Soft-delete in a single transaction ───────────────
    await client.query('BEGIN');

    // Cancel all subscriptions in DB
    await client.query(
      `UPDATE subscriptions
       SET status = 'cancelled', cancelled_at = NOW(), updated_at = NOW()
       WHERE user_id = $1 AND status NOT IN ('cancelled', 'expired')`,
      [userId]
    );

    // Deactivate all websites — stops scheduler from generating content
    await client.query(
      `UPDATE websites SET is_active = FALSE, updated_at = NOW() WHERE user_id = $1`,
      [userId]
    );

    // Anonymise PII + soft-delete in one update:
    // - email scrambled so it can never be used to log in
    // - full_name replaced
    // - sensitive tokens cleared
    // - token_invalidated_at kills all existing sessions immediately
    // - deleted_at marks account as deleted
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
      [`deleted_${userId}@deleted.invalid`, userId]
    );

    await client.query('COMMIT');

    console.log(`[DeleteAccount] ✅ Account soft-deleted: ${userId}`);

    // Send goodbye email after successful deletion (non-fatal)
    // Note: sent to original email before PII scrub — fetched above
    if (userEmail) {
      const { sendAccountDeletedEmail } = require('../services/emailService');
      sendAccountDeletedEmail({ to: userEmail, full_name: userFullName }).catch(e =>
        console.warn('[DeleteAccount] Goodbye email failed (non-fatal):', e.message)
      );
    }

    res.json({ success: true, message: 'Your account has been deleted.' });

  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// GET /api/auth/registration-status — public, no auth required
// Called by RegisterPage on load to immediately show closed screen
// if registration is disabled, without waiting for a submit attempt.
router.get('/registration-status', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT value FROM app_settings WHERE key = 'registration_enabled'`
    );
    const enabled = result.rows.length === 0 || result.rows[0].value !== 'false';
    res.json({ registration_enabled: enabled });
  } catch (err) {
    // Fail open — if DB error, allow registration
    res.json({ registration_enabled: true });
  }
});

module.exports = router;
