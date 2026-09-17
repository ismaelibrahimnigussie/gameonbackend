const AdminModel = require('./admin.model');
const { errorResponse } = require('../../utils/response');

const checkAdminExists = async (req, res, next) => {
  try {
    const admin = await AdminModel.findById(req.params.id);
    if (!admin) {
      return errorResponse(res, 'Admin not found', 404);
    }
    req.adminData = admin;
    next();
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const checkDuplicatePhone = async (req, res, next) => {
  try {
    const admin = await AdminModel.findByPhone(req.body.phone);
    if (admin) {
      return errorResponse(res, 'Admin with this phone number already exists', 400);
    }
    next();
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

module.exports = {
  checkAdminExists,
  checkDuplicatePhone
};