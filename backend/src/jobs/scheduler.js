const cron = require('node-cron');
const pool = require('../../config/db');
const { generateWeeklyContent } = require('../services/contentService');
const { getNextRunDate, getSecondRunDate, getFrequencyForPlan } = require('../utils/frequency');


// ── Main scheduler — runs every hour ───────────────────────────
async function runDueWebsites() {
  console.log('[Scheduler] Checking for due websites...');
  try {

    // Clean up stuck generating rows older than 30 min
    const stuck = await pool.query(`
      UPDATE generated_content
      SET status = 'failed'
      WHERE status = 'generating'
        AND created_at < NOW() - INTERVAL '30 minutes'
      RETURNING id, website_id
    `);
    if (stuck.rowCount > 0) {
      console.log('[Scheduler] Cleaned up ' + stuck.rowCount + ' stuck generating row(s)');
    }

    // FIX 1: DISTINCT ON (w.id) — each website appears at most once.
    // FIX 2: Join on user's own active subscription only — prevents cross-account
    //        contamination when two users share identical website URLs.
    // FIX 3: Hard 20-hour dedup guard — prevents double-run if PM2 cluster
    //        workers both fire in the same hour window.
    const result = await pool.query(`
      SELECT DISTINCT ON (w.id)
        w.*,
        s.plan,
        s.website_limit,
        s.posts_per_week
      FROM websites w
      JOIN users u ON u.id = w.user_id
      JOIN subscriptions s ON s.user_id = w.user_id
        AND s.status IN ('active', 'trialing')
        AND (s.current_period_end > NOW() OR s.trial_ends_at > NOW())
      WHERE w.is_active = TRUE
        AND (w.next_run_at IS NULL OR w.next_run_at <= NOW())
        AND u.email_verified = TRUE
        -- Plan-aware dedup guard: only block if a post was delivered sooner than
        -- the plan's minimum interval. This prevents double-runs without
        -- ever blocking a legitimately due website.
        -- daily=20h  3x_week(pro)=44h  twice_week(growth/trial)=68h  weekly=160h
        AND NOT EXISTS (
          SELECT 1 FROM generated_content gc
          WHERE gc.website_id = w.id
            AND gc.status IN ('delivered', 'generating')
            AND gc.is_manual_trigger = FALSE  -- manual posts never block scheduled runs
            AND gc.created_at > NOW() - (
              CASE s.plan
                WHEN 'agency'  THEN INTERVAL '22 hours'
                WHEN 'pro'     THEN INTERVAL '46 hours'
                WHEN 'growth'  THEN INTERVAL '70 hours'
                WHEN 'trial'   THEN INTERVAL '70 hours'
                WHEN 'starter' THEN INTERVAL '162 hours'
                ELSE                INTERVAL '22 hours'
              END
            )
        )
      ORDER BY w.id, s.created_at DESC
    `);

    if (result.rows.length === 0) {
      const debug = await pool.query(`
        SELECT w.url, w.is_active, w.next_run_at, s.status, s.plan,
               s.current_period_end, s.trial_ends_at
        FROM websites w
        JOIN subscriptions s ON s.user_id = w.user_id
        WHERE w.is_active = TRUE
          AND s.status IN ('active', 'trialing')
        ORDER BY w.next_run_at ASC NULLS FIRST LIMIT 10
      `);
      debug.rows.forEach(r => {
        const due = r.next_run_at ? new Date(r.next_run_at) <= new Date() : true;
        console.log('[Scheduler] ' + r.url + ': due=' + due + ' status=' + r.status + ' next=' + r.next_run_at + ' plan=' + r.plan);
      });
      console.log('[Scheduler] No websites due for generation.');
      return;
    }

    console.log('[Scheduler] ' + result.rows.length + ' website(s) due for generation');

    for (let i = 0; i < result.rows.length; i++) {
      const website = result.rows[i];

      // Advisory lock — pg_try_advisory_lock uses a bigint key derived from the website UUID.
      // Only one PM2 worker can hold the lock at a time. No fake DB rows needed.
      // Lock is released automatically when the DB connection returns to the pool.
      // Derive a stable 63-bit advisory lock key from the website UUID.
      // Uses the first 8 bytes (16 hex chars) of the UUID as a bigint.
      // PostgreSQL advisory locks accept bigint — no need to truncate to int4.
      // The key is unique per website UUID — no collision risk.
      const uuidHex  = website.id.replace(/-/g, '').slice(0, 16); // 8 bytes = 64 bits
      const websiteKey = BigInt('0x' + uuidHex) & BigInt('0x7FFFFFFFFFFFFFFF'); // keep positive
      const lockRes = await pool.query(
        `SELECT pg_try_advisory_lock($1::bigint) AS acquired`,
        [websiteKey.toString()]
      );
      if (!lockRes.rows[0].acquired) {
        console.log('[Scheduler] Skipping ' + website.url + ' — advisory lock held by another worker');
        continue;
      }

      // CRITICAL: Update next_run_at BEFORE generating content.
      // This prevents Worker 2 from seeing this website as due while Worker 1 is still generating.
      // Advisory lock alone is insufficient because it's released when the connection returns to pool.
      const planFreqEarly = getFrequencyForPlan(website.plan || 'trial');
      const nextRunEarly  = getNextRunDate(planFreqEarly, new Date());
      await pool.query(
        `UPDATE websites SET next_run_at = $1, last_run_at = NOW() WHERE id = $2`,
        [nextRunEarly, website.id]
      );

      const runRow = await pool.query(
        `INSERT INTO scheduled_runs (website_id, scheduled_for, status)
         VALUES ($1, NOW(), 'running') RETURNING id`,
        [website.id]
      );
      const scheduledRunId = runRow.rows[0]?.id;

      try {
        await generateWeeklyContent(website);

        const planFreq = getFrequencyForPlan(website.plan || 'trial');

        // next_run_at and last_run_at already set BEFORE generation started (pre-update).
        // Only update post_frequency here — it wasn't set in the pre-update.
        await pool.query(
          `UPDATE websites SET post_frequency = $1 WHERE id = $2`,
          [planFreq, website.id]
        );

        console.log('[Scheduler] Run complete plan=' + planFreq + ' next=' + nextRunEarly.toISOString());
        if (scheduledRunId) {
          await pool.query(
            `UPDATE scheduled_runs SET status = 'done', run_at = NOW(), posts_generated = 1
             WHERE id = $1`,
            [scheduledRunId]
          );
        }
        console.log('[Scheduler] Done: ' + website.url + ' — next run: ' + nextRunEarly.toISOString()); // FIX: was nextRun (undefined)

      } catch (err) {
        if (scheduledRunId) {
          await pool.query(
            `UPDATE scheduled_runs SET status = 'failed', run_at = NOW(), error_message = $1
             WHERE id = $2`,
            [err.message, scheduledRunId]
          );
        }
        console.error('[Scheduler] Failed: ' + website.url + ':', err.message);
      } finally {
        // Always release the advisory lock so it doesn't block future runs
        await pool.query(`SELECT pg_advisory_unlock($1)`, [websiteKey]).catch(() => {});
      }

      if (i < result.rows.length - 1) {
        await new Promise(r => setTimeout(r, 10000));
      }
    }
  } catch (err) {
    console.error('[Scheduler] Fatal error:', err);
  }
}


// ── Trial expiry enforcement ────────────────────────────────────
async function enforceSubscriptionStates() {
  try {
    console.log('[Scheduler] Checking subscription states...');

    // JOIN users to avoid N+1 — get email/name in the same UPDATE
    const expiredTrials = await pool.query(`
      UPDATE subscriptions s
      SET status = 'expired', updated_at = NOW()
      FROM users u
      WHERE s.user_id = u.id
        AND s.plan = 'trial'
        AND s.status = 'active'
        AND s.trial_ends_at IS NOT NULL
        AND s.trial_ends_at < NOW()
      RETURNING s.user_id, u.email, u.full_name
    `);
    if (expiredTrials.rowCount > 0) {
      console.log('[Scheduler] Expired ' + expiredTrials.rowCount + ' trial(s)');
      try {
        const { sendTrialExpiredEmail } = require('../services/emailService');
        for (const row of expiredTrials.rows) {
          await sendTrialExpiredEmail({ to: row.email, full_name: row.full_name }).catch(e =>
            console.error('[Scheduler] Trial expiry email error:', e.message)
          );
        }
      } catch (e) { console.error('[Scheduler] Email error:', e.message); }
    }

    const expiredPaid = await pool.query(`
      UPDATE subscriptions
      SET status = 'expired', updated_at = NOW()
      WHERE status = 'active'
        AND plan != 'trial'
        AND current_period_end IS NOT NULL
        AND current_period_end < NOW()
        AND (pending_cancellation = TRUE OR razorpay_subscription_id IS NULL)
      RETURNING user_id
    `);
    if (expiredPaid.rowCount > 0) {
      console.log('[Scheduler] Expired ' + expiredPaid.rowCount + ' paid subscription(s)');
    }

    const stalePastDue = await pool.query(`
      SELECT s.id, u.email FROM subscriptions s
      JOIN users u ON s.user_id = u.id
      WHERE s.status = 'past_due'
        AND s.updated_at < NOW() - INTERVAL '7 days'
    `);
    if (stalePastDue.rowCount > 0) {
      console.warn('[Scheduler] WARNING: ' + stalePastDue.rowCount + ' account(s) past_due for >7 days: ' +
        stalePastDue.rows.map(r => r.email).join(', '));
    }

  } catch (err) {
    console.error('[Scheduler] enforceSubscriptionStates error:', err.message);
  }
}


// ── 7-Day Trial Email Drip ──────────────────────────────────────
// Runs hourly at :15 — sends timed nurture emails to trial users.
// Idempotent: trial_drip_emails table with UNIQUE(user_id, drip_day)
// prevents any email being sent more than once per user per day.
async function runTrialDrip() {
  try {
    const { sendTrialDripEmail } = require('../services/emailService');

    const trials = await pool.query(`
      SELECT
        u.id          AS user_id,
        u.email,
        u.full_name,
        s.id          AS sub_id,
        s.created_at  AS trial_started_at,
        s.trial_ends_at,
        -- Use trial_ends_at - 7 days as true trial start
        -- Falls back to created_at if trial_ends_at is NULL (pending_verification)
        EXTRACT(EPOCH FROM (
          NOW() - COALESCE(s.trial_ends_at - INTERVAL '7 days', s.created_at)
        )) / 3600.0 AS hours_elapsed,
        (SELECT url FROM websites WHERE user_id = u.id AND is_active = TRUE ORDER BY created_at ASC LIMIT 1) AS website_url,
        (SELECT COUNT(*) FROM websites WHERE user_id = u.id AND is_active = TRUE) AS website_count
      FROM subscriptions s
      JOIN users u ON s.user_id = u.id
      WHERE s.plan = 'trial'
        AND s.status IN ('active', 'trialing', 'pending_verification')
        AND (s.trial_ends_at IS NULL OR s.trial_ends_at > NOW())
        AND u.email_verified = TRUE
    `);

    if (trials.rows.length === 0) return;

    // Drip schedule — 8-hour windows prevent missing hourly runs
    // Day 0 (welcome) is sent by sendWelcomeEmail at registration — skip here
    const DRIP = [
      { day: 1, minH: 20,  maxH: 28  },  // ~24h after signup
      { day: 2, minH: 44,  maxH: 52  },  // ~48h
      { day: 4, minH: 92,  maxH: 100 },  // ~96h
      { day: 5, minH: 116, maxH: 124 },  // ~120h
      { day: 6, minH: 140, maxH: 148 },  // ~144h
      { day: 7, minH: 164, maxH: 172 },  // ~168h (last day)
    ];

    for (const user of trials.rows) {
      const h = parseFloat(user.hours_elapsed);

      for (const d of DRIP) {
        if (h < d.minH || h > d.maxH) continue;

        try {
          // Atomic lock: INSERT the row FIRST before sending.
          // If another PM2 worker already inserted it, ON CONFLICT returns 0 rows → skip.
          // This prevents both cluster workers from sending the same email.
          const lock = await pool.query(
            `INSERT INTO trial_drip_emails (user_id, drip_day, sent_at)
             VALUES ($1, $2, NOW())
             ON CONFLICT (user_id, drip_day) DO NOTHING
             RETURNING user_id`,
            [user.user_id, d.day]
          );
          if (lock.rowCount === 0) {
            // Another worker already claimed this send — skip silently
            continue;
          }

          // We own the lock — now send the email
          await sendTrialDripEmail({
            to:            user.email,
            full_name:     user.full_name,
            day:           d.day,
            trial_ends_at: user.trial_ends_at,
            website_url:   user.website_url,
            has_website:   parseInt(user.website_count) > 0,
          });

          console.log('[Drip] Day-' + d.day + ' sent → ' + user.email);
        } catch (e) {
          console.error('[Drip] Day-' + d.day + ' failed for ' + user.email + ':', e.message);
        }
      }
    }
  } catch (err) {
    console.error('[Drip] runTrialDrip error:', err.message);
  }
}


function initScheduler() {
  // CRITICAL: In PM2 cluster mode, ONLY Worker 0 runs the scheduler.
  // Without this guard, every worker schedules the same crons and fires them
  // simultaneously — causing duplicate content generation.
  const workerId = process.env.NODE_APP_INSTANCE;
  if (workerId !== undefined && workerId !== '0') {
    console.log('[Scheduler] Worker ' + workerId + ' — scheduler disabled (only Worker 0 runs it)');
    return;
  }

  // enforceSubscriptionStates runs hourly alongside content generation
  // so trials expire within minutes rather than up to 23 hours late
  cron.schedule('0 * * * *', async () => {
    await runDueWebsites();
    await enforceSubscriptionStates();
  }, { timezone: 'UTC' });
  cron.schedule('15 * * * *', runTrialDrip, { timezone: 'UTC' });


  // Startup runs — only Worker 0, staggered to avoid hammering the DB
  setTimeout(async () => {
    await runDueWebsites();
    await enforceSubscriptionStates();
  }, 30000); // 30s after start
  setTimeout(runTrialDrip,   90000);   // 90s after start

  console.log('[Scheduler] Worker 0 — initialized: content+enforcement (hourly@:00), drip (hourly@:15)');
}

module.exports = { initScheduler, getNextRunDate };
