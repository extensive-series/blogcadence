import React, { useState } from 'react'
import SEO from '../components/SEO'
import DashboardLayout from '../components/DashboardLayout'
import { useAuth } from '../context/AuthContext'
import {
  BookOpen, Zap, CreditCard, Globe, Search, FileText,
  ChevronDown, ChevronUp, ExternalLink, CheckCircle,
  AlertCircle, TrendingUp, Clock, Star, Lightbulb
} from 'lucide-react'

// ── Tip categories ─────────────────────────────────────────────
const CATEGORIES = [
  { id: 'getting-started', label: 'Getting Started',  icon: Zap,        color: 'blue'   },
  { id: 'seo',             label: 'SEO & Keywords',   icon: Search,     color: 'green'  },
  { id: 'content',         label: 'Using Your Posts', icon: FileText,   color: 'purple' },
  { id: 'subscription',    label: 'Billing & Plans',  icon: CreditCard, color: 'amber'  },
  { id: 'websites',        label: 'Managing Websites',icon: Globe,      color: 'teal'   },
]

const COLOR_MAP = {
  blue:   { bg: 'bg-blue-50',   border: 'border-blue-200',  icon: 'text-blue-600',  badge: 'bg-blue-100 text-blue-700'  },
  green:  { bg: 'bg-green-50',  border: 'border-green-200', icon: 'text-green-600', badge: 'bg-green-100 text-green-700' },
  purple: { bg: 'bg-purple-50', border: 'border-purple-200',icon: 'text-purple-600',badge: 'bg-purple-100 text-purple-700'},
  amber:  { bg: 'bg-amber-50',  border: 'border-amber-200', icon: 'text-amber-600', badge: 'bg-amber-100 text-amber-700' },
  teal:   { bg: 'bg-teal-50',   border: 'border-teal-200',  icon: 'text-teal-600',  badge: 'bg-teal-100 text-teal-700'  },
}

// ── All tips ───────────────────────────────────────────────────
const TIPS = [

  // ── Getting Started ────────────────────────────────
  {
    id: 'gs-1', category: 'getting-started', priority: 1,
    title: 'Your first post arrives within 24 hours',
    summary: 'After adding a website, your first post is generated immediately — check your email inbox.',
    detail: `BlogCadence crawls your website the moment you add it, builds a keyword strategy, and generates your first post automatically.

You don't need to do anything — just wait for the email. It typically arrives within 24 hours. The email will contain:
• Full article text (copy-paste ready)
• Title and URL slug
• Meta title and meta description
• Primary and secondary keywords
• An AI image prompt (use with Midjourney, DALL·E, or any AI image tool)

Once you receive it, paste it into WordPress, Shopify, Wix, or any CMS and publish.`,
    tip: 'Check your spam folder if you don\'t see the email — add contact@blogcadence.com to your contacts to prevent this.',
  },

  {
    id: 'gs-2', category: 'getting-started', priority: 2,
    title: 'Add your website delivery email correctly',
    summary: 'Content is delivered to the email on your website record — make sure it\'s the right inbox.',
    detail: `By default, content is delivered to the email address you registered with. But you can set a different delivery email per website — useful if you manage content for clients or have a dedicated content inbox.

To change it:
1. Go to Websites page
2. Click the edit (pencil) icon on any website
3. Update the "Delivery Email" field
4. Save changes

The next post will be delivered to the new address.`,
    tip: 'Use a shared inbox (like content@yourbusiness.com) if multiple people review posts before publishing.',
  },

  {
    id: 'gs-3', category: 'getting-started', priority: 3,
    title: 'Set up Google Search Console immediately',
    summary: 'Without Search Console, Google takes longer to find and index your new posts.',
    detail: `Google Search Console tells Google your new pages exist — without it, Google discovers your posts by randomly crawling your site, which can take weeks.

Setup takes 5 minutes:
1. Go to search.google.com/search-console
2. Add your website and verify ownership (HTML tag is easiest)
3. Submit your sitemap (usually yourdomain.com/sitemap.xml)

After setup, Google starts indexing your new posts within days instead of weeks. You can also see which posts are appearing in search results and what queries they're ranking for.`,
    link: 'https://search.google.com/search-console',
    linkLabel: 'Open Google Search Console →',
    tip: 'After publishing each post, paste its URL into the URL Inspection tool in Search Console and click "Request Indexing" for fastest results.',
  },

  {
    id: 'gs-4', category: 'getting-started', priority: 4,
    title: 'Publish every post, even if it\'s not perfect',
    summary: 'A published post that ranks for 20 searches beats an unpublished draft indefinitely.',
    detail: `The biggest mistake new users make is sitting on posts, editing them forever, or deleting ones they think are "too basic."

Here's the truth about SEO:
• Google can't rank content that isn't published
• A simple 1,000-word post targeting a low-competition keyword can drive steady traffic for years
• Content compounds — older posts keep rising as your domain authority grows with each new post

Your job is to review for factual accuracy (especially statistics and pricing), add any business-specific details only you would know, and publish. Don't aim for perfection — aim for consistency.`,
    tip: 'Even adding one personal sentence or real example from your business significantly improves E-E-A-T signals that Google rewards.',
  },

  // ── SEO & Keywords ─────────────────────────────────
  {
    id: 'seo-1', category: 'seo', priority: 1,
    title: 'How BlogCadence picks keywords for your posts',
    summary: 'We use live Google Autocomplete data — the same source Google uses for search suggestions.',
    detail: `Before writing each post, BlogCadence queries Google's Autocomplete API with keyword seeds derived from your website's industry and services.

This means your posts target what people are actually searching for right now — not guesses or stale keyword databases.

The system targets:
• Post 1: High commercial intent keywords ("best X in Y", "X services near me") — buyer-ready searches
• Post 2+: Informational intent ("how to X", "what is X") — awareness and trust building

Both types matter. Commercial keywords convert visitors into leads. Informational keywords build authority and bring in top-of-funnel traffic that eventually converts.`,
    tip: 'To influence keyword direction, add specific services or products in your website\'s "keyword seeds" field when editing the website.',
  },

  {
    id: 'seo-2', category: 'seo', priority: 2,
    title: 'SEO results take 4–12 weeks — here\'s what to expect',
    summary: 'Ranking takes time. Here\'s the honest timeline so you\'re not disappointed.',
    detail: `SEO is not instant. Here's what typically happens after you publish a post:

Week 1–2: Google crawls and indexes the post. No ranking yet — this is normal.

Week 3–6: Posts start appearing in Google Search Console with impressions. You may be on page 3–6 for long-tail keywords.

Month 2–3: Consistent publishers start climbing. Posts targeting low-competition long-tail keywords can reach page 1.

Month 4–6: Compounding effect kicks in. Older posts keep rising. New posts rank faster because your domain authority is growing.

Month 6+: Businesses that started 6 months ago now have a significant search advantage. Every week you publish is a week of compounding advantage.

The businesses winning at SEO aren't smarter — they're more consistent. BlogCadence handles the consistency automatically.`,
    tip: 'Track your progress in Google Search Console → Performance. Sort by "Position" and look for keywords moving from page 3 to page 1 over time.',
  },

  {
    id: 'seo-3', category: 'seo', priority: 3,
    title: 'Add internal links when you publish each post',
    summary: 'Internal links pass authority between your pages and help Google understand your site structure.',
    detail: `When you paste a BlogCadence post into your CMS, add 2–3 internal links before publishing:

1. Link to your key service/product pages (e.g. "our digital marketing services")
2. Link to older relevant blog posts you've already published
3. Link to your contact or pricing page in the conclusion

Internal linking does two things:
• Passes PageRank (Google's authority signal) from new posts to your important pages
• Helps Google understand what your site is about and how pages relate to each other

This is one of the highest-ROI SEO activities you can do in under 2 minutes per post.`,
    tip: 'Also go back to your older posts and add a link to each new post you publish — creating a web of interconnected content.',
  },

  {
    id: 'seo-4', category: 'seo', priority: 4,
    title: 'Always review statistics before publishing',
    summary: 'AI-generated statistics need verification — one wrong number damages your credibility.',
    detail: `BlogCadence generates statistics-rich content to meet E-E-A-T standards. However, AI can occasionally produce plausible-sounding statistics that need verification.

Before publishing, check:
• Any specific percentages or numbers — Google the claim to find a real source
• Competitor pricing or feature comparisons — verify on the competitor's current website
• Regulatory or legal references — confirm they apply to your country and are current
• Study citations — the study should actually exist

When you receive a post with a warning flag in the email, that flag is telling you exactly which claims to check. It takes 3–5 minutes per post but protects your credibility with readers and with Google.`,
    tip: 'If you can\'t verify a statistic, replace it with hedged language: "industry estimates suggest" or "typically around X%" rather than a precise invented number.',
  },

  // ── Using Your Posts ────────────────────────────────
  {
    id: 'content-1', category: 'content', priority: 1,
    title: 'How to publish a BlogCadence post on WordPress',
    summary: 'Step-by-step guide from email to published post in under 5 minutes.',
    detail: `When your post arrives by email:

1. Open WordPress Admin → Posts → Add New
2. Copy the Title from the email → paste into the WordPress title field
3. Copy the full article content → paste into the editor (use Text/HTML mode if formatting looks wrong)
4. Set the URL Slug from the email (Edit Permalink → paste the slug)
5. Go to Yoast SEO or Rank Math → paste Meta Title and Meta Description from the email
6. Add 2–3 internal links to your service pages and other posts
7. Add a featured image (use the image prompt from the email with any AI image tool)
8. Set the correct category and add tags based on the primary keyword
9. Click Publish

Total time: 3–5 minutes per post.`,
    tip: 'Install Yoast SEO (free) or Rank Math (free) on WordPress to easily add the meta title and description that BlogCadence provides.',
  },

  {
    id: 'content-2', category: 'content', priority: 2,
    title: 'Creating images from the image prompt',
    summary: 'BlogCadence provides an image prompt with every post — here\'s how to use it.',
    detail: `Every BlogCadence post includes an "AI Image Prompt" in the email. This is a detailed description you can paste into any AI image tool to generate a relevant featured image.

Free options:
• Microsoft Copilot (copilot.microsoft.com) — free, powered by DALL·E, good quality
• Adobe Firefly (firefly.adobe.com) — free tier available, excellent for business imagery
• Canva AI (canva.com) — free tier, easy to add text overlays and branding

Paid options:
• Midjourney — best quality, $10/month
• DALL·E 3 via ChatGPT Plus — $20/month, very good for realistic business imagery

Recommended image size: 1200×628px (works for blog featured image and social sharing).`,
    tip: 'After generating the image, add your brand colours or logo as an overlay in Canva. This builds visual brand recognition across all your posts.',
  },

  {
    id: 'content-3', category: 'content', priority: 3,
    title: 'Use the 2 manual generates per week wisely',
    summary: 'Paid plans include 2 manual content triggers per week — use them strategically.',
    detail: `On Starter, Growth, Pro, and Agency plans, you can manually trigger content generation twice per week per website (in addition to your scheduled posts).

Best uses for manual generates:
• Respond to a trending topic in your industry — generate a post while it's hot
• Target a specific keyword you noticed in Google Search Console
• Create content for a product launch or seasonal promotion
• Fill a content gap you spotted on a competitor's site

To trigger: Go to Websites page → click the "Generate" button on any website.

The counter resets every Monday. If you don't use them, they don't roll over — so use them!`,
    tip: 'Check Google Trends weekly for trending topics in your industry. When something spikes, manually trigger a post targeting that topic.',
  },

  {
    id: 'content-4', category: 'content', priority: 4,
    title: 'Repurpose your blog posts for social media',
    summary: 'Each 1,000-word post contains enough material for 5–10 social media posts.',
    detail: `Don't let your blog posts just sit on your website. Each BlogCadence article can be repurposed:

LinkedIn posts: Take each H2 section heading and the key point under it → write a 150-word post with a link back to the full article.

Instagram/Facebook: Pull the most surprising or useful tip from the post → create a quote image in Canva. The image prompt from the email can help here.

Twitter/X threads: Break the article into 5–7 key points → post as a thread with the full article link at the end.

Email newsletter: Summarise the post in 3 sentences with a "read more" link → send to your list.

This multiplies the value of every post BlogCadence generates for you.`,
    tip: 'Use the meta description from the email as your social media preview text — it\'s already written to be concise and compelling.',
  },

  // ── Billing & Plans ─────────────────────────────────
  {
    id: 'billing-1', category: 'subscription', priority: 1,
    title: 'Understanding your billing cycle',
    summary: 'When you\'re charged, what the dates mean, and how plan changes work.',
    detail: `BlogCadence subscriptions are billed monthly via Razorpay.

Your billing cycle:
• First charge: When you subscribe (after your 7-day trial)
• Subsequent charges: Every 30 days from your first charge date
• You can see your next charge date in Billing → Current Plan

Upgrading your plan:
• Takes effect immediately
• You're charged a prorated amount for the remainder of your current cycle
• Your new post frequency starts from the next scheduled run

Cancelling:
• You keep access until the end of your current billing period
• Posts continue until your period ends — nothing stops immediately
• You can resubscribe at any time and pick up where you left off`,
    tip: 'If you want to pause rather than cancel, contact contact@blogcadence.com — we can manually extend your trial period.',
  },

  {
    id: 'billing-2', category: 'subscription', priority: 2,
    title: 'Payment failed? Here\'s what happens next',
    summary: 'Razorpay retries failed payments automatically — here\'s the timeline.',
    detail: `If your payment fails (insufficient funds, card expired, bank restriction):

1. Razorpay retries automatically — typically 2–3 attempts over 72 hours
2. Your account is set to "past due" but your service continues during retries
3. You'll receive an email from BlogCadence with a payment update link
4. Click the link → complete the payment → your subscription resumes normally

If all retries fail, your subscription is marked "halted" and content generation pauses. To resume:
• Go to Pricing page → resubscribe to your preferred plan
• Your website analysis and content history are preserved

Common reasons for failure:
• Card expired — update your card via the Razorpay link in the email
• Bank blocking recurring charges — contact your bank to whitelist Razorpay
• Insufficient funds — ensure funds are available on charge date`,
    tip: 'Indian banks sometimes block auto-debit on the first attempt. If your payment fails with a message about "mandate," contact your bank to enable Razorpay standing instructions.',
  },

  {
    id: 'billing-3', category: 'subscription', priority: 3,
    title: 'Which plan is right for your business?',
    summary: 'A quick guide to choosing the right plan based on your goals.',
    detail: `Starter (₹1,999/month — 1 website, weekly posts):
Best for: Solo business owners, freelancers, consultants with one website who want to start building SEO presence. One post per week is enough to show Google consistent activity.

Growth (₹3,499/month — 3 websites, post every 3 days):
Best for: Businesses with multiple sites, or anyone who wants faster SEO progress. Every-3-days posting significantly accelerates ranking timelines.

Pro (₹6,999/month — 5 websites, post every 2 days):
Best for: Digital agencies managing client sites, or businesses in competitive niches where high posting frequency is needed to compete.

Agency (₹14,999/month — 10 websites, daily posts):
Best for: Marketing agencies, SEO consultants, or businesses where content volume is a competitive advantage.`,
    tip: 'Start with Starter and upgrade when you see results. Most users upgrade to Growth after seeing their first few posts rank.',
  },

  // ── Managing Websites ───────────────────────────────
  {
    id: 'web-1', category: 'websites', priority: 1,
    title: 'How BlogCadence analyses your website',
    summary: 'What the crawler extracts and how it uses that information to write about your business.',
    detail: `When you add a website, BlogCadence crawls it and extracts:
• Your services and products
• Your target audience and business location
• Your brand voice and tone
• Keywords already present on your site
• Existing page titles (to avoid duplicate content)

This data is used to:
• Make every post specific to your business (not generic)
• Target keywords your site doesn't already rank for
• Match your brand's writing tone
• Avoid repeating topics you already cover

The analysis is refreshed periodically. If you've significantly updated your website (new services, rebranding), you can trigger a fresh analysis from the Websites page using the chart/analytics icon.`,
    tip: 'Fill in the Target Audience, Business Location, and Industry fields when editing your website. These fields significantly improve content relevance.',
  },

  {
    id: 'web-2', category: 'websites', priority: 2,
    title: 'Setting keyword seeds to guide content direction',
    summary: 'Add specific keywords or services to steer BlogCadence toward topics you care most about.',
    detail: `The "Keyword Seeds" field on your website settings is one of the most powerful ways to influence what BlogCadence writes about.

Add comma-separated keywords like:
• Your main services: "interior design, home renovation, kitchen remodelling"
• Your target location: "Jaipur, Rajasthan, North India"
• Your specialties: "luxury properties, first-time buyers, commercial real estate"
• Your products: "handmade jewellery, silver rings, traditional Rajasthani jewellery"

BlogCadence uses these as starting points for Google Autocomplete research — the posts it generates will revolve around these topics.

Without seeds: BlogCadence infers topics from your site content (still good, but less targeted).
With seeds: Every post is deliberately aimed at your highest-value traffic.`,
    tip: 'Update your keyword seeds every 2–3 months as your business focus evolves or as you enter new service areas.',
  },

  {
    id: 'web-3', category: 'websites', priority: 3,
    title: 'Why some websites get better content than others',
    summary: 'Sites with more content get better AI analysis — here\'s how to improve your results.',
    detail: `BlogCadence generates better, more specific content for websites that have more information available to crawl.

Websites that get the best results:
✅ Have clear service pages with detailed descriptions
✅ Include location information (city, country, region)
✅ Have an About page explaining the business
✅ List specific products, services, or specialties
✅ Have existing blog content (gives tone reference)

Websites that get generic content:
❌ Only have a one-page "coming soon" site
❌ Have mostly images with very little text
❌ Are single-page apps with no text content (React/Vue/Angular SPAs)
❌ Block crawlers in robots.txt

If your site is light on content, manually fill in the Target Audience, Business Location, and Industry fields — this compensates for thin site content.`,
    tip: 'If you\'re getting generic content, go to your website settings and add a detailed Target Audience description like: "Small business owners in Jaipur aged 30–50 looking to grow their online presence."',
  },
]

// ── FAQ items ─────────────────────────────────────────────────
const FAQS = [
  {
    q: 'Why hasn\'t my post arrived yet?',
    a: 'Your first post arrives within 24 hours of adding a website. Subsequent posts follow your plan\'s schedule (weekly, every 3 days, etc.). Check your spam folder and ensure your delivery email is correct in Website settings. If it\'s been over 48 hours, contact support.'
  },
  {
    q: 'Can I change what topics BlogCadence writes about?',
    a: 'Yes — edit your website and update the Keyword Seeds, Industry, and Target Audience fields. The next generated post will be influenced by these updates. You can also use manual generate (2/week on paid plans) to trigger a post immediately after updating.'
  },
  {
    q: 'Will Google penalise AI-generated content?',
    a: 'No — Google\'s guidelines state that AI content is not penalised if it\'s helpful and high quality. BlogCadence generates E-E-A-T compliant content targeting real search intent. However, always review posts for accuracy before publishing, and consider adding personal expertise or real examples from your business.'
  },
  {
    q: 'How do I publish content on Shopify?',
    a: 'In Shopify Admin → Online Store → Blog Posts → Add blog post. Paste the title, content, and meta description from the email. Use the URL slug for the SEO handle. The image prompt can be used in any AI image tool to create a featured image.'
  },
  {
    q: 'Can I add multiple websites on the Starter plan?',
    a: 'No — Starter supports 1 website. Upgrade to Growth (3 websites), Pro (5 websites), or Agency (10 websites) to manage multiple sites.'
  },
  {
    q: 'What happens to my content if I cancel?',
    a: 'All generated content stays in your dashboard and continues to be delivered until your billing period ends. After that, no new posts are generated but your history remains. If you resubscribe, everything picks up exactly where it left off.'
  },
  {
    q: 'How do I improve my content quality?',
    a: 'Fill in all website fields (Industry, Target Audience, Business Location, Keyword Seeds). The more context you give, the more specific and accurate the posts. Also review the delivery email for quality warning flags — these show exactly what to verify before publishing.'
  },
  {
    q: 'My website is a React/Vue app — why is the content generic?',
    a: 'JavaScript-heavy sites are harder to crawl. BlogCadence has a fallback crawler for SPAs, but results can be limited. Fill in your website\'s Keyword Seeds, Target Audience, and Industry fields manually — this compensates significantly for thin crawl data.'
  },
]

// ── Component ─────────────────────────────────────────────────
function AccordionTip({ tip }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden transition-all">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-start gap-3 px-5 py-4 text-left hover:bg-gray-50 transition-colors"
      >
        <CheckCircle size={17} className="text-green-500 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900 text-sm">{tip.title}</p>
          <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{tip.summary}</p>
        </div>
        {open
          ? <ChevronUp size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
          : <ChevronDown size={16} className="text-gray-400 flex-shrink-0 mt-0.5" />
        }
      </button>
      {open && (
        <div className="px-5 pb-5 border-t border-gray-100 bg-gray-50">
          <div className="pt-4 space-y-3">
            <div className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
              {tip.detail}
            </div>
            {tip.tip && (
              <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3">
                <Lightbulb size={14} className="text-blue-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-blue-800 leading-relaxed">
                  <strong>Pro tip:</strong> {tip.tip}
                </p>
              </div>
            )}
            {tip.link && (
              <a
                href={tip.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium"
              >
                {tip.linkLabel || tip.link}
                <ExternalLink size={13} />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function FaqItem({ faq }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-gray-50 transition-colors"
      >
        <span className="font-medium text-gray-900 text-sm">{faq.q}</span>
        {open
          ? <ChevronUp size={15} className="text-gray-400 flex-shrink-0" />
          : <ChevronDown size={15} className="text-gray-400 flex-shrink-0" />
        }
      </button>
      {open && (
        <div className="px-5 pb-4 border-t border-gray-100 bg-gray-50">
          <p className="pt-3 text-sm text-gray-700 leading-relaxed">{faq.a}</p>
        </div>
      )}
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────
export default function HelpPage() {
  const { subscription } = useAuth()
  const [activeCategory, setActiveCategory] = useState('getting-started')
  const [search, setSearch] = useState('')
  const [showFaq, setShowFaq] = useState(false)

  const plan = subscription?.plan || 'trial'

  // Filter tips by category + search
  const filteredTips = TIPS.filter(t => {
    const matchCat = t.category === activeCategory
    const matchSearch = search.length < 2 || (
      t.title.toLowerCase().includes(search.toLowerCase()) ||
      t.summary.toLowerCase().includes(search.toLowerCase()) ||
      t.detail.toLowerCase().includes(search.toLowerCase())
    )
    return search.length >= 2 ? matchSearch : matchCat
  }).sort((a, b) => a.priority - b.priority)

  const activeCat = CATEGORIES.find(c => c.id === activeCategory)
  const colors    = COLOR_MAP[activeCat?.color || 'blue']

  return (
    <>
      <SEO title="Tips & Help — BlogCadence" description="Guides, tips, and answers to common questions about BlogCadence." />
      <DashboardLayout>
        <div className="max-w-3xl mx-auto space-y-6">

          {/* Header */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center flex-shrink-0">
              <BookOpen size={20} className="text-blue-600" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-gray-900">Tips & Help</h1>
              <p className="text-sm text-gray-500 mt-0.5">Everything you need to get the most from BlogCadence</p>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search tips and guides…"
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >✕</button>
            )}
          </div>

          {/* Plan-aware quick tip */}
          {!search && plan === 'trial' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
              <Star size={17} className="text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-amber-800">You're on a free trial</p>
                <p className="text-sm text-amber-700 mt-0.5">Your first post will arrive within 24 hours of adding a website. Check the <strong>Getting Started</strong> tips below to make the most of your 7 days.</p>
              </div>
            </div>
          )}
          {!search && plan !== 'trial' && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-start gap-3">
              <TrendingUp size={17} className="text-green-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-green-800">Quick win for {plan.charAt(0).toUpperCase()+plan.slice(1)} plan users</p>
                <p className="text-sm text-green-700 mt-0.5">
                  {plan === 'starter' && 'Set up Google Search Console and submit your sitemap today — this is the single highest-impact action you can take right now.'}
                  {plan === 'growth' && 'You have 3 website slots — make sure keyword seeds are set on each website for maximum content relevance.'}
                  {(plan === 'pro' || plan === 'agency') && 'Use your 2 manual generates per week on trending topics. Check Google Trends weekly for your industry.'}
                </p>
              </div>
            </div>
          )}

          {/* Category tabs */}
          {!search && (
            <div className="flex gap-2 flex-wrap">
              {CATEGORIES.map(cat => {
                const Icon = cat.icon
                const isActive = activeCategory === cat.id
                const cc = COLOR_MAP[cat.color]
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all border ${
                      isActive
                        ? `${cc.bg} ${cc.border} ${cc.icon}`
                        : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:text-gray-700'
                    }`}
                  >
                    <Icon size={14} />
                    {cat.label}
                  </button>
                )
              })}
            </div>
          )}

          {/* Tips list */}
          {search && filteredTips.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <AlertCircle size={28} className="mx-auto mb-3 opacity-40" />
              <p className="text-sm">No tips found for "{search}"</p>
              <button onClick={() => setSearch('')} className="text-blue-600 text-sm mt-2 hover:underline">Clear search</button>
            </div>
          )}

          {search && filteredTips.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-gray-400">{filteredTips.length} result{filteredTips.length !== 1 ? 's' : ''} for "{search}"</p>
              {filteredTips.map(tip => <AccordionTip key={tip.id} tip={tip} />)}
            </div>
          )}

          {!search && (
            <div className="space-y-2">
              {filteredTips.length === 0
                ? <p className="text-sm text-gray-400 text-center py-8">No tips in this category yet.</p>
                : filteredTips.map(tip => <AccordionTip key={tip.id} tip={tip} />)
              }
            </div>
          )}

          {/* FAQ Section */}
          <div className="border-t border-gray-100 pt-4">
            <button
              onClick={() => setShowFaq(!showFaq)}
              className="flex items-center justify-between w-full text-left"
            >
              <div className="flex items-center gap-2">
                <Clock size={16} className="text-gray-400" />
                <span className="font-bold text-gray-800 text-sm">Frequently Asked Questions</span>
                <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{FAQS.length}</span>
              </div>
              {showFaq
                ? <ChevronUp size={15} className="text-gray-400" />
                : <ChevronDown size={15} className="text-gray-400" />
              }
            </button>
            {showFaq && (
              <div className="mt-4 space-y-2">
                {FAQS.map((faq, i) => <FaqItem key={i} faq={faq} />)}
              </div>
            )}
          </div>

          {/* Contact support */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-gray-800 text-sm">Still need help?</p>
              <p className="text-xs text-gray-500 mt-0.5">Can't find what you're looking for? Reach out directly.</p>
            </div>
            <a
              href="mailto:contact@blogcadence.com"
              className="flex-shrink-0 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors flex items-center gap-1.5"
            >
              <ExternalLink size={13} />
              Email Support
            </a>
          </div>

        </div>
      </DashboardLayout>
    </>
  )
}
