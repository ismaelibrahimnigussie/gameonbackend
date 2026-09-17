const { query, transaction } = require('../../config/database');

const nullIfUndefined = (value) => (value === undefined ? null : value);

class PlayerModel {
  static async findAll() {
    return query(`
      SELECT p.*, rp.nickname AS random_nickname, u.username, u.phone,
             gs.station_name
      FROM players p
      LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
      LEFT JOIN users u ON u.user_id = p.user_id
      LEFT JOIN game_stations gs ON gs.station_id = p.station_id
      ORDER BY p.created_at DESC`);
  }

  static async findById(id) {
    const [player] = await query(`
      SELECT p.*, rp.nickname, u.username
      FROM players p
      LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
      LEFT JOIN users u ON u.user_id = p.user_id
      WHERE p.player_id = ?`, [id]);
    return player;
  }

  static async findByUser(userId) {
    return query('SELECT * FROM players WHERE user_id = ? ORDER BY created_at DESC', [userId]);
  }

  static async findByUserAndStation(userId, stationId) {
    const [player] = await query('SELECT * FROM players WHERE user_id = ? AND station_id = ? ORDER BY created_at DESC LIMIT 1', [userId, stationId]);
    return player;
  }

  static async createStationRequest(userId, playerId, stationId) {
    const result = await query(
      `INSERT INTO station_player_requests (user_id, player_id, station_id, status)
       VALUES (?, ?, ?, 'Pending')`,
      [userId, playerId, stationId]
    );
    return result.insertId;
  }

  static async findPendingStationRequest(userId, playerId, stationId) {
    const [request] = await query(
      `SELECT * FROM station_player_requests
       WHERE user_id = ? AND player_id = ? AND station_id = ? AND status = 'Pending'
       ORDER BY request_id DESC LIMIT 1`,
      [userId, playerId, stationId]
    );
    return request;
  }

  static async findStationRequestsByUser(userId) {
    return query(
      `SELECT r.*, gs.station_name,
              COALESCE(rp.nickname, u.username) AS player_name
       FROM station_player_requests r
       JOIN game_stations gs ON gs.station_id = r.station_id
       JOIN players p ON p.player_id = r.player_id
       JOIN users u ON u.user_id = r.user_id
       LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
       WHERE r.user_id = ?
       ORDER BY r.requested_at DESC, r.request_id DESC`,
      [userId]
    );
  }

  static async findByStation(stationId) {
    return query('SELECT * FROM players WHERE station_id = ? ORDER BY created_at DESC', [stationId]);
  }

  static async findByZone(zoneId) {
    return query(`
      SELECT DISTINCT p.*, rp.nickname, u.username
      FROM players p
      LEFT JOIN game_stations gs ON p.station_id = gs.station_id
      LEFT JOIN games g ON gs.game_id = g.game_id
      LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
      LEFT JOIN users u ON u.user_id = p.user_id
      WHERE g.zone_id = ?
      ORDER BY p.created_at DESC
    `, [zoneId]);
  }

  static async create(playerData) {
    const { user_id, station_id, nickname, registered_by_zone } = playerData;
    if (user_id || !nickname) {
      const result = await query(
        'INSERT INTO players (random_player_id, user_id, station_id) VALUES (NULL, ?, ?)',
        [nullIfUndefined(user_id), nullIfUndefined(station_id)]
      );
      return result.insertId;
    }

    if (registered_by_zone === null || registered_by_zone === undefined || registered_by_zone === '') {
      throw new Error('Zone ID is required to create a random player');
    }

    return transaction(async (connection) => {
      const [randomResult] = await connection.execute(
        'INSERT INTO random_players (nickname, registered_by_zone) VALUES (?, ?)',
        [nickname, nullIfUndefined(registered_by_zone)]
      );
      const [playerResult] = await connection.execute(
        'INSERT INTO players (random_player_id, user_id, station_id) VALUES (?, NULL, ?)',
        [randomResult.insertId, nullIfUndefined(station_id)]
      );
      return playerResult.insertId;
    });
  }

  static async update(id, playerData) {
    const { nickname, station_id } = playerData;
    await query('UPDATE players SET station_id = ? WHERE player_id = ?', [nullIfUndefined(station_id), id]);
    if (nickname !== undefined) {
      await query(
        `UPDATE random_players rp
         JOIN players p ON p.random_player_id = rp.random_player_id
         SET rp.nickname = ?
         WHERE p.player_id = ?`,
        [nickname, id]
      );
    }
  }

  static async delete(id) {
    return query('DELETE FROM players WHERE player_id = ?', [id]);
  }

  static async deleteMany(ids) {
    const placeholders = ids.map(() => '?').join(', ');
    return query(`DELETE FROM players WHERE player_id IN (${placeholders})`, ids);
  }

  // FIXED: Uses session_players pivot table instead of ps.player_id
  static async getPlayerHistory(id, zoneId = null) {
    const zoneFilter = zoneId ? ' AND g.zone_id = ?' : '';
    const params = zoneId ? [id, zoneId] : [id];
    const sessions = await query(`
      SELECT 
        ps.*,
        sp.joined_at,
        g.game_name,
        g.game_type,
        gs.station_name,
        gd.duration_minutes,
        gd.main_price,
        gz.zone_name,
        COALESCE(player_payment_summary.payment_status, payment_summary.payment_status) AS payment_status,
        COALESCE(player_payment_summary.payment_amount, payment_summary.payment_amount) AS payment_amount,
        COALESCE(player_payment_summary.paid_round_count, 0) AS paid_round_count,
        sp.session_player_id,
        sp.player_id,
        COALESCE(round_summary.total_won_amount, 0) AS total_won_amount,
        COALESCE(round_summary.total_lost_amount, 0) AS total_lost_amount
      FROM session_players sp
      JOIN play_sessions ps ON sp.play_id = ps.play_id
      LEFT JOIN game_details gd ON ps.detail_id = gd.detail_id
      LEFT JOIN games g ON gd.game_id = g.game_id
      LEFT JOIN game_stations gs ON gd.station_id = gs.station_id
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      LEFT JOIN (
        SELECT
          play_id,
          CASE WHEN SUM(CASE WHEN payment_status = 'Paid' THEN 1 ELSE 0 END) > 0 THEN 'Paid' ELSE 'Unpaid' END AS payment_status,
          SUM(CASE WHEN payment_status = 'Paid' THEN amount ELSE 0 END) AS payment_amount
        FROM session_payments
        GROUP BY play_id
      ) payment_summary ON payment_summary.play_id = ps.play_id
      LEFT JOIN (
        SELECT
          play_id,
          session_player_id,
          CASE WHEN SUM(CASE WHEN payment_status = 'Paid' THEN 1 ELSE 0 END) > 0 THEN 'Paid' ELSE 'Unpaid' END AS payment_status,
          SUM(CASE WHEN payment_status = 'Paid' THEN amount ELSE 0 END) AS payment_amount,
          COUNT(DISTINCT CASE WHEN payment_status = 'Paid' AND round_number IS NOT NULL THEN round_number END) AS paid_round_count
        FROM session_payments
        WHERE session_player_id IS NOT NULL
        GROUP BY play_id, session_player_id
      ) player_payment_summary ON player_payment_summary.play_id = ps.play_id
        AND player_payment_summary.session_player_id = sp.session_player_id
      LEFT JOIN (
        SELECT
          r.play_id,
          r.session_player_id,
          SUM(CASE WHEN r.result = 'Win' THEN COALESCE(r.prize_amount, 0) ELSE 0 END) AS total_won_amount,
          SUM(CASE WHEN r.result = 'Lose' THEN COALESCE(gd2.main_price, 0) ELSE 0 END) AS total_lost_amount
        FROM session_round_results r
        JOIN play_sessions ps2 ON r.play_id = ps2.play_id
        JOIN game_details gd2 ON ps2.detail_id = gd2.detail_id
        GROUP BY r.play_id, r.session_player_id
      ) round_summary ON round_summary.play_id = ps.play_id AND round_summary.session_player_id = sp.session_player_id
      WHERE sp.player_id = ?${zoneFilter}
      ORDER BY ps.started_at DESC
    `, params);

    if (sessions.length === 0) return sessions;

    const playIds = sessions.map((session) => session.play_id);
    const placeholders = playIds.map(() => '?').join(', ');
    const results = await query(
      `SELECT
        r.result_id,
        r.play_id,
        r.session_player_id,
        r.round_number,
        r.result,
        r.score,
        r.prize_amount,
        r.result_note,
        r.recorded_at
       FROM session_round_results r
       JOIN session_players sp ON r.session_player_id = sp.session_player_id
       JOIN play_sessions ps ON r.play_id = ps.play_id
       JOIN game_details gd ON ps.detail_id = gd.detail_id
       JOIN games g ON gd.game_id = g.game_id
       WHERE sp.player_id = ? AND r.play_id IN (${placeholders})${zoneFilter}
       ORDER BY r.round_number ASC, r.result_id ASC`,
      zoneId ? [id, ...playIds, zoneId] : [id, ...playIds]
    );

    const resultsByPlay = new Map();
    for (const result of results) {
      if (!resultsByPlay.has(result.play_id)) resultsByPlay.set(result.play_id, []);
      resultsByPlay.get(result.play_id).push(result);
    }

    const payments = await query(
      `SELECT play_id, session_player_id, round_number, payment_id, amount, payment_method, payment_status
       FROM session_payments
       WHERE session_player_id IN (${sessions.map(() => '?').join(', ')})
         AND payment_status = 'Paid'
       ORDER BY play_id ASC, round_number ASC, payment_id ASC`,
      sessions.map((session) => session.session_player_id)
    );
    const paymentsByPlay = new Map();
    for (const payment of payments) {
      if (!paymentsByPlay.has(payment.play_id)) paymentsByPlay.set(payment.play_id, []);
      paymentsByPlay.get(payment.play_id).push(payment);
    }

    return sessions.map((session) => ({
      ...session,
      round_results: resultsByPlay.get(session.play_id) || [],
      round_payments: paymentsByPlay.get(session.play_id) || []
    }));
  }

  // FIXED: Uses session_players pivot table and play_amount instead of win_amount
  static async getPlayerStats(id, zoneId = null) {
    const zoneFilter = zoneId ? ' AND g.zone_id = ?' : '';
    const params = zoneId ? [id, zoneId] : [id];
    const [stats] = await query(`
      SELECT 
        COUNT(ps.play_id) as total_sessions,
        SUM(ps.credits_used) as total_credits_used,
        SUM(ps.play_amount) as total_play_amount,
        COUNT(CASE WHEN ps.status = 'Finished' THEN 1 END) as completed_sessions,
        COUNT(CASE WHEN ps.status = 'Playing' THEN 1 END) as active_sessions
        ,COALESCE((SELECT SUM(CASE WHEN r.result = 'Win' THEN COALESCE(r.prize_amount, 0) ELSE 0 END)
          FROM session_round_results r JOIN session_players rsp ON r.session_player_id = rsp.session_player_id
          WHERE rsp.player_id = ?), 0) AS total_won_amount
        ,COALESCE((SELECT SUM(CASE WHEN r.result = 'Lose' THEN COALESCE(gd2.main_price, 0) ELSE 0 END)
          FROM session_round_results r JOIN session_players rsp ON r.session_player_id = rsp.session_player_id
          JOIN play_sessions ps2 ON r.play_id = ps2.play_id JOIN game_details gd2 ON ps2.detail_id = gd2.detail_id
          WHERE rsp.player_id = ?), 0) AS total_lost_amount
      FROM session_players sp
      LEFT JOIN play_sessions ps ON sp.play_id = ps.play_id
      LEFT JOIN game_details gd ON ps.detail_id = gd.detail_id
      LEFT JOIN games g ON gd.game_id = g.game_id
      WHERE sp.player_id = ?${zoneFilter}
    `, [id, id, id, ...(zoneId ? [zoneId] : [])]);
    return stats;
  }
}

module.exports = PlayerModel;
