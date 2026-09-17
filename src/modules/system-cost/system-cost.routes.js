const express = require('express');
const { body, param } = require('express-validator');
const { validate } = require('../../middleware/validation');
const { authenticateAdmin, authorizeAdmin } = require('../auth/auth.middleware');
const SystemCostController = require('./system-cost.controller');

const idValidation = [param('id').isNumeric().withMessage('Cost ID must be numeric')];
const costValidation = [
  body('cost_type').trim().custom((value) => ['per_session', 'per session', 'per-session', 'per_round', 'per round', 'per-round', 'zone_credit', 'zone credit', 'zone-credit', 'other'].includes(String(value).toLowerCase())).withMessage('Cost type must be one of: per_session, per_round, zone_credit, other'),
  body('cost_reason').trim().notEmpty().isLength({ max: 255 }),
  body('amount').isFloat({ min: 0 }).withMessage('Cost amount must be a non-negative number'),
  body('scope').optional().isIn(['all', 'specific']),
  body('zone_id').custom((value) => {
    if (value === '' || value === null || value === undefined) return true;
    return Number.isInteger(Number(value)) && Number(value) > 0;
  }).withMessage('Game zone ID must be a positive integer when provided'),
  body('cost_special_case').optional({ nullable: true }).isString().isLength({ max: 50 }),
  body('description').optional({ nullable: true }).isString().isLength({ max: 500 })
];

const router = express.Router();
router.use(authenticateAdmin, authorizeAdmin('Super Admin'));
router.get('/', SystemCostController.getAll);
router.get('/:id', validate(idValidation), SystemCostController.getById);
router.post('/', validate(costValidation), SystemCostController.create);
router.put('/:id', validate([...idValidation, ...costValidation]), SystemCostController.update);
router.delete('/:id', validate(idValidation), SystemCostController.delete);

module.exports = router;
