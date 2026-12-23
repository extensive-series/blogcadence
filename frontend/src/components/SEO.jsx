import { Helmet } from 'react-helmet-async'

/**
 * SEO component — drop into any page for full meta tag control
 *
 * Usage:
 * <SEO
 *   title="BlogCadence — AI SEO Content Generator"
 *   description="Automated SEO blog posts delivered to your inbox weekly."
 *   canonical="https://blogcadence.com/"
 *   schema={...}  // optional JSON-LD object
 * />
 */

const SITE_NAME   = 'BlogCadence'
const SITE_URL    = 'https://blogcadence.com'
const TWITTER_HANDLE = '@blogcadence'
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png` // 1200x630 — create this image

export default function SEO({
  title,
  description,
  canonical,
  ogType    = 'website',
  ogImage   = DEFAULT_OG_IMAGE,
  noIndex   = false,
  schema    = null,
}) {
  const fullTitle = title
    ? `${title} | ${SITE_NAME}`
    : `${SITE_NAME} — AI SEO Content Generator`

  const metaDesc = description ||
    'BlogCadence delivers SEO-optimised blog posts to your inbox automatically. Set up once, get content every week. Start free.'

  const canonicalUrl = canonical || SITE_URL

  return (
    <Helmet>
      {/* ── Primary ───────────────────────────── */}
      <title>{fullTitle}</title>
      <meta name="description" content={metaDesc} />
      <link rel="canonical" href={canonicalUrl} />
      {noIndex && <meta name="robots" content="noindex, nofollow" />}

      {/* ── Open Graph (Facebook / LinkedIn) ──── */}
      <meta property="og:type"        content={ogType} />
      <meta property="og:title"       content={fullTitle} />
      <meta property="og:description" content={metaDesc} />
      <meta property="og:url"         content={canonicalUrl} />
      <meta property="og:site_name"   content={SITE_NAME} />
      <meta property="og:image"       content={ogImage} />
      <meta property="og:image:width"  content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:locale"      content="en_IN" />

      {/* ── Twitter Card ──────────────────────── */}
      <meta name="twitter:card"        content="summary_large_image" />
      <meta name="twitter:site"        content={TWITTER_HANDLE} />
      <meta name="twitter:title"       content={fullTitle} />
      <meta name="twitter:description" content={metaDesc} />
      <meta name="twitter:image"       content={ogImage} />

      {/* ── JSON-LD Schema ────────────────────── */}
      {schema && (
        <script type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      )}
    </Helmet>
  )
}
