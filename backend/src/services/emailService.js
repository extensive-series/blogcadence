const nodemailer = require('nodemailer');

// ── Transporter created lazily so env vars are read at send time ──
function getTransporter() {
  const smtpPort = parseInt(process.env.SMTP_PORT || '465');
  const is587 = smtpPort === 587;
  return nodemailer.createTransport({
    host:       process.env.SMTP_HOST || 'mail.privateemail.com',
    port:       smtpPort,
    secure:     !is587,
    requireTLS: is587,
    tls:        { rejectUnauthorized: false, minVersion: 'TLSv1.2' },
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    authMethod: 'LOGIN'
  });
}

// ── Shared brand header / footer ───────────────────────────────
const brandHeader = `
  <div style="background:linear-gradient(135deg,#2563EB,#1e3a8a);padding:28px 32px;border-radius:12px 12px 0 0;text-align:center;">
    <h1 style="color:#fff;margin:0 0 4px;font-size:26px;font-weight:800;letter-spacing:-0.5px;">BlogCadence</h1>
    <p style="color:#bfdbfe;margin:0;font-size:13px;">Autonomous SEO Content Agent</p>
  </div>`;

const brandFooter = `
  <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 32px;border-radius:0 0 12px 12px;text-align:center;">
    <p style="color:#94a3b8;font-size:12px;margin:0 0 4px;">
      © ${new Date().getFullYear()} BlogCadence · All rights reserved
    </p>
    <p style="color:#94a3b8;font-size:12px;margin:0;">
      Questions? Reply to this email or write to
      <a href="mailto:contact@blogcadence.com" style="color:#2563EB;text-decoration:none;">contact@blogcadence.com</a>
    </p>
  </div>`;

// ── Base sendEmail with reply-to always set ────────────────────
async function sendEmail({ to, subject, html, text }) {
  console.log('[Email] Sending via:', process.env.SMTP_HOST, process.env.SMTP_PORT, process.env.SMTP_USER, 'pass_len:', process.env.SMTP_PASS ? process.env.SMTP_PASS.length : 'MISSING');
  return getTransporter().sendMail({
    from:     `${process.env.FROM_NAME || 'BlogCadence'} <${process.env.FROM_EMAIL || process.env.SMTP_USER}>`,
    replyTo:  process.env.REPLY_TO || 'contact@blogcadence.com',
    to,
    subject,
    html,
    text
  });
}

// ── Email 1: Verification ──────────────────────────────────────
async function sendVerificationEmail({ to, full_name, verifyUrl }) {
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:580px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <h2 style="color:#0f172a;font-size:22px;margin:0 0 12px;font-weight:700;">Verify your email address</h2>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 10px;">
        Hi ${full_name || 'there'} 👋
      </p>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 28px;">
        Welcome to BlogCadence! Click the button below to verify your email and activate your <strong>7-day free trial</strong>.
      </p>
      <div style="text-align:center;margin-bottom:28px;">
        <a href="${verifyUrl}"
           style="background:#2563EB;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;display:inline-block;letter-spacing:0.2px;">
          Verify Email &amp; Activate Account
        </a>
      </div>
      <p style="color:#6b7280;font-size:13px;line-height:1.6;margin:0;text-align:center;">
        This link expires in <strong>24 hours</strong>.<br>
        If you didn't create this account, you can safely ignore this email.
      </p>
    </div>
    ${brandFooter}
  </div>
</body>
</html>`;

  return sendEmail({
    to,
    subject: 'Verify your BlogCadence account',
    html
  });
}

// ── Email 2: Welcome (after verification) ─────────────────────
async function sendWelcomeEmail({ to, full_name, trialEnd }) {
  const trialEndStr = trialEnd ? new Date(trialEnd).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:580px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <h2 style="color:#0f172a;font-size:22px;margin:0 0 16px;font-weight:700;">You're in! 🎉</h2>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 10px;">
        Hi ${full_name || 'there'},
      </p>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px;">
        Your BlogCadence account is now active. Your <strong>7-day free trial has started</strong> — add your first website and we'll automatically generate SEO blog posts on your schedule.
      </p>

      <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:16px 20px;margin-bottom:24px;">
        <p style="color:#166534;font-size:14px;font-weight:600;margin:0 0 8px;">What happens next:</p>
        <ul style="color:#166534;font-size:13px;line-height:1.8;margin:0;padding-left:20px;">
          <li>Add your website URL and brand details</li>
          <li>Our AI analyses your site and creates a content strategy</li>
          <li>Your first blog post is generated and delivered to your inbox</li>
          <li>Posts continue automatically on your plan schedule</li>
        </ul>
      </div>

      <div style="text-align:center;margin-bottom:24px;">
        <a href="${process.env.FRONTEND_URL}/dashboard"
           style="background:#2563EB;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;display:inline-block;">
          Add Your First Website →
        </a>
      </div>

      ${trialEndStr ? `<p style="color:#6b7280;font-size:13px;text-align:center;margin:0;">Your free trial ends on <strong>${trialEndStr}</strong>.</p>` : ''}
    </div>
    ${brandFooter}
  </div>
</body>
</html>`;

  return sendEmail({
    to,
    subject: 'Welcome to BlogCadence – Your free trial has started!',
    html
  });
}

// ── Email 3: Password Reset ────────────────────────────────────
async function sendPasswordResetEmail({ to, resetUrl }) {
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:580px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <h2 style="color:#0f172a;font-size:22px;margin:0 0 16px;font-weight:700;">Reset your password</h2>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 24px;">
        We received a request to reset your BlogCadence password. Click the button below to set a new password. This link expires in <strong>1 hour</strong>.
      </p>
      <div style="text-align:center;margin-bottom:28px;">
        <a href="${resetUrl}"
           style="background:#2563EB;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;display:inline-block;">
          Reset Password
        </a>
      </div>
      <p style="color:#6b7280;font-size:13px;line-height:1.6;text-align:center;margin:0;">
        If you didn't request a password reset, you can safely ignore this email.<br>
        Your password will not be changed.
      </p>
    </div>
    ${brandFooter}
  </div>
</body>
</html>`;

  return sendEmail({
    to,
    subject: 'Reset your BlogCadence password',
    html
  });
}

// ── Email 4: Content Delivery ──────────────────────────────────
async function sendContentEmail({ website, posts, weekNumber, postNumber, strategy, qualityWarnings = [] }) {
  const deliveryEmail = website.delivery_email || website.email_delivery;
  const siteName      = website.name || website.url;
  const post          = posts[0];
  const secondaryKws  = (post.secondary_keywords || []).join(' · ');

  const strategyHtml = (postNumber === 1 && strategy) ? `
  <div style="background:#eff6ff;border:1px solid #bfdbfe;padding:20px 24px;border-radius:8px;margin-bottom:24px;">
    <h3 style="color:#1d4ed8;margin:0 0 10px;font-size:13px;text-transform:uppercase;letter-spacing:.06em;font-weight:700;">
      Week ${weekNumber} SEO Strategy
    </h3>
    <p style="font-size:13px;color:#374151;line-height:1.7;margin:0 0 8px;">${strategy.strategy_summary || ''}</p>
    ${(strategy.clusters_used || []).length
      ? `<p style="font-size:12px;color:#64748b;margin:0;"><strong>Topic Clusters:</strong> ${(strategy.clusters_used || []).join(' · ')}</p>`
      : ''}
  </div>` : '';

  // Build quality warnings HTML using string concatenation (avoids nested backtick syntax errors)
  const _typeLabel = (type) => {
    if (type === 'unverified_statistics') return 'Statistics';
    if (type === 'pricing_claims')        return 'Pricing details';
    if (type === 'competitor_mentions')   return 'Competitor mentions';
    if (type === 'integration_claims')    return 'Integration/feature claims';
    if (type === 'trial_details')         return 'Trial duration';
    return 'Content claim';
  };
  const warningsHtml = qualityWarnings.length > 0
    ? '<div style="background:#fffbeb;border:2px solid #f59e0b;border-radius:10px;padding:18px 20px;margin-bottom:24px;">'
      + '<div style="font-weight:700;color:#92400e;font-size:14px;margin-bottom:10px;">'
      + '&#9888;&#65039; Review before publishing &mdash; ' + qualityWarnings.length + ' item' + (qualityWarnings.length > 1 ? 's' : '') + ' to check'
      + '</div>'
      + '<p style="font-size:13px;color:#78350f;margin:0 0 12px;line-height:1.6;">'
      + 'Our quality scanner flagged the following. BlogCadence generates content based on your website analysis &mdash; '
      + 'please verify these points are accurate for your specific business before publishing.'
      + '</p>'
      + '<ul style="margin:0;padding-left:18px;">'
      + qualityWarnings.map(w =>
          '<li style="font-size:13px;color:#78350f;line-height:1.7;margin-bottom:6px;">'
          + '<strong>' + _typeLabel(w.type) + ':</strong> ' + (w.message || '')
          + '</li>'
        ).join('')
      + '</ul>'
      + '<div style="margin-top:14px;padding-top:12px;border-top:1px solid #fcd34d;">'
      + '<p style="font-size:12px;color:#92400e;margin:0;font-style:italic;">'
      + '&#128161; Tip: These are suggestions, not blocks. The content is still delivered &mdash; just review these points before hitting publish.'
      + '</p></div></div>'
    : '';

  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:700px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
    ${brandHeader}
    <div style="padding:32px;">

      <!-- Delivery notice -->
      <div style="background:#f0fdf4;border:1px solid #86efac;padding:14px 18px;border-radius:8px;margin-bottom:24px;">
        <strong style="color:#166534;font-size:14px;">✅ New post ready for ${siteName}</strong><br>
        <span style="color:#166534;font-size:13px;">Week ${weekNumber} · Post ${postNumber}</span>
      </div>

      <!-- Quality warnings — shown only when scanner detected issues -->
      ${warningsHtml}

      <!-- Standard review reminder -->
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;margin-bottom:24px;">
        <p style="font-size:12px;color:#64748b;margin:0;line-height:1.6;">
          <strong style="color:#374151;">📋 Before you publish:</strong>
          Always review AI-generated content for accuracy — especially statistics, pricing, and feature claims.
          Add your personal expertise, real examples from your business, and any recent developments we may have missed.
        </p>
      </div>

      ${strategyHtml}

      <!-- Post metadata -->
      <div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:24px;">
        <div style="background:#1e40af;padding:10px 18px;">
          <h2 style="color:#fff;margin:0;font-size:18px;line-height:1.4;font-weight:700;">${post.title}</h2>
        </div>
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="padding:9px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:11px;width:140px;text-transform:uppercase;letter-spacing:.04em;">Meta Title</td><td style="padding:9px 14px;background:#eff6ff;font-size:13px;color:#1e293b;">${post.meta_title || ''}</td></tr>
          <tr><td style="padding:9px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;">Meta Desc</td><td style="padding:9px 14px;background:#f8fafc;font-size:13px;color:#1e293b;">${post.meta_description || ''}</td></tr>
          <tr><td style="padding:9px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;">URL Slug</td><td style="padding:9px 14px;background:#eff6ff;font-size:13px;color:#1e293b;font-family:monospace;">/${post.slug || ''}</td></tr>
          <tr><td style="padding:9px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;">Primary KW</td><td style="padding:9px 14px;background:#f8fafc;font-size:13px;color:#1e293b;">${post.primary_keyword || ''}</td></tr>
          <tr><td style="padding:9px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;">Secondary KWs</td><td style="padding:9px 14px;background:#eff6ff;font-size:13px;color:#1e293b;">${secondaryKws}</td></tr>
          <tr><td style="padding:9px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:11px;text-transform:uppercase;letter-spacing:.04em;">Word Count</td><td style="padding:9px 14px;background:#f8fafc;font-size:13px;color:#1e293b;">${post.word_count || '1000+'} words</td></tr>
        </table>
      </div>

      <!-- Full article -->
      <div style="margin-bottom:24px;">
        <div style="background:#0369a1;padding:9px 16px;border-radius:6px 6px 0 0;">
          <span style="color:#fff;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;">Full Article — Copy &amp; Paste Ready</span>
        </div>
        <div style="background:#fff;border:1px solid #bae6fd;border-top:none;padding:28px;border-radius:0 0 8px 8px;font-size:14px;line-height:1.9;color:#1e293b;white-space:pre-wrap;font-family:Georgia,'Times New Roman',serif;">
          ${post.content || ''}
        </div>
      </div>

      <!-- Image prompt -->
      <div style="background:#fffbeb;border:1px solid #fbbf24;padding:16px 18px;border-radius:8px;margin-bottom:28px;">
        <div style="font-weight:700;color:#92400e;font-size:11px;text-transform:uppercase;letter-spacing:.04em;margin-bottom:6px;">AI Image Prompt</div>
        <div style="font-size:13px;color:#78350f;font-style:italic;line-height:1.7;">${post.image_prompt || ''}</div>
      </div>

      <!-- CTA -->
      <div style="text-align:center;padding-top:8px;">
        <a href="${process.env.FRONTEND_URL || 'https://blogcadence.com'}/content"
           style="background:#2563EB;color:#fff;padding:13px 32px;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;display:inline-block;letter-spacing:0.2px;">
          View in Dashboard →
        </a>
      </div>

    </div>
    ${brandFooter}
  </div>
</body>
</html>`;

  return sendEmail({
    to:      deliveryEmail,
    subject: `[BlogCadence] ${post.title}`,
    html
  });
}

// ── Email 5: Trial Expired ─────────────────────────────────────
async function sendTrialExpiredEmail({ to, full_name }) {
  const name = full_name ? full_name.split(' ')[0] : 'there';
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 18px;">Hi ${name},</p>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 18px;">Your 7-day free trial has ended. Your content schedule has been paused.</p>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 28px;">Upgrade to keep your posts flowing — all your website analysis and content history is saved and ready to go the moment you subscribe.</p>
      <div style="text-align:center;margin-bottom:28px;">
        <a href="${process.env.FRONTEND_URL || 'https://blogcadence.com'}/pricing"
           style="background:#2563EB;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;display:inline-block;">
          Choose a Plan →
        </a>
      </div>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:18px 20px;">
        <p style="font-size:13px;color:#64748b;margin:0 0 10px;font-weight:600;">Plans from ₹1,999/month</p>
        <p style="font-size:13px;color:#64748b;margin:0;">Starter · Growth · Pro · Agency — all include real Google keyword research and E-E-A-T content delivered to your inbox.</p>
      </div>
    </div>
    ${brandFooter}
  </div>
</body></html>`;
  return sendEmail({ to, subject: 'Your BlogCadence trial has ended — upgrade to keep posting', html });
}


// ── Email 6: 7-Day Trial Drip Sequence ────────────────────────
// Called by scheduler.js runTrialDrip() — sends day-appropriate email.
async function sendTrialDripEmail({ to, full_name, day, trial_ends_at, website_url, has_website }) {
  const name     = full_name ? full_name.split(' ')[0] : 'there';
  const appUrl   = process.env.FRONTEND_URL || 'https://blogcadence.com';
  const trialEnd = trial_ends_at
    ? new Date(trial_ends_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
    : null;

  const DRIP_COPY = {
    1: {
      subject: 'Your first post is on its way ✍️',
      preview: 'Your website is being analysed right now.',
      headline: 'Your first post is on its way.',
      body: has_website
        ? `<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
           <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Good news — BlogCadence has analysed your website and your first SEO blog post is being written right now. You'll receive it in your inbox shortly.</p>
           <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;"><strong>When it arrives, here's what to do:</strong></p>
           <ol style="color:#374151;font-size:14px;line-height:2;padding-left:20px;margin:0 0 20px;">
             <li>Open the email and copy the full article text</li>
             <li>Paste it into WordPress, Shopify, or your CMS</li>
             <li>Add the meta title and meta description from the email</li>
             <li>Publish — Google will start indexing within 1–4 weeks</li>
           </ol>
           <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 24px;">Every post arrives copy-paste ready. No editing needed unless you want to personalise it.</p>`
        : `<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
           <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">You haven't added a website yet — and that means no posts are being generated for you. It only takes 30 seconds.</p>
           <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 24px;">Head to your dashboard, click <strong>Add Website</strong>, and paste your URL. BlogCadence handles everything else — your first post will be in your inbox within 24 hours.</p>`,
      cta_text: has_website ? 'View Your Dashboard →' : 'Add Your Website Now →',
      cta_url:  appUrl + (has_website ? '/content' : '/websites'),
    },
    2: {
      subject: 'How to get the best results from BlogCadence',
      preview: '3 tips to maximise your SEO results.',
      headline: '3 tips for better results.',
      body: `<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 20px;">You're 2 days into your trial. Here are three things that make a big difference:</p>
             <div style="background:#eff6ff;border-left:4px solid #2563EB;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:16px;">
               <p style="color:#1e40af;font-weight:700;font-size:13px;margin:0 0 6px;text-transform:uppercase;letter-spacing:.04em;">Tip 1 — Publish every post, even if it feels basic</p>
               <p style="color:#374151;font-size:14px;line-height:1.7;margin:0;">Google rewards consistency, not perfection. A published post that ranks for 50 monthly searches beats an unpublished draft indefinitely. Publish everything BlogCadence sends you.</p>
             </div>
             <div style="background:#f0fdf4;border-left:4px solid #22c55e;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:16px;">
               <p style="color:#166534;font-weight:700;font-size:13px;margin:0 0 6px;text-transform:uppercase;letter-spacing:.04em;">Tip 2 — Set up Google Search Console</p>
               <p style="color:#374151;font-size:14px;line-height:1.7;margin:0;">Go to <a href="https://search.google.com/search-console" style="color:#2563EB;">search.google.com/search-console</a>, add your website, and submit your sitemap. This tells Google your new posts exist and speeds up indexing from weeks to days.</p>
             </div>
             <div style="background:#fffbeb;border-left:4px solid #f59e0b;padding:16px 20px;border-radius:0 8px 8px 0;margin-bottom:24px;">
               <p style="color:#92400e;font-weight:700;font-size:13px;margin:0 0 6px;text-transform:uppercase;letter-spacing:.04em;">Tip 3 — Publish on the same day each week</p>
               <p style="color:#374151;font-size:14px;line-height:1.7;margin:0;">Google's crawlers learn your publishing pattern. Consistent weekly publishing trains them to return to your site more frequently — which means faster indexing for every new post.</p>
             </div>`,
      cta_text: 'View My Content →',
      cta_url:  appUrl + '/content',
    },
    4: {
      subject: 'What happens after you publish your first post?',
      preview: 'SEO takes time — here\'s exactly what to expect.',
      headline: 'What to expect after publishing.',
      body: `<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">If you've published your first post — well done. Here's the honest timeline of what happens next:</p>
             <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
               <tr style="background:#eff6ff;"><td style="padding:12px 14px;font-weight:700;font-size:13px;color:#1e40af;border:1px solid #bfdbfe;width:140px;">Week 1–2</td><td style="padding:12px 14px;font-size:13px;color:#374151;border:1px solid #bfdbfe;">Google finds and crawls your post. No visible ranking yet — this is normal.</td></tr>
               <tr style="background:#fff;"><td style="padding:12px 14px;font-weight:700;font-size:13px;color:#1e40af;border:1px solid #bfdbfe;">Week 3–6</td><td style="padding:12px 14px;font-size:13px;color:#374151;border:1px solid #bfdbfe;">Posts begin appearing in Search Console impressions. You may land on page 2–4 for long-tail keywords.</td></tr>
               <tr style="background:#eff6ff;"><td style="padding:12px 14px;font-weight:700;font-size:13px;color:#1e40af;border:1px solid #bfdbfe;">Month 2–4</td><td style="padding:12px 14px;font-size:13px;color:#374151;border:1px solid #bfdbfe;">With consistent posting, you start climbing. Posts compound — older posts keep rising as newer posts add domain authority.</td></tr>
               <tr style="background:#fff;"><td style="padding:12px 14px;font-weight:700;font-size:13px;color:#1e40af;border:1px solid #bfdbfe;">Month 6+</td><td style="padding:12px 14px;font-size:13px;color:#374151;border:1px solid #bfdbfe;">This is where businesses who started 6 months ago now dominate their niche. Stopping now means they keep their lead.</td></tr>
             </table>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 24px;"><strong>The key insight:</strong> every week you publish is a week of compounding advantage. Every week you don't, a competitor does.</p>`,
      cta_text: 'Set Up Google Search Console →',
      cta_url:  'https://search.google.com/search-console',
    },
    5: {
      subject: 'Your competitor published 3 posts this week. Have you?',
      preview: 'The compounding effect of consistent content.',
      headline: 'Consistency is the only moat.',
      body: `<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Right now, somewhere in your niche, a competitor is publishing content this week. And next week. And the week after.</p>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">That business isn't smarter or better resourced than you. They've simply set up a consistent content system — and Google rewards consistency above almost everything else.</p>
             <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:18px 20px;margin-bottom:20px;">
               <p style="color:#991b1b;font-weight:700;font-size:14px;margin:0 0 8px;">The math is not in your favour if you stop:</p>
               <p style="color:#7f1d1d;font-size:13px;line-height:1.7;margin:0;">A site publishing weekly for 6 months builds 24 indexed posts. At 50 searches/post/month, that's <strong>1,200 monthly organic visits</strong> — all from work done once, compounding forever.</p>
             </div>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 24px;">BlogCadence makes sure you're the business that publishes consistently — not the one watching from the sidelines. Your trial ends ${trialEnd ? 'on <strong>' + trialEnd + '</strong>' : 'soon'}. Now is the time to lock in your content schedule.</p>`,
      cta_text: 'See Plans & Pricing →',
      cta_url:  appUrl + '/pricing',
    },
    6: {
      subject: 'Your trial ends tomorrow — here\'s what you\'ll get with a plan',
      preview: 'One day left. Here\'s exactly what happens when you upgrade.',
      headline: 'One day left in your trial.',
      body: `<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 20px;">Your trial ends tomorrow. Here's a quick recap of exactly what you get when you upgrade:</p>
             <div style="border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;margin-bottom:24px;">
               <div style="background:#1e40af;padding:10px 18px;"><span style="color:#fff;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;">What's included in every paid plan</span></div>
               <table style="width:100%;border-collapse:collapse;">
                 <tr><td style="padding:10px 14px;background:#eff6ff;color:#1e40af;font-weight:700;font-size:12px;width:130px;text-transform:uppercase;">Starter</td><td style="padding:10px 14px;background:#f8fafc;font-size:13px;color:#374151;">₹1,999/mo · 1 website · 1 post/week</td></tr>
                 <tr><td style="padding:10px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:12px;">Growth ⭐</td><td style="padding:10px 14px;background:#eff6ff;font-size:13px;color:#374151;">₹3,499/mo · 3 websites · post every 3 days + Site Audit</td></tr>
                 <tr><td style="padding:10px 14px;background:#eff6ff;color:#1e40af;font-weight:700;font-size:12px;">Pro</td><td style="padding:10px 14px;background:#f8fafc;font-size:13px;color:#374151;">₹6,999/mo · 5 websites · post every 2 days + E-E-A-T audit</td></tr>
                 <tr><td style="padding:10px 14px;background:#dbeafe;color:#1e40af;font-weight:700;font-size:12px;">Agency</td><td style="padding:10px 14px;background:#eff6ff;font-size:13px;color:#374151;">₹14,999/mo · 10 websites · daily posts</td></tr>
               </table>
             </div>
             <p style="color:#374151;font-size:14px;line-height:1.7;margin:0 0 24px;"><strong>Without a plan:</strong> your content schedule stops. Your websites stop receiving posts. Any momentum you've built starts to stall as competitors keep publishing.</p>`,
      cta_text: 'Upgrade Now →',
      cta_url:  appUrl + '/pricing',
    },
    7: {
      subject: 'Last day of your trial — don\'t lose your content schedule',
      preview: 'Your posts stop tonight unless you upgrade.',
      headline: 'Today is your last day.',
      body: `<p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Your BlogCadence trial ends today. After midnight, your content schedule will pause until you upgrade.</p>
             <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 24px;">If you've published any posts during the trial — your website analysis, keyword strategy, and content history are all saved. Upgrading picks up exactly where the trial left off.</p>
             <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:16px 20px;margin-bottom:24px;">
               <p style="color:#991b1b;font-size:14px;margin:0;">Without upgrading: no new posts will be generated for your website${parseInt(has_website) > 1 ? 's' : ''}. The SEO momentum you've started will stall.</p>
             </div>
             <p style="color:#374151;font-size:14px;line-height:1.7;margin:0 0 24px;">Plans start at <strong>₹1,999/month</strong>. Takes 2 minutes to upgrade — your next post will be scheduled immediately.</p>`,
      cta_text: 'Upgrade Before Trial Ends →',
      cta_url:  appUrl + '/pricing',
    },
  };

  const copy = DRIP_COPY[day];
  if (!copy) return;

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <div style="display:inline-block;background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:4px 12px;border-radius:100px;margin-bottom:20px;">
        Day ${day} of 7 · Free Trial
      </div>
      <h2 style="color:#111827;font-size:20px;font-weight:800;margin:0 0 20px;line-height:1.3;">${copy.headline}</h2>
      ${copy.body}
      <div style="text-align:center;padding-top:4px;margin-bottom:24px;">
        <a href="${copy.cta_url}"
           style="background:#2563EB;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;display:inline-block;">
          ${copy.cta_text}
        </a>
      </div>
      ${trialEnd ? `<p style="color:#94a3b8;font-size:12px;text-align:center;margin:0;">Your trial ends on ${trialEnd}.</p>` : ''}
    </div>
    ${brandFooter}
  </div>
</body></html>`;

  return sendEmail({ to, subject: copy.subject, html });
}



// ── Email: Payment Failed ──────────────────────────────────────
async function sendPaymentFailedEmail({ to, full_name, plan }) {
  const name = full_name ? full_name.split(' ')[0] : 'there';
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 16px;">Hi ${name},</p>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 16px;">We were unable to process your payment for your BlogCadence <strong>${plan || ''}</strong> plan.</p>
      <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:16px 18px;margin-bottom:24px;">
        <p style="color:#991b1b;font-size:14px;margin:0;">Your account has been set to past due. Please update your payment method to continue receiving blog posts.</p>
      </div>
      <p style="color:#374151;font-size:14px;line-height:1.7;margin:0 0 24px;">Common reasons for payment failure: insufficient funds, expired card, or bank restrictions on recurring payments.</p>
      <div style="text-align:center;margin-bottom:24px;">
        <a href="${process.env.FRONTEND_URL || 'https://blogcadence.com'}/billing"
           style="background:#2563EB;color:#fff;padding:13px 32px;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;display:inline-block;">
          Update Payment Method →
        </a>
      </div>
      <p style="color:#94a3b8;font-size:12px;text-align:center;margin:0;">If you need help, reply to this email or contact <a href="mailto:contact@blogcadence.com" style="color:#2563EB;">contact@blogcadence.com</a></p>
    </div>
    ${brandFooter}
  </div>
</body></html>`;
  return sendEmail({ to, subject: 'Action required: Payment failed for your BlogCadence plan', html });
}


// ── Email: Subscription Cancelled ─────────────────────────────
async function sendSubscriptionCancelledEmail({ to, full_name, plan }) {
  const name = full_name ? full_name.split(' ')[0] : 'there';
  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 16px;">Hi ${name},</p>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 16px;">
        Your BlogCadence <strong>${plan || ''}</strong> subscription has been cancelled.
        You'll keep access to all features until the end of your current billing period.
      </p>
      <p style="color:#374151;font-size:15px;line-height:1.7;margin:0 0 28px;">
        Changed your mind? You can resubscribe at any time — your website analysis and content history will still be there.
      </p>
      <div style="text-align:center;margin-bottom:24px;">
        <a href="${process.env.FRONTEND_URL || 'https://blogcadence.com'}/pricing"
           style="background:#2563EB;color:#fff;padding:13px 32px;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;display:inline-block;">
          Resubscribe →
        </a>
      </div>
      <p style="color:#94a3b8;font-size:12px;text-align:center;margin:0;">
        Questions? Reply to this email or write to
        <a href="mailto:contact@blogcadence.com" style="color:#2563EB;">contact@blogcadence.com</a>
      </p>
    </div>
    ${brandFooter}
  </div>
</body></html>`;
  return sendEmail({ to, subject: 'Your BlogCadence subscription has been cancelled', html });
}


// ── Notification email ────────────────────────────────────────
async function sendNotificationEmail({ to, full_name, title, message }) {
  const firstName = (full_name || 'there').split(' ')[0];
  const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:580px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
    ${brandHeader}
    <div style="padding:32px 32px 24px;">
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:16px 20px;margin-bottom:24px;">
        <p style="font-size:13px;color:#1d4ed8;font-weight:700;margin:0 0 4px;text-transform:uppercase;letter-spacing:.05em;">Message from BlogCadence</p>
        <h2 style="font-size:20px;font-weight:800;color:#0f172a;margin:0;">${title}</h2>
      </div>
      <p style="font-size:15px;color:#374151;margin:0 0 16px;">Hi ${firstName},</p>
      <div style="font-size:14px;color:#374151;line-height:1.8;white-space:pre-wrap;">${message}</div>
      <div style="margin-top:28px;padding-top:20px;border-top:1px solid #f1f5f9;">
        <a href="https://blogcadence.com/dashboard"
           style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;
                  padding:12px 24px;border-radius:8px;font-size:14px;font-weight:700;">
          Go to Dashboard →
        </a>
      </div>
    </div>
    ${brandFooter}
  </div>
</body>
</html>`;
  return sendEmail({ to, subject: `BlogCadence: ${title}`, html });
}


// ── Email: Payment Success (subscription charged / renewed) ───
async function sendPaymentSuccessEmail({ to, full_name, plan, period_end, amount, currency }) {
  const name       = full_name ? full_name.split(' ')[0] : 'there';
  const appUrl     = process.env.FRONTEND_URL || 'https://blogcadence.com';
  const planName   = plan ? plan.charAt(0).toUpperCase() + plan.slice(1) : 'Pro';
  const endDate    = period_end
    ? new Date(period_end).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;
  const sym        = currency === 'USD' ? '$' : '₹';
  const amtDisplay = amount ? `${sym}${(amount / 100).toFixed(0)}` : null;

  const html = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:10px;padding:18px 20px;margin-bottom:24px;">
        <p style="font-weight:800;color:#166534;font-size:16px;margin:0 0 4px;">✅ Payment confirmed</p>
        <p style="color:#166534;font-size:14px;margin:0;">
          Your BlogCadence ${planName} plan${amtDisplay ? ` (${amtDisplay})` : ''} is active.
          ${endDate ? `Next billing date: <strong>${endDate}</strong>.` : ''}
        </p>
      </div>
      <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
      <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 24px;">
        Your subscription has been renewed and your content will continue arriving on schedule.
        No action is needed from you.
      </p>
      <div style="text-align:center;margin-bottom:24px;">
        <a href="${appUrl}/dashboard"
           style="background:#2563EB;color:#fff;padding:14px 36px;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;display:inline-block;">
          Go to Dashboard →
        </a>
      </div>
    </div>
    ${brandFooter}
  </div>
</body></html>`;

  return sendEmail({ to, subject: `BlogCadence ${planName} plan — payment confirmed`, html });
}

// ── Email: Account Deleted ────────────────────────────────────
async function sendAccountDeletedEmail({ to, full_name }) {
  const name   = full_name && full_name !== 'Deleted User' ? full_name.split(' ')[0] : 'there';
  const appUrl = process.env.FRONTEND_URL || 'https://blogcadence.com';
  const html   = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f1f5f9;">
  <div style="background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.07);">
    ${brandHeader}
    <div style="padding:32px;">
      <h2 style="color:#0f172a;font-size:20px;font-weight:700;margin:0 0 16px;">Your account has been deleted</h2>
      <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">Hi ${name},</p>
      <p style="color:#374151;font-size:15px;line-height:1.8;margin:0 0 16px;">
        Your BlogCadence account has been permanently deleted as requested. Here's what happened:
      </p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px 20px;margin-bottom:24px;">
        <ul style="color:#374151;font-size:14px;line-height:2;margin:0;padding-left:18px;">
          <li>Your active subscription has been cancelled</li>
          <li>All your websites have been deactivated</li>
          <li>Your personal data has been anonymised</li>
          <li>All active sessions have been revoked</li>
        </ul>
      </div>
      <p style="color:#374151;font-size:14px;line-height:1.7;margin:0 0 24px;">
        If you change your mind, you're welcome to create a new account at any time.
        Your payment history is retained for accounting purposes but your personal details have been removed.
      </p>
      <div style="text-align:center;margin-bottom:24px;">
        <a href="${appUrl}"
           style="background:#2563EB;color:#fff;padding:13px 32px;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;display:inline-block;">
          Visit BlogCadence →
        </a>
      </div>
      <p style="color:#94a3b8;font-size:12px;text-align:center;margin:0;">
        If you didn't request this deletion, contact us immediately at
        <a href="mailto:contact@blogcadence.com" style="color:#2563EB;">contact@blogcadence.com</a>
      </p>
    </div>
    ${brandFooter}
  </div>
</body></html>`;
  return sendEmail({ to, subject: 'Your BlogCadence account has been deleted', html });
}


module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendWelcomeEmail,
  sendPasswordResetEmail,
  sendContentEmail,
  sendTrialExpiredEmail,
  sendTrialDripEmail,
  sendPaymentFailedEmail,
  sendSubscriptionCancelledEmail,
  sendPaymentSuccessEmail,
  sendAccountDeletedEmail,
};
