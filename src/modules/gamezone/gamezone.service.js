const GameZoneModel = require('./gamezone.model');
const { hashPassword, comparePassword, generateToken } = require('../../config/auth');

class GameZoneService {
  static async getAllZones() {
    return await GameZoneModel.findAll();
  }

  static async getVerifiedZones() {
    return await GameZoneModel.findVerified();
  }

  static async getUnverifiedZones() {
    return await GameZoneModel.findUnverified();
  }

  static async getZoneById(id) {
    const zone = await GameZoneModel.findById(id);
    if (!zone) {
      throw new Error('Game zone not found');
    }
    
    return {
      ...zone,
      is_verified: zone.is_verified === 1 || zone.is_verified === true,
      verified_by: zone.verified_by || null
    };
  }

  static async createZone(zoneData) {
    const existingZone = await GameZoneModel.findByPhoneWithPassword(zoneData.owner_phone);
    if (existingZone) {
      throw new Error('A game zone with this phone number already exists');
    }

    const hashedPassword = await hashPassword(zoneData.password);
    const zoneId = await GameZoneModel.create({
      ...zoneData,
      password: hashedPassword
    });

    // ✅ Generate token - NOT stored in database
    const token = generateToken({ 
      zoneId, 
      phone: zoneData.owner_phone, 
      role: 'game_zone' 
    });

    const zone = await GameZoneModel.findById(zoneId);

    return {
      success: true,
      token, // ✅ Returned to client, NOT stored in DB
      data: {
        zone_id: zone.zone_id,
        zone_name: zone.zone_name,
        address: zone.address,
        owner_name: zone.owner_name,
        owner_phone: zone.owner_phone,
        is_verified: false,
        verified_by: null,
        role: 'game_zone'
      }
    };
  }

  static async login({ owner_phone, password }) {
    const zone = await GameZoneModel.findByPhoneWithPassword(owner_phone);

    if (!zone) {
      throw new Error("Invalid phone number or password");
    }

    const isValidPassword = await comparePassword(password, zone.password);
    if (!isValidPassword) {
      throw new Error("Invalid phone number or password");
    }

    // ✅ Generate token - NOT stored in database
    const token = generateToken({ 
      zoneId: zone.zone_id, 
      phone: zone.owner_phone, 
      role: 'game_zone' 
    });

    const { password: _, ...zoneDataWithoutPassword } = zone;

    return {
      success: true,
      token, // ✅ Returned to client, NOT stored in DB
      data: {
        zone_id: zone.zone_id,
        zone_name: zone.zone_name,
        address: zone.address,
        owner_name: zone.owner_name,
        owner_phone: zone.owner_phone,
        is_verified: zone.is_verified === 1 || zone.is_verified === true,
        verified_by: zone.verified_by || null,
        role: 'game_zone'
      }
    };
  }

  static async updateZone(id, zoneData) {
    const zone = await GameZoneModel.findByIdWithPassword(id);
    if (!zone) {
      throw new Error('Game zone not found');
    }

    const nextOwnerPhone = zoneData.owner_phone ?? zone.owner_phone;
    if (nextOwnerPhone && String(nextOwnerPhone) !== String(zone.owner_phone)) {
      const existingZone = await GameZoneModel.findByPhoneWithPassword(nextOwnerPhone);
      if (existingZone && String(existingZone.zone_id) !== String(id)) {
        throw new Error('A game zone with this phone number already exists');
      }
    }

    let nextPassword = zone.password;
    const wantsPasswordChange =
      zoneData.current_password !== undefined ||
      zoneData.new_password !== undefined ||
      zoneData.confirm_password !== undefined;

    if (wantsPasswordChange) {
      if (!zoneData.current_password || !zoneData.new_password || !zoneData.confirm_password) {
        throw new Error('Current password, new password, and confirm password are required');
      }

      const isCurrentPasswordValid = await comparePassword(zoneData.current_password, zone.password);
      if (!isCurrentPasswordValid) {
        throw new Error('Current password is incorrect');
      }

      if (zoneData.new_password !== zoneData.confirm_password) {
        throw new Error('New password and confirmation password do not match');
      }

      nextPassword = await hashPassword(zoneData.new_password);
    }

    const nextZoneData = {
      zone_name: zoneData.zone_name ?? zone.zone_name,
      address: zoneData.address ?? zone.address,
      owner_name: zoneData.owner_name ?? zone.owner_name,
      owner_phone: nextOwnerPhone,
      password: nextPassword
    };

    await GameZoneModel.update(id, nextZoneData);

    const updatedZone = await GameZoneModel.findById(id);
    return {
      ...updatedZone,
      is_verified: updatedZone.is_verified === 1 || updatedZone.is_verified === true,
      verified_by: updatedZone.verified_by || null
    };
  }

  static async getMyProfile(zoneId) {
    return await GameZoneService.getZoneById(zoneId);
  }

  static async verifyZone(id, adminId) {
    const zone = await GameZoneModel.findById(id);
    if (!zone) {
      throw new Error('Game zone not found');
    }
    
    if (zone.is_verified === 1) {
      throw new Error('Zone is already verified');
    }
    
    await GameZoneModel.verifyZone(id, adminId);
    const updatedZone = await GameZoneModel.findById(id);
    
    return {
      success: true,
      data: {
        zone_id: updatedZone.zone_id,
        zone_name: updatedZone.zone_name,
        is_verified: true,
        verified_by: adminId
      }
    };
  }

  static async unverifyZone(id) {
    const zone = await GameZoneModel.findById(id);
    if (!zone) {
      throw new Error('Game zone not found');
    }
    
    if (zone.is_verified === 0) {
      throw new Error('Zone is already unverified');
    }
    
    await GameZoneModel.unverifyZone(id);
    const updatedZone = await GameZoneModel.findById(id);
    
    return {
      success: true,
      data: {
        zone_id: updatedZone.zone_id,
        zone_name: updatedZone.zone_name,
        is_verified: false,
        verified_by: null
      }
    };
  }

  static async getZoneStats(id) {
    const zone = await GameZoneModel.findById(id);
    if (!zone) {
      throw new Error('Game zone not found');
    }
    const stats = await GameZoneModel.getZoneStats(id);
    const balance = await GameZoneModel.getZoneCreditBalance(id);
    
    return { 
      ...stats, 
      credit_balance: balance,
      is_verified: zone.is_verified === 1 || zone.is_verified === true,
      verified_by: zone.verified_by || null
    };
  }
}

module.exports = GameZoneService;
