const jwt = require('jsonwebtoken');
const pool = require('../../config/db');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];

    // Reject suspiciously long tokens before even parsing
    if (token.length > 2048) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'] // explicitly lock algorithm to prevent alg:none attacks
    });

    if (!decoded.userId) {
      return res.status(401).json({ error: 'Invalid token payload' });
    }

    // FIX: select only what auth needs — do NOT select token_invalidated_at into
    // a field that leaks to the client. We need it here for revocation check,
    // but it is stripped by safeUser() in authController before any response.
    const result = await pool.query(
      `SELECT id, email, full_name, role, tos_accepted, tos_accepted_at, token_invalidated_at, deleted_at
       FROM users WHERE id = $1`,
      [decoded.userId]
    );
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    const user = result.rows[0];

    // Reject deleted accounts — deleted_at is set during account deletion
    if (user.deleted_at) {
      return res.status(401).json({ error: 'Account has been deleted.', code: 'ACCOUNT_DELETED' });
    }

    // Reject tokens issued before the user's password was reset or changed.
    // token_invalidated_at is set on resetPassword and changePassword.
    if (user.token_invalidated_at) {
      const tokenIssuedAt = decoded.iat * 1000; // JWT iat is in seconds
      const invalidatedAt = new Date(user.token_invalidated_at).getTime();
      if (tokenIssuedAt < invalidatedAt) {
        return res.status(401).json({ error: 'Session expired. Please log in again.', code: 'TOKEN_REVOKED' });
      }
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

const requireActiveSubscription = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT * FROM subscriptions
       WHERE user_id = $1 AND status = 'active'
       AND (current_period_end > NOW() OR trial_ends_at > NOW())
       ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(403).json({
        error: 'Active subscription required',
        code: 'SUBSCRIPTION_REQUIRED'
      });
    }
    req.subscription = result.rows[0];
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { authenticate, requireAdmin, requireActiveSubscription };
