const AuthService = require('./auth.service');
const { successResponse, errorResponse } = require('../../utils/response');

class AuthController {
  // ==========================================
  // USER CONTROLLERS
  // ==========================================
  static async registerUser(req, res) {
    try {
      const result = await AuthService.registerUser(req.body);
      return successResponse(res, result, 'User registered successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async loginUser(req, res) {
    try {
      const { phone, password } = req.body;
      const result = await AuthService.loginUser(phone, password);
      return successResponse(res, result, 'Login successful');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  // ==========================================
  // ADMIN CONTROLLERS
  // ==========================================
  static async registerAdmin(req, res) {
    try {
      const result = await AuthService.registerAdmin(req.body);
      return successResponse(res, result, 'Admin registered successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async loginAdmin(req, res) {
    try {
      const { phone, password } = req.body;
      const result = await AuthService.loginAdmin(phone, password);
      return successResponse(res, result, 'Admin login successful');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  // ==========================================
  // GAME ZONE CONTROLLERS
  // ==========================================
  static async registerGameZone(req, res) {
    try {
      const result = await AuthService.registerGameZone(req.body);
      return successResponse(res, result, 'Game zone registered successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async loginGameZone(req, res) {
    try {
      const { owner_phone, password } = req.body;
      const result = await AuthService.loginGameZone(owner_phone, password);
      return successResponse(res, result, 'Game zone login successful');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  // ==========================================
  // GAME ZONE VERIFICATION (Admin only)
  // ==========================================
  static async verifyGameZone(req, res) {
    try {
      const adminId = req.admin.adminId;
      const result = await AuthService.verifyGameZone(req.params.id, adminId);
      return successResponse(res, result, 'Game zone verified successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async unverifyGameZone(req, res) {
    try {
      const result = await AuthService.unverifyGameZone(req.params.id);
      return successResponse(res, result, 'Game zone unverified successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getGameZoneVerificationStatus(req, res) {
    try {
      const result = await AuthService.getGameZoneVerificationStatus(req.params.id);
      return successResponse(res, result, 'Verification status fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }
}

module.exports = AuthController;