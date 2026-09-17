const { query } = require('../../config/database');

class GameDetailModel {
  static async findAll() {
    return query(`
      SELECT
        gd.*,
        g.zone_id,
        g.game_name,
        g.game_type,
        gs.station_name,
        gs.status as station_status,
        gz.zone_name
      FROM game_details gd
      LEFT JOIN games g ON gd.game_id = g.game_id
      LEFT JOIN game_stations gs ON gd.station_id = gs.station_id
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      ORDER BY gd.detail_id DESC
    `);
  }

  static async findById(id) {
    const [detail] = await query('SELECT * FROM game_details WHERE detail_id = ?', [id]);
    return detail;
  }

  static async findByGame(gameId) {
    return query('SELECT * FROM game_details WHERE game_id = ? ORDER BY detail_id DESC', [gameId]);
  }

  static async findByStation(stationId) {
    return query('SELECT * FROM game_details WHERE station_id = ? ORDER BY detail_id DESC', [stationId]);
  }

  static async create(detailData) {
    const {
      game_id,
      station_id,
      game_rule,
      duration_minutes,
      extra_time_minutes,
      main_price,
      extra_price
    } = detailData;

    const result = await query(
      `INSERT INTO game_details
        (game_id, station_id, game_rule, duration_minutes, extra_time_minutes, main_price, extra_price)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        game_id ?? null,
        station_id ?? null,
        game_rule ?? null,
        duration_minutes ?? null,
        extra_time_minutes ?? null,
        main_price ?? null,
        extra_price ?? null
      ]
    );

    return result.insertId;
  }

  static async update(id, detailData) {
    const {
      game_id,
      station_id,
      game_rule,
      duration_minutes,
      extra_time_minutes,
      main_price,
      extra_price
    } = detailData;

    return query(
      `UPDATE game_details
       SET game_id = ?, station_id = ?, game_rule = ?, duration_minutes = ?, extra_time_minutes = ?, main_price = ?, extra_price = ?
       WHERE detail_id = ?`,
      [
        game_id ?? null,
        station_id ?? null,
        game_rule ?? null,
        duration_minutes ?? null,
        extra_time_minutes ?? null,
        main_price ?? null,
        extra_price ?? null,
        id ?? null
      ]
    );
  }

  static async delete(id) {
    return query('DELETE FROM game_details WHERE detail_id = ?', [id ?? null]);
  }

  static async getDetailWithAll(id) {
    const [detail] = await query(`
      SELECT
        gd.*,
        g.game_name,
        g.game_type,
        g.zone_id,
        gs.station_name,
        gs.status as station_status,
        gz.zone_name
      FROM game_details gd
      LEFT JOIN games g ON gd.game_id = g.game_id
      LEFT JOIN game_stations gs ON gd.station_id = gs.station_id
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      WHERE gd.detail_id = ?
    `, [id]);

    return detail;
  }
}

module.exports = GameDetailModel;
