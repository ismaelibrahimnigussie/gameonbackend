const express = require('express');
const router = express.Router();
const AdminController = require('./admin.controller');
const { validate } = require('../../middleware/validation');
const { authenticateAdmin, authorizeAdmin } = require('../auth/auth.middleware');
const {
  createAdminValidation,
  updateAdminValidation,
  updateAdminStatusValidation,
  idParamValidation,
  bulkDeleteValidation
} = require('./admin.validation');
const {
  checkAdminExists,
  checkDuplicatePhone
} = require('./admin.middleware');

const authorizeAdminUpdate = (req, res, next) => {
  const changesPrivilege = req.body && (Object.prototype.hasOwnProperty.call(req.body, 'role')
    || Object.prototype.hasOwnProperty.call(req.body, 'status'));
  if (changesPrivilege) return authorizeAdmin('Super Admin')(req, res, next);
  if (Number(req.admin?.adminId) !== Number(req.params.id)) {
    return res.status(403).json({ success: false, message: 'Insufficient permissions' });
  }
  return next();
};

// 🔒 All admin routes require a valid JWT (req.admin is populated here)
router.use(authenticateAdmin);

// Get all admins (Super Admin only)
router.get('/', authorizeAdmin('Super Admin'), AdminController.getAllAdmins);
router.post('/bulk-delete', authorizeAdmin('Super Admin'), validate(bulkDeleteValidation), AdminController.deleteAdmins);

// Get admin stats
router.get('/:id/stats', validate(idParamValidation), checkAdminExists, AdminController.getAdminStats);

// Get admin by ID
router.get('/:id', validate(idParamValidation), checkAdminExists, AdminController.getAdminById);

// Create admin (Super Admin only)
router.post(
  '/',
  authorizeAdmin('Super Admin'),
  validate(createAdminValidation),
  checkDuplicatePhone,
  AdminController.createAdmin
);

// Admins may update their own profile; privilege changes require Super Admin.
router.put(
  '/:id',
  validate([...idParamValidation, ...updateAdminValidation]),
  authorizeAdminUpdate,
  checkAdminExists,
  AdminController.updateAdmin
);

// Update admin status (Super Admin only)
router.patch(
  '/:id/status',
  authorizeAdmin('Super Admin'),
  validate([...idParamValidation, ...updateAdminStatusValidation]),
  checkAdminExists,
  AdminController.updateAdminStatus
);

// Delete admin (Super Admin only)
router.delete(
  '/:id',
  authorizeAdmin('Super Admin'),
  validate(idParamValidation),
  checkAdminExists,
  AdminController.deleteAdmin
);

module.exports = router;