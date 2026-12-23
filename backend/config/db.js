const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }, // required for Supabase
  max: 10,
  idleTimeoutMillis:      30000,  // close idle connections after 30s
  connectionTimeoutMillis: 10000, // 10s to get a connection from pool
  keepAlive:              true,
  keepAliveInitialDelayMillis: 10000,
});

pool.on('connect', () => {
  console.log('✅ Database connected');
});

pool.on('error', (err) => {
  console.error('❌ Database pool error:', err.message);
  // Pool auto-recovers — do not exit process
});

// ── Retry wrapper ─────────────────────────────────────────────
// Wraps pool.query with automatic retry on connection errors.
// The scheduler and other long-running jobs call this instead of
// pool.query directly so a single DB timeout doesn't kill the run.
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2s between retries

async function queryWithRetry(text, params, retries = MAX_RETRIES) {
  try {
    return await pool.query(text, params);
  } catch (err) {
    const isRetryable =
      err.message.includes('Connection terminated') ||
      err.message.includes('connection timeout') ||
      err.message.includes('SSL connection') ||
      err.code === 'ECONNRESET' ||
      err.code === 'EPIPE' ||
      err.code === 'ETIMEDOUT';

    if (isRetryable && retries > 0) {
      console.warn(`[DB] Retryable error (${retries} retries left): ${err.message}`);
      await new Promise(r => setTimeout(r, RETRY_DELAY));
      return queryWithRetry(text, params, retries - 1);
    }
    throw err;
  }
}

// Expose both the raw pool (for transactions that need a client)
// and the retry-wrapped query for simple queries
pool.queryWithRetry = queryWithRetry;

// Test connection on startup
pool.query('SELECT 1').catch(err => {
  console.error('❌ Database connection failed:', err.message);
  console.error('   Check your DATABASE_URL in backend/.env');
});

module.exports = pool;
