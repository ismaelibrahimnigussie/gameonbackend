const express = require('express');
const router = express.Router();
const TransactionController = require('./transaction.controller');
const { validate } = require('../../middleware/validation');
const { authenticateAdmin } = require('../auth/auth.middleware');
const { body, param } = require('express-validator');

const createTransactionValidation = [
  body('zone_id').optional().isNumeric().withMessage('Zone ID must be a number'),
  body('play_id').optional().isNumeric().withMessage('Play ID must be a number'),
  body('transaction_type').notEmpty().withMessage('Transaction type is required')
    .isIn(['Purchase', 'Play', 'Refund', 'Bonus', 'Manual']).withMessage('Invalid transaction type'),
  body('credit_change').notEmpty().withMessage('Credit change is required').isNumeric(),
  body('created_by').notEmpty().withMessage('Created by is required').isNumeric()
];

const idParamValidation = [param('id').notEmpty().withMessage('Transaction ID is required').isNumeric()];
const zoneIdParamValidation = [param('zoneId').notEmpty().withMessage('Zone ID is required').isNumeric()];
const playIdParamValidation = [param('playId').notEmpty().withMessage('Play ID is required').isNumeric()];

// Admin routes only
router.use(authenticateAdmin);
router.get('/', TransactionController.getAllTransactions);
router.get('/:id', validate(idParamValidation), TransactionController.getTransactionById);
router.get('/zone/:zoneId', validate(zoneIdParamValidation), TransactionController.getTransactionsByZone);
router.get('/play/:playId', validate(playIdParamValidation), TransactionController.getTransactionsByPlay);
router.post('/', validate(createTransactionValidation), TransactionController.createTransaction);
router.get('/stats/overview', TransactionController.getTransactionStats);
router.get('/stats/zone/:zoneId', validate(zoneIdParamValidation), TransactionController.getZoneTransactionStats);

module.exports = router;