const PlayerService = require('./player.service');
const { successResponse, errorResponse } = require('../../utils/response');

class PlayerController {
  static async getAllPlayers(req, res) {
    try {
      const players = await PlayerService.getAllPlayers();
      return successResponse(res, players, 'Players fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getPlayerById(req, res) {
    try {
      const player = await PlayerService.getPlayerById(req.params.id);
      return successResponse(res, player, 'Player fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async getPlayersByUser(req, res) {
    try {
      const players = await PlayerService.getPlayersByUser(req.params.userId);
      return successResponse(res, players, 'Players fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async getPlayersByStation(req, res) {
    try {
      const players = await PlayerService.getPlayersByStation(req.params.stationId);
      return successResponse(res, players, 'Station players fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async createPlayer(req, res) {
    try {
      const player = await PlayerService.createPlayer(req.body);
      return successResponse(res, player, 'Player created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  // New endpoint specifically for generating Random/Guest players
  static async createRandomPlayer(req, res) {
    try {
      const { station_id, nickname } = req.body;
      const player = await PlayerService.createAnonymousPlayer({ station_id, nickname });
      return successResponse(res, player, 'Random player created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async resolvePlayerForStation(req, res) {
    try {
      const { user_id, station_id, nickname } = req.body;
      const player = await PlayerService.ensureUserPlayerForStation({ user_id, station_id, nickname });
      return successResponse(res, player, 'Registered player is ready for this station', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async requestStationAssignment(req, res) {
    try {
      const request = await PlayerService.requestStationAssignment({
        userId: req.user.userId,
        playerId: req.body.player_id,
        stationId: req.body.station_id
      });
      return successResponse(res, request, 'Station assignment request sent', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getMyStationRequests(req, res) {
    try {
      const requests = await PlayerService.getStationRequestsByUser(req.user.userId);
      return successResponse(res, requests, 'Station assignment requests fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async updatePlayer(req, res) {
    try {
      const player = await PlayerService.updatePlayer(req.params.id, req.body);
      return successResponse(res, player, 'Player updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deletePlayer(req, res) {
    try {
      const result = await PlayerService.deletePlayer(req.params.id);
      return successResponse(res, result, 'Player deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deletePlayers(req, res) {
    try {
      const result = await PlayerService.deletePlayers(req.body.ids);
      return successResponse(res, result, 'Players deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getPlayerHistory(req, res) {
    try {
      const zoneId = req.gameZone?.zoneId ?? req.gameZone?.zone_id ?? null;
      const history = await PlayerService.getPlayerHistory(req.params.id, zoneId);
      return successResponse(res, history, 'Player history fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }

  static async getPlayerStats(req, res) {
    try {
      const zoneId = req.gameZone?.zoneId ?? req.gameZone?.zone_id ?? null;
      const stats = await PlayerService.getPlayerStats(req.params.id, zoneId);
      return successResponse(res, stats, 'Player stats fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 404);
    }
  }
}

module.exports = PlayerController;