const express = require('express');
const router = express.Router();
const UserController = require('./user.controller');
const { validate } = require('../../middleware/validation');
const { authenticateUser, authenticateAdmin } = require('../auth/auth.middleware');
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

// User profile routes (authenticated user only)
router.get('/profile', authenticateUser, UserController.getProfile);
router.put('/profile', authenticateUser, validate(updateProfileValidation), UserController.updateProfile);
router.get('/profile/stats', authenticateUser, UserController.getMyStats);

// Admin routes
router.use(authenticateAdmin);
router.get('/', UserController.getAllUsers);
router.get('/:id', validate(idParamValidation), UserController.getUserById);
router.put('/:id', validate([...idParamValidation, ...updateProfileValidation]), UserController.updateUser);
router.get('/:id/stats', validate(idParamValidation), UserController.getUserStats);

module.exports = router;