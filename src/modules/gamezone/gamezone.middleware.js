const GameZoneModel = require('./gamezone.model');
const { errorResponse } = require('../../utils/response');

const checkZoneExists = async (req, res, next) => {
  try {
    const zoneId = req.body?.zone_id ?? req.params?.id ?? req.params?.zoneId ?? req.gameZone?.zoneId ?? req.gameZone?.zone_id;

    if (zoneId === undefined || zoneId === null || zoneId === '') {
      return errorResponse(res, 'Zone ID is required', 400);
    }

    const zone = await GameZoneModel.findById(zoneId);
    if (!zone) {
      return errorResponse(res, 'Game zone not found', 404);
    }
    req.zoneData = zone;
    next();
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

const checkZoneVerified = async (req, res, next) => {
  try {
    if (req.admin) return next();
    const zoneId = req.body?.zone_id ?? req.gameZone?.zoneId ?? req.gameZone?.zone_id ?? req.params?.id ?? req.params?.zoneId;

    if (zoneId === undefined || zoneId === null || zoneId === '') {
      return errorResponse(res, 'Zone ID is required', 400);
    }

    const zone = await GameZoneModel.findById(zoneId);
    if (!zone || (!zone.verified_by && zone.is_verified !== 1 && zone.is_verified !== true)) {
      return errorResponse(res, 'Game zone is not verified', 403);
    }
    next();
  } catch (error) {
    return errorResponse(res, error.message, 500);
  }
};

module.exports = {
  checkZoneExists,
  checkZoneVerified
};
