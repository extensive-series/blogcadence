const express   = require('express');
const rateLimit = require('express-rate-limit');
const pool      = require('../../config/db');
const router    = express.Router();

// ── Rate limits specific to public endpoints ──────────────────
// Much stricter than the general 200/15min API limit since these
// are unauthenticated and could be hammered by bots/scrapers.

const publicLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60,                   // 60 requests per IP per 15min (4/min average)
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests.' }
});

const samplePostLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,                   // 20 requests per IP per hour
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests.' }
});

// ── In-memory cache for sample-post ──────────────────────────
// Prevents DB hit on every landing page load.
// Rotates every 10 minutes — visitors still see variety.
let samplePostCache = { data: null, expires: 0 };
const CACHE_TTL_MS  = 10 * 60 * 1000; // 10 minutes

// ── GET /api/public/announcement ─────────────────────────────
router.get('/announcement', publicLimit, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT key, value FROM app_settings
       WHERE key IN ('announcement_enabled','announcement_text')`
    );
    const rows    = result.rows;
    const enabled = rows.find(r => r.key === 'announcement_enabled')?.value === 'true';
    const text    = rows.find(r => r.key === 'announcement_text')?.value || '';
    res.json({ enabled, text });
  } catch {
    res.json({ enabled: false, text: '' });
  }
});

// ── GET /api/public/registration-status ──────────────────────
router.get('/registration-status', publicLimit, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT value FROM app_settings WHERE key = 'registration_enabled'`
    );
    const enabled = result.rows.length === 0 || result.rows[0].value !== 'false';
    res.json({ registration_enabled: enabled });
  } catch {
    res.json({ registration_enabled: true }); // fail open
  }
});

// ── GET /api/public/sample-posts ─────────────────────────────
// Returns 3 BlogCadence-own posts for the landing page sample section.
// Links to the WordPress blog post at blogcadence.com/blog/{slug}
//
// SECURITY:
// - Only BlogCadence's own website posts (never customer content)
// - Content truncated to 200 chars preview
// - No user_id, no customer website URL in response
// - Cached 10 minutes — DB not hit on every page load
// - Strict rate limit 20/hr per IP
router.get('/sample-posts', samplePostLimit, async (req, res) => {
  try {
    // Serve from cache if still fresh
    if (samplePostCache.data && Date.now() < samplePostCache.expires) {
      return res.json({ posts: samplePostCache.data });
    }

    // Only show posts from BlogCadence's own website
    const result = await pool.query(
      `SELECT
         gc.title,
         gc.meta_description,
         gc.primary_keyword,
         gc.secondary_keywords,
         gc.content,
         gc.word_count,
         gc.delivered_at,
         gc.slug
       FROM generated_content gc
       JOIN websites w ON gc.website_id = w.id
       WHERE gc.status    = 'delivered'
         AND gc.title     IS NOT NULL
         AND gc.content   IS NOT NULL
         AND gc.word_count > 600
         AND w.is_active  = TRUE
         AND w.url ILIKE '%blogcadence.com%'
       ORDER BY gc.delivered_at DESC
       LIMIT 30`
    );

    if (result.rows.length === 0) {
      return res.json({ posts: [] });
    }

    // Pick 3 random posts from the 30 most recent so it rotates
    const shuffled = result.rows
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const posts = shuffled.map(raw => ({
      title:            raw.title,
      meta_description: raw.meta_description,
      primary_keyword:  raw.primary_keyword,
      secondary_keywords: (raw.secondary_keywords || []).slice(0, 3),
      // Short preview — enough to show quality, not full content
      content_preview:  (raw.content || '')
        .replace(/#{1,6}\s/g, '')
        .replace(/\*\*/g, '')
        .replace(/\n+/g, ' ')
        .trim()
        .slice(0, 200),
      word_count:       raw.word_count,
      delivered_at:     raw.delivered_at,
      // WordPress blog URL — slug links to the published post
      blog_url:         raw.slug
        ? `https://blogcadence.com/blog/${raw.slug}/`
        : 'https://blogcadence.com/blog/',
    }));

    // Cache result for 10 minutes
    samplePostCache = { data: posts, expires: Date.now() + CACHE_TTL_MS };

    res.json({ posts });
  } catch (err) {
    console.error('[Public] sample-posts error:', err.message);
    res.json({ posts: [] });
  }
});

module.exports = router;
