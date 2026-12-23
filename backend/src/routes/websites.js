const express = require('express');
const router = express.Router();
const { getWebsites, createWebsite, getWebsite, updateWebsite, deleteWebsite, reanalyzeWebsite } = require('../controllers/websiteController');
const { authenticate } = require('../middleware/auth');
const { validateWebsite } = require('../middleware/validate');

router.use(authenticate);
router.get('/', getWebsites);
router.post('/', validateWebsite, createWebsite);
router.get('/:id', getWebsite);
router.put('/:id', updateWebsite);
router.delete('/:id', deleteWebsite);
router.post('/:id/analyze', reanalyzeWebsite);

// Audit endpoint — Growth/Pro/Agency only
router.get('/:id/audit', async (req, res, next) => {
  try {
    const { getAudit } = require('../services/auditService');
    const forceRefresh = req.query.refresh === 'true';
    const result = await getAudit(req.params.id, req.user.id, forceRefresh);
    res.json(result);
  } catch (err) {
    if (err.message === 'PLAN_REQUIRED') {
      return res.status(403).json({ error: 'Site Audit is available on Growth, Pro, and Agency plans.', code: 'PLAN_REQUIRED' });
    }
    next(err);
  }
});

module.exports = router;
