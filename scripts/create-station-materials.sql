-- Create station inventory and optionally link sessions to a material.
-- Run after game_stations and play_sessions exist.
USE gameon;

CREATE TABLE IF NOT EXISTS materials (
  material_id BIGINT(20) NOT NULL AUTO_INCREMENT,
  station_id BIGINT(20) DEFAULT NULL,
  material_name VARCHAR(100) NOT NULL,
  category VARCHAR(50) DEFAULT NULL,
  description TEXT DEFAULT NULL,
  quantity INT NOT NULL DEFAULT 1,
  status ENUM('Available', 'In Use', 'Damaged', 'Missing') NOT NULL DEFAULT 'Available',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (material_id),
  KEY idx_materials_station (station_id),
  CONSTRAINT fk_materials_station FOREIGN KEY (station_id)
    REFERENCES game_stations (station_id)
    ON DELETE SET NULL
    ON UPDATE CASCADE,
  CONSTRAINT chk_materials_quantity CHECK (quantity >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

ALTER TABLE play_sessions
  ADD COLUMN material_id BIGINT(20) DEFAULT NULL,
  ADD KEY idx_play_sessions_material (material_id),
  ADD CONSTRAINT fk_play_sessions_material FOREIGN KEY (material_id)
    REFERENCES materials (material_id)
    ON DELETE SET NULL
    ON UPDATE CASCADE;