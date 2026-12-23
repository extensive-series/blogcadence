const axios   = require('axios');
const cheerio = require('cheerio');
const pool    = require('../../config/db');
const dns     = require('dns').promises;
// ── SSRF protection — block crawls to private/internal IPs ────
// isPrivateIP defined here directly — avoids circular dependency with auth middleware
function isPrivateIP(ip) {
  return /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|127\.|169\.254\.|0\.|::1$|fc00:|fe80:)/.test(ip);
}

// Validates the URL resolves to a public IP AFTER DNS resolution.
// Prevents bypass via custom domains pointing to internal IPs
// (e.g. attacker registers evil.com → resolves to 169.254.169.254).
async function assertPublicUrl(url) {
  let hostname;
  try { hostname = new URL(url).hostname; }
  catch { throw new Error('Invalid URL'); }
  // Block by hostname pattern first (fast path)
  const blocked = ['localhost', '127.0.0.1', '0.0.0.0', '::1'];
  if (blocked.includes(hostname.toLowerCase())) {
    throw new Error(`Blocked: ${hostname} is a reserved address`);
  }
  // DNS resolution check — catches domain-based SSRF attacks
  try {
    const { address } = await dns.lookup(hostname);
    if (isPrivateIP(address)) {
      throw new Error(`Blocked: ${hostname} resolves to private IP ${address}`);
    }
  } catch (dnsErr) {
    if (dnsErr.message.startsWith('Blocked:')) throw dnsErr;
    // DNS failure = domain unreachable — crawler handles this naturally
  }
}


// ── Stop sections — noise to strip before storing ─────────────
const STOP_SECTIONS = new Set([
  'home', 'about', 'about us', 'contact', 'contact us', 'quick links',
  'latest blog', 'latest blog & articles', 'blog', 'news', 'articles',
  'services', 'get started', 'enquiry', 'faq', 'faqs', 'privacy policy',
  'terms', 'terms of service', 'sitemap', 'login', 'sign up', 'register',
  'menu', 'navigation', 'footer', 'header', 'search', 'back to top',
  'read more', 'learn more', 'click here', 'submit', 'subscribe',
  'follow us', 'social media', 'copyright', 'all rights reserved',
  'get in touch', 'our team', 'testimonials', 'partners', 'clients'
]);

function isNoise(text) {
  if (!text) return true;
  const clean = text.trim().toLowerCase();
  if (clean.length < 3 || clean.length > 100) return true;
  if (STOP_SECTIONS.has(clean)) return true;
  if (/^[\d\s\W]+$/.test(clean)) return true; // purely numeric/symbols
  // Filter UI/button text patterns common across all website builders
  if (/^(click|tap|swipe|scroll|watch|play|download|buy|shop|order|book|call|email|chat|share|follow|like|view|see|go|get|try|start|join|sign|log|open|close|next|prev|back|skip|more|less|show|hide|expand|collapse|load|refresh|reset|cancel|confirm|ok|yes|no|done|save|edit|delete|remove|add|create|update|send|submit|apply|search|filter|sort|clear) /i.test(clean)) return true;
  return false;
}

function cleanArray(arr) {
  return [...new Set((arr || []).map(s => s?.trim()).filter(s => s && !isNoise(s)))];
}

// ── robots.txt check ──────────────────────────────────────────
async function isAllowedByRobots(url) {
  try {
    const { origin } = new URL(url);
    const res = await axios.get(`${origin}/robots.txt`, {
      timeout: 5000,
      headers: { 'User-Agent': 'BlogCadence-Bot/1.0' },
      validateStatus: s => s < 500
    });
    if (res.status !== 200) return true;
    const lines = res.data.split('\n').map(l => l.trim());
    let applies = false, disallowed = false;
    for (const line of lines) {
      const lower = line.toLowerCase();
      if (lower.startsWith('user-agent:')) {
        const agent = line.split(':')[1].trim();
        applies = agent === '*' || agent.toLowerCase().includes('blogcadence');
      }
      if (applies && lower.startsWith('disallow:')) {
        const path = line.split(':')[1]?.trim();
        if (path === '/' || path === '') { disallowed = true; break; }
      }
      if (applies && lower.startsWith('allow:')) {
        const path = line.split(':')[1]?.trim();
        if (path === '/') { disallowed = false; break; }
      }
    }
    return !disallowed;
  } catch { return true; }
}

// ── Parse HTML into clean structured data ─────────────────────
function parseHTML(html) {
  const $ = cheerio.load(html);

  // Remove all noise elements before extracting text
  $('script, style, noscript, iframe, svg, nav, footer, header').remove();

  const title    = $('title').text().trim();
  const rawMetaDesc = $('meta[name="description"]').attr('content')?.trim() || '';
  const metaDesc = rawMetaDesc.replace(/^#+\s*/, '').trim(); // strip Jina # artifacts
  const metaKws  = $('meta[name="keywords"]').attr('content')?.trim() || '';

  const rawH1s = $('h1').map((_, el) => $(el).text().trim()).get();
  const rawH2s = $('h2').map((_, el) => $(el).text().trim()).get().slice(0, 30);

  // Nav from original $ before we removed nav (re-load for nav only)
  const $full = cheerio.load(html);
  // Limit nav items — large e-commerce sites have 50+ nav links
  // Only keep top-level nav (direct children of nav/header, not dropdowns)
  const rawNav = $full('nav > ul > li > a, nav > a, header > nav a, .nav > li > a')
    .map((_, el) => $full(el).text().trim()).get();
  // Fallback to all nav links if above returns nothing
  const allNav = rawNav.length > 0 ? rawNav :
    $full('nav a, header a').map((_, el) => $full(el).text().trim()).get();

  // Body text — homepage content only, not blog posts or sidebar
  // Remove blog/post sections before extracting to avoid pulling article previews
  $('article, .blog, .posts, .recent-posts, [class*="blog"], [class*="post-list"], aside, .sidebar, .widget').remove();

  const mainSelectors = ['[role="main"]', '#main', '#content', '.main-content',
    '.page-content', '.site-content', '.home-content', '.hero', 'main'];
  let bodyText = '';
  for (const sel of mainSelectors) {
    const text = $(sel).first().text().replace(/\s+/g, ' ').trim();
    if (text.length > 200) { bodyText = text; break; }
  }
  if (!bodyText) {
    bodyText = $('body').text().replace(/\s+/g, ' ').trim();
  }
  bodyText = bodyText.slice(0, 3000);

  // Services: extract specific service/product names only
  // Use targeted CSS selectors first, then short h3/h4 with offering words
  // Strict length filter (10-60 chars) avoids pulling in full sentences
  const serviceSelectors = [
    '.services h3', '.services h4', '.offerings h3', '.offerings h4',
    '[class*="service"] h3', '[class*="service"] h4',
    '[class*="feature"] h3', '[class*="feature"] h4',
    '[class*="product"] h3', '[class*="product"] h4',
    '[class*="solution"] h3', '[class*="solution"] h4',
  ];
  const rawServices = [];
  $full(serviceSelectors.join(', ')).each((_, el) => {
    const text = $full(el).text().trim();
    // Only short specific names — not full sentences
    if (text.length >= 5 && text.length <= 60 && !text.includes('|')) {
      rawServices.push(text);
    }
  });
  // Fallback: h3/h4 only (not h2 — too broad) with offering words, strict length
  if (rawServices.length === 0) {
    const offeringWords = ['service', 'solution', 'product', 'platform', 'tool',
      'software', 'app', 'consult', 'develop', 'design', 'marketing', 'automation',
      'support', 'hosting', 'security', 'analytics', 'integration'];
    $full('h3, h4').each((_, el) => {
      const text = $full(el).text().trim();
      if (
        text.length >= 5 && text.length <= 60 &&
        !text.includes('|') && !text.endsWith('.') &&
        !['best service','our service','our services','affordable price',
          'get started','learn more','read more','view all','see all',
          'our team','our work','contact us'].includes(text.toLowerCase()) &&
        offeringWords.some(w => text.toLowerCase().includes(w))
      ) {
        rawServices.push(text);
      }
    });
  }

  return {
    title,
    metaDesc,
    metaKws,
    h1s:      cleanArray(rawH1s),
    h2s:      cleanArray(rawH2s).filter(h => h.length <= 80 && !h.endsWith('.') && !h.endsWith('?')).slice(0, 10),
    navItems: cleanArray(allNav).slice(0, 15),
    services: cleanArray(rawServices).slice(0, 10),
    bodyText,
  };
}

// ── Detect SPA shell ──────────────────────────────────────────
function isSPAShell($, html) {
  const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
  const hasMinimalContent = bodyText.length < 200;
  const hasNoHeadings     = $('h1, h2').length === 0;
  const hasSPARoot        = $('[id="root"], [id="app"], [data-reactroot]').length > 0;
  const hasNoscriptMsg    = $('noscript').text().toLowerCase().includes('javascript');

  // Only trigger SPA fallback if BOTH:
  // 1. Has a known SPA root element (#root, #app, data-reactroot)
  // 2. AND content is minimal (body text < 200 chars OR no headings at all)
  // This avoids triggering fallback for Wix/Squarespace which have partial content
  return hasSPARoot && (hasMinimalContent || hasNoHeadings) ||
         hasNoscriptMsg && hasMinimalContent;
}

// ── SPA fallback strategies (tried in order) ─────────────────
async function fetchSPAContent(url) {
  const strategies = [
    // Strategy 1: Jina reader — returns clean markdown/text from rendered page
    async () => {
      const res = await axios.get(`https://r.jina.ai/${url}`, {
        timeout: 25000,
        headers: { 'User-Agent': 'BlogCadence-Bot/1.0', 'Accept': 'text/html' }
      });
      return res.data?.length > 500 ? res.data : null;
    },
    // Strategy 2: Google cache (often has rendered version)
    async () => {
      const res = await axios.get(
        `https://webcache.googleusercontent.com/search?q=cache:${encodeURIComponent(url)}`,
        { timeout: 15000, headers: { 'User-Agent': 'Mozilla/5.0' } }
      );
      return res.data?.length > 500 ? res.data : null;
    },
  ];

  for (const [i, strategy] of strategies.entries()) {
    try {
      const result = await strategy();
      if (result) {
        console.log(`[Crawler] SPA fallback strategy ${i + 1} succeeded for ${url}`);
        return result;
      }
    } catch (e) {
      console.log(`[Crawler] SPA fallback strategy ${i + 1} failed: ${e.message}`);
    }
  }
  return null;
}

// ── Parse Jina text output ────────────────────────────────────
// Jina returns plain text (not HTML, no # markdown for SPAs).
// Format:
//   Title: Page Title
//   URL Source: https://...
//   Markdown Content:
//   <plain text body — headings NOT marked with #>
//
// Strategy: extract title from "Title:" line, then use line
// characteristics to identify likely headings vs body text.
function parseJinaMarkdown(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  let title    = '';
  let bodyLines = [];
  let inContent = false;

  for (const line of lines) {
    // Extract title
    if (line.startsWith('Title:')) {
      title = line.replace(/^Title:\s*/i, '').trim().split(' | ')[0].trim();
    }
    // Everything after "Markdown Content:" is body
    if (line.startsWith('Markdown Content:')) { inContent = true; continue; }
    // Skip metadata lines
    if (line.startsWith('URL Source:') || line.startsWith('Published Time:')) continue;
    if (inContent) bodyLines.push(line);
  }

  // Fallback: if no Markdown Content marker found
  if (bodyLines.length === 0) {
    let pastMeta = false;
    for (const line of lines) {
      if (line.startsWith('URL Source:')) { pastMeta = true; continue; }
      if (pastMeta && !line.startsWith('Title:') && !line.startsWith('Published')) {
        bodyLines.push(line);
      }
    }
  }

  // ── Identify headings from line characteristics ──────────────
  // Jina strips # markers from headings in SPA plain text output.
  // We use strict rules to avoid picking up stats/bullets as headings:
  // MUST be near a separator line (---) AND be a proper phrase (3-8 words)
  // This is conservative — better to have fewer clean headings than noisy ones
  const separatorPattern = /^[-=*]{3,}$/;
  const h1s = [];
  const h2s = [];

  // Only lines directly adjacent to separator lines are reliable headings
  for (let i = 0; i < bodyLines.length; i++) {
    const line = bodyLines[i];
    const prev = bodyLines[i - 1] || '';
    const next = bodyLines[i + 1] || '';

    if (isNoise(line)) continue;

    const nearSeparator = separatorPattern.test(prev) || separatorPattern.test(next);
    if (!nearSeparator) continue; // skip anything not adjacent to a separator

    const wordCount = line.split(/\s+/).length;
    const isPhrase  = !line.endsWith('.') && !line.endsWith(',') && !line.endsWith('?');
    const hasCaps   = /[A-Z]/.test(line[0]);
    // Must be 3-10 words, proper phrase, starts with capital
    if (wordCount >= 3 && wordCount <= 10 && isPhrase && hasCaps) {
      if (!h2s.includes(line)) h2s.push(line);
    }
  }

  // Body text: all non-separator lines with real content
  const bodyText = bodyLines
    .filter(l => !separatorPattern.test(l) && !l.startsWith('http') && l.length > 30)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    title,
    h1s: h1s.slice(0, 3),
    h2s: h2s.slice(0, 10),
    bodyText,
  };
}

// ── Detect if content is Jina text output (not raw HTML) ──────
function isJinaMarkdown(content) {
  return typeof content === 'string' && (
    (content.includes('Title:') && content.includes('URL Source:')) ||
    content.includes('Markdown Content:')
  );
}

// ── Main crawler ──────────────────────────────────────────────
async function crawlWebsite(websiteId, url) {
  try {
    console.log(`[Crawler] Starting: ${url}`);

    // SSRF guard — must pass before any network request
    try {
      await assertPublicUrl(url);
    } catch (ssrfErr) {
      console.warn(`[Crawler] SSRF blocked: ${ssrfErr.message}`);
      await pool.query(
        `UPDATE websites SET crawl_status = 'failed', crawl_error = $1 WHERE id = $2`,
        ['Invalid or blocked URL: ' + ssrfErr.message, websiteId]
      ).catch(() => {});
      return null;
    }

    const allowed = await isAllowedByRobots(url);
    if (!allowed) {
      console.warn(`[Crawler] Blocked by robots.txt: ${url}`);
      await pool.query(
        `UPDATE websites SET
           analysis_data = $1,
           last_analyzed_at = NOW(),
           crawl_status = 'blocked',
           crawl_error = 'Your website\'s robots.txt is blocking BlogCadence from crawling it. Content cannot be personalised until this is resolved.'
         WHERE id = $2`,
        [JSON.stringify({ error: 'robots_txt_blocked', crawled_at: new Date().toISOString() }), websiteId]
      );
      return null;
    }

    // ── Fetch HTML ────────────────────────────────────────────
    let html       = null;
    let usedFallback = false;
    let fallbackNote = null;

    try {
      const res = await axios.get(url, {
        timeout: 15000,
        headers: { 'User-Agent': 'BlogCadence-Bot/1.0 (+https://blogcadence.com/bot)' },
        // TLS verified by default — no rejectUnauthorized:false
      });
      html = res.data;
    } catch (e) {
      console.warn(`[Crawler] Direct fetch failed: ${e.message}`);
    }

    // ── Detect SPA and try fallback ───────────────────────────
    if (html) {
      const $test = cheerio.load(html);
      if (isSPAShell($test, html)) {
        console.log(`[Crawler] SPA detected — trying fallback for ${url}`);
        const fallbackHtml = await fetchSPAContent(url);
        if (fallbackHtml) {
          html = fallbackHtml;
          usedFallback = true;
          fallbackNote = 'SPA detected — content fetched via fallback renderer';
        } else {
          fallbackNote = 'SPA detected — fallback also returned no content. Data may be incomplete.';
          console.warn(`[Crawler] All SPA fallbacks failed for ${url}`);
        }
      }
    } else {
      const fallbackHtml = await fetchSPAContent(url);
      if (fallbackHtml) {
        html = fallbackHtml;
        usedFallback = true;
        fallbackNote = 'Direct fetch failed — content fetched via fallback renderer';
      }
    }

    if (!html) {
      await pool.query(
        `UPDATE websites SET crawl_status = 'failed', crawl_error = 'Could not reach your website. Please check the URL is correct and the site is publicly accessible.'
         WHERE id = $1`,
        [websiteId]
      ).catch(() => {});
      throw new Error('Could not fetch website content — all methods failed');
    }

    // ── Parse clean data ──────────────────────────────────────
    // Jina fallback returns markdown text, not HTML — use different parser
    let parsed;
    if (usedFallback && isJinaMarkdown(html)) {
      console.log(`[Crawler] Parsing Jina markdown output for ${url}`);
      const jina = parseJinaMarkdown(html);
      // Also parse as HTML to catch any nav/service elements Jina may have kept
      const htmlParsed = parseHTML(html);
      parsed = {
        title:    jina.title    || htmlParsed.title,
        metaDesc: htmlParsed.metaDesc,
        metaKws:  htmlParsed.metaKws,
        h1s:      jina.h1s.length     ? jina.h1s     : htmlParsed.h1s,
        h2s:      jina.h2s.length     ? jina.h2s     : htmlParsed.h2s,
        navItems: htmlParsed.navItems,
        services: htmlParsed.services,
        bodyText: jina.bodyText || htmlParsed.bodyText,
      };
    } else {
      parsed = parseHTML(html);
    }

    // ── existing_keywords: only from meta tag (real, not fabricated) ─
    // The AI content generator uses title/h1s/h2s/body_excerpt directly
    // for keyword strategy — no need to generate fake keyword lists here
    const existingKeywords = parsed.metaKws
      ? parsed.metaKws.split(',').map(k => k.trim()).filter(Boolean)
      : [];

    const analysis = {
      title:             parsed.title,
      meta_description:  parsed.metaDesc,
      h1s:               parsed.h1s,
      h2s:               parsed.h2s,
      nav_items:         parsed.navItems,
      services:          parsed.services,
      existing_keywords: existingKeywords,
      body_excerpt:      parsed.bodyText.slice(0, 1000),
      page_count_estimate: parsed.navItems.length,
      spa_fallback_used: usedFallback,
      ...(fallbackNote && { crawl_note: fallbackNote }),
      crawled_at: new Date().toISOString(),
    };

    await pool.query(
      `UPDATE websites SET analysis_data = $1, last_analyzed_at = NOW(),
        crawl_status = 'ok', crawl_error = NULL WHERE id = $2`,
      [JSON.stringify(analysis), websiteId]
    );

    console.log(`[Crawler] ✅ Done for ${websiteId} | h1s:${parsed.h1s.length} h2s:${parsed.h2s.length} body:${parsed.bodyText.length}chars | SPA:${usedFallback}`);
    return analysis;

  } catch (err) {
    console.error(`[Crawler] Failed for ${url}:`, err.message);
    await pool.query(
      'UPDATE websites SET analysis_data = $1, last_analyzed_at = NOW() WHERE id = $2',
      [JSON.stringify({ error: err.message, crawled_at: new Date().toISOString() }), websiteId]
    );
  }
}

module.exports = { crawlWebsite };
