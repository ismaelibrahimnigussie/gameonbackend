const GameDetailModel = require('./game-detail.model');
const GameModel = require('../game/game.model');
const StationModel = require('../station/station.model');

class GameDetailService {
  static async getAllDetails(requesterZoneId = null) {
    const details = await GameDetailModel.findAll();
    if (!requesterZoneId) return details;

    return details.filter((detail) => Number(detail.zone_id || detail.game_zone_id) === Number(requesterZoneId));
  }

  static async getDetailById(id, requesterZoneId = null) {
    const detail = await GameDetailModel.findById(id);
    if (!detail) {
      throw new Error('Game detail not found');
    }

    if (requesterZoneId) {
      const game = await GameModel.findById(detail.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    return detail;
  }

  static async getDetailsByGame(gameId, requesterZoneId = null) {
    const game = await GameModel.findById(gameId);
    if (!game) {
      throw new Error('Game not found');
    }

    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }

    return await GameDetailModel.findByGame(gameId);
  }

  static async createDetail(detailData, requesterZoneId = null) {
    const game = await GameModel.findById(detailData.game_id);
    if (!game) {
      throw new Error('Game not found');
    }

    if (requesterZoneId && Number(game.zone_id) !== Number(requesterZoneId)) {
      throw new Error('Access denied');
    }

    const station = await StationModel.findById(detailData.station_id);
    if (!station) {
      throw new Error('Station not found');
    }

    if (Number(station.game_id) !== Number(detailData.game_id)) {
      throw new Error('Station does not belong to the selected game');
    }

    const detailId = await GameDetailModel.create(detailData);
    return await GameDetailModel.findById(detailId);
  }

  static async updateDetail(id, detailData, requesterZoneId = null) {
    const detail = await GameDetailModel.findById(id);
    if (!detail) {
      throw new Error('Game detail not found');
    }

    const targetGameId = detailData.game_id ?? detail.game_id;
    const targetStationId = detailData.station_id ?? detail.station_id;

    const game = await GameModel.findById(targetGameId);
    if (!game) {
      throw new Error('Game not found');
    }

    if (requesterZoneId) {
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    const station = await StationModel.findById(targetStationId);
    if (!station) {
      throw new Error('Station not found');
    }

    if (Number(station.game_id) !== Number(targetGameId)) {
      throw new Error('Station does not belong to the selected game');
    }

    await GameDetailModel.update(id, {
      ...detailData,
      game_id: targetGameId,
      station_id: targetStationId
    });
    return await GameDetailModel.findById(id);
  }

  static async deleteDetail(id, requesterZoneId = null) {
    const detail = await GameDetailModel.findById(id);
    if (!detail) {
      throw new Error('Game detail not found');
    }

    if (requesterZoneId) {
      const game = await GameModel.findById(detail.game_id);
      if (!game || Number(game.zone_id) !== Number(requesterZoneId)) {
        throw new Error('Access denied');
      }
    }

    await GameDetailModel.delete(id);
    return { message: 'Game detail deleted successfully' };
  }
}

module.exports = GameDetailService;
