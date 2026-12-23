const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const {
  getPlans, createOrder, verifyPayment,
  handleWebhook, cancelSubscription, getPaymentHistory, getInvoice,
} = require('../controllers/paymentController');

router.get('/plans', getPlans);
router.post('/webhook', express.raw({ type: 'application/json' }), handleWebhook);
router.post('/create-order', authenticate, createOrder);
router.post('/verify', authenticate, verifyPayment);
router.post('/cancel', authenticate, cancelSubscription);
router.get('/history', authenticate, getPaymentHistory);
router.get('/invoice/:paymentId', authenticate, getInvoice);

module.exports = router;
