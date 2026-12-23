const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const pool = require('../../config/db');
const { sendVerificationEmail, sendWelcomeEmail, sendPasswordResetEmail } = require('../services/emailService');

const generateToken = (userId) =>
  jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

// ── Safe user shape — NEVER send internal security fields to the client ──
// token_invalidated_at, tos_accepted_at, password_hash, reset_token,
// verification_token are internal and must never appear in any API response.
function safeUser(user) {
  return {
    id:           user.id,
    email:        user.email,
    full_name:    user.full_name,
    role:         user.role,
    tos_accepted: user.tos_accepted === true, // normalise null → false consistently
  };
}

// POST /api/auth/register
const register = async (req, res, next) => {
  try {
    const { email, password, full_name } = req.body;

    // Check if registration is enabled (admin can disable for maintenance/closed beta)
    const regSetting = await pool.query(
      `SELECT value FROM app_settings WHERE key = 'registration_enabled'`
    );
    const registrationEnabled = regSetting.rows.length === 0 || regSetting.rows[0].value !== 'false';
    if (!registrationEnabled) {
      return res.status(403).json({
        error: 'New registrations are temporarily closed. If you already have an account, please log in.',
        code: 'REGISTRATION_DISABLED'
      });
    }

    // Check existing
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const password_hash = await bcrypt.hash(password, 12);
    const verification_token = uuidv4();

    // ── Wrap in transaction — if subscription insert fails,
    // user row is rolled back so the email is free to register again.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const result = await client.query(
        `INSERT INTO users (email, password_hash, full_name, verification_token)
         VALUES ($1, $2, $3, $4) RETURNING id, email, full_name, role`,
        [email.toLowerCase(), password_hash, full_name, verification_token]
      );

      const user = result.rows[0];

      // Create trial subscription with NULL trial_ends_at.
      // Trial clock starts only after email verification — so every user
      // gets a full 7 days regardless of how long verification takes.
      await client.query(
        `INSERT INTO subscriptions (user_id, plan, status, trial_ends_at, current_period_start, current_period_end)
         VALUES ($1, 'trial', 'pending_verification', NULL, NOW(), NULL)`,
        [user.id]
      );

      await client.query('COMMIT');

      // Send email verification — user MUST verify before logging in
      const verifyUrl = `${process.env.FRONTEND_URL}/verify-email?token=${verification_token}`;
      await sendVerificationEmail({ to: email, full_name, verifyUrl }).catch(console.error);

      // Don't return token — user must verify email first
      res.status(201).json({
        message: 'Account created! Please check your email to verify your account before logging in.',
        email: user.email,
        requiresVerification: true
      });
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // FIX: SELECT only needed columns — never SELECT * (avoids leaking
    // password_hash, reset_token, verification_token into memory)
    const result = await pool.query(
      `SELECT id, email, full_name, role, password_hash, email_verified, tos_accepted
       FROM users WHERE email = $1`,
      [email.toLowerCase()]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Block unverified accounts
    if (!user.email_verified) {
      return res.status(403).json({
        error: 'Please verify your email before logging in. Check your inbox for the verification link.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email
      });
    }

    // Fetch subscription so frontend shows correct plan immediately after login
    const subResult = await pool.query(
      `SELECT plan, status, trial_ends_at, current_period_end, website_limit, posts_per_week
       FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [user.id]
    );
    const token = generateToken(user.id);
    res.json({
      token,
      user: safeUser(user),
      subscription: subResult.rows[0] || null
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me
const me = async (req, res, next) => {
  try {
    const subResult = await pool.query(
      `SELECT plan, status, trial_ends_at, current_period_end, website_limit, posts_per_week,
              current_period_start, currency, pending_cancellation
       FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );
    const subscription = subResult.rows[0] || null;
    // FIX: use safeUser() — never send raw req.user which contains
    // token_invalidated_at, tos_accepted_at and other internal fields
    res.json({ user: safeUser(req.user), subscription });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-password
const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    const result = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);

    // SECURITY: Always return 200 regardless of whether email exists.
    // Returning 404 for unknown emails leaks which emails are registered (user enumeration).
    if (result.rows.length === 0) {
      return res.json({ message: 'If that email exists, a reset link has been sent.' });
    }

    const token = uuidv4();
    const expires = new Date(Date.now() + 3600000); // 1 hour

    await pool.query(
      'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE email = $3',
      [token, expires, email.toLowerCase()]
    );

    await sendPasswordResetEmail({ to: email, resetUrl: `${process.env.FRONTEND_URL}/reset-password?token=${token}` }).catch(console.error);

    res.json({ message: 'If that email exists, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    // FIX: validate token length before hitting DB (UUIDs are 36 chars)
    if (!token || token.length > 36) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const result = await pool.query(
      'SELECT id FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()',
      [token]
    );
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const hash = await bcrypt.hash(password, 12);
    await pool.query(
      `UPDATE users SET
         password_hash = $1,
         reset_token = NULL,
         reset_token_expires = NULL,
         token_invalidated_at = NOW()
       WHERE id = $2`,
      [hash, result.rows[0].id]
    );

    res.json({ message: 'Password reset successfully. Please log in again.' });
  } catch (err) {
    next(err);
  }
};

// PUT /api/auth/profile
const updateProfile = async (req, res, next) => {
  try {
    const { full_name } = req.body;
    if (!full_name?.trim()) return res.status(400).json({ error: 'Name is required' });
    const result = await pool.query(
      'UPDATE users SET full_name = $1 WHERE id = $2 RETURNING id, email, full_name, role, tos_accepted',
      [full_name.trim(), req.user.id]
    );
    res.json({ user: safeUser(result.rows[0]) });
  } catch (err) { next(err); }
};

// POST /api/auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;
    if (!current_password || !new_password) {
      return res.status(400).json({ error: 'Both current and new password are required' });
    }

    // FIX: enforce same password rules as register (min 8, letter + number)
    if (new_password.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters' });
    }
    if (!/[A-Za-z]/.test(new_password)) {
      return res.status(400).json({ error: 'New password must contain at least one letter' });
    }
    if (!/[0-9]/.test(new_password)) {
      return res.status(400).json({ error: 'New password must contain at least one number' });
    }

    const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    const valid = await bcrypt.compare(current_password, result.rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });

    const hash = await bcrypt.hash(new_password, 12);
    await pool.query(
      `UPDATE users SET password_hash = $1, token_invalidated_at = NOW() WHERE id = $2`,
      [hash, req.user.id]
    );
    res.json({ message: 'Password updated successfully. Please log in again.' });
  } catch (err) { next(err); }
};

// GET /api/auth/verify-email?token=xxx
const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.query;
    if (!token) return res.status(400).json({ error: 'Verification token required' });

    // FIX: validate token length before DB query (UUIDs are 36 chars)
    if (token.length > 36) {
      return res.status(400).json({ error: 'Invalid verification token' });
    }

    const result = await pool.query(
      `UPDATE users
       SET email_verified = TRUE, verification_token = NULL
       WHERE verification_token = $1
       RETURNING id, email, full_name, role, tos_accepted`,
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        error: 'Invalid or already used verification link. Please register again or contact support.',
        code: 'INVALID_TOKEN'
      });
    }

    const user = result.rows[0];

    // Activate the trial NOW — clock starts from email verification moment.
    const trialDays = parseInt(process.env.FREE_TRIAL_DAYS || 7);
    const trialEnd  = new Date();
    trialEnd.setDate(trialEnd.getDate() + trialDays);

    await pool.query(
      `UPDATE subscriptions
       SET status = 'active', trial_ends_at = $1, current_period_end = $1, updated_at = NOW()
       WHERE user_id = $2 AND plan = 'trial' AND status = 'pending_verification'`,
      [trialEnd, user.id]
    );

    await sendWelcomeEmail({ to: user.email, full_name: user.full_name, trialEnd }).catch(console.error);

    const authToken = generateToken(user.id);
    res.json({
      message: 'Email verified successfully! You can now log in.',
      token: authToken,
      user: safeUser(user)
    });
  } catch (err) { next(err); }
};

// ── Single module.exports — all functions exported once ──────────
module.exports = { register, login, me, forgotPassword, resetPassword, updateProfile, changePassword, verifyEmail };
