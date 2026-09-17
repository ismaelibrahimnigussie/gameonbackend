const SystemCostService = require('./system-cost.service');
const { successResponse, errorResponse } = require('../../utils/response');

class SystemCostController {
  static async getAll(req, res) {
    try { return successResponse(res, await SystemCostService.getAll(), 'System costs fetched successfully'); }
    catch (error) { return errorResponse(res, error.message, 500); }
  }

  static async getById(req, res) {
    try { return successResponse(res, await SystemCostService.getById(req.params.id), 'System cost fetched successfully'); }
    catch (error) { return errorResponse(res, error.message, 404); }
  }

  static async create(req, res) {
    try { return successResponse(res, await SystemCostService.create(req.body, req.admin.adminId), 'System cost created successfully', 201); }
    catch (error) { return errorResponse(res, error.message, 400); }
  }

  static async update(req, res) {
    try { return successResponse(res, await SystemCostService.update(req.params.id, req.body, req.admin.adminId), 'System cost updated successfully'); }
    catch (error) { return errorResponse(res, error.message, 400); }
  }

  static async delete(req, res) {
    try { return successResponse(res, await SystemCostService.delete(req.params.id), 'System cost deleted successfully'); }
    catch (error) { return errorResponse(res, error.message, 400); }
  }
}

module.exports = SystemCostController;
