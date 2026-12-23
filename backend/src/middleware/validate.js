const { body, validationResult } = require('express-validator');

// Middleware to return validation errors
const handleValidation = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: errors.array()[0].msg // return first error only
    });
  }
  next();
};

// Auth validators
const validateRegister = [
  body('email')
    .isEmail().withMessage('Valid email required')
    .normalizeEmail()
    .isLength({ max: 255 }).withMessage('Email too long'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .isLength({ max: 128 }).withMessage('Password too long')
    .matches(/[A-Za-z]/).withMessage('Password must contain at least one letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number'),
  body('full_name')
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters')
    .matches(/^[a-zA-Z\s'-]+$/).withMessage('Name contains invalid characters'),
  handleValidation
];

const validateLogin = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password required').isLength({ max: 128 }),
  handleValidation
];

const validateForgotPassword = [
  body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
  handleValidation
];

const validateResetPassword = [
  body('token').notEmpty().withMessage('Token required').isUUID().withMessage('Invalid token'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .isLength({ max: 128 }).withMessage('Password too long'),
  handleValidation
];

// Website validators
const validateWebsite = [
  body('url')
    .trim()
    .notEmpty().withMessage('URL is required')
    .isURL({ protocols: ['http', 'https'], require_protocol: true }).withMessage('Valid URL with http/https required')
    .isLength({ max: 500 }).withMessage('URL too long'),
  body('name')
    .optional()
    .trim()
    .isLength({ max: 200 }).withMessage('Name too long'),
  body('target_audience')
    .optional()
    .trim()
    .isLength({ max: 1000 }).withMessage('Target audience description too long'),
  body('business_location')
    .optional()
    .trim()
    .isLength({ max: 200 }).withMessage('Location too long'),
  body('brand_tone')
    .optional()
    .isIn(['professional', 'friendly', 'technical', 'bold', 'casual'])
    .withMessage('Invalid brand tone'),
  body('email_delivery')
    .optional()
    .isEmail().withMessage('Invalid delivery email')
    .normalizeEmail(),
  handleValidation
];

module.exports = {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
  validateWebsite
};
