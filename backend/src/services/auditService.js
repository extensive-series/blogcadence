/**
 * BlogCadence — Website Audit Service
 * Generates a comprehensive site audit using:
 *   1. Existing crawl data (analysis_data on website row)
 *   2. Generated content history (keyword coverage, topics used)
 *   3. Google PageSpeed Insights API (Core Web Vitals — free API key)
 *   4. AI analysis for E-E-A-T signals and content gap detection
 *
 * No paid SEO APIs required. Updates every time content is generated.
 * Available for Growth, Pro, Agency plans only.
 */

const pool   = require('../../config/db');
const { callAI } = require('./aiProvider');
const https  = require('https');

// Read lazily at call time — prevents PM2 env caching issues
const getPageSpeedKey = () => process.env.PAGESPEED_API_KEY || '';

// ── Google PageSpeed Insights ─────────────────────────────────
function fetchPageSpeed(url) {
  return new Promise((resolve) => {
    const PAGESPEED_API_KEY = getPageSpeedKey();
    if (!PAGESPEED_API_KEY) {
      console.warn('[AuditService] PAGESPEED_API_KEY not found in env — skipping');
      return resolve(null);
    }

    console.log('[AuditService] PageSpeed key found (' + PAGESPEED_API_KEY.slice(0,8) + '...) — fetching ' + url);
    const encoded = encodeURIComponent(url);
    const apiUrl  = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=' + encoded + '&strategy=mobile&key=' + PAGESPEED_API_KEY + '&category=performance&category=seo&category=accessibility&category=best-practices';

    const req = https.get(apiUrl, { timeout: 30000 }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        console.log('[AuditService] PageSpeed HTTP ' + res.statusCode);
        try {
          const parsed = JSON.parse(data);

          // If API returned an error (403, 400, etc.) — resolve null so
          // has_data is correctly false instead of showing all-zero scores
          if (parsed.error) {
            console.warn('[AuditService] PageSpeed API error:', parsed.error.code, parsed.error.message);
            return resolve(null);
          }

          // If lighthouseResult is missing — API call failed silently
          if (!parsed.lighthouseResult) {
            console.warn('[AuditService] PageSpeed returned no lighthouseResult — HTTP', res.statusCode);
            return resolve(null);
          }

          const cats   = parsed.lighthouseResult?.categories || {};
          const audits = parsed.lighthouseResult?.audits     || {};
          resolve({
            performance:     Math.round((cats.performance?.score    || 0) * 100),
            seo:             Math.round((cats.seo?.score            || 0) * 100),
            accessibility:   Math.round((cats.accessibility?.score  || 0) * 100),
            best_practices:  Math.round((cats['best-practices']?.score || 0) * 100),
            fcp:  audits['first-contentful-paint']?.displayValue   || null,
            lcp:  audits['largest-contentful-paint']?.displayValue || null,
            cls:  audits['cumulative-layout-shift']?.displayValue  || null,
            tbt:  audits['total-blocking-time']?.displayValue      || null,
            speed_index: audits['speed-index']?.displayValue       || null,
            // Top failing audits for issue list
            failing_audits: Object.values(audits)
              .filter(a => a.score !== null && a.score < 0.9 && a.details?.type !== 'debugdata')
              .sort((a, b) => (a.score || 0) - (b.score || 0))
              .slice(0, 8)
              .map(a => ({ id: a.id, title: a.title, score: Math.round((a.score || 0) * 100), description: a.description }))
          });
        } catch (e) {
          resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => { req.destroy(); resolve(null); });
  });
}

// ── Detect technical issues from crawl data ───────────────────
function detectTechnicalIssues(analysis, pageSpeed) {
  const issues = [];

  // From crawl data
  if (!analysis.title) {
    issues.push({ severity: 'critical', issue: 'Missing page title', impact: 'Google uses the title tag as a primary ranking signal. Without it, your page gets a generic title in search results.' });
  } else if (analysis.title.length > 60) {
    issues.push({ severity: 'warning', issue: `Title too long (${analysis.title.length} chars)`, impact: 'Titles over 60 characters get truncated in search results, reducing click-through rates.' });
  } else if (analysis.title.length < 30) {
    issues.push({ severity: 'warning', issue: `Title too short (${analysis.title.length} chars)`, impact: 'Short titles miss keyword opportunities. Aim for 50–60 characters.' });
  }

  if (!analysis.meta_description) {
    issues.push({ severity: 'critical', issue: 'Missing meta description', impact: 'Without a meta description, Google auto-generates one — often showing irrelevant text in search results.' });
  } else if (analysis.meta_description.length > 160) {
    issues.push({ severity: 'warning', issue: `Meta description too long (${analysis.meta_description.length} chars)`, impact: 'Gets truncated in search results. Keep under 160 characters.' });
  }

  if (!analysis.h1s || analysis.h1s.length === 0) {
    issues.push({ severity: 'critical', issue: 'No H1 heading found', impact: 'H1 is the most important on-page SEO element. Every page should have exactly one H1 that includes your primary keyword.' });
  } else if (analysis.h1s.length > 1) {
    issues.push({ severity: 'warning', issue: `Multiple H1 tags (${analysis.h1s.length} found)`, impact: 'Multiple H1s dilute keyword focus. Use one H1 per page.' });
  }

  if (!analysis.h2s || analysis.h2s.length === 0) {
    issues.push({ severity: 'warning', issue: 'No H2 headings found', impact: 'H2s help Google understand your page structure. Add subheadings to improve content scanability and keyword coverage.' });
  }

  if (!analysis.existing_keywords || analysis.existing_keywords.length === 0) {
    issues.push({ severity: 'info', issue: 'No meta keywords tag', impact: 'Not a ranking factor, but indicates the site may lack keyword strategy. BlogCadence is addressing this with targeted content.' });
  }

  if (!analysis.body_excerpt || analysis.body_excerpt.length < 300) {
    issues.push({ severity: 'critical', issue: 'Thin homepage content', impact: 'Google rewards pages with substantial, helpful content. Less than 300 words on the homepage is a red flag.' });
  }

  if (!analysis.nav_items || analysis.nav_items.length < 3) {
    issues.push({ severity: 'warning', issue: 'Limited site navigation detected', impact: 'A clear navigation structure helps Google crawl all your pages and understand site architecture.' });
  }

  if (analysis.error) {
    issues.push({ severity: 'critical', issue: `Crawl error: ${analysis.error}`, impact: 'BlogCadence could not fully analyse this site. This may indicate accessibility issues for search engine crawlers.' });
  }

  // From PageSpeed
  if (pageSpeed) {
    if (pageSpeed.performance < 50) {
      issues.push({ severity: 'critical', issue: `Poor mobile performance score (${pageSpeed.performance}/100)`, impact: 'Google uses mobile-first indexing. A score below 50 significantly hurts rankings. Core Web Vitals are a confirmed ranking factor.' });
    } else if (pageSpeed.performance < 75) {
      issues.push({ severity: 'warning', issue: `Mobile performance needs improvement (${pageSpeed.performance}/100)`, impact: 'Aim for 75+ on mobile. Slow sites rank lower and have higher bounce rates.' });
    }

    if (pageSpeed.seo < 80) {
      issues.push({ severity: 'critical', issue: `Low SEO score from Google Lighthouse (${pageSpeed.seo}/100)`, impact: 'This indicates technical SEO problems — missing tags, crawlability issues, or structured data problems.' });
    }

    if (pageSpeed.accessibility < 70) {
      issues.push({ severity: 'warning', issue: `Accessibility issues detected (score: ${pageSpeed.accessibility}/100)`, impact: 'Poor accessibility can be penalised by Google. Fix alt text, colour contrast, and ARIA labels.' });
    }

    // Add failing PageSpeed audits as individual issues
    for (const audit of (pageSpeed.failing_audits || []).slice(0, 4)) {
      issues.push({
        severity: audit.score < 50 ? 'critical' : 'warning',
        issue: audit.title,
        impact: audit.description?.split('. ')[0] || 'Impacts page performance and search rankings.'
      });
    }
  }

  // Deduplicate and return top 10
  return issues.slice(0, 10);
}

// ── Build keyword opportunities from content history ──────────
async function buildKeywordOpportunities(websiteId, analysis) {
  // Fetch all keywords already targeted by generated content
  const usedKeywords = await pool.query(
    `SELECT primary_keyword, secondary_keywords, title
     FROM generated_content
     WHERE website_id = $1 AND status IN ('delivered','generated')
     ORDER BY created_at DESC`,
    [websiteId]
  );

  const usedKws = new Set();
  for (const row of usedKeywords.rows) {
    if (row.primary_keyword) usedKws.add(row.primary_keyword.toLowerCase());
    for (const kw of (row.secondary_keywords || [])) usedKws.add(kw.toLowerCase());
  }

  // Build opportunities from analysis data — topics not yet covered
  const opportunities = [];

  // From existing H2 headings and navigation — find topics not yet written about
  const topics = [
    ...(analysis.h2s || []),
    ...(analysis.nav_items || []),
    ...(analysis.services || [])
  ].filter(t => t && t.length > 3 && t.length < 80);

  for (const topic of topics) {
    const topicLower = topic.toLowerCase();
    const alreadyCovered = [...usedKws].some(kw => topicLower.includes(kw) || kw.includes(topicLower.split(' ')[0]));
    if (!alreadyCovered) {
      opportunities.push({
        keyword: topic,
        intent: 'informational',
        source: 'site_topic',
        covered: false
      });
    }
  }

  // Return up to 20, with covered ones at bottom
  return opportunities.slice(0, 20);
}

// ── Generate E-E-A-T signals via AI ──────────────────────────
async function analyzeEEAT(analysis, website) {
  const prompt = `You are a senior SEO strategist specialising in E-E-A-T evaluation.
Analyse this specific website's crawl data and give honest, differentiated scores.
Do NOT give generic scores — base every score on the actual data provided below.
If the data is thin, say so in gaps. If the site has clear strengths, reflect them in scores.

WEBSITE PROFILE:
URL: ${website.url}
Industry: ${website.industry || 'General'}
Business name: ${website.name || 'Unknown'}
Location: ${website.business_location || 'Not specified'}
Target audience: ${website.target_audience || 'Not specified'}

CRAWLED DATA:
Page title: ${analysis.title || 'Not found'}
Meta description: ${analysis.meta_description || 'Not found'}
H1 tags: ${(analysis.h1s || []).join(' | ') || 'None found'}
H2 tags: ${(analysis.h2s || []).slice(0, 10).join(' | ') || 'None found'}
Navigation items: ${(analysis.nav_items || []).slice(0, 10).join(', ') || 'None detected'}
Services/products: ${(analysis.services || []).slice(0, 10).join(', ') || 'Not detected'}
Keywords on site: ${(analysis.existing_keywords || analysis.keywords || []).slice(0, 15).join(', ') || 'None detected'}
Number of pages detected: ${(analysis.pageTitles || []).length || 'Unknown'}
Page titles found: ${(analysis.pageTitles || []).slice(0, 8).join(' | ') || 'None'}
Body content (first 1500 chars): ${(analysis.body_excerpt || '').slice(0, 1500) || 'No content extracted'}
Description from site: ${analysis.description || 'Not found'}

SCORING GUIDE (be specific and honest):
- Experience (1-10): Does the site show real-world experience? Look for case studies, testimonials, portfolio, years in business, specific projects mentioned
- Expertise (1-10): Does the content demonstrate deep subject knowledge? Look for technical depth, detailed service descriptions, industry-specific language, certifications
- Authority (1-10): Does the site appear authoritative? Look for professional design signals (inferred from nav/structure), press mentions, awards, partnerships, team pages
- Trust (1-10): Does the site build trust? Look for contact info, about page, privacy policy, terms, clear pricing, physical address, reviews

Score 1-3: Very little evidence. Score 4-6: Some evidence but gaps. Score 7-8: Good signals present. Score 9-10: Exceptional — reserved for sites with clear, strong signals.

Respond ONLY with a JSON object (no markdown, no backticks):
{
  "experience_score": <1-10>,
  "expertise_score": <1-10>,
  "authority_score": <1-10>,
  "trust_score": <1-10>,
  "overall_eeat": <1-10>,
  "strengths": ["specific strength based on actual data", "specific strength 2", "specific strength 3"],
  "gaps": ["specific gap based on actual data", "specific gap 2", "specific gap 3"],
  "recommendations": ["specific actionable recommendation", "recommendation 2", "recommendation 3"]
}`;

  try {
    const result = await callAI({ prompt, maxTokens: 600 });
    const clean = (result.text || '').replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch (e) {
    console.error('[AuditService] E-E-A-T analysis failed:', e.message);
    return {
      experience_score: 5, expertise_score: 5, authority_score: 5, trust_score: 5,
      overall_eeat: 5,
      strengths: ['Site has existing content structure'],
      gaps: ['E-E-A-T analysis unavailable — will retry on next generation'],
      recommendations: ['Add author bios', 'Include credentials and certifications', 'Add case studies or testimonials']
    };
  }
}

// ── Main audit generator ──────────────────────────────────────
async function generateAudit(websiteId, userId) {
  try {
    // Fetch website with all its data
    const websiteRes = await pool.query(
      `SELECT w.*, s.plan FROM websites w
       JOIN subscriptions s ON w.user_id = s.user_id
       WHERE w.id = $1 AND w.user_id = $2`,
      [websiteId, userId]
    );

    if (!websiteRes.rows[0]) {
      throw new Error('Website not found');
    }

    const website  = websiteRes.rows[0];
    const analysis = website.analysis_data || {};

    // Check plan eligibility
    const eligiblePlans = ['growth', 'pro', 'agency'];
    if (!eligiblePlans.includes(website.plan?.toLowerCase())) {
      throw new Error('PLAN_REQUIRED');
    }

    console.log(`[AuditService] Generating audit for ${website.url}`);

    // Run all data collection in parallel
    const [pageSpeed, keywordOpportunities, eeat] = await Promise.all([
      fetchPageSpeed(website.url),
      buildKeywordOpportunities(websiteId, analysis),
      analyzeEEAT(analysis, website)
    ]);

    // Detect technical issues
    const technicalIssues = detectTechnicalIssues(analysis, pageSpeed);

    // Content gap analysis — what topics the site should cover but hasn't
    const contentHistory = await pool.query(
      `SELECT primary_keyword, title, created_at FROM generated_content
       WHERE website_id = $1 AND status IN ('delivered','generated')
       ORDER BY created_at DESC LIMIT 20`,
      [websiteId]
    );

    const postsGenerated = contentHistory.rows.length;
    const topicsWritten  = contentHistory.rows.map(r => r.title || r.primary_keyword).filter(Boolean);

    const audit = {
      generated_at:        new Date().toISOString(),
      website_url:         website.url,
      website_name:        website.name,
      industry:            website.industry || 'General',
      plan:                website.plan,

      // Section 1: Technical issues (top 10)
      technical_issues:    technicalIssues,

      // Section 2: Keyword opportunities (top 20)
      keyword_opportunities: keywordOpportunities,

      // Section 3: Content gaps
      content_gaps: {
        posts_generated:   postsGenerated,
        topics_covered:    topicsWritten,
        gap_summary:       postsGenerated === 0
          ? 'No content generated yet. First post will be delivered within 60 minutes of adding your website.'
          : `${postsGenerated} posts generated so far. ${Math.max(0, 20 - postsGenerated)} more posts recommended to establish topical authority.`
      },

      // Section 4: E-E-A-T signals
      eeat,

      // Section 5: Core Web Vitals (from PageSpeed — null if no API key)
      core_web_vitals:     pageSpeed ? {
        performance:       pageSpeed.performance,
        seo:               pageSpeed.seo,
        accessibility:     pageSpeed.accessibility,
        best_practices:    pageSpeed.best_practices,
        fcp:               pageSpeed.fcp,
        lcp:               pageSpeed.lcp,
        cls:               pageSpeed.cls,
        speed_index:       pageSpeed.speed_index,
        has_data:          true
      } : { has_data: false, note: 'Add PAGESPEED_API_KEY to .env for Core Web Vitals' },

      // Summary scores
      summary: {
        critical_issues:   technicalIssues.filter(i => i.severity === 'critical').length,
        warning_issues:    technicalIssues.filter(i => i.severity === 'warning').length,
        keyword_opportunities: keywordOpportunities.length,
        eeat_score:        eeat.overall_eeat,
        overall_health:    calculateOverallHealth(technicalIssues, eeat, pageSpeed)
      }
    };

    // Save to database
    await pool.query(
      `UPDATE websites SET audit_data = $1, audit_updated_at = NOW() WHERE id = $2`,
      [JSON.stringify(audit), websiteId]
    );

    console.log(`[AuditService] Audit complete for ${website.url} — ${technicalIssues.length} issues, ${keywordOpportunities.length} opportunities`);
    return audit;

  } catch (err) {
    console.error('[AuditService] Error:', err.message);
    throw err;
  }
}

// ── Overall health score (0-100) ──────────────────────────────
function calculateOverallHealth(issues, eeat, pageSpeed) {
  let score = 100;
  score -= issues.filter(i => i.severity === 'critical').length * 12;
  score -= issues.filter(i => i.severity === 'warning').length * 5;
  score += (eeat.overall_eeat - 5) * 3; // +/- 15 based on eeat
  if (pageSpeed) {
    score += ((pageSpeed.seo - 50) / 50) * 10; // +/- 10 based on PSI SEO score
  }
  return Math.max(0, Math.min(100, Math.round(score)));
}

// ── Get cached audit or generate fresh ───────────────────────
async function getAudit(websiteId, userId, forceRefresh = false) {
  const websiteRes = await pool.query(
    `SELECT w.audit_data, w.audit_updated_at, s.plan
     FROM websites w
     JOIN subscriptions s ON w.user_id = s.user_id
     WHERE w.id = $1 AND w.user_id = $2`,
    [websiteId, userId]
  );

  if (!websiteRes.rows[0]) throw new Error('Website not found');

  const { audit_data, audit_updated_at, plan } = websiteRes.rows[0];

  const eligiblePlans = ['growth', 'pro', 'agency'];
  if (!eligiblePlans.includes(plan?.toLowerCase())) {
    throw new Error('PLAN_REQUIRED');
  }

  // Return cached audit if < 7 days old and not forcing refresh
  if (!forceRefresh && audit_data && audit_updated_at) {
    const ageHours = (Date.now() - new Date(audit_updated_at)) / (1000 * 60 * 60);
    if (ageHours < 168) { // 7 days
      console.log('[AuditService] Returning cached audit (age: ' + Math.round(ageHours) + 'h). Use ?refresh=true to force regeneration.');
      return { audit: audit_data, cached: true, generated_at: audit_updated_at };
    }
  }
  console.log('[AuditService] Cache expired or refresh forced — generating fresh audit');

  // Generate fresh audit
  const audit = await generateAudit(websiteId, userId);
  return { audit, cached: false, generated_at: new Date().toISOString() };
}

module.exports = { generateAudit, getAudit };
