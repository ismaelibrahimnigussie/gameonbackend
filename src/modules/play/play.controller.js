const PlayService = require('./play.service');
const { successResponse, errorResponse } = require('../../utils/response');

class PlayController {
  static async getAllSessions(req, res) {
    try {
      const sessions = await PlayService.getAllSessions();
      return successResponse(res, sessions, 'Sessions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getSessionById(req, res) {
    try {
      const session = await PlayService.getSessionById(req.params.id);
      return successResponse(res, session, 'Session fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getSessionsByPlayer(req, res) {
    try {
      const sessions = await PlayService.getSessionsByPlayer(req.params.playerId);
      return successResponse(res, sessions, 'Player sessions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getSessionsByStation(req, res) {
    try {
      const sessions = await PlayService.getSessionsByStation(req.params.stationId);
      return successResponse(res, sessions, 'Station sessions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getSessionsByZone(req, res) {
    try {
      const sessions = await PlayService.getSessionsByZone(req.params.zoneId);
      return successResponse(res, sessions, 'Zone sessions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getZoneSessions(req, res) {
    try {
      const sessions = await PlayService.getSessionsByZone(req.gameZone?.zoneId, req.gameZone?.zoneId);
      return successResponse(res, sessions, 'Zone sessions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async createSession(req, res) {
    try {
      const session = await PlayService.createSession(req.body);
      return successResponse(res, session, 'Session created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async startSession(req, res) {
    try {
      const session = await PlayService.startSession(req.params.id);
      return successResponse(res, session, 'Session started successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async pauseSession(req, res) {
    try {
      const session = await PlayService.pauseSession(req.params.id);
      return successResponse(res, session, 'Session paused successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async resumeSession(req, res) {
    try {
      const session = await PlayService.resumeSession(req.params.id);
      return successResponse(res, session, 'Session resumed successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async createZoneSession(req, res) {
    try {
      const session = await PlayService.createSession(req.body, req.gameZone?.zoneId);
      return successResponse(res, session, 'Session created successfully', 201);
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async startZoneSession(req, res) {
    try {
      const session = await PlayService.startSession(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Session started successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async pauseZoneSession(req, res) {
    try {
      const session = await PlayService.pauseSession(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Session paused successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async resumeZoneSession(req, res) {
    try {
      const session = await PlayService.resumeSession(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Session resumed successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async requestEndZoneSession(req, res) {
    try {
      const session = await PlayService.requestEndSession(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Session is awaiting payment');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async endZoneSession(req, res) {
    try {
      const zoneId = req.gameZone?.zoneId;
      const { winAmount, payment_amount, payment_method, payment_provider, transaction_reference, sender_name, notes, payment_timing } = req.body;
      const session = await PlayService.endSession(req.params.id, winAmount, zoneId, {
        amount: payment_amount,
        payment_method,
        payment_provider,
        transaction_reference,
        sender_name,
        notes,
        payment_timing
      });
      return successResponse(res, session, 'Play session ended successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async addZonePayment(req, res) {
    try {
      const { payment_amount, payment_method, payment_provider, transaction_reference, sender_name, notes } = req.body;
      const session = await PlayService.addPayment(req.params.id, {
        amount: payment_amount,
        payment_method,
        payment_provider,
        transaction_reference,
        sender_name,
        notes
      }, req.gameZone?.zoneId);
      return successResponse(res, session, 'Payment recorded successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async payZonePlayerRounds(req, res) {
    try {
      const { player_id, round_numbers, payment_amount, payment_method, payment_provider, transaction_reference, sender_name, notes } = req.body;
      const session = await PlayService.payPlayerRounds(req.params.id, player_id, round_numbers, {
        amount: payment_amount,
        payment_method,
        payment_provider,
        transaction_reference,
        sender_name,
        notes
      }, req.gameZone?.zoneId);
      return successResponse(res, session, 'Player round payment recorded successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async cancelZoneSession(req, res) {
    try {
      const zoneId = req.gameZone?.zoneId;
      const session = await PlayService.cancelSession(req.params.id, zoneId);
      return successResponse(res, session, 'Session cancelled successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async claimZoneSession(req, res) {
    try {
      const session = await PlayService.getSessionById(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Session claim fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async getZoneSessionDetails(req, res) {
    try {
      const session = await PlayService.getSessionById(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Session details fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async getZoneSessionStats(req, res) {
    try {
      const stats = await PlayService.getSessionStats(req.gameZone?.zoneId);
      return successResponse(res, stats, 'Session statistics fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async endSession(req, res) {
    try {
      const { winAmount } = req.body;
      const session = await PlayService.endSession(req.params.id, winAmount);
      return successResponse(res, session, 'Play session ended successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async cancelSession(req, res) {
    try {
      const session = await PlayService.cancelSession(req.params.id);
      return successResponse(res, session, 'Session cancelled successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deleteSession(req, res) {
    try {
      const result = await PlayService.deleteSession(req.params.id);
      return successResponse(res, result, 'Session deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async deleteSessions(req, res) {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids : [];
      const result = await PlayService.deleteSessions(ids);
      return successResponse(res, result, 'Sessions deleted successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getSessionDetails(req, res) {
    try {
      const session = await PlayService.getSessionDetails(req.params.id);
      return successResponse(res, session, 'Session details fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getActiveSessions(req, res) {
    try {
      const sessions = await PlayService.getActiveSessions();
      return successResponse(res, sessions, 'Active sessions fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async getSessionStats(req, res) {
    try {
      const stats = await PlayService.getSessionStats();
      return successResponse(res, stats, 'Session statistics fetched successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async continueSession(req, res) {
    try {
      const session = await PlayService.continueSession(req.params.id);
      return successResponse(res, session, 'Next round started successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async continueZoneSession(req, res) {
    try {
      const zoneId = req.gameZone?.zoneId;
      const session = await PlayService.continueSession(
        req.params.id,
        zoneId,
        req.body?.round_results || [],
        { allowEarlyFlexibleAdvance: req.body?.allow_early_flexible_advance === true }
      );
      return successResponse(res, session, 'Next round started successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async addExtraTime(req, res) {
    try {
      const session = await PlayService.addExtraTime(req.params.id);
      return successResponse(res, session, 'Extra time added successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async addZoneExtraTime(req, res) {
    try {
      const session = await PlayService.addExtraTime(req.params.id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Extra time added successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async addPlayerToSession(req, res) {
    try {
      const { player_id, material_id } = req.body;
      const session = await PlayService.addPlayerToSession(req.params.id, player_id, null, material_id);
      return successResponse(res, session, 'Player added to session successfully');
    } catch (error) {
      return errorResponse(res, error.message, 400);
    }
  }

  static async addZonePlayerToSession(req, res) {
    try {
      const { player_id, material_id } = req.body;
      const session = await PlayService.addPlayerToSession(req.params.id, player_id, req.gameZone?.zoneId, material_id);
      return successResponse(res, session, 'Player added to session successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }

  static async leaveZonePlayerFromSession(req, res) {
    try {
      const { player_id } = req.body;
      const session = await PlayService.leavePlayerFromSession(req.params.id, player_id, req.gameZone?.zoneId);
      return successResponse(res, session, 'Player left session successfully');
    } catch (error) {
      return errorResponse(res, error.message, error.message === 'Access denied' ? 403 : 400);
    }
  }
}

module.exports = PlayController;
