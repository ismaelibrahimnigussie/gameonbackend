const express = require('express');
const router = express.Router();
const PlayerController = require('./player.controller');
const { validate } = require('../../middleware/validation');
const { authenticateAdmin, authenticateUser, authenticateUserOrGameZone } = require('../auth/auth.middleware');
const { body, param } = require('express-validator');

const createPlayerValidation = [
  body('user_id').optional({ nullable: true }).isNumeric(),
  body('station_id').notEmpty().withMessage('Station ID is required').isNumeric(),
  body('nickname').optional().isLength({ max: 100 })
];

// Dedicated validation for random/guest players
const createRandomPlayerValidation = [
  body('station_id').notEmpty().withMessage('Station ID is required').isNumeric(),
  body('nickname').optional().isLength({ max: 100 })
];

const resolvePlayerForStationValidation = [
  body('user_id').notEmpty().withMessage('User ID is required').isNumeric(),
  body('station_id').notEmpty().withMessage('Station ID is required').isNumeric(),
  body('nickname').optional().isLength({ max: 100 })
];

const updatePlayerValidation = [
  body('nickname').optional().isLength({ max: 100 }),
  body('station_id').optional().isNumeric()
];

const idParamValidation = [param('id').notEmpty().withMessage('Player ID is required').isNumeric()];
const userIdParamValidation = [param('userId').notEmpty().withMessage('User ID is required').isNumeric()];
const stationIdParamValidation = [param('stationId').notEmpty().withMessage('Station ID is required').isNumeric()];
const stationRequestValidation = [
  body('player_id').notEmpty().isNumeric(),
  body('station_id').notEmpty().isNumeric()
];
const bulkDeleteValidation = [body('ids').isArray({ min: 1 }), body('ids.*').isNumeric()];

// Gamezone dashboards use a game_zone token when viewing player history.
// Keep these reads before the user-only middleware below and scope them in the service.
router.get('/:id/history', authenticateUserOrGameZone, validate(idParamValidation), PlayerController.getPlayerHistory);
router.get('/:id/stats', authenticateUserOrGameZone, validate(idParamValidation), PlayerController.getPlayerStats);

// Admin CRUD routes must run before the user-only middleware below.
router.get('/', authenticateAdmin, PlayerController.getAllPlayers);
router.get('/:id', authenticateAdmin, validate(idParamValidation), PlayerController.getPlayerById);
router.post('/', authenticateAdmin, validate(createPlayerValidation), PlayerController.createPlayer);
router.put('/:id', authenticateAdmin, validate([...idParamValidation, ...updatePlayerValidation]), PlayerController.updatePlayer);
router.post('/bulk-delete', authenticateAdmin, validate(bulkDeleteValidation), PlayerController.deletePlayers);
router.delete('/:id', authenticateAdmin, validate(idParamValidation), PlayerController.deletePlayer);

// User routes (authenticated users can view their own players)
router.use(authenticateUser);
router.get('/user/:userId', validate(userIdParamValidation), PlayerController.getPlayersByUser);
router.post('/station-request', validate(stationRequestValidation), PlayerController.requestStationAssignment);
router.get('/station-requests', PlayerController.getMyStationRequests);

// Zone / Admin routes
router.post('/random', validate(createRandomPlayerValidation), PlayerController.createRandomPlayer);
router.post('/resolve-station', validate(resolvePlayerForStationValidation), PlayerController.resolvePlayerForStation);
router.get('/station/:stationId', validate(stationIdParamValidation), PlayerController.getPlayersByStation);

module.exports = router;