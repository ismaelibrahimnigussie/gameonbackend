const { query } = require('../../config/database');

class AuthModel {
  // ==========================================
  // USER METHODS
  // ==========================================
  static async findUserByPhone(phone) {
    const [user] = await query('SELECT * FROM users WHERE phone = ?', [phone]);
    return user;
  }

  static async findUserById(id) {
    const [user] = await query('SELECT * FROM users WHERE user_id = ?', [id]);
    return user;
  }

  static async createUser(userData) {
    const { username, phone, password } = userData;
    const result = await query(
      'INSERT INTO users (username, phone, password) VALUES (?, ?, ?)',
      [username, phone, password]
    );
    return result.insertId;
  }

  // ==========================================
  // ADMIN METHODS
  // ==========================================
  static async findAdminByPhone(phone) {
    const queries = [
      { sql: 'SELECT * FROM admins WHERE phone = ? AND status = ?', params: [phone, 'Active'] },
      { sql: 'SELECT * FROM admins WHERE phone = ?', params: [phone] },
    ];

    for (const { sql, params } of queries) {
      try {
        const [admin] = await query(sql, params);
        if (admin) return admin;
      } catch (error) {
        const message = String(error?.message || '');
        if (!message.includes("Unknown column 'status'") && !message.includes('status')) {
          throw error;
        }
      }
    }

    return null;
  }

  static async findAdminById(id) {
    const [admin] = await query('SELECT * FROM admins WHERE admin_id = ?', [id]);
    return admin;
  }

  static async createAdmin(adminData) {
    const { admin_name, phone, password, role, permissions, created_by } = adminData;
    const result = await query(
      'INSERT INTO admins (admin_name, phone, password, role, permissions, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [admin_name, phone, password, role, JSON.stringify(permissions), created_by]
    );
    return result.insertId;
  }

  static async updateAdminToken(adminId, token) {
    try {
      return await query('UPDATE admins SET token = ? WHERE admin_id = ?', [token, adminId]);
    } catch (error) {
      if (String(error?.message || '').includes("Unknown column 'token'")) {
        return null;
      }
      throw error;
    }
  }

  // ==========================================
  // GAME ZONE METHODS
  // ==========================================
  static async findGameZoneRoleByPhone(phone) {
    const [account] = await query('SELECT * FROM gamezone_roles WHERE phone = ? AND is_active = 1', [phone]);
    return account;
  }

  static async findGameZoneRoleById(accountId) {
    const [account] = await query('SELECT * FROM gamezone_roles WHERE account_id = ?', [accountId]);
    return account;
  }

  static async findGameZoneByPhone(phone) {
    const [roleAccount] = await query(
      `SELECT gr.*, gz.zone_id, gz.zone_name, gz.address, gz.is_verified, gz.verified_by
       FROM gamezone_roles gr
       JOIN game_zones gz ON gz.zone_id = gr.zone_id
       WHERE gr.phone = ? AND gr.is_active = 1`,
      [phone]
    );

    if (roleAccount) {
      return roleAccount;
    }

    return roleAccount;
  }

  static async findGameZoneById(id) {
    const [zone] = await query('SELECT * FROM game_zones WHERE zone_id = ?', [id]);
    return zone;
  }

  static async createGameZone(zoneData) {
    const { zone_name, address, owner_name, owner_phone, phone, role, password } = zoneData;
    const zonePhone = owner_phone || phone;
    const result = await query(
      `INSERT INTO game_zones (zone_name, address, verified_by, is_verified) VALUES (?, ?, ?, ?)`,
      [zone_name, address, null, 0]
    );

    const zoneId = result.insertId;

    if (zonePhone && password) {
      const normalizedRole = String(role || 'owner').trim() || 'owner';
      await query(
        'INSERT INTO gamezone_roles (zone_id, `Name`, role, phone, password, is_active) VALUES (?, ?, ?, ?, ?, ?)',
        [zoneId, String(owner_name || 'Owner').trim().slice(0, 20), normalizedRole, zonePhone, password, 1]
      );
    }

    return zoneId;
  }

  static async createGameZoneRole({ zoneId, name, role, phone, password }) {
    const normalizedRole = String(role || 'staff').trim() || 'staff';
    const result = await query(
      'INSERT INTO gamezone_roles (zone_id, `Name`, role, phone, password, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [zoneId, name, normalizedRole, phone, password, 1]
    );
    return result.insertId;
  }

  static async updateGameZoneToken(zoneId, token) {
    try {
      return await query('UPDATE game_zones SET token = ? WHERE zone_id = ?', [token, zoneId]);
    } catch (error) {
      if (String(error?.message || '').includes("Unknown column 'token'")) {
        return null;
      }
      throw error;
    }
  }

  static async verifyGameZone(zoneId, adminId) {
    return query(
      'UPDATE game_zones SET verified_by = ?, is_verified = 1 WHERE zone_id = ?',
      [adminId, zoneId]
    );
  }

  static async unverifyGameZone(zoneId) {
    return query(
      'UPDATE game_zones SET verified_by = NULL, is_verified = 0 WHERE zone_id = ?',
      [zoneId]
    );
  }

  static async getGameZoneVerificationStatus(zoneId) {
    const [zone] = await query(
      'SELECT is_verified, verified_by FROM game_zones WHERE zone_id = ?',
      [zoneId]
    );
    return zone;
  }
}

module.exports = AuthModel;
