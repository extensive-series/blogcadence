const express  = require('express');
const router   = express.Router();
const pool     = require('../../config/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

// GET /api/notifications — unread notifications for current user
router.get('/', async (req, res, next) => {
  try {
    const segment = await getUserSegment(req.user.id);
    const r = await pool.query(`
      SELECT n.*,
        EXISTS(
          SELECT 1 FROM notification_reads nr
          WHERE nr.notification_id = n.id AND nr.user_id = $1
        ) as is_read
      FROM notifications n
      WHERE n.target_segment = 'all'
         OR n.target_segment = $2
      ORDER BY n.created_at DESC
      LIMIT 50
    `, [req.user.id, segment]);

    const unread = r.rows.filter(n => !n.is_read).length;
    res.json({ notifications: r.rows, unread_count: unread });
  } catch(e) { next(e); }
});

// POST /api/notifications/:id/read — mark one as read
router.post('/:id/read', async (req, res, next) => {
  try {
    await pool.query(
      `INSERT INTO notification_reads (notification_id, user_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  } catch(e) { next(e); }
});

// POST /api/notifications/read-all — mark all as read
router.post('/read-all', async (req, res, next) => {
  try {
    const segment = await getUserSegment(req.user.id);
    const notifs = await pool.query(`
      SELECT id FROM notifications
      WHERE target_segment = 'all' OR target_segment = $1
    `, [segment]);

    if (notifs.rows.length > 0) {
      await pool.query(`
        INSERT INTO notification_reads (notification_id, user_id)
        SELECT unnest($1::uuid[]), $2
        ON CONFLICT DO NOTHING
      `, [notifs.rows.map(r => r.id), req.user.id]);
    }
    res.json({ success: true });
  } catch(e) { next(e); }
});

// Helper: get plan segment for current user
async function getUserSegment(userId) {
  const r = await pool.query(
    `SELECT plan FROM subscriptions WHERE user_id = $1
     AND status IN ('active','trialing')
     ORDER BY created_at DESC LIMIT 1`,
    [userId]
  );
  return r.rows[0]?.plan || 'trial';
}

module.exports = router;
