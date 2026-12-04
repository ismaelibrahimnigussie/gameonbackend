const AuthService = require('./auth.service');
const UserService = require('../user/user.service');
const AdminService = require('../admin/admin.service');
const GameZoneService = require('../gamezone/gamezone.service');
const { successResponse, errorResponse } = require('../../utils/response');
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 7 * 24 * 60 * 60 * 1000 };
const clearedCookieOptions = {
  httpOnly: cookieOptions.httpOnly,
  secure: cookieOptions.secure,
  sameSite: cookieOptions.sameSite,
  path: cookieOptions.path,
};
const sendLogin = (res, result, role, message) => {
  res.cookie(`${role}_token`, result.token, cookieOptions);
  const { token, ...safeResult } = result;
  return successResponse(res, safeResult, message);
};

class AuthController {
  static async getUserSession(req, res) {
    try {
      const profile = await UserService.getCurrentUser(req.user.userId);
      return successResponse(res, profile, 'Session restored');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  static async getAdminSession(req, res) {
    try {
      const profile = await AdminService.getAdminById(req.admin.adminId);
      return successResponse(res, profile, 'Session restored');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  static async getGameZoneSession(req, res) {
    try {
      const profile = await GameZoneService.getMyProfile(req.gameZone.zoneId, req.gameZone.accountId);
      return successResponse(res, profile, 'Session restored');
    } catch (error) {
      return errorResponse(res, error.message, 401);
    }
  }

  static logout(req, res) {
    const cookieNames = {
      user: 'user_token',
      admin: 'admin_token',
      gamezone: 'gamezone_token',
    };
    const cookieName = cookieNames[req.body.role];
    if (req.cookies?.[cookieName]) {
      res.clearCookie(cookieName, clearedCookieOptions);
    } else {
      res.cookie(cookieName, '', {
        ...clearedCookieOptions,
        expires: new Date(0),
        maxAge: 0,
      });
    }
    return successResponse(res, null, 'Signed out successfully');
  }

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
      return sendLogin(res, result, 'user', 'Login successful');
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
      return sendLogin(res, result, 'admin', 'Admin login successful');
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
      const phone = req.body.phone || req.body.owner_phone;
      const result = await AuthService.loginGameZone(phone, req.body.password);
      return sendLogin(res, result, 'gamezone', 'Game zone login successful');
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
