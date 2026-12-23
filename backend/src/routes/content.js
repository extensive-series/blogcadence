// content routes
const express    = require('express');
const rateLimit  = require('express-rate-limit');
const contentRouter = express.Router();
const { getContent, getContentById, triggerGeneration, getRankingCount, deleteContent, getGenerateStatus } = require('../controllers/contentController');
const { authenticate } = require('../middleware/auth');

// ── Rate limit for the generate endpoint ─────────────────────
// This is the most expensive endpoint — each call triggers an AI
// generation costing real money. Strict limits prevent:
// 1. Accidental rapid-fire clicks from the frontend
// 2. Scripted abuse even with a valid auth token
// 3. Retry loops if the frontend has a bug
const generateRateLimit = rateLimit({
  windowMs:        60 * 60 * 1000,  // 1 hour window
  max:             5,                // max 5 generation attempts per user per hour
  keyGenerator:    (req) => req.user?.id || req.ip, // per user, not per IP
  standardHeaders: true,
  legacyHeaders:   false,
  skip:            () => process.env.DISABLE_RATE_LIMIT === 'true',
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many generation requests. Please wait before trying again.',
      code:  'GENERATION_RATE_LIMITED',
    });
  }
});

contentRouter.use(authenticate);
contentRouter.get('/ranking-count', getRankingCount);
contentRouter.get('/', getContent);
contentRouter.get('/:id', getContentById);
contentRouter.post('/generate', generateRateLimit, triggerGeneration);
contentRouter.get('/generate-status/:websiteId', getGenerateStatus);
contentRouter.delete('/:id', deleteContent);

module.exports = contentRouter;
