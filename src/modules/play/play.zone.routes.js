const express = require('express');
const router = express.Router();
const PlayController = require('./play.controller');
const { validate } = require('../../middleware/validation');
const { authenticateGameZone, authorizeGameZone } = require('../auth/auth.middleware');
const { checkZoneVerified } = require('../gamezone/gamezone.middleware');
const { body, param } = require('express-validator');

const createSessionValidation = [
  body('detail_id').notEmpty().withMessage('Game detail ID is required').isNumeric(),
  body('station_id').optional().isNumeric(),
  body('player_material_ids').optional().isArray(),
  body('player_material_ids.*').optional({ nullable: true }).isNumeric(),
  body('player_id').optional().isNumeric(),
  body('player_ids').optional().isArray(),
  body('player_ids.*').optional().isNumeric(),
  body('player_nicknames').optional().isArray(),
  body('player_nicknames.*').optional().isString().isLength({ max: 100 }),
  body('assign_random_player').optional().isBoolean(),
  body('payment_timing').optional().isIn(['Before Game', 'After Game']),
  body('planned_rounds').optional().isInt({ min: 1 }),
  body('payment_method').optional().isIn(['Cash', 'Mobile Banking']),
  body('payment_provider').optional().isLength({ max: 50 }),
  body('transaction_reference').optional().isLength({ max: 100 }),
  body('sender_name').optional().isLength({ max: 100 }),
  body('notes').optional().isLength({ max: 255 }),
  body('created_by').optional().isNumeric()
];

const endSessionValidation = [
  body('winAmount').optional().isNumeric().withMessage('Win amount must be a number'),
  body('payment_timing').optional().isIn(['Before Game', 'After Game']),
  body('payment_amount').optional().isNumeric().withMessage('Payment amount must be a number').custom((value) => Number(value) > 0).withMessage('Payment amount must be greater than zero'),
  body('payment_method').optional().isIn(['Cash', 'Mobile Banking']).withMessage('Invalid payment method'),
  body('payment_provider').optional().isLength({ max: 50 }),
  body('transaction_reference').optional().isLength({ max: 100 }),
  body('sender_name').optional().isLength({ max: 100 }),
  body('notes').optional().isLength({ max: 255 })
];

const addPlayerValidation = [
  body('player_id').notEmpty().withMessage('Player ID is required').isNumeric(),
  body('material_id').optional({ nullable: true }).isNumeric()
];

const continueSessionValidation = [
  body('round_results').optional().isArray().withMessage('Round results must be an array'),
  body('allow_early_flexible_advance').optional().isBoolean().withMessage('Early flexible advance must be a boolean')
];

const playerRoundPaymentValidation = [
  body('player_id').notEmpty().isNumeric(),
  body('round_numbers').isArray({ min: 1 }),
  body('round_numbers.*').isNumeric(),
  body('payment_amount').optional().isNumeric(),
  body('payment_method').notEmpty().isIn(['Cash', 'Mobile Banking']),
  body('payment_provider').optional().isLength({ max: 50 }),
  body('transaction_reference').optional().isLength({ max: 100 }),
  body('sender_name').optional().isLength({ max: 100 }),
  body('notes').optional().isLength({ max: 255 })
];

const idParamValidation = [param('id').notEmpty().withMessage('Session ID is required').isNumeric()];

router.use(authenticateGameZone);

router.get('/', PlayController.getZoneSessions);
router.get('/active', PlayController.getZoneSessions);
router.get('/stats/overview', authorizeGameZone('owner', 'manager'), PlayController.getZoneSessionStats);

router.use(checkZoneVerified);

router.post('/', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate(createSessionValidation), PlayController.createZoneSession);
router.post('/bulk-delete', authorizeGameZone('owner', 'manager'), PlayController.deleteSessions);
router.post('/:id/claim', authorizeGameZone('owner', 'manager'), validate(idParamValidation), PlayController.claimZoneSession);
router.get('/:id/details', validate(idParamValidation), PlayController.getZoneSessionDetails);
router.get('/:id', validate(idParamValidation), PlayController.getZoneSessionDetails);
router.patch('/:id/start', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate(idParamValidation), PlayController.startZoneSession);
router.patch('/:id/pause', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate(idParamValidation), PlayController.pauseZoneSession);
router.patch('/:id/resume', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate(idParamValidation), PlayController.resumeZoneSession);
router.patch('/:id/continue', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate([...idParamValidation, ...continueSessionValidation]), PlayController.continueZoneSession);
router.patch('/:id/extra-time', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate(idParamValidation), PlayController.addZoneExtraTime);
router.patch('/:id/add-player', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate([...idParamValidation, ...addPlayerValidation]), PlayController.addZonePlayerToSession);
router.patch('/:id/leave-player', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate([...idParamValidation, ...addPlayerValidation]), PlayController.leaveZonePlayerFromSession);
router.patch('/:id/request-end', authorizeGameZone('gamer', 'staff'), validate(idParamValidation), PlayController.requestEndZoneSession);
router.patch('/:id/end', authorizeGameZone('owner', 'manager'), validate([...idParamValidation, ...endSessionValidation]), PlayController.endZoneSession);
router.post('/:id/payment', authorizeGameZone('owner', 'manager'), validate([...idParamValidation, ...endSessionValidation]), PlayController.addZonePayment);
router.post('/:id/player-round-payment', authorizeGameZone('owner', 'manager'), validate([...idParamValidation, ...playerRoundPaymentValidation]), PlayController.payZonePlayerRounds);
router.patch('/:id/cancel', authorizeGameZone('owner', 'manager', 'staff', 'gamer'), validate(idParamValidation), PlayController.cancelZoneSession);
router.delete('/:id', authorizeGameZone('owner', 'manager'), validate(idParamValidation), PlayController.deleteSession);

module.exports = router;
