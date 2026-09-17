// user.validation.js
const { body, param } = require('express-validator');

const updateProfileValidation = [
  body('username')
    .optional()
    .isLength({ min: 3, max: 100 })
    .withMessage('Username must be between 3 and 100 characters'),
  body('phone')
    .optional()
    .isLength({ min: 10, max: 15 })
    .withMessage('Phone must be between 10 and 15 digits')
    .matches(/^[0-9]+$/)
    .withMessage('Phone number must contain only digits')
];

const idParamValidation = [
  param('id')
    .notEmpty()
    .withMessage('User ID is required')
    .isNumeric()
    .withMessage('User ID must be a number')
];

module.exports = {
  updateProfileValidation,
  idParamValidation
};