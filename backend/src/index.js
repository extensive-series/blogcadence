require('dotenv').config();

// ── TLS: only disable in explicit local development ──
// Safe by default — if NODE_ENV is unset, TLS is enforced
if (process.env.NODE_ENV === 'development') {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { initScheduler } = require('./jobs/scheduler');

const authRoutes = require('./routes/auth');
const websiteRoutes = require('./routes/websites');
const contentRoutes = require('./routes/content');
const subscriptionRoutes = require('./routes/subscriptions');
const paymentRoutes = require('./routes/payments');
const adminRoutes  = require('./routes/admin');
const publicRoutes = require('./routes/public');

const app = express();
const PORT = process.env.PORT || 5000;

// ── TRUST PROXY ────────────────────────────────────────────────
// Required when behind Cloudflare + nginx reverse proxy.
// Allows express-rate-limit and req.ip to work correctly.
// Trust the full Cloudflare → Nginx → Express chain
// 'loopback' trusts 127.0.0.1 (nginx); the number covers Cloudflare's hop
app.set('trust proxy', ['loopback', 'uniquelocal']);

// ── SECURITY HEADERS (Helmet) ──────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com', 'https://api.razorpay.com'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
      frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
      objectSrc: ["'none'"],
    }
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// ── CORS ───────────────────────────────────────────────────────
// Normalise an origin string — strip trailing slash, force lowercase
const normaliseOrigin = (o) => (o || '').replace(/\/+$/, '').toLowerCase();

const allowedOrigins = [
  // Production
  'https://blogcadence.com',
  'https://www.blogcadence.com',
  // From .env — normalised so trailing slash in the env var never breaks things
  process.env.FRONTEND_URL ? normaliseOrigin(process.env.FRONTEND_URL) : null,
  // Local dev
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3000',
].filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // No Origin header = server-to-server request (webhooks, curl, Postman).
    // Allow only in development. In production, require explicit origin.
    // Razorpay webhooks arrive without Origin — they are handled at
    // /api/payments/webhook which is registered before this CORS middleware.
    if (!origin) {
      if (process.env.NODE_ENV === 'development') return cb(null, true);
      // Allow null origin for webhook path only
      return cb(null, false); // block null origin in production
    }
    if (allowedOrigins.includes(normaliseOrigin(origin))) return cb(null, true);
    console.warn('[CORS] Blocked origin:', origin, '| allowed:', allowedOrigins);
    cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── RATE LIMITING ──────────────────────────────────────────────
// trust proxy already set above — req.ip now reflects real client IP via X-Forwarded-For

// ── Rate limiting ─────────────────────────────────────────────
// DISABLE_RATE_LIMIT=true skips all limits (use only for test runs)
const RATE_LIMIT_DISABLED = process.env.DISABLE_RATE_LIMIT === 'true';
const skipAll = () => RATE_LIMIT_DISABLED;

if (RATE_LIMIT_DISABLED) {
  console.warn('[WARN] Rate limiting DISABLED via DISABLE_RATE_LIMIT=true');
}

// General API: 200 req/15min per IP
app.use('/api/', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  skip: skipAll,
  message: { error: 'Too many requests. Please try again later.' }
}));

// Login: 30/15min
app.use('/api/auth/login', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  statusCode: 429,
  skip: skipAll,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' }
}));

// Register: 10/hour
app.use('/api/auth/register', rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  statusCode: 429,
  skip: skipAll,
  message: { error: 'Too many registrations from this IP.' }
}));

// Forgot-password: 10/hour
app.use('/api/auth/forgot-password', rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  statusCode: 429,
  skip: skipAll,
  message: { error: 'Too many password reset requests.' }
}));

// Strict limit on payment endpoints — prevents payment spam / order flooding
app.use('/api/payments/create-order', rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  statusCode: 429,
  message: { error: 'Too many payment attempts. Please try again later.' }
}));

app.use('/api/payments/verify', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  statusCode: 429,
  message: { error: 'Too many verification attempts.' }
}));

// ── BODY PARSING ───────────────────────────────────────────────
// Webhook needs raw body for signature verification
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
// All other routes get JSON with size limit to prevent payload attacks
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── HIDE SERVER INFO ───────────────────────────────────────────
app.disable('x-powered-by');

// ── HEALTH CHECK ───────────────────────────────────────────────
app.get('/health',     (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));
app.get('/api/health', (req, res) => res.json({ status: 'ok', uptime: process.uptime() }));

// ── API ROUTES ─────────────────────────────────────────────────
app.use('/api/public', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', require('./routes/notifications'));

// ── 404 ────────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// ── GLOBAL ERROR HANDLER ───────────────────────────────────────
app.use((err, req, res, next) => {
  // ── Sanitise error before any logging or response ──────────
  // PostgreSQL errors expose table names, column names, SQL text, and
  // internal file paths. Strip all of that before it reaches the client
  // or even the PM2 logs (in case logs are ever exposed).

  const pgCode = err.code || '';
  const isDev  = process.env.NODE_ENV === 'development';

  // Map PostgreSQL error codes to safe user-facing messages
  const pgMessages = {
    '23505': 'A record with this value already exists.',      // unique violation
    '23503': 'This action references a record that does not exist.', // fk violation
    '23502': 'A required field is missing.',                  // not null violation
    '23514': 'The value provided is not valid.',              // check violation
    '42703': 'Invalid request — unknown field.',              // undefined column
    '42601': 'Invalid request.',                              // syntax error (should never reach here)
    '28000': 'Authentication failed.',                        // invalid auth
    '53300': 'Service temporarily unavailable — too many connections.', // too many conn
  };

  // Determine safe message
  let safeMessage = 'Internal server error';
  if (err.status && err.status < 500) {
    // Client errors (4xx) — safe to expose the message
    safeMessage = err.message || 'Bad request';
  } else if (pgCode && pgMessages[pgCode]) {
    safeMessage = pgMessages[pgCode];
  } else if (isDev) {
    safeMessage = err.message || String(err) || 'Unknown error';
  }

  // Safe status code — never expose internal DB or pg codes
  const statusCode = err.status || (pgCode ? 400 : 500);

  // Log full detail server-side only (never sent to client)
  console.error(`[Error] ${req.method} ${req.path}: ${err.message || err}`);
  if (err.stack && isDev) console.error(err.stack);
  if (pgCode) console.error(`[Error] PG code: ${pgCode}`);

  // Response — never include stack, SQL, detail, hint, or internal paths
  const response = { error: safeMessage };
  if (isDev) response.debug = err.message; // only in explicit development mode

  res.status(statusCode).json(response);
});

app.listen(PORT, () => {
  console.log(`🚀 BlogCadence API running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
  initScheduler();
});

module.exports = app;
