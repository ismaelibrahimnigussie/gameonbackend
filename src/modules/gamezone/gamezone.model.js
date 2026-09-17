const { query } = require('../../config/database');

class GameZoneModel {
  static async findAll() {
    return query(`
      SELECT zone_id, zone_name, address, owner_name, owner_phone, verified_by, is_verified 
      FROM game_zones 
      ORDER BY zone_name
    `);
  }

  static async findVerified() {
    return query(`
      SELECT zone_id, zone_name, address, owner_name, owner_phone, verified_by, is_verified 
      FROM game_zones 
      WHERE is_verified = 1 AND verified_by IS NOT NULL
    `);
  }

  static async findUnverified() {
    return query(`
      SELECT zone_id, zone_name, address, owner_name, owner_phone, verified_by, is_verified 
      FROM game_zones 
      WHERE is_verified = 0 OR verified_by IS NULL
    `);
  }

  static async findById(id) {
    if (id === undefined || id === null || id === '') {
      return null;
    }

    const [zone] = await query(
      `SELECT zone_id, zone_name, address, owner_name, owner_phone, verified_by, is_verified 
       FROM game_zones 
       WHERE zone_id = ?`, 
      [id]
    );
    return zone;
  }

  static async findByPhoneWithPassword(ownerPhone) {
    const [zone] = await query(
      "SELECT * FROM game_zones WHERE owner_phone = ?",
      [ownerPhone]
    );
    return zone;
  }

  static async findByIdWithPassword(id) {
    if (id === undefined || id === null || id === '') {
      return null;
    }

    const [zone] = await query(
      `SELECT * FROM game_zones WHERE zone_id = ?`,
      [id]
    );
    return zone;
  }

  static async create(zoneData) {
    const {
      zone_name,
      address,
      owner_name,
      owner_phone,
      password
    } = zoneData;

    const result = await query(
      `INSERT INTO game_zones
      (zone_name, address, owner_name, owner_phone, password, verified_by, is_verified)
      VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        zone_name,
        address ?? null,
        owner_name ?? null,
        owner_phone ?? null,
        password,
        null,
        0  // Default to unverified
      ]
    );

    return result.insertId;
  }

  static async update(id, zoneData) {
    const {
      zone_name,
      address,
      owner_name,
      owner_phone,
      password
    } = zoneData;
    return query(
      'UPDATE game_zones SET zone_name = ?, address = ?, owner_name = ?, owner_phone = ?, password = ? WHERE zone_id = ?',
      [
        zone_name,
        address,
        owner_name,
        owner_phone,
        password,
        id,
      ]
    );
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
