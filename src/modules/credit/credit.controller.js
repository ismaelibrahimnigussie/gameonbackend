const CreditService = require('./credit.service');
const { successResponse, errorResponse } = require('../../utils/response');

class CreditController {
  // Credit Package Controllers
  static async getAllPackages(req, res) {
    try {
      const packages = await CreditService.getAllPackages();
      return successResponse(res, packages, 'All credit packages fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getPackageById(req, res) {
    try {
      const creditPackage = await CreditService.getPackageById(req.params.id);
      return successResponse(res, creditPackage, 'Credit package fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async createPackage(req, res) {
    try {
      const creditPackage = await CreditService.createPackage(req.body);
      return successResponse(res, creditPackage, 'Credit package created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async updatePackage(req, res) {
    try {
      const creditPackage = await CreditService.updatePackage(req.params.id, req.body);
      return successResponse(res, creditPackage, 'Credit package updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deletePackage(req, res) {
    try {
      const result = await CreditService.deletePackage(req.params.id);
      return successResponse(res, result, 'Credit package deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  // Zone Credit Controllers
  // For getZoneCredits
static async getZoneCredits(req, res) {
  try {
    const credits = await CreditService.getZoneCredits(
      req.params.zoneId, 
      req.gameZone?.zoneId   // will be set by authenticateGameZone
    );
    return successResponse(res, credits, 'Zone credits fetched successfully');
  } catch (error) {
    return errorResponse(res, error.message, 403);
  }
}

// Same pattern for getZoneCreditBalance if needed

  static async getZoneCreditBalance(req, res) {
    try {
      const balance = await CreditService.getZoneCreditBalance(
        req.params.zoneId,
        req.gameZone?.zoneId
      );
      return successResponse(res, { balance }, 'Zone credit balance fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async getAdminZoneCredits(req, res) {
    try {
      const credits = await CreditService.getZoneCredits(req.params.zoneId);
      return successResponse(res, credits, 'Zone credits fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async getAdminZoneCreditBalance(req, res) {
    try {
      const balance = await CreditService.getZoneCreditBalance(req.params.zoneId);
      return successResponse(res, { balance }, 'Zone credit balance fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async addZoneCredit(req, res) {
    try {
      const { zoneId, creditId, amount } = req.body;
      const result = await CreditService.addZoneCredit(zoneId, creditId, amount);
      return successResponse(res, result, 'Credit added successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async grantZoneCredit(req, res) {
    try {
      const result = await CreditService.grantZoneCredit({
        zoneId: req.body.zoneId,
        creditId: req.body.creditId,
        amount: req.body.amount,
        transactionType: req.body.transaction_type,
        createdBy: req.admin?.adminId,
        costId: req.body.cost_id,
        costType: req.body.cost_type,
        costSpecialCase: req.body.cost_special_case
      });
      return successResponse(res, result, 'Credit granted successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deductZoneCredit(req, res) {
    try {
      const { zoneId, amount } = req.body;
      const result = await CreditService.deductZoneCredit(zoneId, amount, req.admin?.adminId);
      return successResponse(res, result, 'Credit deducted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }
}

module.exports = CreditController;
