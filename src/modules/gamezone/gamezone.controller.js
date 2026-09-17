const GameZoneService = require('./gamezone.service');
const { successResponse, errorResponse } = require('../../utils/response');

class GameZoneController {
  static async getAllZones(req, res) {
    try {
      const zones = await GameZoneService.getAllZones();
      return successResponse(res, zones, 'Game zones fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getVerifiedZones(req, res) {
    try {
      const zones = await GameZoneService.getVerifiedZones();
      return successResponse(res, zones, 'Verified game zones fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getUnverifiedZones(req, res) {
    try {
      const zones = await GameZoneService.getUnverifiedZones();
      return successResponse(res, zones, 'Unverified game zones fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getZoneById(req, res) {
    try {
      const zone = await GameZoneService.getZoneById(req.params.id);
      return successResponse(res, zone, 'Game zone fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async createZone(req, res) {
    try {
      const result = await GameZoneService.createZone(req.body);
      return successResponse(res, result, 'Game zone registered successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async login(req, res) {
    try {
      const result = await GameZoneService.login(req.body);
      return successResponse(res, result, 'Login successful');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  static async getMyProfile(req, res) {
    try {
      const zone = await GameZoneService.getZoneById(req.gameZone.zoneId);
      return successResponse(res, zone, 'Profile fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async updateZone(req, res) {
    try {
      const zone = await GameZoneService.updateZone(req.params.id, req.body);
      return successResponse(res, zone, 'Game zone updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async verifyZone(req, res) {
    try {
      const adminId = req.admin.adminId;
      const result = await GameZoneService.verifyZone(req.params.id, adminId);
      return successResponse(res, result, 'Game zone verified successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async unverifyZone(req, res) {
    try {
      const result = await GameZoneService.unverifyZone(req.params.id);
      return successResponse(res, result, 'Game zone unverified successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getZoneStats(req, res) {
    try {
      const stats = await GameZoneService.getZoneStats(req.params.id);
      return successResponse(res, stats, 'Zone stats fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }
}

module.exports = GameZoneController;
