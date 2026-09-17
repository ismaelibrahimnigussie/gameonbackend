const GameModel = require('./game.model');
const GameZoneModel = require('../gamezone/gamezone.model');

class GameService {
  static async getAllGames(requesterZoneId = null) {
    if (requesterZoneId) {
      return await GameModel.findByZone(requesterZoneId);
    }

    return await GameModel.findAll();
  }

  static async getGamesByZone(zoneId, requesterZoneId = null) {
    if (requesterZoneId && Number(zoneId) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }

    const zone = await GameZoneModel.findById(zoneId);
    if (!zone) {
      throw new Error('Game zone not found');
    }

    return await GameModel.findByZone(zoneId);
  }

  static async getGameById(id, requesterZoneId = null) {
    const game = await GameModel.findById(id);
    if (!game) {
      throw new Error('Game not found');
    }

    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }

    return game;
  }

  static async createGame(gameData, requesterZoneId) {
    try {
      const zoneId = Number(gameData.zone_id);
      const requesterId = Number(requesterZoneId);

      if (!zoneId) {
        throw new Error('Zone ID is required');
      }

      if (!requesterId || zoneId !== requesterId) {
        throw new Error('You can only create games for your own game zone');
      }

      const zone = await GameZoneModel.findById(zoneId);
      if (!zone) {
        throw new Error('Game zone not found');
      }

      if (!zone.is_verified && zone.is_verified !== 1) {
        throw new Error('Only verified zones can create games');
      }

      const gameName = String(gameData.game_name || '').trim();
      if (gameName.length < 3) {
        throw new Error('Game name must be at least 3 characters');
      }

      const gameId = await GameModel.create({
        zone_id: zoneId,
        game_name: gameName,
        description: gameData.description ? String(gameData.description).trim() : null,
        game_type: gameData.game_type ? String(gameData.game_type).trim() : null,
        max_players: gameData.max_players ? Number(gameData.max_players) : null
      });

      return await GameModel.findById(gameId);
    } catch (error) {
      throw error;
    }
  }

  static async updateGame(id, gameData, requesterZoneId = null) {
    const game = await GameModel.findById(id);
    if (!game) {
      throw new Error('Game not found');
    }
    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }
    await GameModel.update(id, gameData);
    return await GameModel.findById(id);
  }

  static async deleteGame(id, requesterZoneId = null) {
    const game = await GameModel.findById(id);
    if (!game) {
      throw new Error('Game not found');
    }
    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }
    await GameModel.delete(id);
    return { message: 'Game deleted successfully' };
  }

  static async getGameDetails(id, requesterZoneId = null) {
    const game = await GameModel.findById(id);
    if (!game) {
      throw new Error('Game not found');
    }
    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }
    return await GameModel.getGameDetails(id);
  }
}

module.exports = GameService;
