const GameDetailService = require('./game-detail.service');
const { successResponse, errorResponse } = require('../../utils/response');

class GameDetailController {
  static async getAllDetails(req, res) {
    try {
      const details = await GameDetailService.getAllDetails(req.gameZone?.zoneId);
      return successResponse(res, details, 'Game details fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 500);
    }
  }

  static async getDetailById(req, res) {
    try {
      const detail = await GameDetailService.getDetailById(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, detail, 'Game detail fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async getDetailsByGame(req, res) {
    try {
      const details = await GameDetailService.getDetailsByGame(req.params.gameId, req.gameZone?.zoneId);
      return successResponse(res, details, 'Game details fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async createDetail(req, res) {
    try {
      const detail = await GameDetailService.createDetail(req.body, req.gameZone?.zoneId);
      return successResponse(res, detail, 'Game detail created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async updateDetail(req, res) {
    try {
      const detail = await GameDetailService.updateDetail(req.params.id, req.body, req.gameZone?.zoneId);
      return successResponse(res, detail, 'Game detail updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async deleteDetail(req, res) {
    try {
      const result = await GameDetailService.deleteDetail(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, result, 'Game detail deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }
}

module.exports = GameDetailController;
