const { hashPassword, comparePassword, generateToken } = require('../../config/auth');
const AuthModel = require('./auth.model');
const { errorResponse } = require('../../utils/response');
const CreditService = require('../credit/credit.service');

const normalizeAdminRole = (role) => String(role || 'Admin').trim() || 'Admin';

function looksLikeBcryptHash(value) {
  return typeof value === 'string' && /^\$2[aby]?\$\d{2}\$/.test(value);
}

class AuthService {
  // ==========================================
  // USER AUTHENTICATION
  // ==========================================
  static async registerUser(userData) {
    try {
      const existingUser = await AuthModel.findUserByPhone(userData.phone);
      if (existingUser) {
        throw new Error('User with this phone number already exists');
      }

      const hashedPassword = await hashPassword(userData.password);
      const userId = await AuthModel.createUser({
        ...userData,
        password: hashedPassword
      });

      const token = generateToken({ userId, phone: userData.phone, role: 'user' });
      const user = await AuthModel.findUserById(userId);

      return {
        success: true,
        token,
        data: {
          userId: user.user_id,
          username: user.username,
          phone: user.phone,
          role: 'user'
        }
      };
    } catch (error) {
      throw error;
    }
  }

  static async loginUser(phone, password) {
    try {
      const user = await AuthModel.findUserByPhone(phone);
      if (!user) {
        throw new Error('User not found');
      }

      const isValidPassword = await comparePassword(password, user.password);
      if (!isValidPassword) {
        throw new Error('Invalid password');
      }

      const token = generateToken({ 
        userId: user.user_id, 
        phone: user.phone, 
        role: 'user' 
      });
      return {
        success: true,
        token,
        data: {
          userId: user.user_id,
          username: user.username,
          phone: user.phone,
          role: 'user'
        }
      };
    } catch (error) {
      throw error;
    }
  }

  // ==========================================
  // ADMIN AUTHENTICATION
  // ==========================================
  static async registerAdmin(adminData) {
    try {
      const existingAdmin = await AuthModel.findAdminByPhone(adminData.phone);
      if (existingAdmin) {
        throw new Error('Admin with this phone number already exists');
      }

      const hashedPassword = await hashPassword(adminData.password);
      const adminId = await AuthModel.createAdmin({
        ...adminData,
        password: hashedPassword
      });

      const adminRole = normalizeAdminRole(adminData.role || 'Admin');
      const token = generateToken({ 
        adminId, 
        phone: adminData.phone, 
        role: adminRole 
      });
      await AuthModel.updateAdminToken(adminId, token);

      const admin = await AuthModel.findAdminById(adminId);

      return {
        success: true,
        token,
        data: {
          adminId: admin.admin_id,
          admin_name: admin.admin_name,
          phone: admin.phone,
          role: admin.role,
          permissions: admin.permissions
        }
      };
    } catch (error) {
      throw error;
    }
  }

  static async loginAdmin(phone, password) {
    try {
      const admin = await AuthModel.findAdminByPhone(phone);
      if (!admin) {
        throw new Error('Admin not found');
      }

      if (!looksLikeBcryptHash(admin.password)) {
        throw new Error('Invalid password');
      }
      const isValidPassword = await comparePassword(password, admin.password);
      if (!isValidPassword) {
        throw new Error('Invalid password');
      }

      const adminRole = normalizeAdminRole(admin.role || 'Admin');
      const token = generateToken({ 
        adminId: admin.admin_id, 
        phone: admin.phone, 
        role: adminRole,
        permissions: admin.permissions 
      });
      await AuthModel.updateAdminToken(admin.admin_id, token);

      return {
        success: true,
        token,
        data: {
          adminId: admin.admin_id,
          admin_name: admin.admin_name,
          phone: admin.phone,
          role: admin.role,
          permissions: admin.permissions
        }
      };
    } catch (error) {
      throw error;
    }
  }

  // ==========================================
  // GAME ZONE AUTHENTICATION
  // ==========================================
  static async registerGameZone(zoneData) {
    try {
      const phone = String(zoneData.phone || zoneData.owner_phone || '').trim();
      const role = 'owner';

      if (!phone) {
        throw new Error('Phone number is required');
      }

      const existingZone = await AuthModel.findGameZoneByPhone(phone);
      if (existingZone) {
        throw new Error('Game zone account with this phone number already exists');
      }

      const hashedPassword = await hashPassword(zoneData.password);
      const zoneId = await AuthModel.createGameZone({
        zone_name: zoneData.zone_name,
        address: zoneData.address,
        owner_name: zoneData.owner_name || null,
        owner_phone: phone,
        phone,
        role,
        password: hashedPassword
      });

      const zone = await AuthModel.findGameZoneById(zoneId);
      const account = await AuthModel.findGameZoneRoleByPhone(phone);

      const token = generateToken({
        zoneId,
        accountId: account?.account_id || zoneId,
        phone,
        role,
        zoneName: zone.zone_name
      });

      try {
        await CreditService.applyRegistrationBonus(zoneId, 1);
      } catch (bonusError) {
        // Registration should not fail if the bonus package is missing or cannot be applied.
      }

      return {
        success: true,
        token,
        data: {
          zone_id: zone.zone_id,
          zone_name: zone.zone_name,
          address: zone.address,
          owner_name: zone.owner_name || null,
          owner_phone: phone,
          name: account?.Name || zoneData.owner_name || zone.zone_name,
          account_id: account?.account_id || zoneId,
          is_verified: false,
          verified_by: null,
          role
        }
      };
    } catch (error) {
      throw error;
    }
  }

  static async loginGameZone(phone, password) {
    try {
      const loginPhone = String(phone || '').trim();
      if (!loginPhone) {
        throw new Error('Phone number is required');
      }

      const zoneAccount = await AuthModel.findGameZoneRoleByPhone(loginPhone);
      const legacyZone = !zoneAccount ? await AuthModel.findGameZoneByPhone(loginPhone) : null;
      const zone = zoneAccount ? await AuthModel.findGameZoneById(zoneAccount.zone_id) : legacyZone;

      if (!zone) {
        throw new Error('Game zone not found');
      }

      const storedPassword = zoneAccount ? zoneAccount.password : zone.password;
      const isValidPassword = await comparePassword(password, storedPassword);
      if (!isValidPassword) {
        throw new Error('Invalid password');
      }

      const accountRole = zoneAccount ? String(zoneAccount.role || 'staff').trim() || 'staff' : 'game_zone';
      const token = generateToken({
        zoneId: zone.zone_id,
        accountId: zoneAccount?.account_id || zone.zone_id,
        phone: zoneAccount ? zoneAccount.phone : (zone.owner_phone || loginPhone),
        role: accountRole,
        zoneName: zone.zone_name
      });

      await AuthModel.updateGameZoneToken(zone.zone_id, token);

      const updatedZone = await AuthModel.findGameZoneById(zone.zone_id);

      return {
        success: true,
        token,
        data: {
          zone_id: updatedZone.zone_id,
          zone_name: updatedZone.zone_name,
          address: updatedZone.address,
          owner_name: updatedZone.owner_name || null,
          owner_phone: zoneAccount ? zoneAccount.phone : (updatedZone.owner_phone || loginPhone),
          name: zoneAccount?.Name || updatedZone.owner_name || updatedZone.zone_name,
          account_id: zoneAccount?.account_id || updatedZone.zone_id,
          is_verified: updatedZone.is_verified === 1 || updatedZone.is_verified === true,
          verified_by: updatedZone.verified_by || null,
          role: accountRole
        }
      };
    } catch (error) {
      throw error;
    }
  }

  // ==========================================
  // GAME ZONE VERIFICATION (Admin only)
  // ==========================================
  static async verifyGameZone(zoneId, adminId) {
    try {
      const zone = await AuthModel.findGameZoneById(zoneId);
      if (!zone) {
        throw new Error('Game zone not found');
      }

      if (zone.is_verified === 1) {
        throw new Error('Game zone is already verified');
      }

      await AuthModel.verifyGameZone(zoneId, adminId);
      const updatedZone = await AuthModel.findGameZoneById(zoneId);

      return {
        success: true,
        data: {
          zone_id: updatedZone.zone_id,
          zone_name: updatedZone.zone_name,
          is_verified: true,
          verified_by: adminId
        }
      };
    } catch (error) {
      throw error;
    }
  }

  static async unverifyGameZone(zoneId) {
    try {
      const zone = await AuthModel.findGameZoneById(zoneId);
      if (!zone) {
        throw new Error('Game zone not found');
      }

      if (zone.is_verified === 0) {
        throw new Error('Game zone is already unverified');
      }

      await AuthModel.unverifyGameZone(zoneId);
      const updatedZone = await AuthModel.findGameZoneById(zoneId);

      return {
        success: true,
        data: {
          zone_id: updatedZone.zone_id,
          zone_name: updatedZone.zone_name,
          is_verified: false,
          verified_by: null
        }
      };
    } catch (error) {
      throw error;
    }
  }

  // ==========================================
  // VERIFICATION STATUS HELPERS
  // ==========================================
  static async getGameZoneVerificationStatus(zoneId) {
    try {
      const status = await AuthModel.getGameZoneVerificationStatus(zoneId);
      return {
        is_verified: status?.is_verified === 1 || status?.is_verified === true,
        verified_by: status?.verified_by || null
      };
    } catch (error) {
      throw error;
    }
  }

  static isUserVerified(zoneData) {
    if (!zoneData) return false;
    return zoneData.is_verified === true || 
           zoneData.is_verified === 1 || 
           (zoneData.verified_by !== null && zoneData.verified_by !== '' && zoneData.verified_by !== '0');
  }
}

module.exports = AuthService;
