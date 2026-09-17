const express = require('express');
const router = express.Router();
const StationController = require('./station.controller');
const { validate } = require('../../middleware/validation');
const { authenticateGameZone, authenticateAdminOrGameZone } = require('../auth/auth.middleware');
const { checkZoneVerified } = require('../gamezone/gamezone.middleware');
const { body, param } = require('express-validator');

const createStationValidation = [
  body('game_id').notEmpty().withMessage('Game ID is required').isNumeric(),
  body('station_name').notEmpty().withMessage('Station name is required').trim().isLength({ min: 2, max: 100 }),
  body('status').optional().customSanitizer((value) => value === '' ? 'Available' : value).isIn(['Available', 'Occupied', 'Maintenance', 'active', 'maintenance', 'offline']).withMessage('Invalid status')
];

const updateStationValidation = [
  body('station_name').optional().trim().isLength({ min: 2, max: 100 }),
  body('status').optional().customSanitizer((value) => value === '' ? 'Available' : value).isIn(['Available', 'Occupied', 'Maintenance', 'active', 'maintenance', 'offline']).withMessage('Invalid status')
];

const updateStatusValidation = [
  body('status').notEmpty().withMessage('Status is required')
    .isIn(['Available', 'Occupied', 'Maintenance', 'active', 'maintenance', 'offline']).withMessage('Invalid status')
];

const idParamValidation = [param('id').notEmpty().withMessage('Station ID is required').isNumeric()];
const requestIdParamValidation = [param('requestId').notEmpty().withMessage('Request ID is required').isNumeric()];
const reviewRequestValidation = [body('status').notEmpty().isIn(['Approved', 'Rejected'])];
const gameIdParamValidation = [param('gameId').notEmpty().withMessage('Game ID is required').isNumeric()];
const qrParamValidation = [param('qrCode').notEmpty().withMessage('QR code is required')];

// New Validations
const assignPlayerValidation = [
  body('player_id').optional().isNumeric(),
  body('user_id').optional().isNumeric(),
  body('nickname').optional().isString().isLength({ max: 100 }),
  body('assign_random_player').optional().isBoolean(),
  body().custom((value) => {
    if (!value || typeof value !== 'object') return true;
    if (value.player_id || value.user_id || value.nickname || value.assign_random_player !== false) return true;
    throw new Error('Provide a player ID, user ID, or random player request');
  })
];

const transferPlayerValidation = [
  body('player_id').notEmpty().withMessage('Player ID is required').isNumeric(),
  body('session_id').optional().isNumeric(),
  body('replacement_player_id').optional().isNumeric(),
  body('note').optional().isString().isLength({ max: 200 })
];

const startSessionValidation = [
  body('detail_id').optional().isNumeric(),
  body('player_ids').optional().isArray(),
  body('player_ids.*').optional().isNumeric(), // Validates each ID inside the array
  body('credits_used').optional().isNumeric(),
  body('play_amount').optional().isNumeric()
];

router.get('/qr/:qrCode', validate(qrParamValidation), StationController.getStationByQR);

router.use(authenticateGameZone);
router.use(authenticateAdminOrGameZone);

router.get('/requests', checkZoneVerified, StationController.getStationRequests);
router.patch('/requests/:requestId', checkZoneVerified, validate([...requestIdParamValidation, ...reviewRequestValidation]), StationController.reviewStationRequest);
router.get('/:id', validate(idParamValidation), StationController.getStationById);
router.get('/', StationController.getAllStations);
router.get('/game/:gameId', validate(gameIdParamValidation), StationController.getStationsByGame);

router.use(checkZoneVerified);

router.post('/', validate(createStationValidation), StationController.createStation);
router.put('/:id', validate([...idParamValidation, ...updateStationValidation]), StationController.updateStation);
router.patch('/:id/status', validate([...idParamValidation, ...updateStatusValidation]), StationController.updateStationStatus);
router.delete('/:id', validate(idParamValidation), StationController.deleteStation);
router.get('/:id/details', validate(idParamValidation), StationController.getStationDetails);

// --- NEW ROUTES ---
router.post('/:id/assign-player', validate([...idParamValidation, ...assignPlayerValidation]), StationController.assignPlayerToStation);
router.get('/:id/replacement-players', validate(idParamValidation), StationController.getReplacementPlayers);
router.post('/:id/transfer-player', validate([...idParamValidation, ...transferPlayerValidation]), StationController.transferPlayerToStation);
router.post('/:id/start-session', validate([...idParamValidation, ...startSessionValidation]), StationController.startSession);

module.exports = router;
