const express = require('express');
const router = express.Router();
const GameDetailController = require('./game-detail.controller');
const { validate } = require('../../middleware/validation');
const { authenticateGameZone, authorizeGameZone } = require('../auth/auth.middleware');
const { checkZoneVerified } = require('../gamezone/gamezone.middleware');
const { body, param } = require('express-validator');

const createDetailValidation = [
  body('game_id').notEmpty().withMessage('Game ID is required').isNumeric(),
  body('station_id').notEmpty().withMessage('Station ID is required').isNumeric(),
  body('game_rule').optional().isLength({ max: 2000 }),
  body('duration_minutes').optional().isNumeric(),
  body('extra_time_minutes').optional().isNumeric(),
  body('main_price').optional().isNumeric(),
  body('extra_price').optional().isNumeric()
];

const updateDetailValidation = [
  body('game_id').optional().isNumeric(),
  body('station_id').optional().isNumeric(),
  body('game_rule').optional().isLength({ max: 2000 }),
  body('duration_minutes').optional().isNumeric(),
  body('extra_time_minutes').optional().isNumeric(),
  body('main_price').optional().isNumeric(),
  body('extra_price').optional().isNumeric()
];

const idParamValidation = [param('id').notEmpty().withMessage('Detail ID is required').isNumeric()];
const gameIdParamValidation = [param('gameId').notEmpty().withMessage('Game ID is required').isNumeric()];

router.use(authenticateGameZone);

router.get('/', GameDetailController.getAllDetails);
router.get('/game/:gameId', validate(gameIdParamValidation), GameDetailController.getDetailsByGame);
router.get('/:id', validate(idParamValidation), GameDetailController.getDetailById);

router.use(checkZoneVerified);

router.post('/', authorizeGameZone('owner', 'manager', 'staff'), validate(createDetailValidation), GameDetailController.createDetail);
router.put('/:id', authorizeGameZone('owner', 'manager', 'staff'), validate([...idParamValidation, ...updateDetailValidation]), GameDetailController.updateDetail);
router.delete('/:id', authorizeGameZone('owner', 'manager', 'staff'), validate(idParamValidation), GameDetailController.deleteDetail);

module.exports = router;
