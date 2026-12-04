const { query } = require('../../config/database');

const nullIfUndefined = (value) => (value === undefined ? null : value);
const toJsonString = (value) => {
  if (value === undefined) return null;
  if (value === null) return null;
  return JSON.stringify(value);
};

class PlayModel {
  static sessionSelect() {
    return `
      SELECT
        ps.*,
        COALESCE(ps.total_pause_seconds, 0) as total_pause_seconds,
        ps.paused_at,
        CASE
          WHEN ps.status = 'Waiting' THEN 0
          WHEN ps.status = 'Paused' THEN GREATEST(TIMESTAMPDIFF(SECOND, ps.started_at, ps.paused_at) - COALESCE(ps.total_pause_seconds, 0), 0)
          WHEN ps.status IN ('Playing', 'Finished', 'Cancelled') THEN GREATEST(TIMESTAMPDIFF(SECOND, ps.started_at, COALESCE(ps.ended_at, NOW())) - COALESCE(ps.total_pause_seconds, 0), 0)
          ELSE 0
        END as elapsed_seconds,
        gd.detail_id,
        gd.game_id,
        gd.station_id,
        gd.game_rule,
        gd.duration_minutes,
        gd.extra_time_minutes,
        gd.main_price,
        gd.extra_price,
        g.game_name,
        g.game_type,
        gs.station_name,
        gs.status as station_status,
        m.material_name,
        gz.zone_name,
        gz.zone_id,
        sp_agg.player_ids,
        sp_agg.player_count,
        sp_agg.player_names
      FROM play_sessions ps
      LEFT JOIN game_details gd ON ps.detail_id = gd.detail_id
      LEFT JOIN games g ON gd.game_id = g.game_id
      LEFT JOIN game_stations gs ON gd.station_id = gs.station_id
      LEFT JOIN materials m ON ps.material_id = m.material_id
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      LEFT JOIN (
        SELECT
          sp.play_id,
          GROUP_CONCAT(sp.player_id) as player_ids,
          COUNT(sp.player_id) as player_count,
          GROUP_CONCAT(COALESCE(rp.nickname, u.username) ORDER BY sp.player_id SEPARATOR ', ') as player_names
        FROM session_players sp
        JOIN players p ON p.player_id = sp.player_id
        LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
        LEFT JOIN users u ON u.user_id = p.user_id
        WHERE sp.left_at IS NULL
        GROUP BY play_id
      ) sp_agg ON ps.play_id = sp_agg.play_id
    `;
  }

  static async findAll() {
    return query(`${this.sessionSelect()} ORDER BY ps.started_at DESC`);
  }

  static async findById(id) {
    const [session] = await query(`${this.sessionSelect()} WHERE ps.play_id = ?`, [id]);
    return session;
  }

  static async findByPlayer(playerId) {
    const sessions = await query(`
      ${this.sessionSelect()} 
      JOIN session_players sp_filter ON ps.play_id = sp_filter.play_id 
      WHERE sp_filter.player_id = ? 
      ORDER BY ps.started_at DESC
    `, [playerId]);
    return sessions;
  }

  static async findByStation(stationId) {
    const sessions = await query(`${this.sessionSelect()} WHERE gd.station_id = ? ORDER BY ps.started_at DESC`, [stationId]);
    return sessions;
  }

  static async findActiveByStation(stationId) {
    return query(
      `SELECT ps.play_id, ps.status
       FROM play_sessions ps
       JOIN game_details gd ON ps.detail_id = gd.detail_id
       WHERE gd.station_id = ? AND ps.status IN ('Waiting', 'Playing', 'Paused')
       LIMIT 1`,
      [stationId]
    );
  }

  static async findByZone(zoneId) {
    const sessions = await query(`${this.sessionSelect()} WHERE g.zone_id = ? ORDER BY ps.started_at DESC`, [zoneId]);
    return sessions;
  }

  static async create(sessionData) {
    const { detail_id, material_id = null, mode = 'strict' } = sessionData;
    const result = await query(
      'INSERT INTO play_sessions (detail_id, material_id, mode, credits_used, play_amount, status, started_at, total_pause_seconds, paused_at) VALUES (?, ?, ?, 0, 0, ?, NOW(), 0, NULL)',
      [nullIfUndefined(detail_id), material_id, mode, 'Waiting']
    );
    return result.insertId;
  }

  static async addPlayersToSession(playId, playerIds, materialIds = []) {
    if (!playerIds || playerIds.length === 0) return;
    for (const [index, playerId] of playerIds.entries()) {
      await query(
        'INSERT INTO session_players (play_id, player_id, material_id, joined_at) VALUES (?, ?, ?, NOW())',
        [playId, playerId, materialIds[index] ?? null]
      );
    }
  }

  static async findSessionPlayers(playId, includeLeft = false) {
    return query(
      `SELECT
        sp.session_player_id,
        sp.play_id,
        sp.player_id,
        sp.material_id,
        m.material_name,
        COALESCE(sp.joined_at, ps.started_at) AS joined_at,
        sp.left_at,
        COALESCE(rp.nickname, u.username) AS nickname,
        u.username,
        p.random_player_id,
        p.user_id,
        p.station_id
       FROM session_players sp
      JOIN play_sessions ps ON ps.play_id = sp.play_id
       JOIN players p ON p.player_id = sp.player_id
      LEFT JOIN materials m ON m.material_id = sp.material_id
       LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
       LEFT JOIN users u ON u.user_id = p.user_id
      WHERE sp.play_id = ?${includeLeft ? '' : ' AND sp.left_at IS NULL'}
       ORDER BY sp.session_player_id ASC`,
      [playId]
    );
  }

  static async leavePlayerFromSession(playId, playerId) {
    return query(
      `UPDATE session_players
       SET left_at = NOW()
       WHERE play_id = ? AND player_id = ? AND left_at IS NULL
       LIMIT 1`,
      [playId, playerId]
    );
  }

  static async addRoundHistory(entry) {
    const {
      play_id,
      session_player_id,
      round_number = null,
      event_type,
      status_before = null,
      status_after = null,
      snapshot_before = null,
      snapshot_after = null
    } = entry || {};

    if (!play_id || !event_type || session_player_id == null) return null;

    const result = await query(
      `INSERT INTO play_session_round_history
        (play_id, session_player_id, round_number, event_type, status_before, status_after, snapshot_before, snapshot_after)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        play_id,
        session_player_id,
        round_number === undefined ? null : round_number,
        event_type,
        status_before,
        status_after,
        toJsonString(snapshot_before),
        toJsonString(snapshot_after)
      ]
    );

    return result.insertId;
  }

  static async addRoundResults(playId, results = []) {
    if (!playId || !Array.isArray(results) || results.length === 0) return [];

    const inserted = [];
    for (const result of results) {
      const queryResult = await query(
        `INSERT INTO session_round_results
          (play_id, session_player_id, round_number, result, score, prize_amount, result_note)
         VALUES (?, ?, ?, ?, ?, COALESCE(?, 0), ?)
         ON DUPLICATE KEY UPDATE
           result = VALUES(result),
           score = VALUES(score),
           prize_amount = VALUES(prize_amount),
           result_note = VALUES(result_note)`,
        [
          playId,
          result.session_player_id,
          result.round_number,
          result.result,
          result.score ?? null,
          result.prize_amount ?? 0,
          result.result_note ?? null
        ]
      );
      inserted.push(queryResult.insertId || null);
    }
    return inserted;
  }

  static async findRoundResults(playId) {
    return query(
      `SELECT
        r.result_id,
        r.play_id,
        r.session_player_id,
        r.round_number,
        r.result,
        r.score,
        r.prize_amount,
        r.result_note,
        r.recorded_at,
        sp.player_id,
        COALESCE(rp.nickname, u.username) AS player_nickname,
        u.username AS player_username
       FROM session_round_results r
       LEFT JOIN session_players sp ON r.session_player_id = sp.session_player_id
       LEFT JOIN players p ON sp.player_id = p.player_id
       LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
       LEFT JOIN users u ON u.user_id = p.user_id
       WHERE r.play_id = ?
       ORDER BY r.round_number ASC, r.result_id ASC`,
      [playId]
    );
  }

  static async findRoundHistory(playId) {
    const rows = await query(
      `SELECT
        h.history_id,
        h.play_id,
        h.session_player_id,
        h.round_number,
        h.event_type,
        h.status_before,
        h.status_after,
        h.snapshot_before,
        h.snapshot_after,
        h.created_at,
        sp.player_id,
        COALESCE(rp.nickname, u.username) AS player_nickname,
        u.username AS player_username,
        p.random_player_id,
        p.user_id,
        p.station_id
       FROM play_session_round_history h
       LEFT JOIN session_players sp ON h.session_player_id = sp.session_player_id
       LEFT JOIN players p ON sp.player_id = p.player_id
       LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
       LEFT JOIN users u ON u.user_id = p.user_id
       WHERE h.play_id = ?
       ORDER BY h.created_at ASC, h.history_id ASC`,
      [playId]
    );

    return rows.map((row) => ({
      ...row,
      snapshot_before: row.snapshot_before ? JSON.parse(row.snapshot_before) : null,
      snapshot_after: row.snapshot_after ? JSON.parse(row.snapshot_after) : null
    }));
  }

  static async hasSessionEndRequest(playId) {
    const rows = await query(
      `SELECT history_id
       FROM play_session_round_history
       WHERE play_id = ? AND event_type = 'session_end_requested'
       LIMIT 1`,
      [playId]
    );
    return rows.length > 0;
  }

  static async findPlayerPlayedRounds(playId, sessionPlayerId) {
    const rows = await query(
      `SELECT DISTINCT round_number
       FROM play_session_round_history
       WHERE play_id = ? AND session_player_id = ? AND round_number > 0
         AND event_type IN ('round_started', 'player_joined', 'player_left')
       ORDER BY round_number ASC`,
      [playId, sessionPlayerId]
    );
    return rows.map((row) => Number(row.round_number)).filter((round) => Number.isInteger(round) && round > 0);
  }

  static async startSession(id, creditsUsed = 0) {
    return query(
      `UPDATE play_sessions
       SET status = 'Playing', started_at = NOW(), ended_at = NULL, paused_at = NULL, total_pause_seconds = 0, credits_used = ?, play_amount = 1
       WHERE play_id = ?`,
      [creditsUsed, id]
    );
  }

  // NEW: Increments round count and adds extra cost
  static async continueSession(id, newPlayAmount, newCreditsUsed) {
    const result = await query(
      `UPDATE play_sessions
       SET status = 'Playing',
           play_amount = ?,
           extra_time_count = 0,
           credits_used = ?,
           started_at = NOW(),
           ended_at = NULL,
           paused_at = NULL,
           total_pause_seconds = 0
       WHERE play_id = ?`,
      [newPlayAmount, newCreditsUsed, id]
    );

    const [session] = await query('SELECT mode FROM play_sessions WHERE play_id = ?', [id]);
    if (String(session?.mode || '').toLowerCase() === 'flexible') {
      await query(
        'UPDATE session_players SET joined_at = NOW() WHERE play_id = ? AND left_at IS NULL',
        [id]
      );
    }

    return result;
  }

  static async addExtraTime(id) {
    return query(
      `UPDATE play_sessions
       SET extra_time_count = COALESCE(extra_time_count, 0) + 1,
           status = CASE WHEN status = 'Waiting' THEN 'Waiting' ELSE 'Playing' END,
           ended_at = NULL,
           paused_at = NULL
       WHERE play_id = ?`,
      [id]
    );
  }

  static async pauseSession(id) {
    return query('UPDATE play_sessions SET status = ?, paused_at = NOW() WHERE play_id = ?', ['Paused', id]);
  }

  static async resumeSession(id) {
    return query(
      `UPDATE play_sessions
       SET status = 'Playing',
           total_pause_seconds = COALESCE(total_pause_seconds, 0) + CASE WHEN paused_at IS NULL THEN 0 ELSE TIMESTAMPDIFF(SECOND, paused_at, NOW()) END,
           paused_at = NULL,
           ended_at = NULL
       WHERE play_id = ?`,
      [id]
    );
  }

  static async finalizePause(id) {
    return query(
      `UPDATE play_sessions
       SET status = 'Playing',
           total_pause_seconds = COALESCE(total_pause_seconds, 0) + CASE WHEN paused_at IS NULL THEN 0 ELSE TIMESTAMPDIFF(SECOND, paused_at, NOW()) END,
           paused_at = NULL,
           ended_at = NULL
       WHERE play_id = ?`,
      [id]
    );
  }

  static async endSession(id) {
    return query('UPDATE play_sessions SET status = ?, ended_at = NOW() WHERE play_id = ?', ['Finished', id]);
  }

  static async createSessionPayment(playId, payment = {}) {
    const result = await query(
      `INSERT INTO session_payments
        (play_id, session_player_id, round_number, amount, payment_method, payment_provider, transaction_reference, sender_name, payment_status, payment_timing, paid_at, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Paid', ?, NOW(), ?)`,
      [
        playId,
        payment.session_player_id || null,
        payment.round_number || null,
        payment.amount,
        payment.payment_method,
        payment.payment_provider || null,
        payment.transaction_reference || null,
        payment.sender_name || null,
        payment.payment_timing || 'After Game',
        payment.notes || null
      ]
    );
    return result.insertId;
  }

  static async findSessionPayments(playId) {
    return query(
      'SELECT * FROM session_payments WHERE play_id = ? ORDER BY created_at DESC, payment_id DESC',
      [playId]
    );
  }

  static async findPlayerRoundPayments(playId, sessionPlayerId) {
    return query(
      `SELECT * FROM session_payments
       WHERE play_id = ? AND session_player_id = ? AND payment_status = 'Paid'
       ORDER BY round_number ASC, payment_id ASC`,
      [playId, sessionPlayerId]
    );
  }

  static async createPaymentIfUnpaid(playId, payment = {}) {
    const existing = await query(
      "SELECT * FROM session_payments WHERE play_id = ? AND payment_status = 'Paid' ORDER BY payment_id DESC LIMIT 1",
      [playId]
    );
    if (existing.length > 0) return existing[0];

    const paymentId = await this.createSessionPayment(playId, payment);
    const [created] = await query('SELECT * FROM session_payments WHERE payment_id = ?', [paymentId]);
    return created;
  }

  static async cancelSession(id) {
    return query('UPDATE play_sessions SET status = ?, ended_at = NOW() WHERE play_id = ?', ['Cancelled', id]);
  }

  static async deleteSession(id) {
    await query('DELETE FROM play_session_round_history WHERE play_id = ?', [id]);
    await query('DELETE FROM session_players WHERE play_id = ?', [id]);
    return query('DELETE FROM play_sessions WHERE play_id = ?', [id]);
  }

  static async deleteSessions(ids = []) {
    if (!Array.isArray(ids) || ids.length === 0) return 0;
    const uniqueIds = [...new Set(ids.filter(Boolean))];
    let deleted = 0;
    for (const id of uniqueIds) {
      await this.deleteSession(id);
      deleted += 1;
    }
    return deleted;
  }

  static async deleteSessionsOlderThan(cutoffDate) {
    if (!cutoffDate) return 0;

    const sessions = await query(
      `SELECT play_id
       FROM play_sessions
       WHERE status IN ('Waiting', 'Finished', 'Cancelled')
         AND COALESCE(ended_at, started_at) < ?`,
      [cutoffDate]
    );

    const ids = sessions.map((session) => session.play_id).filter(Boolean);
    if (ids.length === 0) return 0;

    const placeholders = ids.map(() => '?').join(', ');
    await query(`DELETE FROM play_session_round_history WHERE play_id IN (${placeholders})`, ids);
    await query(`DELETE FROM session_players WHERE play_id IN (${placeholders})`, ids);
    await query(`DELETE FROM play_sessions WHERE play_id IN (${placeholders})`, ids);

    return ids.length;
  }

  static async getActiveSessions() {
    return query(`${this.sessionSelect()} WHERE ps.status IN (?, ?, ?) ORDER BY ps.started_at DESC`, ['Waiting', 'Playing', 'Paused']);
  }

  static async getPlayerActiveSessions(playerId) {
    return query(
      `SELECT ps.* FROM play_sessions ps
       JOIN session_players sp ON ps.play_id = sp.play_id
      WHERE sp.player_id = ? AND sp.left_at IS NULL AND ps.status IN ('Waiting', 'Playing', 'Paused')`,
      [playerId]
    );
  }

  static async findUnfinishedPlayerNamesByZone(zoneId) {
    return query(
      `SELECT DISTINCT
         LOWER(TRIM(COALESCE(rp.nickname, u.username))) AS player_name,
         COALESCE(rp.nickname, u.username) AS display_name,
         ps.play_id
       FROM play_sessions ps
       JOIN session_players sp ON ps.play_id = sp.play_id AND sp.left_at IS NULL
       JOIN players p ON p.player_id = sp.player_id
       LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
       LEFT JOIN users u ON u.user_id = p.user_id
       JOIN game_details gd ON gd.detail_id = ps.detail_id
       JOIN games g ON g.game_id = gd.game_id
       WHERE g.zone_id = ?
         AND ps.status IN ('Waiting', 'Playing', 'Paused')
         AND COALESCE(TRIM(COALESCE(rp.nickname, u.username)), '') <> ''`,
      [zoneId]
    );
  }

  static async getSessionStats(zoneId = null) {
    const whereClause = zoneId ? 'WHERE gz.zone_id = ?' : '';
    const params = zoneId ? [zoneId] : [];
    const [stats] = await query(`
      SELECT 
        COUNT(*) as total_sessions,
        SUM(CASE WHEN status = 'Finished' THEN 1 ELSE 0 END) as completed_sessions,
        SUM(CASE WHEN status = 'Playing' THEN 1 ELSE 0 END) as active_sessions,
        SUM(CASE WHEN status = 'Paused' THEN 1 ELSE 0 END) as paused_sessions,
        SUM(CASE WHEN status = 'Waiting' THEN 1 ELSE 0 END) as waiting_sessions,
        SUM(CASE WHEN status = 'Cancelled' THEN 1 ELSE 0 END) as cancelled_sessions,
        SUM(credits_used) as total_credits_used,
        SUM(play_amount) as total_rounds_played, 
        SUM(COALESCE(total_pause_seconds, 0)) as total_pause_seconds
      FROM play_sessions ps
      LEFT JOIN game_details gd ON ps.detail_id = gd.detail_id
      LEFT JOIN games g ON gd.game_id = g.game_id
      LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
      ${whereClause}
    `, params);
    return stats;
  }
}

module.exports = PlayModel;
