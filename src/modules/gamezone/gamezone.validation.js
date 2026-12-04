const { body, param } = require('express-validator');

const createZoneValidation = [
  body('zone_name')
    .notEmpty().withMessage('Zone name is required')
    .isLength({ min: 3, max: 150 }).withMessage('Zone name must be between 3 and 150 characters'),
  body('address')
    .optional()
    .isLength({ max: 500 }).withMessage('Address too long'),
  body('owner_name')
    .optional()
    .isLength({ max: 100 }).withMessage('Owner name too long'),
  body('owner_phone')
    .notEmpty().withMessage('Owner phone is required')
    .isLength({ min: 10, max: 15 }).withMessage('Owner phone must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Owner phone must contain only digits'),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long')
];

const loginZoneValidation = [
  body('owner_phone')
    .notEmpty().withMessage('Owner phone is required'),
  body('password')
    .notEmpty().withMessage('Password is required')
];

const updateZoneValidation = [
  body('zone_name')
    .optional()
    .isLength({ min: 3, max: 150 }).withMessage('Zone name must be between 3 and 150 characters'),
  body('address')
    .optional()
    .isLength({ max: 500 }).withMessage('Address too long'),
  body('owner_name')
    .optional()
    .isLength({ max: 100 }).withMessage('Owner name too long'),
  body('owner_phone')
    .optional()
    .isLength({ min: 10, max: 15 }).withMessage('Owner phone must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Owner phone must contain only digits')
];

const updateZoneProfileValidation = [
  body('zone_name')
    .optional()
    .isLength({ min: 3, max: 150 }).withMessage('Zone name must be between 3 and 150 characters'),
  body('address')
    .optional()
    .isLength({ max: 500 }).withMessage('Address too long'),
  body('owner_name')
    .optional()
    .trim()
    .notEmpty().withMessage('Name cannot be empty')
    .isLength({ max: 20 }).withMessage('Name must be 20 characters or fewer'),
  body('owner_phone')
    .optional()
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Phone number must contain only digits'),
  body('current_password')
    .optional()
    .isLength({ min: 6 }).withMessage('Current password must be at least 6 characters long'),
  body('new_password')
    .optional()
    .isLength({ min: 6 }).withMessage('New password must be at least 6 characters long'),
  body('confirm_password')
    .optional()
    .custom((value, { req }) => {
      if (req.body.new_password && value !== req.body.new_password) {
        throw new Error('Confirm password must match new password');
      }
      return true;
    })
];

const idParamValidation = [
  param('id')
    .notEmpty().withMessage('Zone ID is required')
    .isNumeric().withMessage('Zone ID must be a number')
];

const createStaffAccountValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: 20 }).withMessage('Name must be 20 characters or fewer'),
  body('phone')
    .notEmpty().withMessage('Phone number is required')
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Phone number must contain only digits'),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),
  body('role')
    .isIn(['manager', 'staff', 'gamer']).withMessage('Role must be manager, staff, or gamer')
];

const updateRoleAccountValidation = [
  param('accountId')
    .isInt({ min: 1 }).withMessage('Account ID must be a positive integer'),
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ max: 20 }).withMessage('Name must be 20 characters or fewer'),
  body('phone')
    .notEmpty().withMessage('Phone number is required')
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits')
    .matches(/^[0-9]+$/).withMessage('Phone number must contain only digits'),
  body('role')
    .isIn(['manager', 'staff', 'gamer']).withMessage('Role must be manager, staff, or gamer'),
  body('password')
    .optional({ checkFalsy: true })
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters long')
];

const setStaffAccountActiveValidation = [
  param('accountId')
    .isInt({ min: 1 }).withMessage('Account ID must be a positive integer'),
  body('is_active')
    .isBoolean({ strict: true }).withMessage('is_active must be a boolean')
];

module.exports = {
  createZoneValidation,
  loginZoneValidation,
  updateZoneValidation,
  updateZoneProfileValidation,
  idParamValidation,
  createStaffAccountValidation,
  updateRoleAccountValidation,
  setStaffAccountActiveValidation
};
