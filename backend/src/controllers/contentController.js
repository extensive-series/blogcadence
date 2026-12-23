const pool = require('../../config/db');
const { generateWeeklyContent } = require('../services/contentService');

// GET /api/content
const getContent = async (req, res, next) => {
  try {
    const safeLimit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 100);
    const safePage  = Math.max(parseInt(req.query.page) || 1, 1);
    const { website_id, days } = req.query;
    const offset = (safePage - 1) * safeLimit;

    let query = `
      SELECT gc.*, w.url as website_url, w.name as website_name
      FROM generated_content gc
      JOIN websites w ON gc.website_id = w.id
      WHERE gc.user_id = $1
    `;
    const params = [req.user.id];

    if (website_id) {
      query += ` AND gc.website_id = $${params.length + 1}`;
      params.push(website_id);
    }
    if (days && parseInt(days) > 0) {
      query += ` AND gc.created_at >= NOW() - INTERVAL '${parseInt(days)} days'`;
    }

    // Count query mirrors filters
    let countQuery = `SELECT COUNT(*) FROM generated_content gc WHERE gc.user_id = $1`;
    const countParams = [req.user.id];
    if (website_id) {
      countQuery += ` AND gc.website_id = $${countParams.length + 1}`;
      countParams.push(website_id);
    }
    if (days && parseInt(days) > 0) {
      countQuery += ` AND gc.created_at >= NOW() - INTERVAL '${parseInt(days)} days'`;
    }

    query += ` ORDER BY gc.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(safeLimit, offset);

    const [result, countResult] = await Promise.all([
      pool.query(query, params),
      pool.query(countQuery, countParams),
    ]);

    const total = parseInt(countResult.rows[0].count);
    res.json({
      content:    result.rows,
      total,
      page:       safePage,
      totalPages: Math.ceil(total / safeLimit),
    });
  } catch (err) { next(err); }
};

// GET /api/content/:id
const getContentById = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT * FROM generated_content WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Content not found' });
    res.json({ content: result.rows[0] });
  } catch (err) { next(err); }
};

// POST /api/content/generate
// USER manual trigger — 2 per week per website, paid plans only
// Week = Monday 00:00 UTC to Sunday 23:59 UTC
const triggerGeneration = async (req, res, next) => {
  try {
    const { website_id } = req.body;

    // 1. Verify website belongs to user
    const websiteResult = await pool.query(
      'SELECT * FROM websites WHERE id = $1 AND user_id = $2 AND is_active = TRUE',
      [website_id, req.user.id]
    );
    if (!websiteResult.rows[0]) {
      return res.status(404).json({ error: 'Website not found' });
    }
    const website = websiteResult.rows[0];

    // 2. Check active subscription — paid plans only (not trial)
    const subResult = await pool.query(
      `SELECT s.*, p.website_limit, p.posts_per_week, p.name as plan_name
       FROM subscriptions s
       LEFT JOIN plans p ON s.plan_id = p.id
       WHERE s.user_id = $1 AND s.status = 'active'
         AND (s.current_period_end > NOW() OR s.trial_ends_at > NOW())
       ORDER BY s.created_at DESC LIMIT 1`,
      [req.user.id]
    );
    if (!subResult.rows[0]) {
      return res.status(403).json({
        error: 'An active subscription is required to generate content.',
        code: 'SUBSCRIPTION_REQUIRED'
      });
    }

    const sub = subResult.rows[0];

    // Block trial users
    if (sub.plan === 'trial') {
      return res.status(403).json({
        error: 'Manual content generation is available on paid plans only. Upgrade to Starter, Growth, Pro, or Agency.',
        code: 'TRIAL_NOT_ALLOWED'
      });
    }

    // 3. Check if already generating — prevent double run
    const inProgress = await pool.query(
      `SELECT id FROM generated_content
       WHERE website_id = $1
         AND status = 'generating'
         AND created_at > NOW() - INTERVAL '30 minutes'
       LIMIT 1`,
      [website_id]
    );
    if (inProgress.rows.length > 0) {
      return res.status(429).json({
        error: 'Content generation is already in progress for this website. Please wait.',
        code: 'GENERATION_IN_PROGRESS'
      });
    }

    // 4. Weekly limit check — 2 manual triggers per week per website
    // Week starts Monday 00:00 UTC
    const now = new Date();
    const dayOfWeek = now.getUTCDay(); // 0=Sun, 1=Mon...
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const weekStart = new Date(now);
    weekStart.setUTCDate(now.getUTCDate() - daysSinceMonday);
    weekStart.setUTCHours(0, 0, 0, 0);

    // Count ALL manual attempts this week including failed ones.
    // Each attempt costs real AI API money regardless of outcome.
    // This prevents retry abuse from circumventing the weekly limit.
    const weeklyCount = await pool.query(
      `SELECT COUNT(*) FROM generated_content
       WHERE website_id = $1
         AND user_id = $2
         AND created_at >= $3
         AND status IN ('generating', 'generated', 'delivered', 'failed')
         AND is_manual_trigger = TRUE`,
      [website_id, req.user.id, weekStart]
    );

    const usedThisWeek = parseInt(weeklyCount.rows[0].count) || 0;
    const WEEKLY_LIMIT = 2;

    if (usedThisWeek >= WEEKLY_LIMIT) {
      // Calculate next Monday
      const nextMonday = new Date(weekStart);
      nextMonday.setUTCDate(weekStart.getUTCDate() + 7);
      const resetDate = nextMonday.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
      return res.status(429).json({
        error: `You have reached your weekly content generation limit. You can generate only two contents per week. Please try again next week.`,
        code: 'WEEKLY_LIMIT_REACHED',
        used: usedThisWeek,
        limit: WEEKLY_LIMIT,
        resets_on: resetDate
      });
    }

    // 5. Trigger async — don't await (could take minutes)
    generateWeeklyContent(website, { isManualTrigger: true }).catch(err => {
      console.error(`[Content] Manual trigger failed for ${website.url}:`, err.message);
    });

    res.json({
      message: 'Content generation started! Your post will be delivered to your email shortly.',
      website: website.name,
      used_this_week: usedThisWeek + 1,
      remaining_this_week: WEEKLY_LIMIT - usedThisWeek - 1,
      limit: WEEKLY_LIMIT
    });
  } catch (err) { next(err); }
};

// GET /api/content/generate-status/:websiteId
// Returns weekly usage count for a specific website
const getGenerateStatus = async (req, res, next) => {
  try {
    const { websiteId } = req.params;
    const now = new Date();
    const dayOfWeek = now.getUTCDay();
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const weekStart = new Date(now);
    weekStart.setUTCDate(now.getUTCDate() - daysSinceMonday);
    weekStart.setUTCHours(0, 0, 0, 0);

    const [countRes, subRes] = await Promise.all([
      pool.query(
        `SELECT COUNT(*) FROM generated_content
         WHERE website_id = $1 AND user_id = $2
           AND created_at >= $3
           AND status IN ('generating','generated','delivered')
           AND is_manual_trigger = TRUE`,
        [websiteId, req.user.id, weekStart]
      ),
      pool.query(
        `SELECT plan FROM subscriptions WHERE user_id = $1
         AND status = 'active'
         ORDER BY created_at DESC LIMIT 1`,
        [req.user.id]
      )
    ]);

    const used  = parseInt(countRes.rows[0].count) || 0;
    const plan  = subRes.rows[0]?.plan || 'trial';
    const limit = 2;

    res.json({
      used,
      limit,
      remaining: Math.max(0, limit - used),
      can_generate: plan !== 'trial' && used < limit,
      is_trial: plan === 'trial'
    });
  } catch (err) { next(err); }
};


// GET /content/ranking-count
const getRankingCount = async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT COUNT(*) FROM generated_content
       WHERE user_id = $1 AND is_ranking = TRUE`,
      [req.user.id]
    );
    res.json({ count: parseInt(result.rows[0].count) || 0 });
  } catch (err) { next(err); }
};

// DELETE /api/content/:id
const deleteContent = async (req, res, next) => {
  try {
    const result = await pool.query(
      'DELETE FROM generated_content WHERE id = $1 AND user_id = $2 RETURNING id, status',
      [req.params.id, req.user.id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Content not found or already deleted.' });
    }
    res.json({ success: true, deleted_id: result.rows[0].id });
  } catch (err) { next(err); }
};

module.exports = { getContent, getContentById, triggerGeneration, getGenerateStatus, getRankingCount, deleteContent };
