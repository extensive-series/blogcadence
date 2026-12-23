const express = require('express');

// Subscriptions
const subRouter = express.Router();
const { authenticate } = require('../middleware/auth');
const pool = require('../../config/db');

subRouter.use(authenticate);
subRouter.get('/current', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT * FROM subscriptions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [req.user.id]
    );
    res.json({ subscription: result.rows[0] || null });
  } catch (err) { next(err); }
});

module.exports = subRouter;
