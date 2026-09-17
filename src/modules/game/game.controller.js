const GameService = require('./game.service');
const { successResponse, errorResponse } = require('../../utils/response');

class GameController {
  static async getAllGames(req, res) {
    try {
      const games = await GameService.getAllGames(req.gameZone?.zoneId);
      return successResponse(res, games, 'Games fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 500);
    }
  }

  static async getGamesByZone(req, res) {
    try {
      const games = await GameService.getGamesByZone(req.params.zoneId, req.gameZone?.zoneId);
      return successResponse(res, games, 'Games fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async getGameById(req, res) {
    try {
      const game = await GameService.getGameById(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, game, 'Game fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async createGame(req, res) {
  try {
    const game = await GameService.createGame(req.body, req.gameZone.zoneId); // pass requester ID
    return successResponse(res, game, 'Game created successfully', 201);
  } catch (error) {
    return errorResponse(res, error.message, 400);
  }
}

  static async updateGame(req, res) {
    try {
      const game = await GameService.updateGame(req.params.id, req.body, req.gameZone?.zoneId);
      return successResponse(res, game, 'Game updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async deleteGame(req, res) {
    try {
      const result = await GameService.deleteGame(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, result, 'Game deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async getGameDetails(req, res) {
    try {
      const details = await GameService.getGameDetails(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, details, 'Game details fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }
}

module.exports = GameController;
