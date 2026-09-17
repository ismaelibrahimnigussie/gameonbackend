const express = require('express');
const router = express.Router();
const GameZoneController = require('./gamezone.controller');
const { validate } = require('../../middleware/validation');
const { authenticateAdmin, authorizeAdmin, authenticateGameZone } = require('../auth/auth.middleware');
const {
  createZoneValidation,
  loginZoneValidation,
  updateZoneValidation,
  updateZoneProfileValidation,
  idParamValidation
} = require('./gamezone.validation');
const {
  checkZoneExists,
  checkZoneVerified
} = require('./gamezone.middleware');

// ==========================================
// PUBLIC ROUTES (No Authentication Required)
// ==========================================
router.get('/verified', GameZoneController.getVerifiedZones);
router.get('/:id', validate(idParamValidation), checkZoneExists, GameZoneController.getZoneById);

// Public Registration
router.post('/', validate(createZoneValidation), GameZoneController.createZone);

// Public Login
router.post("/login", validate(loginZoneValidation), GameZoneController.login);

// ==========================================
// PROTECTED GAME ZONE ROUTES (Self-Management)
// ==========================================
router.put('/profile', 
  authenticateGameZone, 
  validate(updateZoneProfileValidation), 
  (req, res) => {
    req.params.id = req.gameZone.zoneId;
    GameZoneController.updateZone(req, res);
  }
);

router.get('/profile',
  authenticateGameZone,
  GameZoneController.getMyProfile
);

// ==========================================
// PROTECTED ADMIN ROUTES (Token Required)
// ==========================================
router.use(authenticateAdmin);

router.get('/', GameZoneController.getAllZones);
router.get('/unverified', GameZoneController.getUnverifiedZones);

router.put('/:id',
  authorizeAdmin('Super Admin', 'Admin'),
  validate([...idParamValidation, ...updateZoneValidation]),
  checkZoneExists,
  GameZoneController.updateZone
);

router.patch('/:id/verify',
  authorizeAdmin('Super Admin', 'Admin'),
  validate(idParamValidation),
  checkZoneExists,
  GameZoneController.verifyZone
);

router.patch('/:id/unverify',
  authorizeAdmin('Super Admin', 'Admin'),
  validate(idParamValidation),
  checkZoneExists,
  GameZoneController.unverifyZone
);

router.get('/:id/stats',
  validate(idParamValidation),
  checkZoneExists,
  GameZoneController.getZoneStats
);

module.exports = router;
