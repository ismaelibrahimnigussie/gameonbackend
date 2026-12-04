const express = require('express');
const router = express.Router();
const StationController = require('./station.controller');
const { validate } = require('../../middleware/validation');
const {
  authenticateGameZone,
  authorizeGameZone
} = require('../auth/auth.middleware');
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
const materialIdParamValidation = [param('materialId').notEmpty().withMessage('Material ID is required').isNumeric()];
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
  body('material_id').optional({ nullable: true }).isNumeric(),
  body('note').optional().isString().isLength({ max: 200 })
];

const startSessionValidation = [
  body('detail_id').optional().isNumeric(),
  body('player_ids').optional().isArray(),
  body('player_ids.*').optional().isNumeric(), // Validates each ID inside the array
  body('player_material_ids').optional().isArray(),
  body('player_material_ids.*').optional({ nullable: true }).isNumeric(),
  body('credits_used').optional().isNumeric(),
  body('play_amount').optional().isNumeric(),
];

const materialValidation = [
  body('material_name').trim().notEmpty().withMessage('Material name is required').isLength({ max: 100 }),
  body('category').optional({ nullable: true }).isLength({ max: 50 }),
  body('description').optional({ nullable: true }).isLength({ max: 5000 }),
  body('quantity').optional().isInt({ min: 0 }),
  body('status').optional().isIn(['Available', 'In Use', 'Damaged', 'Missing'])
];

const updateMaterialValidation = [
  body('material_name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('category').optional({ nullable: true }).isLength({ max: 50 }),
  body('description').optional({ nullable: true }).isLength({ max: 5000 }),
  body('quantity').optional().isInt({ min: 0 }),
  body('status').optional().isIn(['Available', 'In Use', 'Damaged', 'Missing'])
];

router.get('/qr/:qrCode', validate(qrParamValidation), StationController.getStationByQR);

router.use(authenticateGameZone);

router.get('/requests', authorizeGameZone('owner', 'manager', 'staff'), checkZoneVerified, StationController.getStationRequests);
router.patch('/requests/:requestId', authorizeGameZone('owner', 'manager', 'staff'), checkZoneVerified, validate([...requestIdParamValidation, ...reviewRequestValidation]), StationController.reviewStationRequest);
router.get('/:id', validate(idParamValidation), StationController.getStationById);
router.get('/', StationController.getAllStations);
router.get('/game/:gameId', validate(gameIdParamValidation), StationController.getStationsByGame);
router.get('/:id/materials', validate(idParamValidation), StationController.getStationMaterials);

router.use(checkZoneVerified);

router.post('/', authorizeGameZone('owner', 'manager', 'staff'), validate(createStationValidation), StationController.createStation);
router.put('/:id', authorizeGameZone('owner', 'manager', 'staff'), validate([...idParamValidation, ...updateStationValidation]), StationController.updateStation);
router.patch('/:id/status', authorizeGameZone('owner', 'manager', 'staff'), validate([...idParamValidation, ...updateStatusValidation]), StationController.updateStationStatus);
router.delete('/:id', authorizeGameZone('owner', 'manager', 'staff'), validate(idParamValidation), StationController.deleteStation);
router.post('/:id/materials', authorizeGameZone('owner', 'manager', 'staff'), validate([...idParamValidation, ...materialValidation]), StationController.createStationMaterial);
router.put('/materials/:materialId', authorizeGameZone('owner', 'manager', 'staff'), validate([...materialIdParamValidation, ...updateMaterialValidation]), StationController.updateStationMaterial);
router.delete('/materials/:materialId', authorizeGameZone('owner', 'manager', 'staff'), validate(materialIdParamValidation), StationController.deleteStationMaterial);
router.get('/:id/details', validate(idParamValidation), StationController.getStationDetails);

// --- NEW ROUTES ---
router.post('/:id/assign-player', authorizeGameZone('owner', 'manager', 'gamer'), validate([...idParamValidation, ...assignPlayerValidation]), StationController.assignPlayerToStation);
router.get('/:id/replacement-players', validate(idParamValidation), StationController.getReplacementPlayers);
router.post('/:id/transfer-player', authorizeGameZone('owner', 'manager', 'gamer'), validate([...idParamValidation, ...transferPlayerValidation]), StationController.transferPlayerToStation);
router.post('/:id/start-session', authorizeGameZone('owner', 'manager', 'gamer'), validate([...idParamValidation, ...startSessionValidation]), StationController.startSession);

module.exports = router;
