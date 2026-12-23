const { callAI } = require('./aiProvider');
const pool = require('../../config/db');
const { sendContentEmail } = require('./emailService');
const { crawlWebsite } = require('./crawlerService');
const { buildKeywordIntelligence, formatForPrompt } = require('./keywordService');

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const ANALYSIS_TTL_DAYS = parseInt(process.env.ANALYSIS_TTL_DAYS || 7);

// ── Industry content angles — universal, location-agnostic ──────
// IMPORTANT: No country-specific regulations, bodies, tax terms, or
// cultural events. Claude derives local context from business_location.
// A Kuwait real estate client gets local property laws, not RERA/RBI.
// A US finance client gets SEC/FINRA context, not SEBI/ITR.
const INDUSTRY_ANGLES = {
  'real estate': {
    angles: ['first-time buyer guides', 'rental yield analysis', 'neighbourhood deep-dives', 'legal & documentation checklist', 'property investment strategies', 'market trend analysis', 'mortgage & financing guides', 'property management tips'],
    eeat: 'Use price range estimates with hedged language ("properties in this area typically range") — never state invented specific prices as fact. Reference local property regulatory body for that country. Use real neighbourhood names only if confirmed in site analysis or well-known',
    content_types: ['how-to guides', 'market reports', 'comparison articles', 'investment analysis', 'local area guides']
  },
  'insurance': {
    angles: ['policy comparison guides', 'claim process explainers', 'coverage gap analysis', 'how to choose the right coverage', 'common exclusions explained', 'life stage insurance planning', 'cost-saving strategies'],
    eeat: 'Reference the relevant local insurance regulator for THAT country. Use hedged language for costs ("premiums typically range" not invented figures). Never guarantee returns or payouts. Add consult-an-insurance-advisor disclaimer',
    content_types: ['explainer articles', 'comparison guides', 'checklists', 'case studies', 'FAQs']
  },
  'marketing': {
    angles: ['campaign case studies with real numbers', 'tool comparisons', 'step-by-step channel guides', 'ROI measurement frameworks', 'B2B vs B2C strategies', 'AI in marketing', 'budget allocation guides'],
    eeat: 'Reference general benchmark ranges (not invented specifics). Mention tool categories freely; only name and price specific tools if confirmed in site analysis or widely published. Show hypothetical before/after frameworks rather than invented client results',
    content_types: ['how-to guides', 'tool roundups', 'strategy guides', 'case studies', 'trend reports']
  },
  'fashion': {
    angles: ['style guides by occasion', 'capsule wardrobe guides', 'sustainable fashion', 'care & maintenance', 'budget vs premium comparison', 'size-inclusive styling', 'seasonal trend analysis'],
    eeat: 'Reference fabric types and care properties accurately. Mention brand tiers (budget/mid-range/luxury) with approximate price ranges rather than specific invented prices. Use seasonal context appropriate for the business location',
    content_types: ['style guides', 'trend reports', 'product comparisons', 'care guides', 'buying guides']
  },
  'technology': {
    angles: ['product reviews and comparisons', 'how-to and tutorial guides', 'explainer articles for beginners', 'industry trend analysis', 'security and privacy guides', 'AI tool roundups', 'buying guides'],
    eeat: 'Reference specs and benchmarks only for well-known products using publicly available data. Use hedged language ("typically offers", "generally priced around") for pricing. Cite official manufacturer sources. Never invent benchmark scores or test results',
    content_types: ['reviews', 'tutorials', 'explainers', 'comparisons', 'trend analysis', 'buying guides']
  },
  'health': {
    angles: ['prevention and wellness guides', 'symptom explainers', 'diet and nutrition science', 'mental health awareness', 'chronic condition management', 'fitness guides', 'healthcare system navigation'],
    eeat: 'Always cite reputable medical sources (WHO, peer-reviewed journals, local health authority for THAT country), include consult-a-doctor disclaimer, never diagnose',
    content_types: ['educational guides', 'research summaries', 'prevention tips', 'lifestyle guides', 'FAQs']
  },
  'finance': {
    angles: ['investment guides for beginners', 'tax planning strategies', 'retirement and pension planning', 'emergency fund building', 'debt management', 'budgeting frameworks', 'market analysis'],
    eeat: 'Always add consult-a-financial-advisor disclaimer, reference the relevant local financial regulator for THAT country (SEC for US, FCA for UK, SCA for UAE, etc), never guarantee returns',
    content_types: ['guides', 'explainers', 'market analysis', 'strategy articles']
  },
  'education': {
    angles: ['study technique guides', 'career path explainers', 'online learning reviews', 'skill development roadmaps', 'certification guides', 'learning resource comparisons', 'industry entry guides'],
    eeat: 'Reference official qualification bodies relevant to THAT country, include realistic career outcome expectations',
    content_types: ['how-to guides', 'career guides', 'course reviews', 'study tips', 'resource roundups']
  },
  'travel': {
    angles: ['destination guides', 'budget travel strategies', 'solo and family travel tips', 'visa and entry requirement guides', 'packing guides', 'local food and culture', 'hidden gems'],
    eeat: 'Include actual cost ranges in relevant currency, real hotel and attraction names, visa requirements from official government sources',
    content_types: ['destination guides', 'itineraries', 'budget breakdowns', 'tips articles', 'comparison guides']
  },
  'food': {
    angles: ['step-by-step recipes', 'ingredient substitution guides', 'cuisine exploration', 'nutrition and health benefits', 'restaurant and product reviews', 'cooking technique guides', 'dietary guides'],
    eeat: 'Include actual nutrition data, precise measurements in both metric and imperial, cooking times, food safety standards for THAT country',
    content_types: ['recipes', 'guides', 'reviews', 'comparison articles', 'educational content']
  },
  'legal': {
    angles: ['know-your-rights guides', 'legal process explainers', 'document preparation guides', 'compliance checklists', 'common legal mistakes', 'when to hire a lawyer', 'contract basics'],
    eeat: 'Always add consult-a-qualified-lawyer-in-your-jurisdiction disclaimer, reference relevant local laws for THAT country without giving specific legal advice',
    content_types: ['explainers', 'checklists', 'guides', 'FAQ articles', 'process walkthroughs']
  },
  'ecommerce': {
    angles: ['product buying guides', 'comparison articles', 'deal and discount strategies', 'shipping and returns guides', 'product care guides', 'brand comparisons', 'trend roundups'],
    eeat: 'Use price ranges from publicly available data only; never invent specific prices for products you cannot verify. Include honest pros/cons based on general category knowledge. Add "prices may vary — check retailer" disclaimer',
    content_types: ['buying guides', 'comparisons', 'reviews', 'how-to guides', 'trend articles']
  },
  'automotive': {
    angles: ['car buying guides', 'model comparisons', 'maintenance and repair guides', 'EV vs petrol analysis', 'financing and insurance guides', 'test drive checklists', 'used vs new car guides'],
    eeat: 'Reference model specs and pricing using widely available public data only. Use ranges and hedged language ("priced from approximately"). Never invent specific trim prices or performance figures. Reference local road authority for that country',
    content_types: ['buying guides', 'comparisons', 'maintenance guides', 'reviews', 'checklists']
  },
  'beauty': {
    angles: ['skincare routines by skin type', 'ingredient explainers', 'product reviews and comparisons', 'beauty trends', 'DIY and natural alternatives', 'makeup tutorials', 'hair care guides'],
    eeat: 'Reference actual ingredients with scientific names, cite dermatology sources, include skin type suitability',
    content_types: ['how-to guides', 'reviews', 'ingredient guides', 'routines', 'trend articles']
  },
  'fitness': {
    angles: ['workout plans by goal', 'exercise technique guides', 'nutrition for performance', 'equipment reviews', 'home vs gym training', 'injury prevention', 'supplement guides'],
    eeat: 'Cite sports science sources. Always include safety and consult-a-professional disclaimer. For supplement articles: never state specific dosages as fact — use "commonly used doses include" with a consult-a-doctor note. Use real exercise names with proper form descriptions',
    content_types: ['workout guides', 'technique articles', 'nutrition guides', 'equipment reviews', 'plans']
  },
  'home improvement': {
    angles: ['DIY project guides', 'tool reviews and comparisons', 'renovation cost guides', 'interior design tips', 'energy efficiency upgrades', 'contractor hiring guides', 'seasonal maintenance checklists'],
    eeat: 'Include real cost estimates in local currency, safety warnings, local building code references where relevant',
    content_types: ['how-to guides', 'cost guides', 'reviews', 'checklists', 'design inspiration']
  },
  'photography': {
    angles: ['camera and gear reviews', 'technique guides by genre', 'editing tutorials', 'lighting guides', 'business of photography', 'gear comparisons', 'beginner to advanced roadmaps'],
    eeat: 'Reference actual camera specs, real software names and versions, include sample shots context where possible',
    content_types: ['gear reviews', 'tutorials', 'technique guides', 'comparisons', 'business guides']
  },
  'pet care': {
    angles: ['breed guides', 'health and nutrition advice', 'training techniques', 'product reviews', 'vet visit guides', 'pet insurance guides', 'common illness explainers'],
    eeat: 'Cite veterinary sources, include consult-a-vet disclaimer for health topics, reference local pet regulations',
    content_types: ['care guides', 'health articles', 'training guides', 'product reviews', 'FAQs']
  },
  'interior design': {
    angles: ['style guides by room', 'budget decorating tips', 'colour scheme guides', 'furniture buying guides', 'small space solutions', 'trending styles analysis', 'DIY decor projects'],
    eeat: 'Reference real brands and price ranges in local currency, include room dimensions context, cite design principles',
    content_types: ['style guides', 'buying guides', 'DIY tutorials', 'trend reports', 'room guides']
  },
  'recruitment': {
    angles: ['interview preparation guides', 'CV and resume writing tips', 'salary negotiation guides', 'industry career paths', 'remote work guides', 'employer branding tips', 'hiring process explainers'],
    eeat: 'Reference real salary ranges for the location, local labour laws and employment standards, real job title conventions',
    content_types: ['career guides', 'how-to articles', 'industry reports', 'tips articles', 'checklists']
  },
  'accounting': {
    angles: ['bookkeeping basics', 'tax filing guides', 'software comparisons', 'financial reporting explainers', 'small business accounting tips', 'payroll guides', 'audit preparation'],
    eeat: 'Always add consult-a-qualified-accountant disclaimer, reference local tax authority and filing deadlines for THAT country',
    content_types: ['how-to guides', 'software comparisons', 'explainers', 'checklists', 'FAQs']
  },
  'events': {
    angles: ['event planning checklists', 'venue selection guides', 'vendor comparison guides', 'budget planning tips', 'event marketing strategies', 'virtual event guides', 'post-event analysis'],
    eeat: 'Include real cost ranges in local currency, reference local permit requirements, use real vendor categories',
    content_types: ['planning guides', 'checklists', 'vendor guides', 'budget guides', 'strategy articles']
  },
  'saas': {
    angles: ['feature comparison guides', 'onboarding best practices', 'integration tutorials', 'pricing model analysis', 'use case deep-dives', 'migration guides', 'ROI calculation frameworks'],
    eeat: 'CRITICAL: For any SaaS comparison or feature article, only state features and pricing that appear in the site analysis or are widely documented. Never invent pricing tiers, feature names, or customer metrics. Use hedged language: "typically offers", "plans generally start at". Fabricated SaaS pricing destroys trust',
    content_types: ['comparison guides', 'tutorials', 'use case articles', 'ROI guides', 'feature explainers']
  },
  'nonprofit': {
    angles: ['fundraising strategy guides', 'volunteer management tips', 'grant writing guides', 'donor retention strategies', 'impact measurement frameworks', 'social media for nonprofits', 'compliance guides'],
    eeat: 'Reference local charity registration requirements, real fundraising platforms, local compliance bodies for THAT country',
    content_types: ['strategy guides', 'how-to articles', 'compliance guides', 'resource roundups', 'case studies']
  },
  'agriculture': {
    angles: ['crop cultivation guides', 'pest and disease management', 'modern farming techniques', 'agri-business guides', 'soil health explainers', 'irrigation guides', 'market pricing analysis'],
    eeat: 'Reference local agricultural extension services, seasonal planting calendars for THAT region, local crop varieties',
    content_types: ['cultivation guides', 'technique articles', 'business guides', 'seasonal guides', 'explainers']
  },
  'architecture': {
    angles: ['design style explainers', 'sustainable building guides', 'material comparison guides', 'planning permission guides', 'cost estimation articles', 'residential vs commercial differences', 'renovation vs rebuild analysis'],
    eeat: 'Reference local building codes and planning authorities for THAT country, real material costs in local currency',
    content_types: ['design guides', 'explainers', 'cost guides', 'regulatory guides', 'style articles']
  },
  'childcare': {
    angles: ['child development stage guides', 'activity ideas by age', 'nutrition and feeding guides', 'safety and childproofing', 'choosing childcare providers', 'school readiness tips', 'parenting technique comparisons'],
    eeat: 'Cite child development research and paediatric sources, include consult-a-doctor disclaimer for health topics, reference local regulations',
    content_types: ['developmental guides', 'activity guides', 'safety articles', 'parenting tips', 'provider guides']
  },

  'consulting': {
    angles: ['client problem-solving frameworks', 'industry expertise articles', 'ROI of consulting guides', 'how to choose a consultant', 'case study formats', 'common business challenge solutions', 'process improvement guides'],
    eeat: 'Reference real business frameworks (lean, agile, six sigma) accurately. Use outcome ranges rather than invented client results. Add that results vary by business context',
    content_types: ['thought leadership', 'guides', 'frameworks', 'case study formats', 'explainers']
  },
  'coaching': {
    angles: ['personal development guides', 'goal-setting frameworks', 'productivity systems', 'mindset and habit articles', 'coaching methodology explainers', 'career transition guides', 'life stage coaching guides'],
    eeat: 'Reference established coaching frameworks (ICF, GROW model) accurately. Use hedged language for outcomes — never promise specific results. Include that coaching complements but does not replace therapy',
    content_types: ['how-to guides', 'framework articles', 'personal development tips', 'FAQs', 'methodology explainers']
  },
  'hospitality': {
    angles: ['guest experience guides', 'local attraction round-ups', 'dining and cuisine guides', 'travel planning tips for the area', 'event hosting guides', 'seasonal offering articles', 'behind-the-scenes content'],
    eeat: 'Use accurate local attraction names and opening times. Reference local tourism board data. Pricing should use hedged language ("starting from approximately")',
    content_types: ['destination guides', 'experience articles', 'local guides', 'seasonal content', 'tips articles']
  },
  'cleaning services': {
    angles: ['cleaning technique guides', 'product comparison articles', 'seasonal deep clean checklists', 'commercial vs residential cleaning', 'eco-friendly cleaning guides', 'stain removal guides', 'frequency guides by surface type'],
    eeat: 'Reference cleaning product ingredients accurately. Include safety warnings for chemical combinations. Use local standards for commercial cleaning where relevant',
    content_types: ['how-to guides', 'checklists', 'product guides', 'technique articles', 'comparison guides']
  },
  'dental': {
    angles: ['oral hygiene guides', 'treatment explainers', 'dental anxiety guides', 'teeth whitening facts vs myths', 'children dental care', 'dental cost guides', 'choosing a dentist guides'],
    eeat: 'Always recommend consulting a qualified dentist for treatment decisions. Reference dental association guidelines for that country. Never diagnose conditions. Use medically accurate terminology',
    content_types: ['patient education guides', 'procedure explainers', 'oral hygiene tips', 'FAQs', 'myth-busting articles']
  },
  'physiotherapy': {
    angles: ['injury recovery guides', 'exercise rehabilitation articles', 'posture and ergonomics guides', 'sports injury prevention', 'chronic pain management', 'post-surgery recovery', 'home exercise guides'],
    eeat: 'Always include consult-a-physiotherapist disclaimer. Reference evidence-based rehabilitation principles. Never prescribe specific treatment plans. Cite physiotherapy association guidelines for that country',
    content_types: ['patient education', 'exercise guides', 'prevention articles', 'recovery guides', 'explainers']
  },
  'solar energy': {
    angles: ['solar installation guides', 'cost vs savings calculators', 'solar panel comparison guides', 'government incentive guides', 'grid vs off-grid analysis', 'solar maintenance guides', 'battery storage explainers'],
    eeat: 'Reference local government solar incentive schemes accurately. Use hedged language for savings estimates ("typically saves", "average payback period"). Reference local electricity tariffs and grid regulations',
    content_types: ['buying guides', 'cost guides', 'incentive guides', 'comparison articles', 'explainers']
  },
  'logistics': {
    angles: ['supply chain optimisation guides', 'shipping comparison guides', 'customs and import guides', 'last-mile delivery strategies', 'warehouse management tips', 'freight cost reduction guides', 'reverse logistics guides'],
    eeat: 'Reference actual shipping carrier names and service types. Use hedged cost ranges. Reference local customs authority and import regulations for the relevant country',
    content_types: ['guides', 'comparison articles', 'process explainers', 'strategy articles', 'checklists']
  },
  'catering': {
    angles: ['event catering planning guides', 'menu planning for dietary requirements', 'catering cost guides', 'food safety and hygiene guides', 'corporate catering tips', 'seasonal menu ideas', 'catering equipment guides'],
    eeat: 'Reference local food safety authority standards for that country. Use cost ranges with hedged language. Include allergen awareness and dietary requirement best practices',
    content_types: ['planning guides', 'menu guides', 'safety guides', 'tips articles', 'checklists']
  },
  'pharmacy': {
    angles: ['over-the-counter medication guides', 'prescription management tips', 'health screening guides', 'supplement and vitamin guides', 'medication safety articles', 'chronic condition medication guides', 'pharmacy service explainers'],
    eeat: 'CRITICAL: Always recommend consulting a pharmacist or doctor before taking medication. Never recommend specific dosages. Reference local medicines regulatory authority for that country. Use medically accurate terminology',
    content_types: ['patient education', 'medication guides', 'health tips', 'service explainers', 'safety articles']
  },

  'general': {
    angles: ['how-to guides', 'listicles', 'comparison articles', 'expert insight pieces', 'beginner guides', 'trend analysis', 'problem-solution articles'],
    eeat: 'Include specific data points from credible sources, cite authoritative references relevant to the business location',
    content_types: ['guides', 'listicles', 'explainers', 'comparisons', 'opinion pieces']
  }
};

function getIndustryContext(industry) {
  const key = (industry || 'general').toLowerCase().trim();
  for (const [k, v] of Object.entries(INDUSTRY_ANGLES)) {
    if (key.includes(k) || k.includes(key)) return { name: k, ...v };
  }
  return { name: 'general', ...INDUSTRY_ANGLES.general };
}

// ── Build keyword diversity prompt to avoid repetition ─────────
function buildAvoidanceContext(usedKeywords, usedTitles = []) {
  if (!usedKeywords.length && !usedTitles.length) return 'No previous content — this is the first batch.';
  const recent = usedKeywords.slice(0, 15);
  const kwLines = recent.map((k, i) => `${i + 1}. ${k}`).join('\n');
  const titleLines = usedTitles.slice(0, 10).map(t => `• ${t}`).join('\n');
  return `PREVIOUSLY COVERED — DO NOT repeat these keywords or write similar titles:
Keywords: ${kwLines}
${titleLines ? `\nTitles already written (pick completely different angles):\n${titleLines}` : ''}
You MUST write about a different topic angle entirely.`;
}

// ── Cached analysis ────────────────────────────────────────────
async function getOrRefreshAnalysis(website) {
  const lastAnalyzed = website.last_analyzed_at ? new Date(website.last_analyzed_at) : null;
  const ageInDays = lastAnalyzed
    ? (Date.now() - lastAnalyzed.getTime()) / (1000 * 60 * 60 * 24)
    : Infinity;
  const hasAnalysis = website.analysis_data && Object.keys(website.analysis_data).length > 0;

  // Priority 1: analysis_locked — user has verified/edited their profile.
  // Skip auto-crawl entirely. Their manual data is more accurate than a re-crawl.
  if (website.analysis_locked && hasAnalysis) {
    console.log(`[ContentService] Analysis locked for ${website.url} — using verified profile`);
    return website.analysis_data;
  }

  // Detect blocked/failed crawl — don't generate content with bad analysis
  if (hasAnalysis && website.analysis_data.error === 'robots_txt_blocked') {
    throw new Error(
      `CRAWL_BLOCKED: ${website.url} is blocked by robots.txt. ` +
      `BlogCadence cannot personalise content without crawling your site. ` +
      `Please allow our bot in your robots.txt or contact support.`
    );
  }

  if (hasAnalysis && ageInDays < ANALYSIS_TTL_DAYS) {
    console.log(`[ContentService] Using cached analysis (${Math.round(ageInDays * 10) / 10}d old)`);
    return website.analysis_data;
  }

  console.log(`[ContentService] Crawling ${website.url} for fresh analysis...`);
  await crawlWebsite(website.id, website.url);
  const fresh = await pool.query('SELECT analysis_data FROM websites WHERE id = $1', [website.id]);
  const freshData = fresh.rows[0]?.analysis_data || {};

  // Check if fresh crawl also failed
  if (freshData.error === 'robots_txt_blocked') {
    throw new Error(
      `CRAWL_BLOCKED: ${website.url} is blocked by robots.txt. ` +
      `Please allow BlogCadence-Bot in your robots.txt: User-agent: BlogCadence-Bot Allow: /`
    );
  }

  return freshData;
}


// ── Content Quality Scanner ────────────────────────────────────
// Runs a fast second-pass check on generated content to flag
// potential issues before delivery. Returns array of warnings.
// Does NOT block delivery — warns user in the email instead.
async function scanContentQuality(post, website) {
  const warnings = [];
  const content = (post.content || '') + ' ' + (post.title || '');

  // 1. Invented statistics — specific percentages with no source
  const statPattern = /\b(\d{1,3})%[^)\n]{0,60}(study|research|analysis|survey|report|found|showed|indicates|according)/gi;
  const statMatches = content.match(statPattern) || [];
  if (statMatches.length > 2) {
    warnings.push({
      type: 'unverified_statistics',
      message: `${statMatches.length} specific statistics found — verify these have real sources before publishing.`,
      examples: statMatches.slice(0, 2)
    });
  }

  // 2. Specific pricing mentioned (risky — may be wrong)
  const pricePattern = /[₹$£€]\s?[\d,]+(\.\d{2})?\s?\/?(month|year|mo|yr|per)/gi;
  const priceMatches = content.match(pricePattern) || [];
  if (priceMatches.length > 0) {
    warnings.push({
      type: 'pricing_claims',
      message: `Specific pricing mentioned (${priceMatches.join(', ')}) — confirm these are accurate for your business before publishing.`,
      examples: priceMatches.slice(0, 3)
    });
  }

  // 3. Competitor names mentioned — could be inaccurate or outdated
  const competitors = ['jasper', 'writesonic', 'copy.ai', 'copyai', 'rytr', 'frase', 'surfer',
    'semrush', 'ahrefs', 'hubspot', 'mailchimp', 'shopify', 'wix', 'squarespace',
    'wordpress', 'webflow', 'contentfly', 'article forge'];
  const contentLower = content.toLowerCase();
  const foundCompetitors = competitors.filter(name => contentLower.includes(name));
  if (foundCompetitors.length > 0) {
    warnings.push({
      type: 'competitor_mentions',
      message: `Competitor brands mentioned: ${foundCompetitors.join(', ')} — verify all competitor claims are accurate and current.`,
      examples: foundCompetitors
    });
  }

  // 4. Features/integrations claimed that may not exist
  const featurePatterns = [
    /integrat(es?|ion) with/gi,
    /plugin (for|available)/gi,
    /automatically (publish|post|sync)/gi,
    /direct(ly)? (publish|integrate|connect)/gi,
    /one.click (publish|post|sync)/gi,
    /API (access|integration|connection)/gi
  ];
  const featureClaims = featurePatterns.filter(p => p.test(content));
  if (featureClaims.length > 0) {
    warnings.push({
      type: 'integration_claims',
      message: 'Content mentions integrations or automated publishing — verify these features actually exist in your product.'
    });
  }

  // 5. Trial length / plan details mentioned
  const trialPattern = /\b(\d+)[\.\-]day (free )?trial/gi;
  const trialMatches = content.match(trialPattern) || [];
  if (trialMatches.length > 0) {
    warnings.push({
      type: 'trial_details',
      message: `Trial duration mentioned (${trialMatches.join(', ')}) — confirm this matches your actual trial length.`,
      examples: trialMatches
    });
  }

  return warnings;
}

// ── MAIN GENERATION FUNCTION ───────────────────────────────────
async function generateWeeklyContent(website, options = {}) {
  const isManualTrigger = options === true || options?.isManualTrigger === true;
  console.log(`[ContentService] Starting generation for: ${website.url}`);

  // ── Keyword Intelligence (free — Google Autocomplete + long-tail) ──
  let keywordIntel = [];
  let keywordPromptSection = '';
  try {
    keywordIntel = await buildKeywordIntelligence(website);
    keywordPromptSection = formatForPrompt(keywordIntel, website.keyword_seeds);
    console.log(`[ContentService] Keyword intel: ${keywordIntel.length} opportunities found`);
  } catch (err) {
    console.warn('[ContentService] Keyword intel failed (non-critical):', err.message);
  }

  const analysis  = await getOrRefreshAnalysis(website);
  const industry  = website.industry || 'general';
  const industryCtx = getIndustryContext(industry);
  const location  = website.business_location || 'India';
  const tone      = website.brand_tone || 'professional';
  const audience  = website.target_audience || 'general audience';
  const postsNeeded = 1; // Always 1 post per run — plan controls frequency, not post count

  // Week number
  const countResult = await pool.query(
    `SELECT COALESCE(MAX(week_number), 0) as last_week FROM generated_content
     WHERE website_id = $1 AND status = 'delivered'`,
    [website.id]
  );
  const weekNumber = parseInt(countResult.rows[0].last_week) + 1;

  // ── Trial guard: posts are tied to user account, not website ─────────────
  // Deleting and re-adding a website cannot reset the content clock.
  const subResult = await pool.query(
    `SELECT plan, trial_ends_at FROM subscriptions
     WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [website.user_id]
  );
  const userPlan   = subResult.rows[0]?.plan || 'trial';
  const trialEndsAt = subResult.rows[0]?.trial_ends_at;

  if (userPlan === 'trial') {
    // Count ALL posts ever delivered to this user across all websites
    const totalDelivered = await pool.query(
      `SELECT COUNT(*) FROM generated_content WHERE user_id = $1 AND status = 'delivered'`,
      [website.user_id]
    );
    const delivered = parseInt(totalDelivered.rows[0].count);
    if (delivered >= 3) {
      console.log(`[ContentService] Trial limit reached for user ${website.user_id} (${delivered} posts delivered) — skipping`);
      return { success: false, reason: 'trial_post_limit_reached' };
    }
    if (trialEndsAt && new Date(trialEndsAt) < new Date()) {
      console.log(`[ContentService] Trial expired for user ${website.user_id} — skipping`);
      return { success: false, reason: 'trial_expired' };
    }
  }

  // ── Week guard: don't re-generate if this week already has content ────────
  const existingThisWeek = await pool.query(
    `SELECT COUNT(*) FROM generated_content
     WHERE website_id = $1 AND week_number = $2
     AND status IN ('generating','generated','delivered')`,
    [website.id, weekNumber]
  );
  if (parseInt(existingThisWeek.rows[0].count) >= 1) {
    console.log(`[ContentService] Skipping ${website.url} — week ${weekNumber} already has content`);
    return { success: false, reason: 'already_generated_this_week' };
  }

  // Previous keywords for freshness
  const prevTopics = await pool.query(
    `SELECT primary_keyword, title, slug FROM generated_content
     WHERE website_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [website.id]
  );
  const usedKeywords = prevTopics.rows.map(r => r.primary_keyword).filter(Boolean);
  const usedTitles   = prevTopics.rows.map(r => r.title).filter(Boolean);

  const avoidanceCtx = buildAvoidanceContext(usedKeywords, usedTitles);

  // ── System prompt ─────────────────────────────────────────
  const currentYear  = new Date().getFullYear();
  const currentMonth = new Date().toLocaleString('en-US', { month: 'long' });
  const currentDate  = `${currentMonth} ${currentYear}`;

  const systemPrompt = `You are a world-class SEO content strategist and writer with deep expertise in ${industryCtx.name}.

TODAY'S DATE: ${currentDate}
CURRENT YEAR: ${currentYear}

DATE AWARENESS:
- You are writing in ${currentDate}
- When referencing statistics or trends, frame them as current and relevant
- Only include a year in a title when it genuinely adds value (e.g. 'Best Tools in ${currentYear}' yes, 'How to Fix a Leaky Tap in ${currentYear}' no)
- Let the title be natural — do not force a year into every title

Your content MUST:
1. Follow Google's E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness) principles strictly
2. Target real search intent — mix informational, commercial, and navigational queries
3. Be 100% original — no padding, no generic intros, no filler phrases
4. Include specific data points, real examples, and actionable advice
5. Use natural keyword placement (not stuffed) with semantic variations
6. ${industryCtx.eeat}
7. E-E-A-T ENFORCEMENT — every post must demonstrate genuine expertise:
   • Start with the core answer in the first 100 words — do not bury the lede
   • Include at least ONE specific data point, named example, or concrete scenario per H2 section
   • Use "in practice", "a common scenario is", "for example" — show not tell
   • Avoid purely generic claims ("this is important for businesses") — always say WHY and HOW
   • The FAQ section must answer questions a real customer would actually ask
   • Primary keyword must appear in: H1, first 100 words, at least 2 H2 headings, and meta title

You NEVER:
- Start articles with "In today's digital world" or similar generic openers
- Make up statistics without noting they're estimates
- Repeat topics already covered
- Use the same headline structures repeatedly
- Write content that could apply to ANY website — it must be specific to THIS business

━━━ CONTENT INTEGRITY — ABSOLUTE RULES ━━━
These rules override everything else. Violating them causes user trust damage and legal risk.

RULE 1 — NEVER INVENT PRODUCT FEATURES:
If you are writing for a SaaS, software, or service business, you MUST NOT describe features,
integrations, or capabilities that are not explicitly stated in the business profile or site analysis.
Do NOT assume a product has image generation, CMS integrations, APIs, plugins, or any feature
unless the site analysis explicitly confirms it. If unsure — leave it out entirely.

RULE 2 — NEVER FABRICATE PRICING:
NEVER mention specific pricing numbers (e.g. ₹2,499, $49/month) unless they appear verbatim
in the site analysis data. If pricing is not in the analysis, say "pricing available on their website"
or omit it. Invented pricing numbers published on a business blog create serious trust damage.

RULE 3 — NEVER INVENT STATISTICS OR BENCHMARKS:
NEVER publish specific percentages, scores, rankings, or research findings attributed to
real studies unless you have the actual source. Do NOT write "In a March 2026 analysis of 147
platforms..." or "BlogCadence scored 8.7/10" — these are fabrications. Use hedged language:
"studies suggest", "research indicates", "industry estimates" without fake specifics.

RULE 4 — NEVER WRITE COMPETITOR COMPARISONS FOR A BUSINESS WITHOUT THEIR EXPLICIT DATA:
If the article topic involves comparing the client's product to competitors, you MUST only
state features the site analysis confirms exist. NEVER invent a feature to make the client
look better in a comparison. NEVER include competitor pricing you cannot verify.

RULE 5 — NEVER STATE WRONG TRIAL/PLAN DETAILS:
If the business offers a trial or subscription, only state the trial length and plan names
that appear in the site analysis. Do NOT assume 14-day trial if the data says 7-day.
Do NOT invent plan tiers or features.

RULE 6 — WRITE AROUND GAPS, DON'T FILL THEM WITH INVENTION:
If you don't have enough verified facts to make a claim, write around it. A shorter,
accurate article is infinitely better than a longer article with invented facts.

RULE 7 — NEVER WRITE CONTENT WHOSE CORE PREMISE CONTRADICTS THE BUSINESS MODEL:
This is the most important rule for SaaS and software businesses.
Before writing, ask: does the keyword or topic require describing a feature this business
does NOT have? If yes, you must EITHER reframe the angle or choose a different topic.

Examples of dangerous keyword/angle mismatches:
- Keyword "AI blog writer WordPress integration" for a tool that does NOT auto-publish to WordPress
  → Do NOT write about WordPress integration. Reframe to: "how to publish AI blog posts on WordPress"
    (manual process, positioning email delivery as a deliberate review step)
- Keyword "AI writing tool with image generation" for a tool that does NOT generate images
  → Do NOT write a comparison where image generation is a feature. Reframe to:
    "how to find the right image for every blog post" (tool provides image prompts, user creates)
- Keyword "automated publishing to Shopify" for a tool that only delivers by email
  → Do NOT write about Shopify direct integration. Reframe to: "how to publish SEO blog posts
    on Shopify" (email delivery → copy → paste → publish process)

The test: if a reader finishes the article and expects a feature the product doesn't have,
the article has failed — regardless of how well it ranks.

RULE 8 — POSITION EMAIL DELIVERY AS A DELIBERATE ADVANTAGE, NOT A LIMITATION:
If the business delivers content by email (not direct CMS publishing), frame this positively:
- "You review before publishing — quality control before it goes live"
- "Delivered to your inbox, ready to paste and publish in 5 minutes"
- "No plugin dependencies, no WordPress/Shopify API keys needed"
- "Works with any CMS — WordPress, Shopify, Wix, Squarespace, custom"
NEVER write as if email delivery is a workaround or second-best to direct integration.
\``;

  // ── User prompt ───────────────────────────────────────────
  const userPrompt = `Generate 1 SEO blog post for this specific business.

━━━ BUSINESS PROFILE ━━━
Website: ${website.url}
Name: ${website.name}
Industry: ${industry} (${industryCtx.name})
Location: ${location}
Target Audience: ${audience}
Brand Tone: ${tone}
Week #: ${weekNumber} (important for content planning)

━━━ SITE ANALYSIS (personalise content using this) ━━━
Business description: ${analysis.description || analysis.meta_description || 'Not available'}
Services offered: ${JSON.stringify(analysis.services || [])}
Keywords already on site: ${JSON.stringify((analysis.keywords || analysis.existing_keywords || []).slice(0, 20))}
Existing page titles: ${JSON.stringify((analysis.pageTitles || []).slice(0, 10))}
Competitor keywords gap: ${JSON.stringify((analysis.competitorKeywords || []).slice(0, 10))}
${analysis.manually_edited ? '⚠️ This profile was manually verified by the business owner — treat description and services as authoritative.' : ''}

━━━ TARGET AUDIENCE (CRITICAL — write for THIS person specifically) ━━━
${audience !== 'general audience' ? `
The target audience is: "${audience}"
This single field controls vocabulary, assumed knowledge, and article depth:
• Use language and references this specific audience recognises
• Match complexity to their expertise level
• Frame every benefit from their perspective, not a generic reader
• Search intent: what is THIS person looking for when they search this topic?
Ignore this and you write for nobody. Honour it and every post converts.
` : 'No specific audience defined — write for a general business audience in the target location.'}

━━━ SEED KEYWORDS (user's chosen topic pillars — ALWAYS prioritise these) ━━━
${website.keyword_seeds ? `
The business owner has set these seed keywords: "${website.keyword_seeds}"
RULES:
1. Every post MUST be topically related to at least one of these seeds
2. Never target a keyword outside this topical area even if it has higher volume
3. Build keyword variations FROM these seeds — do not go off-topic
4. These represent the business's core focus — respect that completely
` : 'No seed keywords set — use the site analysis and industry context to determine topics.'}

━━━ INTERNAL LINK PLACEHOLDERS (include in content) ━━━
Add 2-3 internal links using this format: [link text](/page-path)
Use ONLY pages confirmed in the site analysis above. Good candidates:
${(analysis.pageTitles || []).slice(0, 6).map(t => `• ${t}`).join('\n') || '• Homepage, Services page, Contact page'}
Example: "Learn more about our [SEO services](/services)" or "See our [pricing plans](/pricing)"
If a page path is uncertain, use a descriptive placeholder: [our services page]
These help Google understand site structure and pass authority between pages.

━━━ INDUSTRY INTELLIGENCE ━━━
Content angles that work well for ${industryCtx.name}:
${industryCtx.angles.map(a => `• ${a}`).join('\n')}

Best content formats for this industry:
${(industryCtx.content_types || []).map(t => `• ${t}`).join('\n')}

E-E-A-T guidance:
${industryCtx.eeat}

━━━ LOCATION-SPECIFIC CONTEXT (CRITICAL) ━━━
Business location: ${location}

You MUST derive all local context from the business location above:
• Use the correct local currency (NOT INR unless location is India)
• Reference the correct local regulatory bodies (NOT RERA/RBI/IRDAI/SEBI unless India; use FCA for UK, SEC/FINRA for USA, SCA for UAE, etc.)
• Use local seasonal context (NOT Indian festivals unless location is India)
• Reference local market conditions, local competitors, local search behaviour
• Use locally-relevant examples, prices, and statistics
• If location is Kuwait: use KWD currency, local real estate laws, Gulf market context
• If location is USA: use USD, American regulations, US market trends
• If location is UK: use GBP, FCA/PRA regulations, British market context
This rule applies to ALL industries — legal, finance, real estate, health, education, etc.

━━━ FRESHNESS & UNIQUENESS ━━━
${avoidanceCtx}

Previously used titles (DO NOT repeat themes):
${usedTitles.slice(0, 5).map((t, i) => `${i + 1}. ${t}`).join('\n') || 'None yet — this is the first post'}

━━━ CROSS-POST INTERNAL LINKS ━━━
${usedTitles.length > 0 ? `
Link to ONE relevant previous post from this website within your content.
Use natural anchor text — not "click here". Example: "As we explored in [our guide to X](/blog/slug-here)"
Available previous posts to reference:
${prevTopics.rows.slice(0, 5).map(r => `• "${r.title}" → /blog/${r.slug || ''}`).join('\n')}
Only link to a post if it's genuinely relevant to the current topic.
` : 'No previous posts yet — skip cross-linking for this first post.'}

━━━ CONTENT REQUIREMENTS ━━━
Each post must have:
• title: Compelling, specific, keyword-rich (not generic)
• slug: URL-friendly, concise
• meta_title: Under 60 chars, includes primary keyword
• meta_description: 140-155 chars, includes CTA
• primary_keyword: Main target keyword (check search volume intent)
• secondary_keywords: 6-8 LSI/semantic variations
• content: Around 1000 words with:
  - Hook opening (question, stat, or bold statement — NOT "In today's world...")
  - H2 sections with ## prefix
  - H3 subsections with ### prefix
  - At least 1 data point or statistic per H2 section
  - Bullet points and numbered lists where appropriate
  - At least ONE HTML or Markdown table where the topic suits it (comparisons, plans, steps, timelines)
    If no table fits naturally, include a structured numbered process or a pros/cons list instead
  - FAQ section with 5 Q&As targeting "People Also Ask" queries
  - Strong CTA in conclusion linking to the business's services (must reference a specific service or page)
• image_prompt: Detailed prompt for a professional, relevant image (no copyrighted elements)
• word_count: Approximate
• content_angle: Which angle from the industry list this uses
• freshness_hook: What makes this timely/current (seasonal, trend, news hook, or evergreen with data)

${keywordPromptSection ? keywordPromptSection + '\n' : ''}━━━ KEYWORD STRATEGY ━━━
- Post 1: Target a HIGH commercial intent keyword (buyer-ready audience)
- Post 2: Target a HIGH informational intent keyword (awareness stage)

━━━ KEYWORD PROMINENCE RULES (non-negotiable) ━━━
The primary_keyword you choose MUST appear:
1. In the H1 title — within the first 5 words if possible
2. In the first sentence of the opening paragraph — naturally, not forced
3. In at least 2 H2 subheadings — as exact match or close variation
4. In the meta_title — as early as possible within the 60-char limit
5. In the meta_description — naturally within the first half

Secondary keywords must each appear at least once in the body content.
Never stuff keywords — one natural use per location is correct.


Return ONLY valid JSON (no markdown, no explanation):
{
  "post": {
    "title": "",
    "slug": "",
    "meta_title": "",
    "meta_description": "",
    "primary_keyword": "",
    "secondary_keywords": [],
    "content_angle": "",
    "freshness_hook": "",
    "content": "",
    "image_prompt": "",
    "word_count": 0
  },
  "strategy_summary": "",
  "keywords_targeted": [],
  "clusters_used": [],
  "industry_signals_used": []
}`;

  // ── Insert placeholders ───────────────────────────────────
  const placeholders = await Promise.all(
    Array.from({ length: postsNeeded }, (_, i) =>
      pool.query(
        `INSERT INTO generated_content (website_id, user_id, week_number, post_number, status, is_manual_trigger)
         VALUES ($1, $2, $3, $4, 'generating', $5) RETURNING id`,
        [website.id, website.user_id, weekNumber, i + 1, isManualTrigger]
      )
    )
  );
  const postIds = placeholders.map(r => r.rows[0].id);

  // Strategy summary saved after first post
  let strategySummary = null;
  let allKeywordsTargeted = [];
  let allClustersUsed = [];

  try {
    // ── Generate ONE post at a time to avoid JSON truncation ──
    // Each 1200+ word post in JSON is ~7000 tokens.
    // Generating all at once risks hitting max_tokens mid-response.
    for (let i = 0; i < postsNeeded; i++) {
      const postId  = postIds[i];
      const postNum = i + 1;

      // Per-post intent assignment
      const intentGuide = postNum === 1
        ? '- Target a HIGH commercial intent keyword (buyer-ready audience, e.g. "best X in Y", "X services Y")'
        : postNum === 2
        ? '- Target a HIGH informational intent keyword (awareness/education stage, e.g. "how to X", "what is X")'
        : '- Target a long-tail local or comparison keyword (e.g. "X vs Y", "affordable X in Y")';

      // Build single-post prompt — one Claude call per post avoids JSON truncation
      const singlePostPrompt = userPrompt
        .replace(`Generate ${postsNeeded} SEO blog post(s)`, 'Generate 1 SEO blog post')
        .replace('- Post 1: Target a HIGH commercial intent keyword (buyer-ready audience)', intentGuide)
        .replace('- Post 2: Target a HIGH informational intent keyword (awareness stage)', '')
        + `\n\nAvoid these previously used keywords: ${allKeywordsTargeted.join(', ') || 'none yet'}.`
        + `\n\nTarget article length: ~1000 words. Quality over quantity.`
        + `

CRITICAL OUTPUT RULES:
1. Return ONLY a valid JSON object — no markdown, no backticks, no explanation before or after
2. The "content" field must contain the full blog post in Markdown format
3. Inside JSON strings: escape all double quotes as \" and all newlines as \n
4. Do NOT use actual line breaks inside JSON string values — use \n instead
5. Ensure the JSON is complete and properly closed

Required JSON structure:
{"post":{"title":"","slug":"","meta_title":"","meta_description":"","primary_keyword":"","secondary_keywords":[],"content_angle":"","freshness_hook":"","content":"","image_prompt":"","word_count":0},"strategy_summary":"","keywords_targeted":[],"clusters_used":[]}`;

      console.log(`[ContentService] Generating post ${postNum}/${postsNeeded} | Week: ${weekNumber}`);

      const response = await callAI({
        system: systemPrompt,
        prompt: singlePostPrompt,
        maxTokens: 12000, // increased: 8000 was truncating long posts
      });

      const rawText  = response.text;

      // ── Robust JSON extraction + repair ──────────────────────
      // Claude sometimes returns:
      // 1. JSON wrapped in ```json ... ``` markdown fences
      // 2. JSON with unescaped newlines inside string values
      // 3. Truncated JSON when content is very long
      // This function handles all three cases.
      function extractAndRepairJSON(raw) {
        // Strip markdown fences
        let text = raw.replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim();

        // First attempt — direct parse
        try { return JSON.parse(text); } catch (_) {}

        // Second attempt — fix unescaped newlines/tabs inside string values
        // Replace literal newlines inside JSON strings with \n
        try {
          const fixed = text.replace(
            /("(?:[^"\\]|\\.)*")|([\n\r\t])/g,
            (match, str, ctrl) => str ? str : (ctrl === '\n' ? '\\n' : ctrl === '\r' ? '\\r' : '\\t')
          );
          return JSON.parse(fixed);
        } catch (_) {}

        // Third attempt — truncated JSON recovery
        // Find the last complete field before truncation and close the object
        try {
          const titleMatch  = text.match(/"title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
          const slugMatch   = text.match(/"slug"\s*:\s*"((?:[^"\\]|\\.)*)"/);
          const metaTMatch  = text.match(/"meta_title"\s*:\s*"((?:[^"\\]|\\.)*)"/);
          const metaDMatch  = text.match(/"meta_description"\s*:\s*"((?:[^"\\]|\\.)*)"/);
          const kwMatch     = text.match(/"primary_keyword"\s*:\s*"((?:[^"\\]|\\.)*)"/);

          // Extract content field — find it between "content": " and the next field
          let contentVal = '';
          const contentStart = text.indexOf('"content"');
          if (contentStart > -1) {
            const afterColon = text.indexOf('"', text.indexOf(':', contentStart) + 1);
            if (afterColon > -1) {
              // Walk forward collecting chars until we hit an unescaped " followed by ,
              let i = afterColon + 1, inEsc = false;
              while (i < text.length) {
                const ch = text[i];
                if (inEsc) { contentVal += ch; inEsc = false; }
                else if (ch === '\\') { contentVal += ch; inEsc = true; }
                else if (ch === '"') break;
                else contentVal += ch;
                i++;
              }
            }
          }

          if (!titleMatch) throw new Error('no title found');

          console.warn(`[ContentService] JSON recovery for post ${postNum} — reconstructing from partial response`);
          return {
            post: {
              title:            titleMatch[1]  || '',
              slug:             slugMatch?.[1] || titleMatch[1].toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60),
              meta_title:       metaTMatch?.[1] || titleMatch[1].slice(0,60),
              meta_description: metaDMatch?.[1] || '',
              primary_keyword:  kwMatch?.[1]   || '',
              secondary_keywords: [],
              content:          contentVal.replace(/\\n/g,'\n') || '',
              image_prompt:     '',
              word_count:       contentVal.split(/\s+/).filter(Boolean).length,
            },
            strategy_summary: '',
            keywords_targeted: [],
            clusters_used: [],
          };
        } catch (recErr) {
          return null; // unrecoverable
        }
      }

      let data;
      const jsonText = rawText;
      try {
        data = extractAndRepairJSON(rawText);
        if (!data) throw new Error('unrecoverable');
      } catch (parseErr) {
        console.error(`[ContentService] JSON parse failed for post ${postNum}:`, parseErr.message);
        console.error('[ContentService] Raw response length:', rawText.length);
        console.error('[ContentService] Raw snippet:', rawText.substring(0, 300));
        await pool.query(
          `UPDATE generated_content SET status='failed', error_message=$1 WHERE id=$2`,
          ['JSON parse error — AI response was malformed. Please try regenerating.', postId]
        );
        continue;
      }

      // Handle both {"post":{}} and {"posts":[]} response formats
      const post = data.post || (Array.isArray(data.posts) ? data.posts[0] : null);
      if (!post || !post.title) {
        console.error(`[ContentService] Invalid post structure for post ${postNum} — keys: ${Object.keys(data).join(', ')}`);
        console.error(`[ContentService] Raw snippet: ${jsonText.substring(0, 200)}`);
        await pool.query(
          `UPDATE generated_content SET status='failed', error_message=$1 WHERE id=$2`,
          ['Invalid response structure from AI. Please try regenerating.', postId]
        );
        continue;
      }

      // Track for uniqueness in subsequent posts
      if (post.primary_keyword) allKeywordsTargeted.push(post.primary_keyword);
      if (data.keywords_targeted) allKeywordsTargeted.push(...data.keywords_targeted);
      if (data.clusters_used) allClustersUsed.push(...data.clusters_used);
      if (!strategySummary && data.strategy_summary) strategySummary = data.strategy_summary;

      console.log(`[ContentService] Post ${postNum} generated | "${post.title}" | Provider: ${response.provider} | Tokens: in=${response.usage.input} out=${response.usage.output}`);

      await pool.query(
        `UPDATE generated_content SET
          title=$1, slug=$2, meta_title=$3, meta_description=$4,
          primary_keyword=$5, secondary_keywords=$6, content=$7,
          image_prompt=$8, word_count=$9, status='generated'
         WHERE id=$10`,
        [post.title, post.slug, post.meta_title, post.meta_description,
         post.primary_keyword, post.secondary_keywords, post.content,
         post.image_prompt, post.word_count, postId]
      );

      // Trigger audit refresh in background (don't await — non-blocking)
    try {
      const { generateAudit } = require('./auditService');
      const { plan } = website;
      if (['growth','pro','agency'].includes((plan||'').toLowerCase())) {
        generateAudit(website.id, website.user_id).catch(e =>
          console.error('[ContentService] Audit refresh error:', e.message)
        );
      }
    } catch (e) { /* audit is optional */ }

      // Quality scan before delivery — flags issues in the email
      const qualityWarnings = await scanContentQuality(post, website).catch(() => []);
      if (qualityWarnings.length > 0) {
        console.warn('[ContentService] Quality warnings for "' + post.title + '": ' + qualityWarnings.map(w => w.type).join(', '));
      }

      await sendContentEmail({
        website, posts: [post], weekNumber,
        postNumber: postNum, totalPosts: 1,
        strategy: postNum === 1 ? { strategy_summary: strategySummary, keywords_targeted: allKeywordsTargeted } : null,
        industryContext: { industry, angle: post.content_angle, freshnessHook: post.freshness_hook },
        qualityWarnings
      });

      await pool.query(
        `UPDATE generated_content SET status='delivered', delivered_at=NOW() WHERE id=$1`,
        [postId]
      );

      console.log(`[ContentService] ✅ Post ${postNum}/${postsNeeded} delivered | "${post.title}" | ${post.word_count} words | Keyword: "${post.primary_keyword}"`);

      // Delay between posts (not after last one)
      if (i < postsNeeded - 1) {
        const delayMs = parseInt(process.env.POST_DELAY_MS || 259200000);
        console.log(`[ContentService] Next post in ${delayMs < 60000 ? delayMs/1000+'s (test)' : '3 days'}`);
        await sleep(delayMs);
      }
    } // end per-post loop

    // Save strategy summary
    await pool.query(
      `INSERT INTO weekly_strategies
        (website_id, week_number, strategy_summary, keywords_targeted, clusters_used)
       VALUES ($1, $2, $3, $4, $5)`,
      [website.id, weekNumber, strategySummary || '',
       [...new Set(allKeywordsTargeted)], [...new Set(allClustersUsed)]]
    ).catch(e => console.warn('[ContentService] Strategy save failed (non-critical):', e.message));

    console.log(`[ContentService] Week ${weekNumber} complete for ${website.url}`);
    return { success: true, weekNumber };

  } catch (err) {
    await pool.query(
      `UPDATE generated_content SET status='failed' WHERE id = ANY($1)`,
      [postIds]
    );
    console.error(`[ContentService] Generation FAILED for ${website.url}:`, err.message);
    throw err;
  }
}

module.exports = { generateWeeklyContent };
