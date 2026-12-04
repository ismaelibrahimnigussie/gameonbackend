const express = require('express');
const router = express.Router();
const GameController = require('./game.controller');
const { validate } = require('../../middleware/validation');
const { authenticateGameZone, authorizeGameZone } = require('../auth/auth.middleware');
const { body, param } = require('express-validator');

const createGameValidation = [
  body('zone_id').notEmpty().withMessage('Zone ID is required').isNumeric(),
  body('game_name').notEmpty().withMessage('Game name is required').isLength({ min: 3, max: 100 }),
  body('description').optional().isLength({ max: 500 }),
  body('game_type').optional().isLength({ max: 50 }),
  body('max_players').optional().isNumeric(),
];

const idParamValidation = [param('id').notEmpty().isNumeric()];
const zoneIdParamValidation = [param('zoneId').notEmpty().isNumeric()];

const { checkZoneVerified } = require('../gamezone/gamezone.middleware');

// ====================== PUBLIC READ ROUTES ======================
router.use(authenticateGameZone);

router.get('/', GameController.getAllGames);
router.get('/zone/:zoneId', validate(zoneIdParamValidation), GameController.getGamesByZone);
router.get('/:id', validate(idParamValidation), GameController.getGameById);
router.get('/:id/details', validate(idParamValidation), GameController.getGameDetails);

// ====================== GAME ZONE SELF-MANAGEMENT ======================
router.use(checkZoneVerified);

router.post('/',
  authorizeGameZone('owner', 'manager'),
  validate(createGameValidation),
  GameController.createGame
);

router.put('/:id', 
  authorizeGameZone('owner', 'manager'),
  validate(idParamValidation), 
  GameController.updateGame
);

router.delete('/:id', 
  authorizeGameZone('owner', 'manager'),
  validate(idParamValidation), 
  GameController.deleteGame
);

module.exports = router;
