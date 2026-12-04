const { verifyToken } = require('../../config/auth');
const { errorResponse } = require('../../utils/response');
const GameZoneModel = require('../gamezone/gamezone.model');

const normalizeRole = (role) => String(role || '').trim();
const tokenFor = (req, cookieName) => req.cookies?.[cookieName] || req.headers.authorization?.split(' ')[1];
const isAllowedAdminRole = (role) => {
  const value = normalizeRole(role).toLowerCase();
  return ['super admin', 'admin', 'system admin', 'support', 'manager'].includes(value);
};

// ==========================================
// USER AUTHENTICATION
// ==========================================
const authenticateUser = async (req, res, next) => {
  try {
    const token = tokenFor(req, 'user_token');
    if (!token) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const decoded = verifyToken(token);
    if (decoded.role !== 'user') {
      return errorResponse(res, 'Invalid user token', 401);
    }

    req.user = decoded;
    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

// ==========================================
// ADMIN AUTHENTICATION
// ==========================================
const authenticateAdmin = async (req, res, next) => {
  try {
    const token = tokenFor(req, 'admin_token');
    if (!token) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const decoded = verifyToken(token);
    const role = normalizeRole(decoded.role);
    if (!isAllowedAdminRole(role)) {
      return errorResponse(res, 'Invalid admin token', 401);
    }

    req.admin = {
      ...decoded,
      role
    };
    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

const authorizeAdmin = (...roles) => {
  return (req, res, next) => {
    if (!req.admin) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const allowedRoles = roles.map((role) => normalizeRole(role).toLowerCase());
    const userRole = normalizeRole(req.admin.role).toLowerCase();

    if (roles.length > 0 && !allowedRoles.includes(userRole)) {
      return errorResponse(res, 'Insufficient permissions', 403);
    }

    next();
  };
};

const authorizeGameZone = (...roles) => {
  return (req, res, next) => {
    if (!req.gameZone) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const allowedRoles = roles.map((role) => normalizeRole(role).toLowerCase());
    const tokenRole = normalizeRole(req.gameZone.role).toLowerCase();
    const userRole = tokenRole === 'game_zone' ? 'owner' : tokenRole;

    if (roles.length > 0 && !allowedRoles.includes(userRole)) {
      return errorResponse(res, 'Insufficient permissions', 403);
    }

    next();
  };
};

// ==========================================
// GAME ZONE AUTHENTICATION
// ==========================================
const authenticateGameZone = async (req, res, next) => {
  try {
    const token = tokenFor(req, 'gamezone_token');
    if (!token) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const decoded = verifyToken(token);
    const role = normalizeRole(decoded.role);
    const allowedRoles = ['game_zone', 'owner', 'manager', 'staff', 'gamer'];
    const zoneId = decoded.zoneId || decoded.zone_id;
    const accountId = decoded.accountId || decoded.account_id;

    if (!allowedRoles.includes(role.toLowerCase())) {
      return errorResponse(res, 'Invalid game zone token', 401);
    }
    const account = zoneId && accountId
      ? await GameZoneModel.findRoleAuthState(zoneId, accountId)
      : null;
    if (!zoneId || !account || Number(account.is_active) !== 1) {
      return errorResponse(res, 'Game zone account is inactive or no longer exists', 401);
    }

    req.gameZone = {
      ...decoded,
      role: String(account.role || '').toLowerCase() === 'game_zone' ? 'owner' : String(account.role || '').toLowerCase(),
      name: account.name,
      phone: account.phone,
      zoneId,
      accountId
    };
    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

const authenticateAdminOrGameZone = async (req, res, next) => {
  try {
    const token = req.cookies?.admin_token || req.cookies?.gamezone_token || req.headers.authorization?.split(' ')[1];
    if (!token) return errorResponse(res, 'Authentication required', 401);
    const decoded = verifyToken(token);
    const role = normalizeRole(decoded.role);
    if (isAllowedAdminRole(role)) req.admin = { ...decoded, role };
    else if (['game_zone', 'owner', 'manager', 'staff', 'gamer'].includes(role.toLowerCase())) req.gameZone = { ...decoded, role: role.toLowerCase(), zoneId: decoded.zoneId || decoded.zone_id, accountId: decoded.accountId || decoded.account_id };
    else return errorResponse(res, 'Invalid authentication token', 401);
    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

const authenticateUserOrGameZone = async (req, res, next) => {
  try {
    const token = req.cookies?.user_token || req.cookies?.gamezone_token || req.headers.authorization?.split(' ')[1];
    if (!token) return errorResponse(res, 'Authentication required', 401);

    const decoded = verifyToken(token);
    const role = normalizeRole(decoded.role);
    if (['game_zone', 'owner', 'manager', 'staff', 'gamer'].includes(role.toLowerCase())) req.gameZone = { ...decoded, role: role.toLowerCase(), zoneId: decoded.zoneId || decoded.zone_id, accountId: decoded.accountId || decoded.account_id };
    else if (role.toLowerCase() === 'user') req.user = decoded;
    else return errorResponse(res, 'Invalid user token', 401);

    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

// ==========================================
// UNIVERSAL AUTHENTICATION (Any role)
// ==========================================
const authenticateAny = async (req, res, next) => {
  try {
    const token = req.cookies?.user_token || req.cookies?.admin_token || req.cookies?.gamezone_token || req.headers.authorization?.split(' ')[1];
    if (!token) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const decoded = verifyToken(token);
    const role = normalizeRole(decoded.role);

    if (isAllowedAdminRole(role)) {
      req.admin = { ...decoded, role };
    } else if (['game_zone', 'owner', 'manager', 'staff', 'gamer'].includes(role.toLowerCase())) {
      req.gameZone = { ...decoded, role: role.toLowerCase(), zoneId: decoded.zoneId || decoded.zone_id, accountId: decoded.accountId || decoded.account_id };
    } else if (role.toLowerCase() === 'user') {
      req.user = decoded;
    } else {
      return errorResponse(res, 'Invalid authentication token', 401);
    }

    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

module.exports = {
  authenticateUser,
  authenticateAdmin,
  authorizeAdmin,
  authenticateGameZone,
  authorizeGameZone,
  authenticateAdminOrGameZone,
  authenticateUserOrGameZone,
  authenticateAny
};
