const { query } = require('../../config/database');

class GameModel {
  static async findAll() {
    return query('SELECT * FROM games ORDER BY game_name');
  }

  static async findByZone(zoneId) {
    return query('SELECT * FROM games WHERE zone_id = ? ORDER BY game_name', [zoneId ?? null]);
  }

  static async findById(id) {
    const [game] = await query('SELECT * FROM games WHERE game_id = ?', [id ?? null]);
    return game;
  }

  static async create(gameData) {
    const { zone_id, game_name, description, game_type, max_players } = gameData;
    
    // Safely sanitize each bind parameter to ensure JS null instead of undefined
    const params = [
      zone_id ?? null,
      game_name ?? null,
      description ?? null,
      game_type ?? null,
      max_players ?? null
    ];

    const result = await query(
      'INSERT INTO games (zone_id, game_name, description, game_type, max_players) VALUES (?, ?, ?, ?, ?)',
      params
    );
    return result.insertId;
  }

  static async update(id, gameData) {
    const { game_name, description, game_type, max_players } = gameData;

    const params = [
      game_name ?? null,
      description ?? null,
      game_type ?? null,
      max_players ?? null,
      id ?? null
    ];

    return query(
      'UPDATE games SET game_name = ?, description = ?, game_type = ?, max_players = ? WHERE game_id = ?',
      params
    );
  }

  static async delete(id) {
    return query('DELETE FROM games WHERE game_id = ?', [id ?? null]);
  }

  static async getGameDetails(id) {
    const [details] = await query(`
      SELECT 
        g.*,
        gz.zone_name,
        COUNT(DISTINCT gs.station_id) as total_stations,
        COUNT(DISTINCT gd.detail_id) as total_configurations
      FROM games g
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      LEFT JOIN game_stations gs ON g.game_id = gs.game_id
      LEFT JOIN game_details gd ON g.game_id = gd.game_id
      WHERE g.game_id = ?
      GROUP BY g.game_id
    `, [id ?? null]);
    return details;
  }
}

module.exports = GameModel;