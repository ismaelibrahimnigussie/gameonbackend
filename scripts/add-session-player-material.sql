-- Associate one selected station material with each player in a play session.
USE gameon;

ALTER TABLE session_players
  ADD COLUMN material_id BIGINT(20) DEFAULT NULL,
  ADD KEY idx_session_players_material (material_id),
  ADD CONSTRAINT fk_session_players_material FOREIGN KEY (material_id)
    REFERENCES materials (material_id)
    ON DELETE SET NULL
    ON UPDATE CASCADE;
