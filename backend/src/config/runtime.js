const crypto = require('crypto');

const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

function getJwtSecret() {
  const val = (process.env.JWT_SECRET || '').trim();
  if (!val || val.toLowerCase().startsWith('your') || val.toLowerCase().includes('placeholder')) {
    return ephemeralJwtSecret;
  }
  return val;
}

function getCorsOrigins() {
  const port = Number(process.env.PORT || 5000);
  const webPort = Number(process.env.WEB_PORT || 3000);
  const raw = process.env.CORS_ORIGINS || '';
  const parsed = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter((s) => s && s !== '*');
  return parsed.length
    ? parsed
    : [`http://127.0.0.1:${port}`, `http://localhost:${port}`, `http://localhost:${webPort}`];
}

module.exports = {
  getJwtSecret,
  getCorsOrigins,
  port: Number(process.env.PORT || 5000),
  dataDir: process.env.DATA_DIR || 'data',
  rateLimitPerMin: Math.max(20, Number(process.env.RATE_LIMIT_PER_MIN || 120)),
};
