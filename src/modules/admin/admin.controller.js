const AdminService = require('./admin.service');
const { successResponse, errorResponse } = require('../../utils/response');

class AdminController {
  static async getAllAdmins(req, res) {
    try {
      const admins = await AdminService.getAllAdmins();
      return successResponse(res, admins, 'Admins fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getAdminById(req, res) {
    try {
      const admin = await AdminService.getAdminById(req.params.id);
      return successResponse(res, admin, 'Admin fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async createAdmin(req, res) {
    try {
      const admin = await AdminService.createAdmin(req.body);
      return successResponse(res, admin, 'Admin created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async updateAdmin(req, res) {
    try {
      const admin = await AdminService.updateAdmin(req.params.id, req.body);
      return successResponse(res, admin, 'Admin updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async updateAdminStatus(req, res) {
    try {
      const { status } = req.body;
      const admin = await AdminService.updateAdminStatus(req.params.id, status);
      return successResponse(res, admin, 'Admin status updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deleteAdmin(req, res) {
    try {
      const result = await AdminService.deleteAdmin(req.params.id);
      return successResponse(res, result, 'Admin deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deleteAdmins(req, res) {
    try {
      const result = await AdminService.deleteAdmins(req.body.ids);
      return successResponse(res, result, 'Admins deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getAdminStats(req, res) {
    try {
      const stats = await AdminService.getAdminStats(req.params.id);
      return successResponse(res, stats, 'Admin stats fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }
}

module.exports = AdminController;