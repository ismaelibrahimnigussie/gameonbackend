const express = require('express');
const cors = require('cors');
const path = require('path');
const dotenv = require('dotenv');
const { initializeDatabase, getDatabaseStatus } = require('./config/database');

// Load environment variables
dotenv.config();

// Import routes
const authRoutes = require('./modules/auth/auth.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const gamezoneRoutes = require('./modules/gamezone/gamezone.routes');
const gameRoutes = require('./modules/game/game.routes');
const gameDetailRoutes = require('./modules/game-detail/game-detail.routes');
const gameZonePlayRoutes = require('./modules/play/play.zone.routes');
const stationRoutes = require('./modules/station/station.routes');
const userRoutes = require('./modules/user/user.routes');
const playerRoutes = require('./modules/player/player.routes');
const creditRoutes = require('./modules/credit/credit.routes');
const transactionRoutes = require('./modules/transaction/transaction.routes');
const playRoutes = require('./modules/play/play.routes');
const systemCostRoutes = require('./modules/system-cost/system-cost.routes');
const errorHandler = require('./middleware/errorHandler.js');
const helmetMiddleware = require('./middleware/helmetMiddleware.js');
const app = express();

// Middleware
app.use(helmetMiddleware);
app.use(cors({
  origin: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  credentials: true
}));
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, _res, next) => {
  req.cookies = Object.fromEntries(String(req.headers.cookie || '').split(';').map((part) => {
    const index = part.indexOf('=');
    return index < 0 ? ['', ''] : [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }).filter(([key]) => key));
  next();
});
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Initialize database before accepting requests.
const databaseReady = initializeDatabase();

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admins', adminRoutes);
app.use('/api/gamezones', gamezoneRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/game-details', gameDetailRoutes);
app.use('/api/gamezone/plays', gameZonePlayRoutes);
app.use('/api/stations', stationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/players', playerRoutes);
app.use('/api/credits', creditRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/plays', playRoutes);
app.use('/api/system-costs', systemCostRoutes);


// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'GameOn API is running',
    database: getDatabaseStatus(),
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

module.exports = app;
module.exports.databaseReady = databaseReady;
