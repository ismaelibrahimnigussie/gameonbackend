const { query } = require('../../config/database');
const { generateStationQR } = require('../../utils/encryption');

class StationModel {
  static async findAll() {
    return query('SELECT * FROM game_stations ORDER BY station_name');
  }

  static async findByGame(gameId) {
    return query('SELECT * FROM game_stations WHERE game_id = ? ORDER BY station_name', [gameId]);
  }

  static async findByZone(zoneId) {
    return query(`
      SELECT gs.*
      FROM game_stations gs
      LEFT JOIN games g ON gs.game_id = g.game_id
      WHERE g.zone_id = ?
      ORDER BY gs.station_name
    `, [zoneId]);
  }

  static async findById(id) {
    const [station] = await query('SELECT * FROM game_stations WHERE station_id = ?', [id]);
    return station;
  }

  static async findByQR(qrCode) {
    const match = String(qrCode || '').match(/^STATION-(\d+)$/i);
    if (!match) {
      return null;
    }

    const stationId = Number(match[1]);
    const [station] = await query('SELECT * FROM game_stations WHERE station_id = ?', [stationId]);
    return station;
  }

  static async create(stationData) {
    const { game_id, station_name, status } = stationData;
    const result = await query(
      'INSERT INTO game_stations (game_id, station_name, status) VALUES (?, ?, ?)',
      [game_id, station_name, status || 'Available']
    );

    return result.insertId;
  }

  static async update(id, stationData) {
    const { game_id, station_name, status } = stationData;
    return query(
      'UPDATE game_stations SET game_id = ?, station_name = ?, status = ? WHERE station_id = ?',
      [game_id ?? null, station_name, status, id]
    );
  }

  static async updateStatus(id, status) {
    return query('UPDATE game_stations SET status = ? WHERE station_id = ?', [status, id]);
  }

  static async delete(id) {
    return query('DELETE FROM game_stations WHERE station_id = ?', [id]);
  }

  static async findMaterialsByStation(stationId) {
    return query(
      'SELECT * FROM materials WHERE station_id = ? ORDER BY material_name, material_id',
      [stationId]
    );
  }

  static async findMaterialById(id) {
    const [material] = await query('SELECT * FROM materials WHERE material_id = ?', [id]);
    return material;
  }

  static async createMaterial(material) {
    const result = await query(
      'INSERT INTO materials (station_id, material_name, category, description, quantity, status) VALUES (?, ?, ?, ?, ?, ?)',
      [material.station_id, material.material_name, material.category, material.description, material.quantity, material.status]
    );
    return result.insertId;
  }

  static async updateMaterial(id, material) {
    const columns = {
      material_name: 'material_name',
      category: 'category',
      description: 'description',
      quantity: 'quantity',
      status: 'status'
    };
    const updates = Object.entries(columns)
      .filter(([field]) => material[field] !== undefined)
      .map(([field, column]) => ({ column, value: material[field] }));

    if (!updates.length) return;

    const assignments = updates.map(({ column }) => `${column} = ?`).join(', ');
    await query(
      `UPDATE materials SET ${assignments} WHERE material_id = ?`,
      [...updates.map(({ value }) => value), id]
    );
  }

  static async deleteMaterial(id) {
    return query('DELETE FROM materials WHERE material_id = ?', [id]);
  }

  static async getStationDetails(id) {
    // 1. Get core station info
    const [details] = await query(`
      SELECT 
        gs.*,
        g.game_name,
        g.game_type,
        gz.zone_name,
        gz.zone_id
      FROM game_stations gs
      LEFT JOIN games g ON gs.game_id = g.game_id
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      WHERE gs.station_id = ?
    `, [id]);

    if (!details) {
      return null;
    }

    // 2. Get game details for this station
    const gameDetails = await query('SELECT * FROM game_details WHERE station_id = ?', [id]);

    // 3. Get players assigned to this station
    const players = await query('SELECT * FROM players WHERE station_id = ?', [id]);

    // 4. Get active play sessions using this station's game details
    const sessions = await query(`
      SELECT 
        ps.*, 
        COUNT(sp.player_id) as player_count 
      FROM play_sessions ps
      JOIN game_details gd ON ps.detail_id = gd.detail_id
      LEFT JOIN session_players sp ON ps.play_id = sp.play_id
      WHERE gd.station_id = ? AND ps.status IN ('Waiting', 'Playing', 'Paused')
      GROUP BY ps.play_id
    `, [id]);

    return {
      ...details,
      game_details: gameDetails || [],
      players: players || [],
      active_sessions: sessions || [],
      qr_code: generateStationQR(details.station_id)
    };
  }

  // --- NEW QUERIES FOR PLAYER ASSIGNMENT & SESSIONS ---

  static async assignPlayer(playerId, stationId) {
    return query('UPDATE players SET station_id = ? WHERE player_id = ?', [stationId, playerId]);
  }

  static async findPlayerById(playerId) {
    const [player] = await query(`
      SELECT p.*, rp.nickname, u.username
      FROM players p
      LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
      LEFT JOIN users u ON u.user_id = p.user_id
      WHERE p.player_id = ?`, [playerId]);
    return player;
  }

  static async findDetailById(detailId) {
    const [detail] = await query('SELECT * FROM game_details WHERE detail_id = ?', [detailId]);
    return detail;
  }

  static async findDetailByStation(stationId) {
    const [detail] = await query('SELECT * FROM game_details WHERE station_id = ? LIMIT 1', [stationId]);
    return detail;
  }

  static async findActiveSessionByStation(stationId) {
    const [session] = await query(
      `SELECT ps.play_id, ps.status
       FROM play_sessions ps
       JOIN game_details gd ON ps.detail_id = gd.detail_id
       WHERE gd.station_id = ? AND ps.status IN ('Waiting', 'Playing', 'Paused')
       LIMIT 1`,
      [stationId]
    );
    return session;
  }

  static async createPlaySession(detailId, creditsUsed, playAmount, status, materialId = null) {
    const result = await query(
      'INSERT INTO play_sessions (detail_id, material_id, credits_used, play_amount, status) VALUES (?, ?, ?, ?, ?)',
      [detailId, materialId, creditsUsed, playAmount, status]
    );
    return result.insertId;
  }

  static async addPlayerToSession(playId, playerId, materialId = null) {
    return query('INSERT INTO session_players (play_id, player_id, material_id) VALUES (?, ?, ?)', [playId, playerId, materialId]);
  }

  static async findStationRequests(zoneId) {
    return query(
      `SELECT r.*, u.username, p.station_id AS current_station_id,
              COALESCE(rp.nickname, u.username) AS player_name,
              gs.station_name, g.zone_id
       FROM station_player_requests r
       JOIN users u ON u.user_id = r.user_id
       JOIN players p ON p.player_id = r.player_id
       LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
       JOIN game_stations gs ON gs.station_id = r.station_id
       JOIN games g ON g.game_id = gs.game_id
       WHERE g.zone_id = ? AND r.status = 'Pending'
       ORDER BY r.requested_at ASC, r.request_id ASC`,
      [zoneId]
    );
  }

  static async findStationRequest(requestId) {
    const [request] = await query('SELECT * FROM station_player_requests WHERE request_id = ?', [requestId]);
    return request;
  }

  static async updateStationRequest(requestId, status, reviewedBy) {
    return query(
      'UPDATE station_player_requests SET status = ?, reviewed_at = NOW(), reviewed_by = ? WHERE request_id = ? AND status = \'Pending\'',
      [status, reviewedBy, requestId]
    );
  }

}

module.exports = StationModel;