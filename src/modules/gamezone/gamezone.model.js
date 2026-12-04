const { query, transaction } = require('../../config/database');

class GameZoneModel {
  static async findAll() {
    return query(`
      SELECT gz.zone_id, gz.zone_name, gz.address, gz.verified_by, gz.is_verified,
             (SELECT gr.phone FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS owner_phone,
             (SELECT gr.role FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS primary_role
      FROM game_zones gz
      ORDER BY gz.zone_name
    `);
  }

  static async findVerified() {
    return query(`
      SELECT gz.zone_id, gz.zone_name, gz.address, gz.verified_by, gz.is_verified,
             (SELECT gr.phone FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS owner_phone,
             (SELECT gr.role FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS primary_role
      FROM game_zones gz
      WHERE gz.is_verified = 1 AND gz.verified_by IS NOT NULL
    `);
  }

  static async findUnverified() {
    return query(`
      SELECT gz.zone_id, gz.zone_name, gz.address, gz.verified_by, gz.is_verified,
             (SELECT gr.phone FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS owner_phone,
             (SELECT gr.role FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS primary_role
      FROM game_zones gz
      WHERE gz.is_verified = 0 OR gz.verified_by IS NULL
    `);
  }

  static async findById(id) {
    if (id === undefined || id === null || id === '') {
      return null;
    }

    const [zone] = await query(
      `SELECT gz.zone_id, gz.zone_name, gz.address, gz.verified_by, gz.is_verified,
              (SELECT gr.phone FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS owner_phone,
              (SELECT gr.role FROM gamezone_roles gr WHERE gr.zone_id = gz.zone_id AND gr.is_active = 1 ORDER BY gr.account_id LIMIT 1) AS primary_role
       FROM game_zones gz
       WHERE gz.zone_id = ?`, 
      [id]
    );
    return zone;
  }

  static async findByPhoneWithPassword(phone) {
    const [zone] = await query(
      `SELECT gr.*, gz.zone_id, gz.zone_name, gz.address, gz.verified_by, gz.is_verified
       FROM gamezone_roles gr
       JOIN game_zones gz ON gz.zone_id = gr.zone_id
       WHERE gr.phone = ? AND gr.is_active = 1`,
      [phone]
    );
    return zone;
  }

  static async findByIdWithPassword(id) {
    if (id === undefined || id === null || id === '') {
      return null;
    }

    const [zone] = await query(
      `SELECT gr.*, gz.zone_id, gz.zone_name, gz.address, gz.verified_by, gz.is_verified
       FROM game_zones gz
       LEFT JOIN gamezone_roles gr ON gr.zone_id = gz.zone_id AND gr.is_active = 1
       WHERE gz.zone_id = ?
       ORDER BY gr.account_id LIMIT 1`,
      [id]
    );
    return zone;
  }

  static async create(zoneData) {
    const { zone_name, address } = zoneData;

    const result = await query(
      `INSERT INTO game_zones (zone_name, address, verified_by, is_verified) VALUES (?, ?, ?, ?)`,
      [zone_name, address ?? null, null, 0]
    );

    return result.insertId;
  }

  static async createRole({ zoneId, name, phone, password, role }) {
    const normalizedRole = String(role || 'owner').trim() || 'owner';
    return query(
      'INSERT INTO gamezone_roles (zone_id, `Name`, role, phone, password, is_active) VALUES (?, ?, ?, ?, ?, ?)',
      [zoneId, name, normalizedRole, phone, password, 1]
    );
  }

  static async findRoleByPhone(phone) {
    const [account] = await query(
      'SELECT account_id FROM gamezone_roles WHERE phone = ?',
      [phone]
    );
    return account;
  }

  static async findRoleAccounts(zoneId, includeManagers = false, includeOwners = false) {
    const roles = includeOwners || includeManagers
      ? ['manager', 'staff', 'gamer']
      : ['staff'];
    const placeholders = roles.map(() => '?').join(', ');
    return query(
      `SELECT account_id, zone_id, \`Name\` AS name, role, phone, is_active, created_at
       FROM gamezone_roles
       WHERE zone_id = ? AND LOWER(role) IN (${placeholders})
       ORDER BY account_id`,
      [zoneId, ...roles]
    );
  }

  static async findRoleAccount(zoneId, accountId) {
    const [account] = await query(
      `SELECT account_id, zone_id, \`Name\` AS name, role, phone, is_active
       FROM gamezone_roles
       WHERE zone_id = ? AND account_id = ?`,
      [zoneId, accountId]
    );
    return account;
  }

  static async updateRoleAccount(zoneId, accountId, { name, phone, role, password }) {
    const values = [name, phone, role];
    let sql = 'UPDATE gamezone_roles SET `Name` = ?, phone = ?, role = ?';
    if (password) {
      sql += ', password = ?';
      values.push(password);
    }
    sql += " WHERE zone_id = ? AND account_id = ? AND LOWER(role) IN ('manager', 'staff', 'gamer')";
    values.push(zoneId, accountId);
    return query(sql, values);
  }

  static async setRoleAccountActive(zoneId, accountId, isActive, canManageManagers = false) {
    const manageableRoles = canManageManagers ? "'manager', 'staff', 'gamer'" : "'staff'";
    return query(
      `UPDATE gamezone_roles
       SET is_active = ?
       WHERE zone_id = ? AND account_id = ? AND LOWER(role) IN (${manageableRoles})`,
      [isActive ? 1 : 0, zoneId, accountId]
    );
  }

  static async findRoleAuthState(zoneId, accountId) {
    const [account] = await query(
      `SELECT \`Name\` AS name, role, phone, is_active
       FROM gamezone_roles
       WHERE zone_id = ? AND account_id = ?`,
      [zoneId, accountId]
    );
    return account;
  }

  static async findRoleAuthStateWithPassword(zoneId, accountId) {
    const [account] = await query(
      `SELECT \`Name\` AS name, role, phone, password, is_active
       FROM gamezone_roles
       WHERE zone_id = ? AND account_id = ?`,
      [zoneId, accountId]
    );
    return account;
  }

  static async updateMyProfile(zoneId, accountId, { zoneName, address, name, phone, password }) {
    await transaction(async (connection) => {
      await connection.execute(
        'UPDATE game_zones SET zone_name = ?, address = ? WHERE zone_id = ?',
        [zoneName, address, zoneId]
      );
      await connection.execute(
        'UPDATE gamezone_roles SET `Name` = ?, phone = ?, password = ? WHERE zone_id = ? AND account_id = ?',
        [name, phone, password, zoneId, accountId]
      );
    });
  }

  static async update(id, zoneData) {
    const { zone_name, address } = zoneData;
    const updateResult = await query(
      'UPDATE game_zones SET zone_name = ?, address = ? WHERE zone_id = ?',
      [zone_name, address, id]
    );

    if (zoneData.phone) {
      await query(
        'UPDATE gamezone_roles SET phone = ? WHERE zone_id = ? AND is_active = 1 ORDER BY account_id LIMIT 1',
        [zoneData.phone, id]
      );
    }

    return updateResult;
  }

  static async hasRelatedRecords(id) {
    const [counts] = await query(`
      SELECT
        (SELECT COUNT(*) FROM games WHERE zone_id = ?) AS games,
        (SELECT COUNT(*) FROM zone_credits WHERE zone_id = ?) AS zone_credits,
        (SELECT COUNT(*) FROM credit_transactions WHERE zone_id = ?) AS transactions,
        (SELECT COUNT(*) FROM system_costs WHERE scope = 'specific' AND zone_id = ?) AS system_costs
    `, [id, id, id, id]);
    return Object.values(counts || {}).some((count) => Number(count) > 0);
  }

  static async delete(id) {
    return query('DELETE FROM game_zones WHERE zone_id = ?', [id]);
  }

  static async deleteMany(ids) {
    const placeholders = ids.map(() => '?').join(', ');
    return query(`DELETE FROM game_zones WHERE zone_id IN (${placeholders})`, ids);
  }

  static async verifyZone(id, adminId) {
    return query(
      'UPDATE game_zones SET verified_by = ?, is_verified = 1 WHERE zone_id = ?', 
      [adminId, id]
    );
  }

  static async unverifyZone(id) {
    return query(
      'UPDATE game_zones SET verified_by = NULL, is_verified = 0 WHERE zone_id = ?', 
      [id]
    );
  }

  static async getZoneStats(id) {
    const [stats] = await query(`
      SELECT 
        gz.zone_id,
        gz.zone_name,
        gz.address,
        gz.owner_name,
        gz.owner_phone,
        gz.is_verified,
        gz.verified_by,
        COUNT(DISTINCT g.game_id) as total_games,
        COUNT(DISTINCT gs.station_id) as total_stations,
        COUNT(DISTINCT p.player_id) as total_players,
        COUNT(DISTINCT ps.play_id) as total_sessions
      FROM game_zones gz
      LEFT JOIN games g ON gz.zone_id = g.zone_id
      LEFT JOIN game_stations gs ON g.game_id = gs.game_id
      LEFT JOIN players p ON gs.station_id = p.station_id
      LEFT JOIN play_sessions ps ON p.player_id = ps.player_id
      WHERE gz.zone_id = ?
      GROUP BY gz.zone_id
    `, [id]);
    return stats;
  }

  static async getZoneCreditBalance(id) {
    const [result] = await query(
      'SELECT SUM(remaining_credit) as total_balance FROM zone_credits WHERE zone_id = ?',
      [id]
    );
    return result.total_balance || 0;
  }
}

module.exports = GameZoneModel;
