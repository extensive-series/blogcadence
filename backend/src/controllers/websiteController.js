const pool = require('../../config/db');
const dns  = require('dns').promises;
const { crawlWebsite } = require('../services/crawlerService');
const { getFirstRunDate, getFrequencyForPlan, getPostsPerRunForPlan } = require('../utils/frequency');

// ── URL validation helpers ─────────────────────────────────────
function isValidUrl(raw) {
  try {
    const u = new URL(raw);
    return ['http:', 'https:'].includes(u.protocol) && u.hostname.includes('.');
  } catch { return false; }
}

function normaliseUrl(raw) {
  let u = raw.trim();
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  try {
    const parsed = new URL(u);
    // Return clean origin + pathname (strip query/hash)
    return parsed.origin + (parsed.pathname !== '/' ? parsed.pathname : '');
  } catch { return u; }
}

async function isDomainReachable(url) {
  try {
    const hostname = new URL(url).hostname;
    await dns.lookup(hostname);
    return true;
  } catch { return false; }
}

function isValidUUID(str) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

// Get user's active subscription with plan limits
async function getUserPlan(userId) {
  const result = await pool.query(
    `SELECT s.*, p.website_limit as p_website_limit, p.posts_per_week as p_posts_per_week,
            p.allowed_frequencies as p_allowed_frequencies, p.name as plan_name
     FROM subscriptions s
     LEFT JOIN plans p ON s.plan_id = p.id
     WHERE s.user_id = $1 AND s.status = 'active'
       AND (s.current_period_end > NOW() OR s.trial_ends_at > NOW())
     ORDER BY s.created_at DESC LIMIT 1`,
    [userId]
  );

  if (!result.rows[0]) return null;
  const s = result.rows[0];

  return {
    plan: s.plan || 'trial',
    planName: s.plan_name || s.plan,
    websiteLimit: s.website_limit || s.p_website_limit || 1,
    postsPerWeek: s.posts_per_week || s.p_posts_per_week || 2,
    // Trial & Starter: weekly only. Growth: adds twice_week. Pro/Agency: all
    allowedFrequencies: s.allowed_frequencies || s.p_allowed_frequencies ||
      (s.plan === 'trial' ? ['weekly'] :
       s.plan === 'starter' ? ['weekly','biweekly','monthly'] :
       s.plan === 'growth'  ? ['weekly','twice_week','biweekly','monthly'] :
       ['daily','3x_week','twice_week','weekly','biweekly','monthly']),
  };
}

// GET /api/websites
const getWebsites = async (req, res, next) => {
  try {
    const [websiteRes, planInfo] = await Promise.all([
      pool.query(
        `SELECT w.*,
          (SELECT COUNT(*) FROM generated_content gc WHERE gc.website_id = w.id) as post_count
         FROM websites w WHERE w.user_id = $1 AND w.is_active = TRUE ORDER BY w.created_at DESC`,
        [req.user.id]
      ),
      getUserPlan(req.user.id)
    ]);

    res.json({
      websites: websiteRes.rows,
      plan_limits: planInfo ? {
        website_limit: planInfo.websiteLimit,
        current_count: websiteRes.rows.length,
        can_add_more: websiteRes.rows.length < planInfo.websiteLimit,
        allowed_frequencies: planInfo.allowedFrequencies,
        plan: planInfo.plan,
      } : null
    });
  } catch (err) { next(err); }
};

// POST /api/websites
const createWebsite = async (req, res, next) => {
  try {
    const { url: rawUrl, name, target_audience, business_location, brand_tone, delivery_email, industry, keyword_seeds } = req.body;

    // 0. Validate and normalise URL
    if (!rawUrl || !rawUrl.trim()) {
      return res.status(400).json({ error: 'Website URL is required.', code: 'URL_REQUIRED' });
    }

    const url = normaliseUrl(rawUrl);

    if (!isValidUrl(url)) {
      return res.status(400).json({
        error: 'Please enter a valid website URL (e.g. https://yoursite.com).',
        code: 'URL_INVALID'
      });
    }

    // Block obviously fake/test domains
    const hostname = new URL(url).hostname.toLowerCase();
    const blockedPatterns = ['localhost', '127.0.0.1', '0.0.0.0', 'example.com', 'test.com', 'fake.com'];
    if (blockedPatterns.some(p => hostname.includes(p))) {
      return res.status(400).json({
        error: 'Please enter your real website URL.',
        code: 'URL_BLOCKED'
      });
    }

    // DNS check — does the domain actually exist?
    const reachable = await isDomainReachable(url);
    if (!reachable) {
      return res.status(400).json({
        error: `Cannot reach "${hostname}". Please check the URL and make sure your website is live.`,
        code: 'URL_NOT_REACHABLE'
      });
    }

    // Check duplicate — same user can't add same URL twice
    const dupCheck = await pool.query(
      'SELECT id FROM websites WHERE user_id = $1 AND url = $2 AND is_active = TRUE',
      [req.user.id, url]
    );
    if (dupCheck.rows.length > 0) {
      return res.status(400).json({
        error: 'You have already added this website.',
        code: 'URL_DUPLICATE'
      });
    }

    // 1. Get plan limits
    const planInfo = await getUserPlan(req.user.id);
    if (!planInfo) {
      return res.status(403).json({ error: 'Active subscription required to add websites.', code: 'SUBSCRIPTION_REQUIRED' });
    }

    // 2. Enforce website count limit
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM websites WHERE user_id = $1 AND is_active = TRUE',
      [req.user.id]
    );
    const currentCount = parseInt(countResult.rows[0].count);

    if (currentCount >= planInfo.websiteLimit) {
      return res.status(403).json({
        error: `Your ${planInfo.planName} plan allows ${planInfo.websiteLimit} website(s). You currently have ${currentCount}. Upgrade to add more.`,
        code: 'WEBSITE_LIMIT_REACHED',
        current: currentCount,
        limit: planInfo.websiteLimit,
        upgrade_url: '/pricing'
      });
    }

    // 3. Derive frequency and posts from plan — user never picks frequency
    const freq       = getFrequencyForPlan(planInfo.plan);
    const postsPerRun = 1; // Always 1 post per run
    const nextRun    = getFirstRunDate(); // Always immediate on first add

    const result = await pool.query(
      `INSERT INTO websites (user_id, url, name, target_audience, business_location,
        brand_tone, delivery_email, post_frequency, posts_per_run, next_run_at, industry, keyword_seeds)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
      [req.user.id, url, name || url, target_audience, business_location,
       brand_tone || 'professional', delivery_email || req.user.email,
       freq, postsPerRun, nextRun, industry || 'General', keyword_seeds || null]
    );

    const website = result.rows[0];
    crawlWebsite(website.id, url).catch(console.error);

    res.status(201).json({
      website,
      message: 'Website added. Background analysis started.',
      plan_limits: {
        websites_used: currentCount + 1,
        website_limit: planInfo.websiteLimit,
        can_add_more: (currentCount + 1) < planInfo.websiteLimit,
      }
    });
  } catch (err) { next(err); }
};

// GET /api/websites/:id
const getWebsite = async (req, res, next) => {
  try {
    if (!isValidUUID(req.params.id)) return res.status(404).json({ error: 'Website not found' });
    const result = await pool.query(
      'SELECT id, url, name, industry, target_audience, business_location, brand_tone, delivery_email, keyword_seeds, post_frequency, next_run_at, last_run_at, last_analyzed_at, analysis_data, analysis_locked, crawl_status, crawl_error, is_active, created_at, updated_at FROM websites WHERE id = $1 AND user_id = $2 AND is_active = TRUE',
      [req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Website not found' });
    res.json({ website: result.rows[0] });
  } catch (err) { next(err); }
};

// PUT /api/websites/:id
const updateWebsite = async (req, res, next) => {
  try {
    if (!isValidUUID(req.params.id)) return res.status(404).json({ error: 'Website not found' });

    const current = await pool.query(
      'SELECT * FROM websites WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]
    );
    if (!current.rows[0]) return res.status(404).json({ error: 'Website not found' });

    const { name, target_audience, business_location, brand_tone, delivery_email, industry, keyword_seeds,
            analysis_description, analysis_services, analysis_keywords, analysis_locked } = req.body;

    // Frequency is plan-driven — re-derive on update in case plan changed
    const planInfoForUpdate = await getUserPlan(req.user.id);
    const freq        = planInfoForUpdate ? getFrequencyForPlan(planInfoForUpdate.plan) : current.rows[0].post_frequency;
    const postsPerRun = 1; // Always 1 post per run

    // Merge user-edited analysis fields into existing analysis_data
    let updatedAnalysis = current.rows[0].analysis_data || {};
    let lockAnalysis = current.rows[0].analysis_locked || false;

    if (analysis_description !== undefined || analysis_services !== undefined || analysis_keywords !== undefined) {
      updatedAnalysis = {
        ...updatedAnalysis,
        ...(analysis_description !== undefined && { description: analysis_description }),
        ...(analysis_services !== undefined && {
          services: Array.isArray(analysis_services)
            ? analysis_services
            : analysis_services.split(',').map(s => s.trim()).filter(Boolean)
        }),
        ...(analysis_keywords !== undefined && {
          keywords: Array.isArray(analysis_keywords)
            ? analysis_keywords
            : analysis_keywords.split(',').map(k => k.trim()).filter(Boolean)
        }),
        manually_edited: true,
        manually_edited_at: new Date().toISOString(),
      };
      lockAnalysis = true; // auto-lock when user manually edits
    }
    if (analysis_locked !== undefined) lockAnalysis = Boolean(analysis_locked);

    const result = await pool.query(
      `UPDATE websites SET name=$1, target_audience=$2, business_location=$3,
        brand_tone=$4, delivery_email=$5, post_frequency=$6, posts_per_run=$7, industry=$8,
        keyword_seeds=$9, analysis_data=$10, analysis_locked=$11, updated_at=NOW()
       WHERE id=$12 AND user_id=$13 RETURNING *`,
      [name, target_audience, business_location, brand_tone, delivery_email,
       freq, postsPerRun, industry || current.rows[0].industry || 'General',
       keyword_seeds !== undefined ? keyword_seeds : current.rows[0].keyword_seeds,
       JSON.stringify(updatedAnalysis), lockAnalysis,
       req.params.id, req.user.id]
    );
    res.json({ website: result.rows[0] });
  } catch (err) { next(err); }
};

// DELETE /api/websites/:id
const deleteWebsite = async (req, res, next) => {
  try {
    if (!isValidUUID(req.params.id)) return res.status(404).json({ error: 'Website not found' });
    const result = await pool.query(
      'UPDATE websites SET is_active = FALSE WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Website not found' });
    res.json({ message: 'Website removed' });
  } catch (err) { next(err); }
};

// POST /api/websites/:id/analyze
const reanalyzeWebsite = async (req, res, next) => {
  try {
    if (!isValidUUID(req.params.id)) return res.status(404).json({ error: 'Website not found' });
    const result = await pool.query(
      'SELECT * FROM websites WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Website not found' });
    crawlWebsite(result.rows[0].id, result.rows[0].url).catch(console.error);
    res.json({ message: 'Re-analysis started' });
  } catch (err) { next(err); }
};

module.exports = { getWebsites, createWebsite, getWebsite, updateWebsite, deleteWebsite, reanalyzeWebsite };
