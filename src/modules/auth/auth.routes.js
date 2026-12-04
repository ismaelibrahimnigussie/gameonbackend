const express = require('express');
const router = express.Router();
const AuthController = require('./auth.controller');
const { validate } = require('../../middleware/validation');
const { body } = require('express-validator');
const { 
  authenticateAdmin, 
  authorizeAdmin, 
  authenticateGameZone,
  authenticateAny,
  authenticateUser
} = require('./auth.middleware');
const {
  registerUserValidation,
  loginUserValidation,
  registerAdminValidation,
  loginAdminValidation,
  registerGameZoneValidation,
  loginGameZoneValidation
} = require('./auth.validation');

// ==========================================
// USER ROUTES (Public)
// ==========================================
router.post('/register', validate(registerUserValidation), AuthController.registerUser);
router.post('/login', validate(loginUserValidation), AuthController.loginUser);

// ==========================================
// ADMIN ROUTES (Public for registration, Protected for others)
// ==========================================
router.post('/admin/register', authenticateAdmin, authorizeAdmin('Super Admin'), validate(registerAdminValidation), AuthController.registerAdmin);
router.post('/admin/login', validate(loginAdminValidation), AuthController.loginAdmin);

// ==========================================
// GAME ZONE ROUTES (Public)
// ==========================================
router.post('/gamezone/register', validate(registerGameZoneValidation), AuthController.registerGameZone);
router.post('/gamezone/login', validate(loginGameZoneValidation), AuthController.loginGameZone);

router.get('/session/user', authenticateUser, AuthController.getUserSession);
router.get('/session/admin', authenticateAdmin, AuthController.getAdminSession);
router.get('/session/gamezone', authenticateGameZone, AuthController.getGameZoneSession);
router.post(
  '/logout',
  validate([body('role').isIn(['user', 'admin', 'gamezone']).withMessage('A valid account role is required')]),
  AuthController.logout
);

// ==========================================
// GAME ZONE VERIFICATION (Admin only)
// ==========================================
router.patch('/gamezone/:id/verify',
  authenticateAdmin,
  authorizeAdmin('Super Admin', 'Admin'),
  AuthController.verifyGameZone
);

router.patch('/gamezone/:id/unverify',
  authenticateAdmin,
  authorizeAdmin('Super Admin', 'Admin'),
  AuthController.unverifyGameZone
);

router.get('/gamezone/:id/verification-status',
  authenticateAdmin,
  AuthController.getGameZoneVerificationStatus
);

// ==========================================
// TOKEN VALIDATION (All authenticated users)
// ==========================================
router.get('/validate', authenticateAny, (req, res) => {
  res.json({ valid: true, message: 'Token is valid' });
});

module.exports = router;