const { query } = require('../../config/database');

class UserModel {
  static async findAll() {
    return query('SELECT user_id, username, phone, created_at FROM users ORDER BY username');
  }

  static async findById(id) {
    const [user] = await query('SELECT user_id, username, phone, created_at FROM users WHERE user_id = ?', [id]);
    return user;
  }

  static async findByPhone(phone) {
    const [user] = await query('SELECT * FROM users WHERE phone = ?', [phone]);
    return user;
  }

  static async findByUsername(username) {
    const [user] = await query('SELECT * FROM users WHERE username = ?', [username]);
    return user;
  }

  static async updateProfile(id, userData) {
    const { username, phone } = userData;
    return query(
      'UPDATE users SET username = ?, phone = ? WHERE user_id = ?',
      [username, phone, id]
    );
  }

  static async getUserStats(id) {
    const [stats] = await query(`
      SELECT 
        COUNT(DISTINCT p.player_id) as total_plays,
        COUNT(DISTINCT gz.zone_id) as zones_visited,
        COUNT(DISTINCT g.game_id) as games_played,
        SUM(ps.credits_used) as total_credits_used,
        SUM(ps.win_amount) as total_winnings
      FROM users u
      LEFT JOIN players p ON u.user_id = p.user_id
      LEFT JOIN play_sessions ps ON p.player_id = ps.player_id
      LEFT JOIN game_stations gs ON p.station_id = gs.station_id
      LEFT JOIN games g ON gs.game_id = g.game_id
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      WHERE u.user_id = ?
    `, [id]);
    return stats;
  }
}

module.exports = UserModel;