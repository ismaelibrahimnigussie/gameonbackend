const GameZoneService = require('./gamezone.service');
const { successResponse, errorResponse } = require('../../utils/response');
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 };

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
      res.cookie('gamezone_token', result.token, cookieOptions);
      const { token, ...safeResult } = result;
      return successResponse(res, safeResult, 'Login successful');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  static async getMyProfile(req, res) {
    try {
      const zone = await GameZoneService.getMyProfile(req.gameZone.zoneId, req.gameZone.accountId);
      return successResponse(res, zone, 'Profile fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async updateMyProfile(req, res) {
    try {
      const profile = await GameZoneService.updateMyProfile(
        req.gameZone.zoneId,
        req.gameZone.accountId,
        req.body
      );
      return successResponse(res, profile, 'Profile updated successfully');
    } catch (error) {
      const duplicate = error.code === 'ER_DUP_ENTRY' || error.message.includes('already exists');
      return errorResponse(res, error.message, duplicate ? 409 : 400);
    }
  }

  static async getRoleAccounts(req, res) {
    try {
      const accounts = await GameZoneService.getRoleAccounts(req.gameZone.zoneId, req.gameZone.role);
      return successResponse(res, accounts, 'Role accounts fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async createStaffAccount(req, res) {
    try {
      const account = await GameZoneService.createStaffAccount(req.gameZone.zoneId, req.body, req.gameZone.role);
      return successResponse(res, account, 'Role account created successfully', 201);
    } catch (error) {
      const isDuplicate = error.code === 'ER_DUP_ENTRY' || error.message.includes('already exists');
      return errorResponse(
        res,
        isDuplicate ? 'An account with this phone number already exists' : 'Unable to create staff account',
        isDuplicate ? 409 : 500
      );
    }
  }

  static async updateRoleAccount(req, res) {
    try {
      const account = await GameZoneService.updateRoleAccount(
        req.gameZone.zoneId,
        req.params.accountId,
        req.body,
        req.gameZone.role
      );
      return successResponse(res, account, 'Role account updated successfully');
    } catch (error) {
      const notFound = error.message.includes('not found');
      const forbidden = error.message.includes('permissions') || error.message.includes('cannot assign');
      const duplicate = error.code === 'ER_DUP_ENTRY' || error.message.includes('already exists');
      return errorResponse(
        res,
        duplicate ? 'An account with this phone number already exists' : error.message,
        notFound ? 404 : forbidden ? 403 : duplicate ? 409 : 400
      );
    }
  }

  static async setStaffAccountActive(req, res) {
    try {
      const account = await GameZoneService.setStaffAccountActive(
        req.gameZone.zoneId,
        req.params.accountId,
        req.body.is_active,
        req.gameZone.role
      );
      return successResponse(res, account, 'Staff account status updated successfully');
    } catch (error) {
      const notFound = error.message.includes('not found');
      return errorResponse(
        res,
        notFound ? error.message : 'Unable to update staff account status',
        notFound ? 404 : 500
      );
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

  static async deleteZone(req, res) {
    try {
      const result = await GameZoneService.deleteZone(req.params.id);
      return successResponse(res, result, 'Game zone deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deleteZones(req, res) {
    try {
      const result = await GameZoneService.deleteZones(req.body.ids);
      return successResponse(res, result, 'Game zones deleted successfully');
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
