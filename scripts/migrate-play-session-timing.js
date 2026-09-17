const { initializeDatabase, query } = require('../src/config/database');

async function columnExists(tableName, columnName) {
  const rows = await query(
    `SELECT COUNT(*) AS count
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND COLUMN_NAME = ?`,
    [tableName, columnName]
  );
  return Number(rows?.[0]?.count || 0) > 0;
}

async function enumAllowsPaused() {
  const rows = await query(
    `SELECT COLUMN_TYPE AS column_type
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'play_sessions'
       AND COLUMN_NAME = 'status'`
  );
  const columnType = String(rows?.[0]?.column_type || '');
  return columnType.includes('Paused');
}

async function run() {
  await initializeDatabase();

  if (!(await columnExists('play_sessions', 'paused_at'))) {
    await query('ALTER TABLE play_sessions ADD COLUMN paused_at TIMESTAMP NULL DEFAULT NULL AFTER ended_at');
  }

  if (!(await columnExists('play_sessions', 'mode'))) {
    await query("ALTER TABLE play_sessions ADD COLUMN mode VARCHAR(50) NULL AFTER started_at");
  }
  await query("UPDATE play_sessions SET mode = 'strict' WHERE mode IS NULL OR mode = ''");

  if (!(await columnExists('play_sessions', 'total_pause_seconds'))) {
    await query(
      'ALTER TABLE play_sessions ADD COLUMN total_pause_seconds INT NOT NULL DEFAULT 0 AFTER paused_at'
    );
  }

  if (!(await columnExists('play_sessions', 'extra_time_count'))) {
    await query(
      'ALTER TABLE play_sessions ADD COLUMN extra_time_count INT NOT NULL DEFAULT 0 AFTER total_pause_seconds'
    );
  }

  if (!(await enumAllowsPaused())) {
    await query(
      "ALTER TABLE play_sessions MODIFY COLUMN status ENUM('Waiting','Playing','Paused','Finished','Cancelled') DEFAULT 'Waiting'"
    );
  }

  const historyTableExists = await query(
    `SELECT COUNT(*) AS count
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'play_session_round_history'`
  );

  if (!Number(historyTableExists?.[0]?.count || 0)) {
    await query(`
      CREATE TABLE play_session_round_history (
        history_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        play_id BIGINT NOT NULL,
        session_player_id BIGINT NOT NULL,
        round_number INT NOT NULL,
        event_type VARCHAR(50) NOT NULL,
        status_before VARCHAR(50) NULL,
        status_after VARCHAR(50) NULL,
        snapshot_before JSON NULL,
        snapshot_after JSON NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (history_id),
        KEY idx_round_history_play_id (play_id),
        KEY idx_round_history_session_player (session_player_id),
        CONSTRAINT fk_round_history_play FOREIGN KEY (play_id) REFERENCES play_sessions (play_id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_round_history_session_player FOREIGN KEY (session_player_id) REFERENCES session_players (session_player_id) ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
  } else if (!(await columnExists('play_session_round_history', 'session_player_id'))) {
    await query(
      'ALTER TABLE play_session_round_history ADD COLUMN session_player_id BIGINT NOT NULL DEFAULT 0 AFTER play_id'
    );
  }

  const resultsTableExists = await query(
    `SELECT COUNT(*) AS count
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'session_round_results'`
  );

  if (!Number(resultsTableExists?.[0]?.count || 0)) {
    await query(`
      CREATE TABLE session_round_results (
        result_id BIGINT NOT NULL AUTO_INCREMENT,
        play_id BIGINT NOT NULL,
        session_player_id BIGINT NOT NULL,
        round_number INT NOT NULL,
        result ENUM('Win', 'Lose', 'Draw') NOT NULL,
        score DECIMAL(10,2) DEFAULT NULL,
        prize_amount DECIMAL(10,2) DEFAULT 0.00,
        result_note VARCHAR(255) DEFAULT NULL,
        recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (result_id),
        INDEX idx_round_results_play_round (play_id, round_number),
        INDEX idx_round_results_player (session_player_id),
        CONSTRAINT fk_round_results_play FOREIGN KEY (play_id)
          REFERENCES play_sessions(play_id) ON DELETE CASCADE ON UPDATE CASCADE,
        CONSTRAINT fk_round_results_session_player FOREIGN KEY (session_player_id)
          REFERENCES session_players(session_player_id) ON DELETE CASCADE ON UPDATE CASCADE,
        UNIQUE (play_id, round_number, session_player_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
    `);
  }

  const paymentsTableExists = await query(
    `SELECT COUNT(*) AS count
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'session_payments'`
  );

  if (Number(paymentsTableExists?.[0]?.count || 0) && !(await columnExists('session_payments', 'sender_name'))) {
    await query('ALTER TABLE session_payments ADD COLUMN sender_name VARCHAR(100) DEFAULT NULL AFTER transaction_reference');
  }

  if (Number(paymentsTableExists?.[0]?.count || 0) && !(await columnExists('session_payments', 'session_player_id'))) {
    await query('ALTER TABLE session_payments ADD COLUMN session_player_id BIGINT NULL AFTER play_id');
  }

  if (Number(paymentsTableExists?.[0]?.count || 0) && !(await columnExists('session_payments', 'round_number'))) {
    await query('ALTER TABLE session_payments ADD COLUMN round_number INT NULL AFTER session_player_id');
  }

  if (Number(paymentsTableExists?.[0]?.count || 0) && !(await columnExists('session_payments', 'payment_timing'))) {
    await query("ALTER TABLE session_payments ADD COLUMN payment_timing ENUM('Before Game', 'After Game') NOT NULL DEFAULT 'Before Game' AFTER payment_status");
    await query('ALTER TABLE session_payments ADD KEY idx_session_payments_timing (payment_timing)');
  }

  if (!(await columnExists('session_players', 'left_at'))) {
    await query('ALTER TABLE session_players ADD COLUMN left_at TIMESTAMP NULL DEFAULT NULL');
  }

  const legacyRows = await query(`
    SELECT
      ps.play_id,
      ps.status,
      ps.play_amount,
      ps.started_at,
      ps.ended_at,
      ps.paused_at,
      ps.total_pause_seconds,
      ps.extra_time_count,
      ps.credits_used,
      ps.detail_id,
      gd.station_id,
      gd.game_id,
      gd.game_rule,
      gd.duration_minutes,
      gd.extra_time_minutes,
      gd.main_price,
      gd.extra_price,
      g.game_name,
      g.game_type,
      gs.station_name,
      gz.zone_id,
      gz.zone_name,
      GROUP_CONCAT(sp.player_id ORDER BY sp.player_id) AS player_ids,
      GROUP_CONCAT(COALESCE(rp.nickname, u.username) ORDER BY sp.player_id SEPARATOR ', ') AS player_names
    FROM play_sessions ps
    LEFT JOIN game_details gd ON ps.detail_id = gd.detail_id
    LEFT JOIN games g ON gd.game_id = g.game_id
    LEFT JOIN game_stations gs ON gd.station_id = gs.station_id
    LEFT JOIN game_zones gz ON g.zone_id = gz.zone_id
    LEFT JOIN session_players sp ON ps.play_id = sp.play_id
    LEFT JOIN players p ON p.player_id = sp.player_id
    LEFT JOIN random_players rp ON rp.random_player_id = p.random_player_id
    LEFT JOIN users u ON u.user_id = p.user_id
    WHERE NOT EXISTS (
      SELECT 1
      FROM play_session_round_history r
      WHERE r.play_id = ps.play_id
    )
    GROUP BY ps.play_id
  `);

  for (const row of legacyRows) {
    const snapshot = {
      play_id: row.play_id,
      status: row.status,
      play_amount: row.play_amount,
      started_at: row.started_at,
      ended_at: row.ended_at,
      paused_at: row.paused_at,
      total_pause_seconds: row.total_pause_seconds,
      extra_time_count: row.extra_time_count,
      credits_used: row.credits_used,
      detail_id: row.detail_id,
      station_id: row.station_id,
      game_id: row.game_id,
      game_rule: row.game_rule,
      duration_minutes: row.duration_minutes,
      extra_time_minutes: row.extra_time_minutes,
      main_price: row.main_price,
      extra_price: row.extra_price,
      game_name: row.game_name,
      game_type: row.game_type,
      station_name: row.station_name,
      zone_id: row.zone_id,
      zone_name: row.zone_name,
      player_ids: row.player_ids ? String(row.player_ids).split(',').map((value) => Number(value)) : [],
      player_names: row.player_names ? String(row.player_names).split(', ') : []
    };

    const sessionPlayers = await query(
      'SELECT session_player_id FROM session_players WHERE play_id = ? ORDER BY session_player_id ASC',
      [row.play_id]
    );

    const targets = sessionPlayers.length > 0 ? sessionPlayers : [{ session_player_id: null }];
    for (const sessionPlayer of targets) {
      if (!sessionPlayer.session_player_id) continue;

      await query(
        `INSERT INTO play_session_round_history
          (play_id, session_player_id, round_number, event_type, status_before, status_after, snapshot_before, snapshot_after)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.play_id,
          sessionPlayer.session_player_id,
          Math.max(Number(row.play_amount || 0), 0),
          'LegacySnapshot',
          null,
          row.status || null,
          null,
          JSON.stringify(snapshot)
        ]
      );
    }
  }

  if (legacyRows.length > 0) {
  }

  process.exit(0);
}

run().catch((error) => {
  process.exit(1);
});
