const { verifyToken } = require('../../config/auth');
const { errorResponse } = require('../../utils/response');

const normalizeRole = (role) => String(role || '').trim();
const isAllowedAdminRole = (role) => {
  const value = normalizeRole(role).toLowerCase();
  return ['super admin', 'admin', 'system admin', 'support', 'manager'].includes(value);
};

// ==========================================
// USER AUTHENTICATION
// ==========================================
const authenticateUser = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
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
    const token = req.headers.authorization?.split(' ')[1];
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

// ==========================================
// GAME ZONE AUTHENTICATION
// ==========================================
const authenticateGameZone = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const decoded = verifyToken(token);
    if (decoded.role !== 'game_zone') {
      return errorResponse(res, 'Invalid game zone token', 401);
    }

    req.gameZone = decoded;
    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

const authenticateAdminOrGameZone = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return errorResponse(res, 'Authentication required', 401);
    const decoded = verifyToken(token);
    const role = normalizeRole(decoded.role);
    if (isAllowedAdminRole(role)) req.admin = { ...decoded, role };
    else if (role === 'game_zone') req.gameZone = decoded;
    else return errorResponse(res, 'Invalid authentication token', 401);
    next();
  } catch (error) {
    return errorResponse(res, 'Invalid or expired token', 401);
  }
};

const authenticateUserOrGameZone = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return errorResponse(res, 'Authentication required', 401);

    const decoded = verifyToken(token);
    if (decoded.role === 'game_zone') req.gameZone = decoded;
    else if (decoded.role === 'user') req.user = decoded;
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
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const decoded = verifyToken(token);
    req.user = decoded;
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
  authenticateAdminOrGameZone,
  authenticateUserOrGameZone,
  authenticateAny
};