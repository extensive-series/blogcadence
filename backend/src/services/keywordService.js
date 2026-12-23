/**
 * BlogCadence — Keyword Intelligence Service
 * Free keyword enrichment using Google Autocomplete + pure-JS logic.
 * Zero paid APIs. Zero extra cost.
 */

const https = require('https');

// ── Google Autocomplete fetch ──────────────────────────────────
function fetchAutocomplete(query) {
  return new Promise((resolve) => {
    const encoded = encodeURIComponent(query);
    const url = `https://suggestqueries.google.com/complete/search?q=${encoded}&client=firefox&hl=en&gl=in`;

    const req = https.get(url, { timeout: 4000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          // Response format: [query, [suggestion1, suggestion2, ...]]
          resolve(Array.isArray(parsed[1]) ? parsed[1].slice(0, 10) : []);
        } catch {
          resolve([]);
        }
      });
    });

    req.on('error', () => resolve([]));
    req.on('timeout', () => { req.destroy(); resolve([]); });
  });
}

// ── Build full keyword intelligence for a website ──────────────
async function buildKeywordIntelligence(website) {
  const industry  = (website.industry || 'general').toLowerCase();
  const location  = website.business_location || '';
  const name      = website.name || '';
  const audience  = website.target_audience || '';
  const seeds     = website.keyword_seeds || '';

  // Base queries to expand
  const baseQueries = [];

  // 1. Niche + location
  if (location) {
    baseQueries.push(`${industry} ${location}`);
    baseQueries.push(`best ${industry} ${location}`);
  } else {
    baseQueries.push(industry);
    baseQueries.push(`best ${industry}`);
  }

  // 2. Year-anchored (signals freshness to Google)
  const year = new Date().getFullYear();
  if (location) {
    baseQueries.push(`${industry} ${location} ${year}`);
  }

  // 3. Expand user-provided keyword seeds
  if (seeds) {
    const seedList = seeds.split(',').map(s => s.trim()).filter(Boolean).slice(0, 3);
    baseQueries.push(...seedList);
  }

  // Fetch autocomplete for each base query (parallel, with timeout safety)
  const results = await Promise.all(
    baseQueries.slice(0, 5).map(q => fetchAutocomplete(q).catch(() => []))
  );

  // Flatten, deduplicate, clean
  const allSuggestions = [...new Set(results.flat())]
    .filter(s => s && s.length > 3 && s.length < 80)
    .slice(0, 20);

  // Generate long-tail variations from business profile
  const longTail = expandLongTail(industry, location, audience, name);

  // Detect intent for top suggestions
  const enriched = allSuggestions.slice(0, 12).map(kw => ({
    keyword: kw,
    intent: detectIntent(kw),
    source: 'autocomplete'
  }));

  longTail.forEach(kw => {
    if (!enriched.find(e => e.keyword === kw)) {
      enriched.push({ keyword: kw, intent: detectIntent(kw), source: 'longtail' });
    }
  });

  console.log(`[KeywordService] Built ${enriched.length} keyword opportunities for ${website.url}`);
  return enriched;
}

// ── Intent detection — pure JS, zero cost ─────────────────────
function detectIntent(keyword) {
  const kw = keyword.toLowerCase();

  const transactional = ['price', 'cost', 'hire', 'near me', 'near', 'book', 'buy',
    'order', 'get', 'quote', 'affordable', 'cheap', 'charges', 'fee', 'rate',
    'contact', 'service', 'provider', 'agency', 'company'];

  const commercial = ['best', 'top', 'review', 'vs', 'versus', 'compare',
    'comparison', 'alternative', 'recommended', 'rated', 'ranking', 'leading',
    'trusted', 'popular'];

  const informational = ['how', 'what', 'why', 'when', 'where', 'who', 'guide',
    'tips', 'tricks', 'learn', 'tutorial', 'explained', 'meaning', 'definition',
    'example', 'difference', 'benefits', 'advantages', 'disadvantages'];

  if (transactional.some(t => kw.includes(t))) return 'transactional';
  if (commercial.some(c => kw.includes(c)))    return 'commercial';
  if (informational.some(i => kw.includes(i))) return 'informational';

  // Location keywords default to local/transactional
  if (/\b(delhi|mumbai|pune|bangalore|bengaluru|hyderabad|chennai|kolkata|jaipur|ahmedabad|surat|lucknow|noida|gurgaon|chandigarh|india)\b/i.test(kw)) {
    return 'local';
  }

  return 'informational';
}

// ── Long-tail expansion — pure JS, zero cost ──────────────────
function expandLongTail(industry, location, audience, businessName) {
  if (!industry || industry === 'general') return [];

  const niche = industry.toLowerCase().replace(/\s+/g, ' ').trim();
  const loc   = (location || '').trim();
  const year  = new Date().getFullYear();

  const patterns = [];

  if (loc) {
    patterns.push(
      `${niche} in ${loc}`,
      `best ${niche} in ${loc}`,
      `${niche} ${loc} ${year}`,
      `affordable ${niche} ${loc}`,
      `${niche} services ${loc}`,
      `top ${niche} ${loc}`,
      `${niche} near ${loc}`,
      `${niche} ${loc} reviews`,
      `how to choose ${niche} in ${loc}`,
    );
  } else {
    patterns.push(
      `best ${niche}`,
      `${niche} ${year}`,
      `affordable ${niche}`,
      `top ${niche} services`,
      `how to choose ${niche}`,
    );
  }

  if (audience) {
    const audienceLower = audience.toLowerCase().slice(0, 30);
    if (loc) {
      patterns.push(`${niche} for ${audienceLower} in ${loc}`);
    } else {
      patterns.push(`${niche} for ${audienceLower}`);
    }
  }

  return [...new Set(patterns)].slice(0, 12);
}

// ── Format for Claude prompt injection ───────────────────────
function formatForPrompt(keywordIntel, seedKeywords) {
  if (!keywordIntel || keywordIntel.length === 0) return '';

  const autocomplete = keywordIntel.filter(k => k.source === 'autocomplete');
  const longtail     = keywordIntel.filter(k => k.source === 'longtail');

  const transactional = keywordIntel.filter(k => k.intent === 'transactional' || k.intent === 'local');
  const commercial    = keywordIntel.filter(k => k.intent === 'commercial');
  const informational = keywordIntel.filter(k => k.intent === 'informational');

  let prompt = `━━━ REAL SEARCH DEMAND (Google Autocomplete + Analysis) ━━━\n`;
  prompt += `These are what people are actually searching for in this niche.\n`;
  prompt += `Prioritize content angles that target these queries or close variations:\n\n`;

  if (autocomplete.length > 0) {
    prompt += `📊 Real Google searches (use these as content angles):\n`;
    autocomplete.slice(0, 8).forEach((k, i) => {
      prompt += `  ${i + 1}. "${k.keyword}" [${k.intent}]\n`;
    });
    prompt += '\n';
  }

  if (longtail.length > 0) {
    prompt += `🎯 Long-tail opportunities (low competition, high conversion):\n`;
    longtail.slice(0, 6).forEach((k, i) => {
      prompt += `  ${i + 1}. "${k.keyword}" [${k.intent}]\n`;
    });
    prompt += '\n';
  }

  if (seedKeywords) {
    prompt += `⭐ Owner-specified target keywords (highest priority):\n`;
    seedKeywords.split(',').map(s => s.trim()).filter(Boolean).forEach((k, i) => {
      prompt += `  ${i + 1}. "${k}"\n`;
    });
    prompt += '\n';
  }

  prompt += `INTENT GUIDE FOR POST SELECTION:\n`;
  if (transactional.length > 0) {
    prompt += `  • Post 1 (commercial/transactional): "${transactional[0].keyword}" — write as service-focused, include pricing context, strong CTA\n`;
  }
  if (informational.length > 0) {
    prompt += `  • Post 2 (informational): "${informational[0].keyword}" — write as educational guide, build authority, subtle CTA\n`;
  }

  return prompt;
}

module.exports = {
  buildKeywordIntelligence,
  detectIntent,
  expandLongTail,
  formatForPrompt,
  fetchAutocomplete,
};
