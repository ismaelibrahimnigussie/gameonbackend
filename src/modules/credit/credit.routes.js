const express = require('express');
const router = express.Router();

const CreditController = require('./credit.controller');
const { validate } = require('../../middleware/validation');
const { authenticateAdmin, authenticateGameZone } = require('../auth/auth.middleware');
const { checkZoneExists } = require('../gamezone/gamezone.middleware');

const { body, param } = require('express-validator');

// ====================== VALIDATIONS ======================
const zoneIdParamValidation = [param('zoneId').notEmpty().isNumeric()];
const idParamValidation = [param('id').notEmpty().isNumeric()];
const grantCreditValidation = [
  body('zoneId').notEmpty().withMessage('Zone ID is required').isNumeric(),
  body('creditId').optional({ nullable: true }).isNumeric(),
  body('amount').optional({ nullable: true }).isNumeric(),
  body('transaction_type').optional().isIn(['Purchase', 'Play', 'Refund', 'Bonus', 'Manual', 'Registration']),
  body('cost_id').optional({ nullable: true }).isNumeric(),
  body('cost_type').optional().isString().isLength({ max: 50 }),
  body('cost_special_case').optional({ nullable: true }).isString().isLength({ max: 50 })
];
const deductCreditValidation = [
  body('zoneId').notEmpty().withMessage('Zone ID is required').isNumeric(),
  body('amount').notEmpty().withMessage('Credit amount is required').isNumeric().custom((value) => Number(value) > 0).withMessage('Credit amount must be greater than zero')
];

// ====================== PUBLIC ROUTES ======================
router.get('/packages', CreditController.getAllPackages);
router.get('/packages/:id', validate(idParamValidation), CreditController.getPackageById);

// ====================== GAME ZONE ROUTES ======================
router.get('/zone/:zoneId',
  authenticateGameZone,
  checkZoneExists,                    // Optional: ensure zone exists
  validate(zoneIdParamValidation),
  CreditController.getZoneCredits
);

router.get('/zone/:zoneId/balance',
  authenticateGameZone,
  checkZoneExists,
  validate(zoneIdParamValidation),
  CreditController.getZoneCreditBalance
);

// ====================== ADMIN ONLY ROUTES ======================
router.use(authenticateAdmin);

router.get('/admin/zone/:zoneId',
  validate(zoneIdParamValidation),
  checkZoneExists,
  CreditController.getAdminZoneCredits
);

router.get('/admin/zone/:zoneId/balance',
  validate(zoneIdParamValidation),
  checkZoneExists,
  CreditController.getAdminZoneCreditBalance
);

router.post('/packages', validate(/* create validation */), CreditController.createPackage);
router.put('/packages/:id', validate([...idParamValidation, /* update validation */]), CreditController.updatePackage);
router.delete('/packages/:id', validate(idParamValidation), CreditController.deletePackage);

router.post('/zone/add', validate(grantCreditValidation), CreditController.grantZoneCredit);
router.post('/zone/grant', validate(grantCreditValidation), CreditController.grantZoneCredit);
router.post('/zone/deduct', validate(deductCreditValidation), CreditController.deductZoneCredit);

module.exports = router;
