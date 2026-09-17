const PlayerModel = require('./player.model');
const UserModel = require('../user/user.model');
const GameModel = require('../game/game.model');
const StationModel = require('../station/station.model');

class PlayerService {
  static async getAllPlayers() {
    return await PlayerModel.findAll();
  }

  static async getPlayerById(id) {
    const player = await PlayerModel.findById(id);
    if (!player) throw new Error('Player not found');
    return player;
  }

  static async getPlayersByUser(userId) {
    const user = await UserModel.findById(userId);
    if (!user) throw new Error('User not found');
    return await PlayerModel.findByUser(userId);
  }

  static async getPlayersByStation(stationId) {
    const station = await StationModel.findById(stationId);
    if (!station) throw new Error('Station not found');
    return await PlayerModel.findByStation(stationId);
  }

  static async createPlayer(playerData) {
    const stationId = playerData.station_id;
    if (!stationId) throw new Error('Station ID is required');

    const station = await StationModel.findById(stationId);
    if (!station) throw new Error('Station not found');

    const userId = playerData.user_id ?? null;
    if (userId) {
      const user = await UserModel.findById(userId);
      if (!user) throw new Error('User not found');
    }

    const existingPlayers = await PlayerModel.findByStation(stationId);
    const nextIndex = existingPlayers.length + 1;
    const nickname = playerData.nickname?.trim() || `Player ${nextIndex}`;
    const game = await GameModel.findById(station.game_id);

    const playerId = await PlayerModel.create({
      user_id: userId,
      station_id: stationId,
      nickname,
      registered_by_zone: game?.zone_id ?? null
    });
    return await PlayerModel.findById(playerId);
  }

  static async ensureUserPlayerForStation({ user_id, station_id, nickname = null }) {
    if (!user_id || !station_id) {
      throw new Error('User ID and station ID are required');
    }

    const station = await StationModel.findById(station_id);
    if (!station) throw new Error('Station not found');

    const existingPlayer = await PlayerModel.findByUserAndStation(user_id, station_id);
    if (existingPlayer) {
      return existingPlayer;
    }

    const baseNickname = nickname?.trim() || `Player ${Date.now().toString().slice(-4)}`;
    const playerId = await PlayerModel.create({
      user_id,
      station_id,
      nickname: baseNickname
    });

    return await PlayerModel.findById(playerId);
  }

  static async requestStationAssignment({ userId, playerId, stationId }) {
    const player = await PlayerModel.findById(playerId);
    if (!player) throw new Error('Player not found');
    if (Number(player.user_id) !== Number(userId)) throw new Error('You can only request your own registered player');

    const station = await StationModel.findById(stationId);
    if (!station) throw new Error('Station not found');
    const existing = await PlayerModel.findPendingStationRequest(userId, playerId, stationId);
    if (existing) return existing;

    const requestId = await PlayerModel.createStationRequest(userId, playerId, stationId);
    return { request_id: requestId, user_id: userId, player_id: playerId, station_id: stationId, status: 'Pending' };
  }

  static async getStationRequestsByUser(userId) {
    return PlayerModel.findStationRequestsByUser(userId);
  }

  // Specifically for generating random/guest players manually
  static async createAnonymousPlayer({ station_id, nickname = null }) {
    if (!station_id) throw new Error('Station ID is required');

    const station = await StationModel.findById(station_id);
    if (!station) throw new Error('Station not found');

    const existingPlayers = await PlayerModel.findByStation(station_id);
    const playerNickname = nickname?.trim() || `Player ${existingPlayers.length + 1}`;
    const game = await GameModel.findById(station.game_id);

    const playerId = await PlayerModel.create({
      user_id: null,
      station_id,
      nickname: playerNickname,
      registered_by_zone: game?.zone_id ?? null
    });

    return await PlayerModel.findById(playerId);
  }

  static async updatePlayer(id, playerData) {
    const player = await PlayerModel.findById(id);
    if (!player) throw new Error('Player not found');
    await PlayerModel.update(id, playerData);
    return await PlayerModel.findById(id);
  }

  static async deletePlayer(id) {
    const player = await PlayerModel.findById(id);
    if (!player) throw new Error('Player not found');
    await PlayerModel.delete(id);
    return { player_id: Number(id) };
  }

  static async deletePlayers(ids = []) {
    const normalizedIds = [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter((id) => Number.isInteger(id) && id > 0))];
    if (normalizedIds.length === 0) throw new Error('At least one player ID is required');
    await PlayerModel.deleteMany(normalizedIds);
    return { deleted: normalizedIds.length, player_ids: normalizedIds };
  }

  static async getPlayerHistory(id, zoneId = null) {
    const player = await PlayerModel.findById(id);
    if (!player) throw new Error('Player not found');
    return await PlayerModel.getPlayerHistory(id, zoneId);
  }

  static async getPlayerStats(id, zoneId = null) {
    const player = await PlayerModel.findById(id);
    if (!player) throw new Error('Player not found');
    return await PlayerModel.getPlayerStats(id, zoneId);
  }
}

module.exports = PlayerService;
