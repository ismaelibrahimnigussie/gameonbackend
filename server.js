const app = require('./src/app');
const dotenv = require('dotenv');
const PlayService = require('./src/modules/play/play.service');

dotenv.config();

const PORT = process.env.PORT || 3000;
const SESSION_RETENTION_DAYS = 3;
const SESSION_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

const cleanupExpiredSessions = async () => {
  try {
    const deleted = await PlayService.cleanupExpiredSessions(SESSION_RETENTION_DAYS);
  } catch (error) { return undefined; }
};

(async () => {
  try {
    await app.databaseReady;
    app.listen(PORT, () => {
      console.log(`GameOn Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log('Database: connected');
      cleanupExpiredSessions();
      const cleanupTimer = setInterval(cleanupExpiredSessions, SESSION_CLEANUP_INTERVAL_MS);
      cleanupTimer.unref?.();
    });
  } catch (error) {
    console.error('Database connection failed. Server was not started.');
    process.exitCode = 1;
  }
})();
