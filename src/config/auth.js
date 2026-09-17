const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config();

const getJwtSecret = () => {
  const secret = String(process.env.JWT_SECRET || '');
  if (secret.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters');
  return secret;
};

const generateToken = (payload) => {
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: 'HS256',
    issuer: process.env.JWT_ISSUER || 'gameon-api',
    audience: process.env.JWT_AUDIENCE || 'gameon-client',
    expiresIn: process.env.JWT_EXPIRY || '1h'
  });
};

const verifyToken = (token) => {
  try {
    return jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256']
    });
  } catch (error) {
    throw new Error('Invalid token');
  }
};

const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(parseInt(process.env.BCRYPT_ROUNDS || 10));
  return bcrypt.hash(password, salt);
};

const comparePassword = async (password, hashedPassword) => {
  return bcrypt.compare(password, hashedPassword);
};

module.exports = {
  generateToken,
  verifyToken,
  hashPassword,
  comparePassword
};