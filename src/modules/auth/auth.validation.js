const { body } = require('express-validator');

// ==========================================
// USER VALIDATIONS
// ==========================================
const registerUserValidation = [
  body('username')
    .notEmpty().withMessage('Username is required')
    .isLength({ min: 3, max: 100 }).withMessage('Username must be between 3 and 100 characters'),
  body('phone')
    .notEmpty().withMessage('Phone number is required')
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Phone number must contain only digits'),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long')
];

const loginUserValidation = [
  body('phone')
    .notEmpty().withMessage('Phone number is required'),
  body('password')
    .notEmpty().withMessage('Password is required')
];

// ==========================================
// ADMIN VALIDATIONS
// ==========================================
const registerAdminValidation = [
  body('admin_name')
    .notEmpty().withMessage('Admin name is required'),
  body('phone')
    .notEmpty().withMessage('Phone number is required')
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits'),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),
  body('role')
    .optional()
    .isIn(['Super Admin', 'Admin', 'System Admin', 'Support', 'Manager'])
    .withMessage('Invalid role')
];

const loginAdminValidation = [
  body('phone')
    .notEmpty().withMessage('Phone number is required'),
  body('password')
    .notEmpty().withMessage('Password is required')
];

// ==========================================
// GAME ZONE VALIDATIONS
// ==========================================
const registerGameZoneValidation = [
  body('zone_name')
    .notEmpty().withMessage('Zone name is required')
    .isLength({ min: 3, max: 150 }).withMessage('Zone name must be between 3 and 150 characters'),
  body('address')
    .notEmpty().withMessage('Address is required'),
  body('owner_name')
    .optional()
    .isLength({ max: 20 }).withMessage('Owner name must be 20 characters or fewer'),
  body('phone')
    .optional({ checkFalsy: true })
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Phone number must contain only digits'),
  body('owner_phone')
    .optional({ checkFalsy: true })
    .isLength({ min: 10, max: 15 }).withMessage('Owner phone must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Owner phone must contain only digits'),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long')
].map((checker) => checker);

const loginGameZoneValidation = [
  body('phone')
    .optional({ checkFalsy: true })
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Phone number must contain only digits'),
  body('owner_phone')
    .optional({ checkFalsy: true })
    .isLength({ min: 10, max: 15 }).withMessage('Owner phone must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Owner phone must contain only digits'),
  body('password')
    .notEmpty().withMessage('Password is required')
];

module.exports = {
  registerUserValidation,
  loginUserValidation,
  registerAdminValidation,
  loginAdminValidation,
  registerGameZoneValidation,
  loginGameZoneValidation
};