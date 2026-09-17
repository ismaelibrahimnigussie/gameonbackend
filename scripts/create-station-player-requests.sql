-- Create registered-player station assignment requests.
-- Run after users, players, game_stations, and games tables exist.
USE gameon;

CREATE TABLE IF NOT EXISTS station_player_requests (
  request_id BIGINT NOT NULL AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  player_id BIGINT NOT NULL,
  station_id BIGINT NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP NULL DEFAULT NULL,
  reviewed_by BIGINT NULL DEFAULT NULL,
  PRIMARY KEY (request_id),
  KEY idx_station_requests_station_status (station_id, status),
  KEY idx_station_requests_user_status (user_id, status),
  KEY idx_station_requests_player_status (player_id, status),
  CONSTRAINT fk_station_requests_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_station_requests_player FOREIGN KEY (player_id) REFERENCES players (player_id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_station_requests_station FOREIGN KEY (station_id) REFERENCES game_stations (station_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
