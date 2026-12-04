const express = require('express');
const router = express.Router();
const GameZoneController = require('./gamezone.controller');
const { validate } = require('../../middleware/validation');
const {
  authenticateAdmin,
  authorizeAdmin,
  authenticateGameZone,
  authorizeGameZone
} = require('../auth/auth.middleware');
const { body } = require('express-validator');
const {
  createZoneValidation,
  loginZoneValidation,
  updateZoneValidation,
  updateZoneProfileValidation,
  idParamValidation,
  createStaffAccountValidation,
  updateRoleAccountValidation,
  setStaffAccountActiveValidation
} = require('./gamezone.validation');
const {
  checkZoneExists,
  checkZoneVerified
} = require('./gamezone.middleware');

const bulkDeleteValidation = [body('ids').isArray({ min: 1 }), body('ids.*').isNumeric()];

// ==========================================
// PUBLIC ROUTES (No Authentication Required)
// ==========================================
router.get('/verified', GameZoneController.getVerifiedZones);

// Public Registration
router.post('/', validate(createZoneValidation), GameZoneController.createZone);

// Public Login
router.post("/login", validate(loginZoneValidation), GameZoneController.login);

// ==========================================
// PROTECTED GAME ZONE ROUTES (Self-Management)
// ==========================================
router.put('/profile', 
  authenticateGameZone,
  authorizeGameZone('owner', 'manager'),
  validate(updateZoneProfileValidation), 
  GameZoneController.updateMyProfile
);

router.get('/profile',
  authenticateGameZone,
  GameZoneController.getMyProfile
);

router.get('/roles',
  authenticateGameZone,
  authorizeGameZone('owner', 'manager'),
  GameZoneController.getRoleAccounts
);

router.post('/roles',
  authenticateGameZone,
  authorizeGameZone('owner', 'manager'),
  validate(createStaffAccountValidation),
  GameZoneController.createStaffAccount
);

router.patch('/roles/:accountId/active',
  authenticateGameZone,
  authorizeGameZone('owner', 'manager'),
  validate(setStaffAccountActiveValidation),
  GameZoneController.setStaffAccountActive
);

router.patch('/roles/:accountId',
  authenticateGameZone,
  authorizeGameZone('owner', 'manager'),
  validate(updateRoleAccountValidation),
  GameZoneController.updateRoleAccount
);

router.get('/:id', validate(idParamValidation), checkZoneExists, GameZoneController.getZoneById);

// ==========================================
// PROTECTED ADMIN ROUTES (Token Required)
// ==========================================
router.use(authenticateAdmin);

router.get('/', GameZoneController.getAllZones);
router.get('/unverified', GameZoneController.getUnverifiedZones);
router.post('/bulk-delete',
  authorizeAdmin('Super Admin', 'Admin'),
  validate(bulkDeleteValidation),
  GameZoneController.deleteZones
);

router.put('/:id',
  authorizeAdmin('Super Admin', 'Admin'),
  validate([...idParamValidation, ...updateZoneValidation]),
  checkZoneExists,
  GameZoneController.updateZone
);

router.delete('/:id',
  authorizeAdmin('Super Admin', 'Admin'),
  validate(idParamValidation),
  checkZoneExists,
  GameZoneController.deleteZone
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
