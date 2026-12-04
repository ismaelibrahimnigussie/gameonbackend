const express = require('express');
const router = express.Router();
const PlayController = require('./play.controller');
const { validate } = require('../../middleware/validation');
const { authenticateAdmin, authenticateUser } = require('../auth/auth.middleware');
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
  body('mode').optional().isIn(['strict', 'flexible']).withMessage('Mode must be strict or flexible'),
  body('payment_timing').optional().isIn(['Before Game', 'After Game']),
  body('planned_rounds').optional().isInt({ min: 1 }),
  body('payment_method').optional().isIn(['Cash', 'Mobile Banking']),
  body('created_by').optional().isNumeric()
];

const endSessionValidation = [
  body('winAmount').optional().isNumeric().withMessage('Win amount must be a number')
];

const addPlayerValidation = [
  body('player_id').notEmpty().withMessage('Player ID is required').isNumeric(),
  body('material_id').optional({ nullable: true }).isNumeric()
];

const idParamValidation = [param('id').notEmpty().withMessage('Session ID is required').isNumeric()];
const playerIdParamValidation = [param('playerId').notEmpty().withMessage('Player ID is required').isNumeric()];
const stationIdParamValidation = [param('stationId').notEmpty().withMessage('Station ID is required').isNumeric()];
const zoneIdParamValidation = [param('zoneId').notEmpty().withMessage('Zone ID is required').isNumeric()];

router.use(authenticateUser);
router.get('/player/:playerId', validate(playerIdParamValidation), PlayController.getSessionsByPlayer);

router.use(authenticateAdmin);
router.get('/', PlayController.getAllSessions);
router.get('/active', PlayController.getActiveSessions);
router.get('/stats/overview', PlayController.getSessionStats);
router.get('/station/:stationId', validate(stationIdParamValidation), PlayController.getSessionsByStation);
router.get('/zone/:zoneId', validate(zoneIdParamValidation), PlayController.getSessionsByZone);
router.get('/:id', validate(idParamValidation), PlayController.getSessionById);
router.post('/', validate(createSessionValidation), PlayController.createSession);
router.post('/bulk-delete', PlayController.deleteSessions);
router.patch('/:id/start', validate(idParamValidation), PlayController.startSession);
router.patch('/:id/pause', validate(idParamValidation), PlayController.pauseSession);
router.patch('/:id/resume', validate(idParamValidation), PlayController.resumeSession);
router.patch('/:id/continue', validate(idParamValidation), PlayController.continueSession); // NEW ROUTE
router.patch('/:id/extra-time', validate(idParamValidation), PlayController.addExtraTime);
router.patch('/:id/add-player', validate([...idParamValidation, ...addPlayerValidation]), PlayController.addPlayerToSession);
router.patch('/:id/leave-player', validate([...idParamValidation, ...addPlayerValidation]), PlayController.leaveZonePlayerFromSession);
router.patch('/:id/end', validate([...idParamValidation, ...endSessionValidation]), PlayController.endSession);
router.patch('/:id/cancel', validate(idParamValidation), PlayController.cancelSession);
router.delete('/:id', validate(idParamValidation), PlayController.deleteSession);
router.get('/:id/details', validate(idParamValidation), PlayController.getSessionDetails);

module.exports = router;
