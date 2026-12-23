import React from 'react'
import SEO from '../components/SEO'
import { Link } from 'react-router-dom'

function Section({ title, id, children }) {
  return (
    <div id={id} style={{ marginBottom: 40 }}>
      <h2 style={{ fontWeight: 700, fontSize: '1.15rem', color: '#0f172a', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #e2e8f0' }}>{title}</h2>
      <div style={{ fontSize: '.93rem', color: '#475569', lineHeight: 1.8 }}>{children}</div>
    </div>
  )
}

export default function PrivacyPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>

      <SEO
        title="Privacy Policy — BlogCadence"
        description="Privacy policy for BlogCadence. How we collect, use, and protect your data, including our use of Google Analytics and Meta Pixel."
        canonical="https://blogcadence.com/privacy"
      />

      <nav style={{ background: '#fff', borderBottom: '1px solid #e2e8f0', padding: '0 24px' }}>
        <div style={{ maxWidth: 860, margin: '0 auto', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link to="/" style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
            <svg width="30" height="30" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="10" fill="#2563EB"/>
              <rect x="7" y="22" width="7" height="12" rx="2" fill="rgba(255,255,255,0.4)"/>
              <rect x="16.5" y="15" width="7" height="19" rx="2" fill="rgba(255,255,255,0.7)"/>
              <rect x="26" y="8" width="7" height="26" rx="2" fill="#ffffff"/>
            </svg>
            BlogCadence
          </Link>
          <div style={{ display: 'flex', gap: 20, fontSize: '.86rem' }}>
            <Link to="/terms" style={{ color: '#64748b', textDecoration: 'none' }}>Terms of Service</Link>
            <Link to="/register" style={{ color: '#2563EB', fontWeight: 600, textDecoration: 'none' }}>Get Started</Link>
          </div>
        </div>
      </nav>

      <div style={{ maxWidth: 860, margin: '0 auto', padding: '48px 24px 80px' }}>

        <div style={{ marginBottom: 48 }}>
          <h1 style={{ fontWeight: 800, fontSize: '2rem', color: '#0f172a', margin: '0 0 8px', letterSpacing: '-0.03em' }}>Privacy Policy</h1>
          <p style={{ color: '#94a3b8', fontSize: '.875rem', margin: 0 }}>Last updated: April 2026 &nbsp;·&nbsp; Effective immediately upon use</p>
        </div>

        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: '16px 20px', marginBottom: 40, fontSize: '.875rem', color: '#166534' }}>
          <strong>Summary:</strong> We collect only what we need to run BlogCadence. We do not sell your data. We use Razorpay for payments — they handle card data, we never see it. We use Google Analytics and Meta Pixel on our marketing pages to understand traffic and improve our advertising. You can opt out at any time.
        </div>

        <Section title="1. Who We Are" id="who-we-are">
          <p>BlogCadence ("we", "our", "us") is an AI-powered SEO content automation platform operated from Jaipur, India. This Privacy Policy explains how we collect, use, store, and protect your personal information when you use our service at blogcadence.com.</p>
          <p style={{ marginTop: 12 }}>For privacy-related questions, contact us at: <strong>contact@blogcadence.com</strong></p>
        </Section>

        <Section title="2. Information We Collect" id="information-we-collect">
          <p><strong>2.1 Account Information</strong></p>
          <ul style={{ paddingLeft: 20, marginTop: 6, marginBottom: 12 }}>
            <li style={{ marginBottom: 5 }}>Full name and email address (required for registration)</li>
            <li style={{ marginBottom: 5 }}>Password (stored as a one-way bcrypt hash — we cannot read it)</li>
            <li style={{ marginBottom: 5 }}>Account creation date and last login</li>
          </ul>

          <p><strong>2.2 Website &amp; Content Data</strong></p>
          <ul style={{ paddingLeft: 20, marginTop: 6, marginBottom: 12 }}>
            <li style={{ marginBottom: 5 }}>Website URLs you add to your account</li>
            <li style={{ marginBottom: 5 }}>Brand tone, target audience, and location preferences you set</li>
            <li style={{ marginBottom: 5 }}>Website crawl data (page content, meta tags) — used only to generate your content</li>
            <li style={{ marginBottom: 5 }}>AI-generated content we produce for you</li>
          </ul>

          <p><strong>2.3 Payment Information</strong></p>
          <ul style={{ paddingLeft: 20, marginTop: 6, marginBottom: 12 }}>
            <li style={{ marginBottom: 5 }}>Subscription plan and billing dates</li>
            <li style={{ marginBottom: 5 }}>Payment status and transaction IDs from Razorpay</li>
            <li style={{ marginBottom: 5 }}><strong>We do not store card numbers, CVV, UPI credentials, or any payment credentials.</strong> These are handled entirely by Razorpay's PCI-DSS compliant infrastructure.</li>
          </ul>

          <p><strong>2.4 Usage &amp; Technical Data</strong></p>
          <ul style={{ paddingLeft: 20, marginBottom: 12 }}>
            <li style={{ marginBottom: 5 }}>IP address and browser/device type (for security and analytics)</li>
            <li style={{ marginBottom: 5 }}>API request logs (retained for 30 days for debugging)</li>
            <li style={{ marginBottom: 5 }}>Error logs (no personal content included)</li>
          </ul>

          <p><strong>2.5 Analytics &amp; Advertising Data</strong></p>
          <ul style={{ paddingLeft: 20, marginTop: 6 }}>
            <li style={{ marginBottom: 5 }}>Pages visited on our public marketing website (blogcadence.com)</li>
            <li style={{ marginBottom: 5 }}>Actions taken such as viewing the pricing page or clicking Register</li>
            <li style={{ marginBottom: 5 }}>Browser and device information collected by Google Analytics and Meta Pixel</li>
            <li style={{ marginBottom: 5 }}>Aggregated traffic data such as visit count, session duration, and traffic source</li>
          </ul>
        </Section>

        <Section title="3. How We Use Your Information" id="how-we-use">
          <ul style={{ paddingLeft: 20 }}>
            <li style={{ marginBottom: 8 }}><strong>Service delivery</strong> — crawling your websites, generating content, delivering posts to your email</li>
            <li style={{ marginBottom: 8 }}><strong>Account management</strong> — login, password reset, subscription management</li>
            <li style={{ marginBottom: 8 }}><strong>Billing</strong> — processing payments and sending receipts via Razorpay</li>
            <li style={{ marginBottom: 8 }}><strong>Support</strong> — responding to your questions and issues</li>
            <li style={{ marginBottom: 8 }}><strong>Security</strong> — detecting and preventing fraud, unauthorized access, and abuse</li>
            <li style={{ marginBottom: 8 }}><strong>Analytics</strong> — understanding how visitors use our marketing website to improve it (via Google Analytics)</li>
            <li style={{ marginBottom: 8 }}><strong>Advertising</strong> — measuring the effectiveness of our Facebook and Instagram ads, and showing relevant ads to website visitors (via Meta Pixel)</li>
            <li style={{ marginBottom: 8 }}><strong>Product improvement</strong> — understanding how features are used in aggregate (anonymized)</li>
          </ul>
          <p style={{ marginTop: 12 }}>We do not use your website content or generated posts to train AI models. Each content generation uses your data only for that specific request.</p>
        </Section>

        <Section title="4. Payment Processing via Razorpay" id="razorpay">
          <p>Payments are processed by <strong>Razorpay Software Private Limited</strong>, a licensed payment aggregator supporting UPI, domestic and international credit/debit cards, net banking, and wallets globally.</p>
          <p style={{ marginTop: 12 }}>When you make a payment:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 6 }}>You interact with Razorpay's secure payment interface</li>
            <li style={{ marginBottom: 6 }}>Razorpay collects and processes your payment credentials</li>
            <li style={{ marginBottom: 6 }}>We receive only a transaction confirmation and Razorpay payment ID</li>
            <li style={{ marginBottom: 6 }}>Razorpay is PCI-DSS Level 1 certified</li>
          </ul>
          <p style={{ marginTop: 12 }}>Razorpay Privacy Policy: <a href="https://razorpay.com/privacy/" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>razorpay.com/privacy</a></p>
        </Section>

        <Section title="5. Analytics and Advertising Tools" id="analytics-advertising">
          <p>We use the following third-party tools on our public marketing website (blogcadence.com). These tools are <strong>not active inside the authenticated dashboard</strong> — they only run on public-facing pages such as the homepage, pricing page, and blog.</p>

          <p style={{ marginTop: 20 }}><strong>5.1 Google Analytics</strong></p>
          <p style={{ marginTop: 6 }}>We use Google Analytics, provided by Google LLC, to understand how visitors use our website. Google Analytics collects information such as which pages are visited, how long visitors stay, and where traffic comes from. This helps us improve our website and content.</p>
          <p style={{ marginTop: 10 }}>Google Analytics collects only the IP address assigned to you on the date you visit — not your name or other identifying information. We do not combine Google Analytics data with your BlogCadence account data.</p>
          <ul style={{ paddingLeft: 20, marginTop: 8, marginBottom: 20 }}>
            <li style={{ marginBottom: 6 }}>Google's privacy policy: <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>policies.google.com/privacy</a></li>
            <li style={{ marginBottom: 6 }}>Opt out of Google Analytics: <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>Google Analytics Opt-out Browser Add-on</a></li>
          </ul>

          <p><strong>5.2 Meta Pixel (Facebook Pixel)</strong></p>
          <p style={{ marginTop: 6 }}>We use Meta Pixel, provided by Meta Platforms, Inc., on our marketing website. Meta Pixel helps us measure the effectiveness of our Facebook and Instagram advertising and understand actions visitors take on our site.</p>
          <p style={{ marginTop: 10 }}>Meta Pixel may collect:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8, marginBottom: 12 }}>
            <li style={{ marginBottom: 6 }}>Pages you visit on blogcadence.com</li>
            <li style={{ marginBottom: 6 }}>Actions such as clicking Register or viewing the pricing page</li>
            <li style={{ marginBottom: 6 }}>Browser and device identifiers that Meta may use to match your visit to your Facebook or Instagram account if you are logged in to those platforms</li>
          </ul>
          <p>Meta Pixel does <strong>not</strong> give Meta access to your BlogCadence account data, generated content, or payment information.</p>
          <ul style={{ paddingLeft: 20, marginTop: 10, marginBottom: 20 }}>
            <li style={{ marginBottom: 6 }}>Meta's privacy policy: <a href="https://www.facebook.com/privacy/policy/" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>facebook.com/privacy/policy</a></li>
            <li style={{ marginBottom: 6 }}>Opt out of Meta advertising: <a href="https://www.facebook.com/adpreferences" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>facebook.com/adpreferences</a></li>
            <li style={{ marginBottom: 6 }}>General advertising opt-out: <a href="https://optout.aboutads.info/" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>aboutads.info</a></li>
          </ul>

          <p><strong>5.3 Opting out</strong></p>
          <p style={{ marginTop: 6 }}>You can opt out of both Google Analytics and Meta Pixel at any time using the links above. Opting out does not affect your ability to use BlogCadence — these tools only run on public marketing pages and have no connection to your account or generated content.</p>
        </Section>

        <Section title="6. Data Sharing &amp; Third Parties" id="data-sharing">
          <p>We do not sell, rent, or trade your personal information. We share data only with:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 8 }}><strong>Razorpay</strong> — your name and email for payment processing and invoicing</li>
            <li style={{ marginBottom: 8 }}><strong>Anthropic (Claude API)</strong> — website crawl data and brand preferences to generate content. Anthropic does not retain this data for training per their API data use policy.</li>
            <li style={{ marginBottom: 8 }}><strong>Google LLC</strong> — anonymized website usage data via Google Analytics for traffic analysis. Google does not receive your account data or generated content.</li>
            <li style={{ marginBottom: 8 }}><strong>Meta Platforms, Inc.</strong> — anonymous pixel event data (page visits, conversion events) for advertising measurement. Meta does not receive your account data, generated content, or payment information.</li>
            <li style={{ marginBottom: 8 }}><strong>AWS</strong> — infrastructure hosting. Data is stored in AWS data centers.</li>
            <li style={{ marginBottom: 8 }}><strong>Supabase</strong> — database hosting for your account and content data.</li>
            <li style={{ marginBottom: 8 }}><strong>Legal requirements</strong> — if required by law, court order, or to protect our rights.</li>
          </ul>
        </Section>

        <Section title="7. Data Retention" id="data-retention">
          <ul style={{ paddingLeft: 20 }}>
            <li style={{ marginBottom: 8 }}><strong>Account data</strong> — retained while your account is active, plus 90 days after deletion request</li>
            <li style={{ marginBottom: 8 }}><strong>Generated content</strong> — retained for your content history; deleted with your account</li>
            <li style={{ marginBottom: 8 }}><strong>Payment records</strong> — retained for 7 years as required by Indian financial regulations</li>
            <li style={{ marginBottom: 8 }}><strong>Server logs</strong> — retained for 30 days then automatically purged</li>
            <li style={{ marginBottom: 8 }}><strong>Website crawl cache</strong> — retained for 7 days then refreshed or deleted</li>
            <li style={{ marginBottom: 8 }}><strong>Google Analytics data</strong> — retained by Google per their data retention settings</li>
            <li style={{ marginBottom: 8 }}><strong>Meta Pixel data</strong> — retained by Meta per their own data retention policies. We do not control Meta's retention of this data.</li>
          </ul>
        </Section>

        <Section title="8. Your Rights" id="your-rights">
          <p>You have the right to:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 8 }}><strong>Access</strong> — request a copy of all personal data we hold about you</li>
            <li style={{ marginBottom: 8 }}><strong>Correction</strong> — update your name or email from the Settings page at any time</li>
            <li style={{ marginBottom: 8 }}><strong>Deletion</strong> — request deletion of your account and associated data (payment records excluded per legal requirements)</li>
            <li style={{ marginBottom: 8 }}><strong>Portability</strong> — request your generated content in a structured format</li>
            <li style={{ marginBottom: 8 }}><strong>Opt out of analytics</strong> — opt out of Google Analytics tracking using the browser add-on linked in Section 5</li>
            <li style={{ marginBottom: 8 }}><strong>Opt out of advertising</strong> — opt out of Meta Pixel tracking via your Meta ad preferences linked in Section 5</li>
            <li style={{ marginBottom: 8 }}><strong>Objection</strong> — object to processing of your data for specific purposes</li>
          </ul>
          <p style={{ marginTop: 12 }}>To exercise any of these rights, email <strong>contact@blogcadence.com</strong> with the subject "Privacy Request". We will respond within 14 business days.</p>
        </Section>

        <Section title="9. Cookies &amp; Tracking" id="cookies">
          <p>BlogCadence uses the following cookies and tracking technologies:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 8 }}><strong>Authentication token</strong> — stored in localStorage to keep you logged in. Required for the service to function. Cleared when you sign out.</li>
            <li style={{ marginBottom: 8 }}><strong>Google Analytics cookies (_ga, _gid)</strong> — set on our public marketing pages to measure website traffic. Not active inside the authenticated dashboard.</li>
            <li style={{ marginBottom: 8 }}><strong>Meta Pixel cookie (_fbp)</strong> — set on our public marketing pages for advertising measurement and retargeting. Not active inside the authenticated dashboard.</li>
          </ul>
          <p style={{ marginTop: 12 }}>Neither Google Analytics nor Meta Pixel cookies are active inside the authenticated app. They are strictly limited to public marketing pages.</p>
        </Section>

        <Section title="10. Security" id="security">
          <p>We protect your data using:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 6 }}>HTTPS encryption for all data in transit</li>
            <li style={{ marginBottom: 6 }}>bcrypt password hashing (cost factor 12)</li>
            <li style={{ marginBottom: 6 }}>JWT tokens with expiry for session management</li>
            <li style={{ marginBottom: 6 }}>Rate limiting on all authentication endpoints</li>
            <li style={{ marginBottom: 6 }}>Parameterized database queries to prevent SQL injection</li>
            <li style={{ marginBottom: 6 }}>Row Level Security (RLS) on all database tables</li>
            <li style={{ marginBottom: 6 }}>AWS security groups and VPC isolation</li>
          </ul>
          <p style={{ marginTop: 12 }}>No system is 100% secure. If you discover a security vulnerability, please report it immediately to <strong>contact@blogcadence.com</strong>.</p>
        </Section>

        <Section title="11. International Users" id="international">
          <p>BlogCadence is operated from India. If you access the Service from outside India, your data will be transferred to and processed in India. By using the Service, you consent to this transfer.</p>
          <p style={{ marginTop: 12 }}>For users in the European Economic Area (EEA) or United Kingdom: we process your data on the legal basis of contract performance and legitimate interests. If you are in the EEA or UK and wish to withdraw consent for Google Analytics or Meta Pixel tracking, please use the opt-out methods described in Section 5.</p>
        </Section>

        <Section title="12. Children's Privacy" id="childrens-privacy">
          <p>BlogCadence is not intended for users under the age of 18. We do not knowingly collect personal information from minors. If you believe a minor has provided us personal information, contact us immediately at contact@blogcadence.com.</p>
        </Section>

        <Section title="13. Changes to This Policy" id="changes">
          <p>We may update this Privacy Policy from time to time. We will notify you by email and display a notice in the app at least 14 days before material changes take effect. The "Last updated" date at the top of this page reflects the most recent revision.</p>
        </Section>

        <Section title="14. Contact" id="contact">
          <p>For any privacy concerns or requests:</p>
          <p style={{ marginTop: 8 }}>
            <strong>Email:</strong> contact@blogcadence.com<br/>
            <strong>Subject line:</strong> "Privacy Request"<br/>
            <strong>Response time:</strong> Within 14 business days<br/>
            <strong>Postal address:</strong> BlogCadence, Jaipur, Rajasthan, India
          </p>
        </Section>

      </div>

      <footer style={{ background: '#fff', borderTop: '1px solid #e2e8f0', padding: '20px 24px' }}>
        <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <span style={{ fontSize: '.82rem', color: '#94a3b8' }}>© 2026 BlogCadence · All rights reserved</span>
          <div style={{ display: 'flex', gap: 20, fontSize: '.82rem' }}>
            <Link to="/terms" style={{ color: '#64748b', textDecoration: 'none' }}>Terms</Link>
            <Link to="/privacy" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 600 }}>Privacy</Link>
            <Link to="/" style={{ color: '#64748b', textDecoration: 'none' }}>Home</Link>
          </div>
        </div>
      </footer>

    </div>
  )
}
