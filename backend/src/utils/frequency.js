/**
 * BlogCadence — Frequency Utility
 *
 * BUSINESS RULE: Always 1 post per run, for every plan.
 * The difference between plans is HOW OFTEN a run happens,
 * not how many posts per run.
 *
 * Trial:   Post 1 immediate → Post 2 on day 3 → trial ends day 7
 * Starter: 1 post/week
 * Growth:  1 post every 3 days
 * Pro:     1 post every 2 days
 * Agency:  1 post/day
 */

// Plan → run frequency
const PLAN_FREQUENCY = {
  trial:   'twice_week',  // every 3 days
  starter: 'weekly',
  growth:  'twice_week',  // every 3 days
  pro:     '3x_week',     // every 2 days
  agency:  'daily',
};

// ALWAYS 1 post per run — no exceptions
const POSTS_PER_RUN = 1;

// ── Schedule all runs at 00:30 UTC (6:00 AM IST) ─────────────
// This ensures "delivers today" means early morning, not random hour.
// Users in IST (UTC+5:30) will see delivery at 6:00 AM.
function setScheduledHour(date) {
  const d = new Date(date);
  d.setUTCHours(0, 30, 0, 0); // 00:30 UTC = 06:00 IST
  return d;
}

// Days between runs per frequency
function getNextRunDate(frequency, from = new Date()) {
  const next = new Date(from);
  switch (frequency) {
    case 'daily':      next.setDate(next.getDate() + 1);  break;
    case '3x_week':    next.setDate(next.getDate() + 2);  break;
    case 'twice_week': next.setDate(next.getDate() + 3);  break;
    case 'weekly':     next.setDate(next.getDate() + 7);  break;
    case 'biweekly':   next.setDate(next.getDate() + 14); break;
    case 'monthly':    next.setMonth(next.getMonth() + 1);break;
    default:           next.setDate(next.getDate() + 7);  break;
  }
  return setScheduledHour(next);
}

// First run: next 00:30 UTC slot (within ~24h)
function getFirstRunDate() {
  const now  = new Date();
  const next = setScheduledHour(now);
  // If we've already passed today's slot, schedule for tomorrow
  if (next <= now) next.setDate(next.getDate() + 1);
  return next;
}

// Second run: 3 days after first, at 00:30 UTC
function getSecondRunDate(from = new Date()) {
  const next = new Date(from);
  next.setDate(next.getDate() + 3);
  return setScheduledHour(next);
}

function getFrequencyForPlan(plan) {
  return PLAN_FREQUENCY[(plan || 'trial').toLowerCase()] || 'weekly';
}

// Always returns 1 — kept for backward compat
function getPostsPerRunForPlan() {
  return POSTS_PER_RUN;
}

module.exports = {
  getNextRunDate,
  getFirstRunDate,
  getSecondRunDate,
  getFrequencyForPlan,
  getPostsPerRunForPlan,
  PLAN_FREQUENCY,
  POSTS_PER_RUN,
};
