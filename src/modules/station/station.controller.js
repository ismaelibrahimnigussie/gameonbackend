const StationService = require('./station.service');
const { successResponse, errorResponse } = require('../../utils/response');

class StationController {
  static async getAllStations(req, res) {
    try {
      const stations = await StationService.getAllStations(req.gameZone?.zoneId);
      return successResponse(res, stations, 'Stations fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 500);
    }
  }

  static async getStationsByGame(req, res) {
    try {
      const stations = await StationService.getStationsByGame(req.params.gameId, req.gameZone?.zoneId);
      return successResponse(res, stations, 'Stations fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async getStationById(req, res) {
    try {
      const station = await StationService.getStationById(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, station, 'Station fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async getStationByQR(req, res) {
    try {
      const station = await StationService.getStationByQR(req.params.qrCode, req.gameZone?.zoneId);
      return successResponse(res, station, 'Station fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async createStation(req, res) {
    try {
      const station = await StationService.createStation(req.body, req.gameZone?.zoneId);
      return successResponse(res, station, 'Station created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async updateStation(req, res) {
    try {
      const station = await StationService.updateStation(req.params.id, req.body, req.gameZone?.zoneId);
      return successResponse(res, station, 'Station updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async updateStationStatus(req, res) {
    try {
      const { status } = req.body;
      const station = await StationService.updateStationStatus(req.params.id, status, req.gameZone?.zoneId);
      return successResponse(res, station, 'Station status updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async deleteStation(req, res) {
    try {
      const result = await StationService.deleteStation(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, result, 'Station deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async getStationDetails(req, res) {
    try {
      const details = await StationService.getStationDetails(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, details, 'Station details fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async getStationMaterials(req, res) {
    try {
      const materials = await StationService.getStationMaterials(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, materials, 'Station materials fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 404);
    }
  }

  static async createStationMaterial(req, res) {
    try {
      const material = await StationService.createStationMaterial(req.params.id, req.body, req.gameZone?.zoneId);
      return successResponse(res, material, 'Station material created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async updateStationMaterial(req, res) {
    try {
      const material = await StationService.updateStationMaterial(req.params.materialId, req.body, req.gameZone?.zoneId);
      return successResponse(res, material, 'Station material updated successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async deleteStationMaterial(req, res) {
    try {
      const result = await StationService.deleteStationMaterial(req.params.materialId, req.gameZone?.zoneId);
      return successResponse(res, result, 'Station material deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async assignPlayerToStation(req, res) {
    try {
      const result = await StationService.assignPlayerToStation(req.params.id, req.body, req.gameZone?.zoneId);
      return successResponse(res, result, 'Player assigned successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async getStationRequests(req, res) {
    try {
      const requests = await StationService.getStationRequests(req.gameZone?.zoneId);
      return successResponse(res, requests, 'Station requests fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async reviewStationRequest(req, res) {
    try {
      const result = await StationService.reviewStationRequest(
        req.params.requestId,
        req.body.status,
        req.gameZone?.zoneId,
        req.gameZone?.zoneId
      );
      return successResponse(res, result, `Station request ${req.body.status.toLowerCase()}`);
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async getReplacementPlayers(req, res) {
    try {
      const result = await StationService.getReplacementPlayers(req.params.id, req.query?.session_id, req.gameZone?.zoneId);
      return successResponse(res, result, 'Replacement players fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async transferPlayerToStation(req, res) {
    try {
      const result = await StationService.transferPlayerToStation(req.params.id, req.body, req.gameZone?.zoneId);
      return successResponse(res, result, 'Player transferred successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async startSession(req, res) {
    try {
      const result = await StationService.startSession(req.params.id, req.body, req.gameZone?.zoneId);
      return successResponse(res, result, 'Session started successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }
}

module.exports = StationController;
