import React from 'react'
import SEO from '../components/SEO'
import { Link } from 'react-router-dom'

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: 40 }}>
      <SEO
        title="Terms of Service — BlogCadence"
        description="Terms of service for BlogCadence AI content generation platform."
        canonical="https://blogcadence.com/terms"
      />
      <h2 style={{ fontWeight: 700, fontSize: '1.15rem', color: '#0f172a', marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #e2e8f0' }}>{title}</h2>
      <div style={{ fontSize: '.93rem', color: '#475569', lineHeight: 1.8 }}>{children}</div>
    </div>
  )
}

export default function TermsPage() {
  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', fontFamily: "'Segoe UI', system-ui, sans-serif" }}>

      {/* Nav */}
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
            <Link to="/privacy" style={{ color: '#64748b', textDecoration: 'none' }}>Privacy Policy</Link>
            <Link to="/register" style={{ color: '#2563EB', fontWeight: 600, textDecoration: 'none' }}>Get Started</Link>
          </div>
        </div>
      </nav>

      {/* Content */}
      <div style={{ maxWidth: 860, margin: '0 auto', padding: '48px 24px 80px' }}>

        <div style={{ marginBottom: 48 }}>
          <h1 style={{ fontWeight: 800, fontSize: '2rem', color: '#0f172a', margin: '0 0 8px', letterSpacing: '-0.03em' }}>Terms of Service</h1>
          <p style={{ color: '#94a3b8', fontSize: '.875rem', margin: 0 }}>Last updated: February 2026 &nbsp;·&nbsp; Effective immediately upon use</p>
        </div>

        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 12, padding: '16px 20px', marginBottom: 40, fontSize: '.875rem', color: '#1e40af' }}>
          <strong>Summary:</strong> BlogCadence is an AI-powered SEO content automation platform. By using our service you agree to these terms. We generate content for you; you are responsible for reviewing and publishing it. Payments are processed via Razorpay and are subject to their terms as well.
        </div>

        <Section title="1. Acceptance of Terms">
          <p>By accessing or using BlogCadence ("Service", "we", "us"), you agree to be bound by these Terms of Service ("Terms"). If you do not agree, do not use the Service.</p>
          <p style={{ marginTop: 12 }}>These Terms apply to all users including individuals, businesses, and agencies accessing BlogCadence through any interface — web, mobile, or API.</p>
        </Section>

        <Section title="2. Description of Service">
          <p>BlogCadence is a subscription-based SaaS platform that:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 6 }}>Crawls and analyzes websites you add to your account</li>
            <li style={{ marginBottom: 6 }}>Uses AI (including third-party AI APIs) to generate SEO-optimized blog content</li>
            <li style={{ marginBottom: 6 }}>Delivers generated content to your registered email address on a scheduled basis</li>
            <li style={{ marginBottom: 6 }}>Provides a dashboard to manage websites, view content history, and manage your subscription</li>
          </ul>
          <p style={{ marginTop: 12 }}>Posting frequency and website limits are determined by your subscription plan. We reserve the right to modify, update, or discontinue any feature with reasonable notice.</p>
        </Section>

        <Section title="3. Account Registration">
          <p>You must provide accurate, complete information when creating an account. You are responsible for:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 6 }}>Maintaining the confidentiality of your password</li>
            <li style={{ marginBottom: 6 }}>All activity that occurs under your account</li>
            <li style={{ marginBottom: 6 }}>Notifying us immediately at contact@blogcadence.com of any unauthorized use</li>
          </ul>
          <p style={{ marginTop: 12 }}>You must be at least 18 years old or the legal age of majority in your jurisdiction to use the Service.</p>
        </Section>

        <Section title="4. Subscription Plans & Billing">
          <p><strong>Free Trial:</strong> New accounts receive a 7-day free trial with access to the Starter-equivalent features. No credit card is required during the trial.</p>
          <p style={{ marginTop: 12 }}><strong>Paid Plans:</strong> After the trial, continued access requires a paid subscription. Plans are billed monthly in advance. Current pricing is displayed on our Pricing page and may change with 30 days' notice.</p>
          <p style={{ marginTop: 12 }}><strong>Payment Processing:</strong> All payments are processed securely by Razorpay, supporting UPI, credit/debit cards (Visa, Mastercard, Amex), net banking, and wallets. By making a payment, you also agree to Razorpay's Terms of Service at <a href="https://razorpay.com/terms/" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>razorpay.com/terms</a> and their Privacy Policy.</p>
          <p style={{ marginTop: 12 }}><strong>Refunds:</strong> Subscription fees are non-refundable except where required by applicable law. If you cancel, you retain access through the end of your current billing period.</p>
          <p style={{ marginTop: 12 }}><strong>Upgrades:</strong> Plan upgrades take effect immediately. You will be charged the difference prorated for the remaining billing period.</p>
          <p style={{ marginTop: 12 }}><strong>Failed Payments:</strong> If a payment fails, your account may be downgraded to trial access after a 3-day grace period. We will notify you by email.</p>
        </Section>

        <Section title="5. Acceptable Use">
          <p>You agree not to use BlogCadence to:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 6 }}>Generate content that is defamatory, fraudulent, or violates any law</li>
            <li style={{ marginBottom: 6 }}>Promote violence, hate speech, or illegal activities</li>
            <li style={{ marginBottom: 6 }}>Infringe on the intellectual property rights of others</li>
            <li style={{ marginBottom: 6 }}>Attempt to reverse-engineer, scrape, or extract our AI prompts or system logic</li>
            <li style={{ marginBottom: 6 }}>Resell, sublicense, or white-label the Service without prior written consent</li>
            <li style={{ marginBottom: 6 }}>Use the Service in ways that impose unreasonable load on our infrastructure</li>
          </ul>
          <p style={{ marginTop: 12 }}>We reserve the right to suspend or terminate accounts that violate these terms without refund.</p>
        </Section>

        <Section title="6. Website Ownership &amp; Crawling Policy">
          <p><strong>Ownership Requirement:</strong> You may only add websites to BlogCadence that you own, operate, or have explicit written permission from the owner to use. By adding a website, you represent and warrant that you are the legal owner or authorised representative of that domain.</p>
          <p style={{ marginTop: 12 }}><strong>Prohibited Use:</strong> Adding websites owned by third parties without permission — including competitors, brands, public figures, or any entity you are not authorised to represent — is strictly prohibited. Violations include but are not limited to:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 6 }}>Adding domains of competitors or other businesses to generate misleading content</li>
            <li style={{ marginBottom: 6 }}>Impersonating or misrepresenting affiliation with another brand or organisation</li>
            <li style={{ marginBottom: 6 }}>Generating content that could constitute trademark infringement, passing off, or brand defamation</li>
            <li style={{ marginBottom: 6 }}>Adding government, media, or institutional websites without authorisation</li>
          </ul>
          <p style={{ marginTop: 12 }}><strong>Web Crawling:</strong> BlogCadence crawls websites you add in order to analyse content and generate relevant SEO articles. Our crawler respects <code>robots.txt</code> directives. If a website's robots.txt disallows crawling, we will not proceed. You must not add websites specifically to circumvent their anti-crawling policies.</p>
          <p style={{ marginTop: 12 }}><strong>Liability:</strong> You are solely liable for any claims, damages, or legal action arising from adding websites you do not own or are not authorised to use. BlogCadence operates as an intermediary platform and accepts no liability for user misuse of third-party domains.</p>
          <p style={{ marginTop: 12 }}><strong>Enforcement:</strong> We reserve the right to remove any website from our platform, suspend or permanently terminate your account without refund, and report serious violations to relevant authorities if we determine or reasonably suspect unauthorised use of third-party domains.</p>
          <p style={{ marginTop: 12 }}><strong>DMCA &amp; Takedowns:</strong> If you believe a user has added your website without authorisation, please contact us at <a href="mailto:contact@blogcadence.com" style={{ color: '#2563EB' }}>contact@blogcadence.com</a> with evidence of ownership and we will remove the website and associated content within 48 hours.</p>
        </Section>

        <Section title="9. Content Ownership &amp; AI Disclosure">
          <p><strong>Your Input:</strong> You retain all rights to website URLs, brand information, and any materials you provide.</p>
          <p style={{ marginTop: 12 }}><strong>Generated Content:</strong> Content generated by BlogCadence using your inputs is assigned to you upon generation. You own it and may publish, edit, or distribute it freely.</p>
          <p style={{ marginTop: 12 }}><strong>AI Disclosure:</strong> BlogCadence content is generated using artificial intelligence. We strongly recommend reviewing all AI-generated content before publishing. You are solely responsible for the accuracy, legality, and appropriateness of content you publish.</p>
          <p style={{ marginTop: 12 }}><strong>No Guarantees:</strong> We do not guarantee specific SEO rankings, traffic increases, or business outcomes from using our content.</p>
        </Section>

        <Section title="8. Data & Privacy">
          <p>Your use of the Service is also governed by our <Link to="/privacy" style={{ color: '#2563EB' }}>Privacy Policy</Link>, which is incorporated into these Terms by reference. By using BlogCadence, you consent to our data practices as described in the Privacy Policy.</p>
          <p style={{ marginTop: 12 }}>We store website URLs, generated content, payment records, and account information. We do not sell your personal data to third parties.</p>
        </Section>

        <Section title="8. Third-Party Services">
          <p>BlogCadence integrates with third-party services including:</p>
          <ul style={{ paddingLeft: 20, marginTop: 8 }}>
            <li style={{ marginBottom: 6 }}><strong>Razorpay</strong> — payment processing (UPI, cards, net banking, wallets). Subject to <a href="https://razorpay.com/terms/" target="_blank" rel="noopener noreferrer" style={{ color: '#2563EB' }}>Razorpay Terms</a></li>
            <li style={{ marginBottom: 6 }}><strong>Anthropic Claude API</strong> — AI content generation</li>
            <li style={{ marginBottom: 6 }}><strong>Supabase / PostgreSQL</strong> — database hosting</li>
            <li style={{ marginBottom: 6 }}><strong>AWS</strong> — cloud infrastructure</li>
          </ul>
          <p style={{ marginTop: 12 }}>We are not responsible for the terms, privacy practices, or reliability of third-party services.</p>
        </Section>

        <Section title="9. Limitation of Liability">
          <p>To the maximum extent permitted by applicable law, BlogCadence and its operators shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including lost profits, data loss, or business interruption, arising from your use of the Service.</p>
          <p style={{ marginTop: 12 }}>Our total liability to you for any claim shall not exceed the amount you paid us in the 3 months preceding the claim.</p>
        </Section>

        <Section title="10. Indemnification">
          <p>You agree to indemnify and hold harmless BlogCadence and its operators from any claims, damages, or expenses arising from your use of the Service, your violation of these Terms, or your infringement of any third-party rights.</p>
        </Section>

        <Section title="11. Termination">
          <p>We may terminate or suspend your account immediately, without prior notice, if you breach these Terms. You may cancel your subscription at any time from the Billing section of your account.</p>
          <p style={{ marginTop: 12 }}>Upon termination, your right to use the Service ceases. Content already generated and delivered to your email remains yours.</p>
        </Section>

        <Section title="12. Changes to Terms">
          <p>We may update these Terms at any time. We will notify you by email and by displaying a notice in the app at least 14 days before material changes take effect. Continued use of the Service after changes constitutes acceptance of the new Terms.</p>
        </Section>

        <Section title="13. Governing Law">
          <p>These Terms are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of courts in India. For international users, we will make reasonable efforts to resolve disputes amicably before any legal proceedings.</p>
        </Section>

        <Section title="14. Contact">
          <p>For questions about these Terms, contact us at:</p>
          <p style={{ marginTop: 8 }}><strong>Email:</strong> contact@blogcadence.com<br/><strong>Response time:</strong> Within 2 business days</p>
        </Section>

      </div>

      {/* Footer */}
      <footer style={{ background: '#fff', borderTop: '1px solid #e2e8f0', padding: '20px 24px' }}>
        <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <span style={{ fontSize: '.82rem', color: '#94a3b8' }}>© 2026 BlogCadence · All rights reserved</span>
          <div style={{ display: 'flex', gap: 20, fontSize: '.82rem' }}>
            <Link to="/terms" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 600 }}>Terms</Link>
            <Link to="/privacy" style={{ color: '#64748b', textDecoration: 'none' }}>Privacy</Link>
            <Link to="/" style={{ color: '#64748b', textDecoration: 'none' }}>Home</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
