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

  static async getMyProfile(zoneId, accountId) {
    const [zone, account] = await Promise.all([
      GameZoneModel.findById(zoneId),
      GameZoneModel.findRoleAuthState(zoneId, accountId)
    ]);
    if (!zone || !account || Number(account.is_active) !== 1) {
      throw new Error('Game zone account not found');
    }

    return {
      ...zone,
      name: account.name,
      phone: account.phone,
      account_id: Number(accountId),
      role: String(account.role || '').toLowerCase() === 'game_zone' ? 'owner' : account.role,
      owner_name: account.name,
      owner_phone: account.phone,
      is_verified: zone.is_verified === 1 || zone.is_verified === true,
      verified_by: zone.verified_by || null
    };
  }

  static async createZone(zoneData) {
    const phone = String(zoneData.phone || zoneData.owner_phone || '').trim();
    const role = 'owner';

    if (!phone) {
      throw new Error('Phone number is required');
    }

    const existingZone = await GameZoneModel.findByPhoneWithPassword(phone);
    if (existingZone) {
      throw new Error('A game zone with this phone number already exists');
    }

    const hashedPassword = await hashPassword(zoneData.password);
    const zoneId = await GameZoneModel.create({
      zone_name: zoneData.zone_name,
      address: zoneData.address,
      phone,
      password: hashedPassword,
      role
    });

    const accountName = String(zoneData.owner_name || 'Owner').trim().slice(0, 20);
    const account = await GameZoneModel.createRole({ zoneId, name: accountName, phone, password: hashedPassword, role });
    const zone = await GameZoneModel.findById(zoneId);
    const token = generateToken({
      zoneId,
      accountId: account.insertId,
      phone,
      role,
      zoneName: zone.zone_name
    });

    return {
      success: true,
      token,
      data: {
        zone_id: zone.zone_id,
        zone_name: zone.zone_name,
        address: zone.address,
        owner_phone: phone,
        phone,
        name: accountName,
        account_id: account.insertId,
        is_verified: false,
        verified_by: null,
        role
      }
    };
  }

  static async login({ phone, owner_phone, password }) {
    const loginPhone = String(phone || owner_phone || '').trim();
    if (!loginPhone) {
      throw new Error('Phone number is required');
    }

    const zone = await GameZoneModel.findByPhoneWithPassword(loginPhone);
    if (!zone) {
      throw new Error('Invalid phone number or password');
    }

    const isValidPassword = await comparePassword(password, zone.password);
    if (!isValidPassword) {
      throw new Error('Invalid phone number or password');
    }

    const role = String(zone.role || 'staff').trim() || 'staff';
    const token = generateToken({
      zoneId: zone.zone_id,
      accountId: zone.account_id,
      phone: zone.phone,
      role,
      zoneName: zone.zone_name
    });

    return {
      success: true,
      token,
      data: {
        zone_id: zone.zone_id,
        zone_name: zone.zone_name,
        address: zone.address,
        owner_phone: zone.phone,
        phone: zone.phone,
        name: zone.Name || zone.name || null,
        account_id: zone.account_id,
        is_verified: zone.is_verified === 1 || zone.is_verified === true,
        verified_by: zone.verified_by || null,
        role
      }
    };
  }

  static async getRoleAccounts(zoneId, requesterRole) {
    const role = String(requesterRole || '').toLowerCase();
    if (!['owner', 'game_zone', 'manager'].includes(role)) {
      throw new Error('Insufficient permissions to manage accounts');
    }
    return GameZoneModel.findRoleAccounts(zoneId, true, false);
  }

  static async createStaffAccount(zoneId, { name, phone, password, role = 'staff' }, requesterRole = 'manager') {
    const creatorRole = String(requesterRole).toLowerCase();
    const accountRole = String(role).toLowerCase();
    if (!['owner', 'game_zone', 'manager'].includes(creatorRole)) {
      throw new Error('Insufficient permissions to manage accounts');
    }
    const allowedManagedRoles = creatorRole === 'owner' || creatorRole === 'game_zone' || creatorRole === 'manager'
      ? ['staff', 'manager', 'gamer']
      : ['staff'];
    if (!allowedManagedRoles.includes(accountRole)) {
      throw new Error('You cannot assign this role');
    }

    const normalizedName = String(name || '').trim();
    const normalizedPhone = String(phone || '').trim();
    if (!normalizedName || normalizedName.length > 20) {
      throw new Error('Name must be between 1 and 20 characters');
    }
    const existingAccount = await GameZoneModel.findRoleByPhone(normalizedPhone);
    if (existingAccount) {
      throw new Error('An account with this phone number already exists');
    }

    const hashedPassword = await hashPassword(password);
    const result = await GameZoneModel.createRole({
      zoneId,
      name: normalizedName,
      phone: normalizedPhone,
      password: hashedPassword,
      role: accountRole
    });

    return {
      account_id: result.insertId,
      zone_id: zoneId,
      name: normalizedName,
      role: accountRole,
      phone: normalizedPhone,
      is_active: 1
    };
  }

  static async updateRoleAccount(zoneId, accountId, accountData, requesterRole) {
    const actorRole = String(requesterRole || '').toLowerCase();
    const account = await GameZoneModel.findRoleAccount(zoneId, accountId);
    if (!account || !['manager', 'staff', 'gamer'].includes(String(account.role).toLowerCase())) {
      throw new Error('Role account not found in this game zone');
    }
    if (!['owner', 'game_zone', 'manager'].includes(actorRole)) {
      throw new Error('Insufficient permissions to manage this account');
    }

    const nextRole = String(accountData.role || account.role).toLowerCase();
    const allowedManagedRoles = ['staff', 'manager', 'gamer'];
    if (!allowedManagedRoles.includes(nextRole)) {
      throw new Error('You cannot assign this role');
    }
    const name = String(accountData.name || '').trim();
    const phone = String(accountData.phone || '').trim();
    if (!name || name.length > 20) throw new Error('Name must be between 1 and 20 characters');
    if (!/^[0-9]{10,15}$/.test(phone)) throw new Error('Phone number must contain 10 to 15 digits');

    if (phone !== account.phone) {
      const existingAccount = await GameZoneModel.findRoleByPhone(phone);
      if (existingAccount && String(existingAccount.account_id) !== String(accountId)) {
        throw new Error('An account with this phone number already exists');
      }
    }

    const hashedPassword = accountData.password ? await hashPassword(accountData.password) : null;
    await GameZoneModel.updateRoleAccount(zoneId, accountId, {
      name,
      phone,
      role: nextRole,
      password: hashedPassword
    });
    return { account_id: Number(accountId), name, phone, role: nextRole };
  }

  static async setStaffAccountActive(zoneId, accountId, isActive, requesterRole = 'manager') {
    const canManageManagers = ['owner', 'game_zone', 'manager'].includes(String(requesterRole).toLowerCase());
    const account = await GameZoneModel.findRoleAccount(zoneId, accountId);
    const targetRole = String(account?.role || '').toLowerCase();
    const manageableRoles = canManageManagers ? ['staff', 'manager', 'gamer'] : ['staff'];
    if (!account || !manageableRoles.includes(targetRole)) {
      throw new Error('Staff account not found in this game zone');
    }
    await GameZoneModel.setRoleAccountActive(zoneId, accountId, isActive, canManageManagers);
    return { account_id: Number(accountId), is_active: isActive };
  }

  static async updateMyProfile(zoneId, accountId, profileData) {
    const [zone, account] = await Promise.all([
      GameZoneModel.findById(zoneId),
      GameZoneModel.findRoleAuthStateWithPassword(zoneId, accountId)
    ]);
    if (!zone || !account || Number(account.is_active) !== 1) {
      throw new Error('Game zone account not found');
    }

    const name = String(profileData.owner_name ?? profileData.name ?? account.name ?? '').trim();
    const phone = String(profileData.owner_phone ?? profileData.phone ?? account.phone ?? '').trim();
    if (!name || name.length > 20) {
      throw new Error('Name must be between 1 and 20 characters');
    }
    if (!/^[0-9]{10,15}$/.test(phone)) {
      throw new Error('Phone number must contain 10 to 15 digits');
    }
    if (phone !== account.phone) {
      const existingAccount = await GameZoneModel.findRoleByPhone(phone);
      if (existingAccount && String(existingAccount.account_id) !== String(accountId)) {
        throw new Error('An account with this phone number already exists');
      }
    }

    let password = account.password;
    const wantsPasswordChange = Boolean(
      profileData.current_password || profileData.new_password || profileData.confirm_password
    );
    if (wantsPasswordChange) {
      if (!profileData.current_password || !profileData.new_password || !profileData.confirm_password) {
        throw new Error('Current password, new password, and confirm password are required');
      }
      if (!await comparePassword(profileData.current_password, account.password)) {
        throw new Error('Current password is incorrect');
      }
      if (profileData.new_password !== profileData.confirm_password) {
        throw new Error('New password and confirmation password do not match');
      }
      password = await hashPassword(profileData.new_password);
    }

    const zoneName = String(profileData.zone_name ?? zone.zone_name).trim();
    if (!zoneName || zoneName.length > 150) {
      throw new Error('Zone name must be between 1 and 150 characters');
    }
    await GameZoneModel.updateMyProfile(zoneId, accountId, {
      zoneName,
      address: profileData.address ?? zone.address,
      name,
      phone,
      password
    });
    return {
      ...zone,
      zone_name: zoneName,
      address: profileData.address ?? zone.address,
      name,
      phone,
      account_id: Number(accountId),
      role: String(account.role || '').toLowerCase() === 'game_zone' ? 'owner' : account.role,
      owner_name: name,
      owner_phone: phone,
      is_verified: zone.is_verified === 1 || zone.is_verified === true,
      verified_by: zone.verified_by || null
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

  static async deleteZone(id) {
    const zone = await GameZoneModel.findById(id);
    if (!zone) {
      throw new Error('Game zone not found');
    }
    if (await GameZoneModel.hasRelatedRecords(id)) {
      throw new Error('Cannot delete a game zone while it has games, credits, transactions, or zone-specific costs');
    }

    await GameZoneModel.delete(id);
    return { message: 'Game zone deleted successfully' };
  }

  static async deleteZones(ids = []) {
    const requestedIds = Array.isArray(ids) ? ids.map(Number) : [];
    if (requestedIds.length === 0 || requestedIds.some((id) => !Number.isInteger(id) || id <= 0)) {
      throw new Error('At least one valid game zone ID is required');
    }

    const zoneIds = [...new Set(requestedIds)];
    const zones = await Promise.all(zoneIds.map((id) => GameZoneModel.findById(id)));
    if (zones.some((zone) => !zone)) {
      throw new Error('One or more game zones were not found');
    }

    const blockedIds = [];
    for (const id of zoneIds) {
      if (await GameZoneModel.hasRelatedRecords(id)) blockedIds.push(id);
    }
    if (blockedIds.length > 0) {
      throw new Error(`Cannot delete game zones with related records (IDs: ${blockedIds.join(', ')})`);
    }

    await GameZoneModel.deleteMany(zoneIds);
    return { deleted: zoneIds.length, zone_ids: zoneIds };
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
