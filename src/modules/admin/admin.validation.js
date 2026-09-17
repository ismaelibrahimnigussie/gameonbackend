const { body, param } = require('express-validator');

const createAdminValidation = [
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

const updateAdminValidation = [
  body('admin_name')
    .optional()
    .notEmpty().withMessage('Admin name cannot be empty'),
  body('phone')
    .optional()
    .isLength({ min: 10, max: 15 }).withMessage('Phone number must be between 10 and 15 digits'),
  body('role')
    .optional()
    .isIn(['Super Admin', 'Admin', 'System Admin', 'Support', 'Manager'])
    .withMessage('Invalid role'),
  body('status')
    .optional()
    .isIn(['Active', 'Inactive'])
    .withMessage('Invalid status')
];

const updateAdminStatusValidation = [
  body('status')
    .notEmpty().withMessage('Status is required')
    .isIn(['Active', 'Inactive'])
    .withMessage('Invalid status')
];

const idParamValidation = [
  param('id')
    .notEmpty().withMessage('Admin ID is required')
    .isNumeric().withMessage('Admin ID must be a number')
];

const bulkDeleteValidation = [body('ids').isArray({ min: 1 }), body('ids.*').isNumeric()];

module.exports = {
  createAdminValidation,
  updateAdminValidation,
  updateAdminStatusValidation,
  idParamValidation,
  bulkDeleteValidation
};