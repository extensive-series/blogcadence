/**
 * BlogCadence — Ranking Tracker Service
 * Lightweight post ranking check using Google Custom Search API.
 * Free tier: 100 queries/day — enough for ~700 active websites.
 */

const https = require('https');
const pool  = require('../../config/db');

// ── Google Custom Search fetch ─────────────────────────────────
// Requires GOOGLE_CSE_ID and GOOGLE_CSE_KEY in .env
// Free: 100 queries/day at console.developers.google.com
function googleSearch(query) {
  return new Promise((resolve) => {
    const key = process.env.GOOGLE_CSE_KEY;
    const cx  = process.env.GOOGLE_CSE_ID;

    if (!key || !cx) {
      resolve(null); // graceful skip if not configured
      return;
    }

    const encoded = encodeURIComponent(query);
    const url = `https://www.googleapis.com/customsearch/v1?q=${encoded}&cx=${cx}&key=${key}&num=10`;

    const req = https.get(url, { timeout: 6000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          // Detect quota exhaustion (403) or other API errors
          // Return special sentinel { quotaExceeded: true } so the
          // caller can abort the run rather than silently marking
          // posts as not ranking when the real reason is quota limit
          if (parsed.error) {
            const code = parsed.error.code;
            const msg  = parsed.error.message || '';
            if (code === 429 || code === 403 || msg.toLowerCase().includes('quota')) {
              console.warn('[RankingService] Google CSE quota exceeded or API error:', msg);
              resolve({ quotaExceeded: true });
              return;
            }
            // Other API error — treat as no results but log it
            console.warn('[RankingService] Google CSE API error:', code, msg);
            resolve([]);
            return;
          }
          // items present = results found; items missing = genuinely no results
          resolve(parsed.items || []);
        } catch {
          resolve([]);
        }
      });
    });

    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

// ── Check if a single post is ranking ─────────────────────────
async function checkPostRanking(post) {
  if (!post.primary_keyword || !post.website_url) return null;

  try {
    // Search for the keyword broadly, then check if user's domain appears in results.
    // This tells you if Google has INDEXED the page for that keyword.
    // We avoid site: prefix as PSE is deprecating whole-web search with site: operator.
    const domain = new URL(post.website_url).hostname;
    const query  = post.primary_keyword;
    const results = await googleSearch(query);

    if (results === null) {
      // Network error — skip this post, don't mark as not ranking
      return null;
    }
    if (results && results.quotaExceeded) {
      // Quota exceeded — propagate up so the run aborts cleanly
      throw new Error('QUOTA_EXCEEDED');
    }

    if (!results || results.length === 0) {
      return { is_ranking: false, rank_position: null, method: 'cse' };
    }

    // Find if user's domain appears in results — confirms Google has indexed
    // the page for this keyword. rank_position = position in results (1-10).
    const slug = post.slug || '';
    let position = null;

    results.forEach((item, index) => {
      if (item.link && item.link.includes(domain)) {
        if (position === null) position = index + 1;
      }
    });

    return {
      is_ranking: position !== null,  // true only if domain found in results
      rank_position: position,
      method: 'cse'
    };
  } catch (err) {
    console.warn(`[RankingService] Check failed for post ${post.id}:`, err.message);
    return null;
  }
}

// ── Check all posts due for ranking check ─────────────────────
// Called weekly by scheduler. Checks posts that are:
//   - status = 'delivered'
//   - delivered more than 7 days ago (give Google time to index)
//   - not checked in the last 7 days
async function checkAllPendingRankings() {
  const key = process.env.GOOGLE_CSE_KEY;
  const cx  = process.env.GOOGLE_CSE_ID;

  if (!key || !cx) {
    console.log('[RankingService] Skipping — GOOGLE_CSE_KEY/GOOGLE_CSE_ID not set in .env');
    console.log('[RankingService] Add free Google CSE credentials to enable ranking tracking');
    return;
  }

  try {
    // Only check Pro + Agency users — ranking tracker is not included in trial/starter/growth
    // FIX 1: Include 'trialing' status — trial users on pro/agency deserve ranking checks
    // FIX 2: Use DISTINCT ON + subquery to get each user's current subscription cleanly,
    //        rather than a correlated subquery that can mismatch when plans change
    const result = await pool.query(`
      SELECT gc.id, gc.primary_keyword, gc.slug, gc.title,
             w.url as website_url, w.name as website_name
      FROM generated_content gc
      JOIN websites w ON gc.website_id = w.id
      JOIN (
        SELECT DISTINCT ON (user_id) id, user_id, plan, status
        FROM subscriptions
        ORDER BY user_id, created_at DESC
      ) s ON s.user_id = gc.user_id
      WHERE gc.status = 'delivered'
        AND gc.delivered_at < NOW() - INTERVAL '7 days'
        AND (gc.rank_checked_at IS NULL OR gc.rank_checked_at < NOW() - INTERVAL '7 days')
        AND gc.primary_keyword IS NOT NULL
        AND s.plan IN ('pro', 'agency')
        AND s.status IN ('active', 'trialing', 'past_due')
      ORDER BY gc.delivered_at ASC
      LIMIT 80
    `);

    if (result.rows.length === 0) {
      console.log('[RankingService] No posts due for ranking check.');
      return;
    }

    console.log(`[RankingService] Checking ${result.rows.length} posts...`);
    let ranked = 0;

    for (const post of result.rows) {
      const check = await checkPostRanking(post);

      if (check) {
        await pool.query(
          `UPDATE generated_content
           SET is_ranking = $1, rank_position = $2, rank_checked_at = NOW()
           WHERE id = $3`,
          [check.is_ranking, check.rank_position, post.id]
        );
        if (check.is_ranking) ranked++;
      }

      // Small delay to respect API rate limits (100 queries/day free tier)
      await new Promise(r => setTimeout(r, 1000));
    }

    console.log(`[RankingService] Done — ${ranked}/${result.rows.length} posts indexed`);
  } catch (err) {
    if (err.message === 'QUOTA_EXCEEDED') {
      console.warn('[RankingService] Daily quota exceeded — run aborted. Remaining posts will be checked next week.');
      console.warn('[RankingService] Tip: Google CSE free tier = 100 queries/day. Consider upgrading if you have many posts.');
    } else {
      console.error('[RankingService] Error:', err.message);
    }
  }
}

module.exports = { checkAllPendingRankings, checkPostRanking };
