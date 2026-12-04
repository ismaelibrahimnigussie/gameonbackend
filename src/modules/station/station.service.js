const StationModel = require('./station.model');
const GameModel = require('../game/game.model');
const PlayerModel = require('../player/player.model');
const PlayModel = require('../play/play.model');
const { resolvePlayerMaterials } = require('./material-selection');
const { transaction } = require('../../config/database');

const normalizeStationStatus = (status) => {
  if (status === undefined || status === null || status === '') return 'Available';
  const value = String(status).trim().toLowerCase();
  if (value === 'active' || value === 'available') return 'Available';
  if (value === 'maintenance') return 'Maintenance';
  if (value === 'offline' || value === 'occupied') return 'Occupied';
  return 'Available';
};

const denormalizeStationStatus = (status) => {
  if (status === 'Available') return 'active';
  if (status === 'Maintenance') return 'maintenance';
  if (status === 'Occupied') return 'offline';
  return status;
};

class StationService {
  static async getAllStations(requesterZoneId = null) {
    if (requesterZoneId) {
      const stations = await StationModel.findByZone(requesterZoneId);
      return stations.map((station) => ({
        ...station,
        status: denormalizeStationStatus(station.status),
        qr_code: `STATION-${station.station_id}`
      }));
    }

    const stations = await StationModel.findAll();
    return stations.map((station) => ({
      ...station,
      status: denormalizeStationStatus(station.status),
      qr_code: `STATION-${station.station_id}`
    }));
  }

  static async getStationsByGame(gameId, requesterZoneId = null) {
    const game = await GameModel.findById(gameId);
    if (!game) throw new Error('Game not found');
    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }
    const stations = await StationModel.findByGame(gameId);
    return stations.map((station) => ({
      ...station,
      status: denormalizeStationStatus(station.status),
      qr_code: `STATION-${station.station_id}`
    }));
  }

  static async getStationById(id, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');
    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }
    return {
      ...station,
      status: denormalizeStationStatus(station.status),
      qr_code: `STATION-${station.station_id}`
    };
  }

  static async getStationByQR(qrCode, requesterZoneId = null) {
    const station = await StationModel.findByQR(qrCode);
    if (!station) throw new Error('Station not found');
    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }
    return {
      ...station,
      status: denormalizeStationStatus(station.status),
      qr_code: `STATION-${station.station_id}`
    };
  }

  static async createStation(stationData, requesterZoneId = null) {
    const gameId = Number(stationData?.game_id ?? stationData?.gameId ?? stationData?.game ?? 0);
    const stationName = String(stationData?.station_name ?? stationData?.stationName ?? '').trim();
    const status = normalizeStationStatus(stationData?.status);

    if (!gameId || Number.isNaN(gameId)) {
      throw new Error('Game ID is required');
    }
    if (!stationName || stationName.length < 2) {
      throw new Error('Station name is required');
    }

    const game = await GameModel.findById(gameId);
    if (!game) throw new Error('Game not found');
    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }

    const stationId = await StationModel.create({
      ...stationData,
      game_id: gameId,
      station_name: stationName,
      status
    });
    const station = await StationModel.findById(stationId);
    return {
      ...station,
      status: denormalizeStationStatus(station.status),
      qr_code: `STATION-${station.station_id}`
    };
  }

  static async updateStation(id, stationData, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');

    const targetGameId = stationData.game_id ?? station.game_id;
    if (targetGameId !== undefined && targetGameId !== null) {
      const targetGame = await GameModel.findById(targetGameId);
      if (!targetGame) throw new Error('Game not found');
      if (requesterZoneId && Number(targetGame.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    if (requesterZoneId) {
      const currentGame = await GameModel.findById(station.game_id);
      if (!currentGame || Number(currentGame.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    await StationModel.update(id, {
      ...stationData,
      game_id: targetGameId,
      status: stationData.status ? normalizeStationStatus(stationData.status) : station.status
    });
    const updated = await StationModel.findById(id);
    return {
      ...updated,
      status: denormalizeStationStatus(updated.status),
      qr_code: `STATION-${updated.station_id}`
    };
  }

  static async updateStationStatus(id, status, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');
    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }
    await StationModel.updateStatus(id, normalizeStationStatus(status));
    const updated = await StationModel.findById(id);
    return {
      ...updated,
      status: denormalizeStationStatus(updated.status),
      qr_code: `STATION-${updated.station_id}`
    };
  }

  static async deleteStation(id, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');
    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    await transaction(async (connection) => {
      const [details] = await connection.execute(
        'SELECT detail_id FROM game_details WHERE station_id = ?',
        [id]
      );
      const detailIds = details.map((detail) => detail.detail_id).filter(Boolean);

      let playIds = [];
      if (detailIds.length > 0) {
        const detailPlaceholders = detailIds.map(() => '?').join(', ');
        const [sessions] = await connection.execute(
          `SELECT play_id FROM play_sessions WHERE detail_id IN (${detailPlaceholders})`,
          detailIds
        );
        playIds = sessions.map((session) => session.play_id).filter(Boolean);
      }

      if (playIds.length > 0) {
        const playPlaceholders = playIds.map(() => '?').join(', ');
        await connection.execute(
          `DELETE FROM credit_transactions WHERE play_id IN (${playPlaceholders})`,
          playIds
        );
        await connection.execute(
          `DELETE FROM session_players WHERE play_id IN (${playPlaceholders})`,
          playIds
        );
        await connection.execute(
          `DELETE FROM play_sessions WHERE play_id IN (${playPlaceholders})`,
          playIds
        );
      }

      if (detailIds.length > 0) {
        const detailPlaceholders = detailIds.map(() => '?').join(', ');
        await connection.execute(
          `DELETE FROM game_details WHERE detail_id IN (${detailPlaceholders})`,
          detailIds
        );
      }

      await connection.execute('UPDATE players SET station_id = NULL WHERE station_id = ?', [id]);
      await connection.execute('DELETE FROM game_stations WHERE station_id = ?', [id]);
    });

    return { message: 'Station deleted successfully' };
  }

  static async getStationDetails(id, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');
    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }
    return StationModel.getStationDetails(id);
  }

  static async assertStationAccess(stationId, requesterZoneId = null) {
    const station = await StationModel.findById(stationId);
    if (!station) throw new Error('Station not found');
    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }
    return station;
  }

  static async getStationMaterials(stationId, requesterZoneId = null) {
    await this.assertStationAccess(stationId, requesterZoneId);
    return StationModel.findMaterialsByStation(stationId);
  }

  static async createStationMaterial(stationId, materialData, requesterZoneId = null) {
    await this.assertStationAccess(stationId, requesterZoneId);
    const materialName = String(materialData?.material_name || '').trim();
    const quantity = Number(materialData?.quantity ?? 1);
    const status = materialData?.status || 'Available';

    if (!materialName || materialName.length > 100) {
      throw new Error('Material name is required and must be 100 characters or fewer');
    }
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new Error('Quantity must be a non-negative integer');
    }
    if (!['Available', 'In Use', 'Damaged', 'Missing'].includes(status)) {
      throw new Error('Invalid material status');
    }

    const materialId = await StationModel.createMaterial({
      station_id: stationId,
      material_name: materialName,
      category: materialData.category ? String(materialData.category).trim() : null,
      description: materialData.description ? String(materialData.description).trim() : null,
      quantity,
      status
    });
    return StationModel.findMaterialById(materialId);
  }

  static async updateStationMaterial(materialId, materialData, requesterZoneId = null) {
    const material = await StationModel.findMaterialById(materialId);
    if (!material) throw new Error('Material not found');
    await this.assertStationAccess(material.station_id, requesterZoneId);

    const updates = { ...materialData };
    if (updates.material_name !== undefined) {
      updates.material_name = String(updates.material_name).trim();
      if (!updates.material_name || updates.material_name.length > 100) {
        throw new Error('Material name is required and must be 100 characters or fewer');
      }
    }
    if (updates.quantity !== undefined) {
      updates.quantity = Number(updates.quantity);
      if (!Number.isInteger(updates.quantity) || updates.quantity < 0) {
        throw new Error('Quantity must be a non-negative integer');
      }
    }
    if (updates.status !== undefined && !['Available', 'In Use', 'Damaged', 'Missing'].includes(updates.status)) {
      throw new Error('Invalid material status');
    }
    for (const field of ['category', 'description']) {
      if (updates[field] !== undefined) updates[field] = updates[field] ? String(updates[field]).trim() : null;
    }

    await StationModel.updateMaterial(materialId, updates);
    return StationModel.findMaterialById(materialId);
  }

  static async deleteStationMaterial(materialId, requesterZoneId = null) {
    const material = await StationModel.findMaterialById(materialId);
    if (!material) throw new Error('Material not found');
    await this.assertStationAccess(material.station_id, requesterZoneId);
    await StationModel.deleteMaterial(materialId);
    return { material_id: Number(materialId), message: 'Material deleted successfully' };
  }

  static async getRequiredPlayerCount(station, detail = null, sessionData = {}) {
    const game = await GameModel.findById(station.game_id);
    const requestedCount = Number(sessionData.player_count || 0);
    const detailCount = Number(detail?.max_players ?? detail?.maxPlayers ?? 0);
    const gameCount = Number(game?.max_players ?? 0);

    return Math.max(
      Number.isFinite(requestedCount) && requestedCount > 0 ? requestedCount : 0,
      Number.isFinite(detailCount) && detailCount > 0 ? detailCount : 0,
      Number.isFinite(gameCount) && gameCount > 0 ? gameCount : 0,
      1
    );
  }

  static async getReplacementPlayers(id, sessionId = null, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');

    const game = await GameModel.findById(station.game_id);
    if (!game) throw new Error('Game not found');
    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }

    let session = null;
    if (sessionId) {
      session = await PlayModel.findById(sessionId);
      if (!session) throw new Error('Play session not found');
      if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    const players = await PlayerModel.findByZone(game.zone_id);
    const candidates = [];

    for (const candidate of players) {
      const isRandomPlayer = candidate.random_player_id != null || candidate.user_id == null;
      if (!isRandomPlayer) continue;

      const activeSessions = await PlayModel.getPlayerActiveSessions(candidate.player_id);

      candidates.push({
        player_id: candidate.player_id,
        nickname: candidate.nickname || candidate.username || `Player ${candidate.player_id}`,
        username: candidate.username || null,
        station_id: candidate.station_id ?? null,
        has_unfinished_session: activeSessions.length > 0,
        unfinished_session_id: activeSessions[0]?.play_id ?? null
      });
    }

    return {
      station_id: station.station_id,
      session_id: session?.play_id ?? null,
      players: candidates
    };
  }

  // --- NEW METHODS FOR PLAYER ASSIGNMENT & STARTING SESSIONS ---

  static async resolveRandomPlayerForStation(station, nickname = null, excludedPlayerIds = new Set()) {
    const game = await GameModel.findById(station.game_id);
    if (!game) throw new Error('Game not found');

    const players = await PlayerModel.findByZone(game.zone_id);
    const availablePlayers = [];
    const excluded = new Set(Array.from(excludedPlayerIds || []).map((value) => String(value)));

    for (const player of players) {
      if (excluded.has(String(player.player_id))) continue;

      const isRandomPlayer = player.random_player_id != null || player.user_id == null;
      if (!isRandomPlayer) continue;

      const playerStationId = player.station_id == null ? null : Number(player.station_id);
      const matchesStation = playerStationId === null || playerStationId === Number(station.station_id);
      if (!matchesStation) continue;

      const activeSessions = await PlayModel.getPlayerActiveSessions(player.player_id);
      if (activeSessions.length === 0) availablePlayers.push(player);
    }

    const selectedPlayer = availablePlayers.sort(() => 0.5 - Math.random())[0];
    if (selectedPlayer) {
      const updateData = { station_id: station.station_id };
      if (nickname?.trim()) updateData.nickname = nickname.trim();
      await PlayerModel.update(selectedPlayer.player_id, updateData);
      return PlayerModel.findById(selectedPlayer.player_id);
    }

    const stationPlayers = await PlayerModel.findByStation(station.station_id);
    const stationGame = await GameModel.findById(station.game_id);
    const playerId = await PlayerModel.create({
      user_id: null,
      station_id: station.station_id,
      nickname: nickname?.trim() || `Player ${stationPlayers.length + 1}`,
      registered_by_zone: stationGame?.zone_id ?? null
    });

    return PlayerModel.findById(playerId);
  }

  static async resolveRandomPlayersForStation(station, count = 1, nicknames = [], excludedPlayerIds = new Set()) {
    const total = Math.max(Number(count) || 1, 1);
    const assignedPlayers = [];
    const excluded = new Set(Array.from(excludedPlayerIds || []).map((value) => String(value)));

    for (let index = 0; index < total; index += 1) {
      const player = await this.resolveRandomPlayerForStation(station, nicknames[index] || null, excluded);
      if (!player) break;
      excluded.add(String(player.player_id));
      assignedPlayers.push(player);
    }

    return assignedPlayers;
  }

  static async assignPlayerToStation(id, playerData, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');

    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    const playerId = typeof playerData === 'object' ? playerData.player_id : playerData;
    const userId = typeof playerData === 'object' ? playerData.user_id : null;
    const nickname = typeof playerData === 'object' ? playerData.nickname : null;

    if (userId) {
      const existingPlayer = await PlayerModel.findByUserAndStation(userId, id);
      if (existingPlayer) return existingPlayer;

      const createdId = await PlayerModel.create({
        user_id: userId,
        station_id: id,
        nickname: nickname?.trim() || `Player ${Date.now().toString().slice(-4)}`
      });
      return PlayerModel.findById(createdId);
    }

    if (!playerId) {
      const requestedCount = Math.max(Number(playerData?.player_count || 1), 1);
      const nicknameList = Array.isArray(playerData?.player_nicknames)
        ? playerData.player_nicknames.map((value) => String(value || '').trim())
        : [];

      if (requestedCount <= 1) {
        return this.resolveRandomPlayerForStation(station, nicknameList[0] || nickname);
      }

      const assignedPlayers = await this.resolveRandomPlayersForStation(station, requestedCount, nicknameList);
      return {
        assigned_player_ids: assignedPlayers.map((player) => player.player_id),
        assigned_players: assignedPlayers.map((player) => ({
          player_id: player.player_id,
          nickname: player.nickname || null
        })),
        player_count: assignedPlayers.length
      };
    }

    const player = await StationModel.findPlayerById(playerId);
    if (!player) throw new Error('Player not found');

    await StationModel.assignPlayer(playerId, id);
    return PlayerModel.findById(playerId);
  }

  static async getStationRequests(requesterZoneId) {
    return StationModel.findStationRequests(requesterZoneId);
  }

  static async reviewStationRequest(requestId, status, requesterZoneId, reviewerId) {
    const request = await StationModel.findStationRequest(requestId);
    if (!request) throw new Error('Station assignment request not found');
    const stationGame = await GameModel.findById((await StationModel.findById(request.station_id)).game_id);
    if (!stationGame || Number(stationGame.zone_id) !== Number(requesterZoneId)) throw new Error('Access denied');
    if (!['Approved', 'Rejected'].includes(status)) throw new Error('Invalid request status');

    if (status === 'Approved') {
      const activeSession = await StationModel.findActiveSessionByStation(request.station_id);
      if (activeSession) throw new Error('Station already has an active session');
      await StationModel.assignPlayer(request.player_id, request.station_id);
    }
    await StationModel.updateStationRequest(requestId, status, reviewerId);
    return { ...request, status };
  }

  static async transferPlayerToStation(id, transferData, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');

    const stationGame = await GameModel.findById(station.game_id);
    if (!stationGame) throw new Error('Game not found');

    const destinationDetail = await StationModel.findDetailByStation(id);
    if (!destinationDetail) {
      throw new Error('Destination station does not have a configured game detail');
    }

    const destinationActiveSession = await StationModel.findActiveSessionByStation(id);
    if (destinationActiveSession) {
      throw new Error('Destination station already has an active session');
    }

    if (requesterZoneId) {
      if (Number(stationGame.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    const playerId = Number(transferData?.player_id);
    const sessionId = transferData?.session_id ? Number(transferData.session_id) : null;
    const replacementPlayerId = transferData?.replacement_player_id ? Number(transferData.replacement_player_id) : null;

    if (!Number.isFinite(playerId) || playerId <= 0) {
      throw new Error('Player ID is required');
    }
    const [materialId] = await resolvePlayerMaterials(id, [playerId], [transferData?.material_id]);

    const player = await StationModel.findPlayerById(playerId);
    if (!player) throw new Error('Player not found');

    if (requesterZoneId && player.station_id != null) {
      const currentStation = await StationModel.findById(player.station_id);
      if (!currentStation) throw new Error('Access denied');
      const currentGame = await GameModel.findById(currentStation.game_id);
      if (!currentGame || Number(currentGame.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    const sessionReplacement = {};
    let sourceStation = null;
    if (sessionId) {
      const session = await PlayModel.findById(sessionId);
      if (!session) throw new Error('Play session not found');
      if (requesterZoneId && Number(session.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }

      const sessionPlayerIds = String(session.player_ids || '')
        .split(',')
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isFinite(value) && value > 0);

      if (!sessionPlayerIds.includes(playerId)) {
        throw new Error('Player does not belong to this session');
      }

      const status = String(session.status || '').toLowerCase();
      const detail = await StationModel.findDetailById(session.detail_id);
      const elapsedSeconds = Number(session.elapsed_seconds || 0);
      const baseDuration = Number(detail?.duration_minutes || 0) * 60;
      const extraDuration = Number(detail?.extra_time_minutes || detail?.duration_minutes || 0) * 60;
      const totalDuration = baseDuration + (Number(session.extra_time_count || 0) * extraDuration);
      const timeExpired = elapsedSeconds >= totalDuration && totalDuration > 0;

      if (status === 'playing' && !timeExpired) {
        throw new Error('Session must finish before transferring a player');
      }

      if (detail?.station_id) {
        sourceStation = await StationModel.findById(detail.station_id);
        if (!sourceStation) throw new Error('Source station not found');

        let replacementPlayer = null;
        if (replacementPlayerId) {
          replacementPlayer = await StationModel.findPlayerById(replacementPlayerId);
          if (!replacementPlayer) throw new Error('Replacement player not found');

          const replacementSessions = await PlayModel.getPlayerActiveSessions(replacementPlayer.player_id);
          if (replacementSessions.length > 0) {
            throw new Error('Replacement player is already in an active session');
          }

          const replacementIsRandom = replacementPlayer.random_player_id != null || replacementPlayer.user_id == null;
          if (!replacementIsRandom) {
            throw new Error('Replacement player must be a random player');
          }

          const replacementStation = replacementPlayer.station_id ? await StationModel.findById(replacementPlayer.station_id) : null;
          const replacementZone = replacementStation ? await GameModel.findById(replacementStation.game_id) : stationGame;
          if (!replacementZone || Number(replacementZone.zone_id) !== Number(stationGame.zone_id)) {
            throw new Error('Replacement player must belong to this game zone');
          }

          if (Number(replacementPlayer.player_id) === playerId) {
            throw new Error('Replacement player cannot be the same player being moved');
          }
        } else {
          replacementPlayer = await this.resolveRandomPlayerForStation(sourceStation, null, new Set([playerId]));
        }

        if (!replacementPlayer) {
          throw new Error('Unable to find a replacement player for the original station');
        }

        sessionReplacement.player = replacementPlayer;
        sessionReplacement.station_id = sourceStation.station_id;
      }
    }

    const result = await transaction(async (connection) => {
      if (player.station_id == null || Number(player.station_id) !== Number(id)) {
        await connection.execute('UPDATE players SET station_id = ? WHERE player_id = ?', [id, playerId]);
      }

      let pendingSessionId = null;
      if (sessionId && sessionReplacement.player) {
        if (sessionReplacement.station_id) {
          await connection.execute(
            'UPDATE players SET station_id = ? WHERE player_id = ?',
            [sessionReplacement.station_id, sessionReplacement.player.player_id]
          );
        }
        const [updateResult] = await connection.execute(
          'UPDATE session_players SET left_at = NOW() WHERE play_id = ? AND player_id = ? AND left_at IS NULL LIMIT 1',
          [sessionId, playerId]
        );

        if (!updateResult || updateResult.affectedRows === 0) {
          throw new Error('Unable to replace the moved player in the session');
        }

        await connection.execute(
          'INSERT INTO session_players (play_id, player_id) VALUES (?, ?)',
          [sessionId, sessionReplacement.player.player_id]
        );
      }

      if (sessionId) {
        const [sessionInsert] = await connection.execute(
          `INSERT INTO play_sessions (detail_id, credits_used, play_amount, status, started_at, total_pause_seconds, paused_at)
           VALUES (?, 0, 1, 'Waiting', NOW(), 0, NULL)`,
          [destinationDetail.detail_id]
        );
        pendingSessionId = sessionInsert.insertId;

        await connection.execute(
          'INSERT INTO session_players (play_id, player_id, material_id) VALUES (?, ?, ?)',
          [pendingSessionId, playerId, materialId]
        );
      }

      return {
        previous_station_id: player.station_id ?? null,
        station_id: Number(id),
        session_id: sessionId ?? null,
        pending_session: pendingSessionId
          ? {
              play_id: pendingSessionId,
              detail_id: destinationDetail.detail_id,
              station_id: destinationDetail.station_id,
              status: 'Waiting',
              player_count: 1,
              players: [
                {
                  player_id: playerId,
                  nickname: player.nickname || null
                }
              ]
            }
          : null,
        replacement_player: sessionReplacement.player
          ? {
              player_id: sessionReplacement.player.player_id,
              nickname: sessionReplacement.player.nickname || null,
              station_id: sessionReplacement.station_id
            }
          : null
      };
    });

    const updatedPlayer = await PlayerModel.findById(playerId);
    return {
      ...updatedPlayer,
      ...result,
      transferred: true,
      message: result.replacement_player
        ? 'Player transferred and replacement added to the original session'
        : 'Player transferred successfully'
    };
  }

  static async startSession(id, sessionData, requesterZoneId = null) {
    const station = await StationModel.findById(id);
    if (!station) throw new Error('Station not found');

    if (requesterZoneId) {
      const game = await GameModel.findById(station.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    const activeSession = await StationModel.findActiveSessionByStation(id);
    if (activeSession) {
      throw new Error('This station already has an active session. Finish or cancel it before starting another session.');
    }

    const { detail_id, player_ids, credits_used, play_amount } = sessionData;

    // 1. Resolve Game Detail
    let targetDetail = null;
    if (detail_id) {
      targetDetail = await StationModel.findDetailById(detail_id);
      if (!targetDetail || Number(targetDetail.station_id) !== Number(id)) {
        throw new Error('The provided game detail does not belong to this station.');
      }
    } else {
      targetDetail = await StationModel.findDetailByStation(id);
      if (!targetDetail) {
        throw new Error('No game details found for this station. Please configure game details first.');
      }
    }

    const requiredPlayerCount = await this.getRequiredPlayerCount(station, targetDetail, sessionData);
    const explicitPlayerIds = Array.isArray(player_ids)
      ? [...new Set(player_ids.map((value) => Number(value)).filter((value) => Number.isFinite(value) && value > 0))]
      : [];
    const nicknameList = Array.isArray(sessionData.player_nicknames)
      ? sessionData.player_nicknames.map((value) => String(value || '').trim())
      : [];

    let finalPlayerIds = explicitPlayerIds.slice(0, requiredPlayerCount);
    if (finalPlayerIds.length < requiredPlayerCount) {
      const missingCount = requiredPlayerCount - finalPlayerIds.length;
      const generatedPlayers = await this.resolveRandomPlayersForStation(
        station,
        missingCount,
        nicknameList.slice(finalPlayerIds.length),
        new Set(finalPlayerIds)
      );
      finalPlayerIds = [
        ...finalPlayerIds,
        ...generatedPlayers.map((player) => player.player_id)
      ];
    }

    const playerMaterialIds = await resolvePlayerMaterials(id, finalPlayerIds, sessionData.player_material_ids);

    // 2. Create Play Session
    const playId = await StationModel.createPlaySession(
      targetDetail.detail_id, 
      credits_used || 0, 
      play_amount || 0, 
      'Playing'
    );

    // 3. Map Players to the Session
    const assignedPlayers = [];
    if (finalPlayerIds.length > 0) {
      for (const pid of finalPlayerIds) {
        const player = await StationModel.findPlayerById(pid);
        if (player) {
          const playerIndex = finalPlayerIds.indexOf(pid);
          await StationModel.addPlayerToSession(playId, pid, playerMaterialIds[playerIndex] ?? null);
          assignedPlayers.push({ player_id: player.player_id, nickname: player.nickname || null });
          
          // Auto-assign player to station if they aren't assigned yet
          if (!player.station_id || Number(player.station_id) !== Number(id)) {
             await StationModel.assignPlayer(pid, id);
          }
        }
      }
    }

    // 4. Update Station Status to Occupied
    await StationModel.updateStatus(id, 'Occupied');

    return {
      play_id: playId,
      assigned_player_ids: assignedPlayers.map((player) => player.player_id),
      assigned_players: assignedPlayers,
      player_count: assignedPlayers.length,
      message: 'Play session started successfully'
    };
  }
}

module.exports = StationService;
