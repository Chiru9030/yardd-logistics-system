require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const pino = require('pino');

const runtime = require('./config/runtime');
const { createYarddStore } = require('./services/storeService');
const buildAuthController = require('./controllers/authController');
const buildLandController = require('./controllers/landController');
const buildTxController = require('./controllers/transactionController');
const buildStatsController = require('./controllers/statsController');
const buildAuthRoutes = require('./routes/authRoutes');
const buildLandRoutes = require('./routes/landRoutes');
const buildTxRoutes = require('./routes/transactionRoutes');
const buildStatsRoutes = require('./routes/statsRoutes');

function createApp(customOpts = {}) {
  const logger = pino({
    level: process.env.LOG_LEVEL || 'info',
    base: { service: 'yardd-logistics-system' },
  });
  const store = createYarddStore(customOpts.dataDir || runtime.dataDir);
  const app = express();

  app.use(
    helmet({
      frameguard: { action: 'deny' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
    })
  );

  const allowedOrigins = runtime.getCorsOrigins();
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin denied by CORS policy'));
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: customOpts.rateLimitPerMin || runtime.rateLimitPerMin,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message: 'Rate limit exceeded. Retry shortly.' },
    })
  );

  app.use(express.json({ limit: '128kb' }));

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.info({ method: req.method, path: req.path, status: res.statusCode, durationMs: Date.now() - start });
    });
    next();
  });

  app.get('/health', (_req, res) => res.json({ status: 'ok', service: 'yardd-logistics-system', version: '1.0.0' }));
  app.get('/healthz', (_req, res) => res.json({ status: 'ok', service: 'yardd-logistics-system', version: '1.0.0' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'yardd-logistics-system', version: '1.0.0' }));
  app.get('/api/healthz', (_req, res) => res.json({ status: 'ok', service: 'yardd-logistics-system', version: '1.0.0' }));
  app.get('/api/readyz', (_req, res) => {
    res.json({ status: 'ready', database: 'sqlite-wal', ...store.getStats() });
  });
  app.get('/api/metrics', (_req, res) => {
    res.json({ service: 'yardd-logistics-system', version: '1.0.0', ...store.getStats() });
  });

  app.use('/api/auth', buildAuthRoutes(buildAuthController(store)));
  app.use('/api/lands', buildLandRoutes(buildLandController(store)));
  app.use('/api/transactions', buildTxRoutes(buildTxController(store)));
  app.use('/api/stats', buildStatsRoutes(buildStatsController(store)));

  const sameLevelOut = path.resolve(__dirname, '..', 'frontend', 'out');
  const monorepoOut = path.resolve(__dirname, '..', '..', 'frontend', 'out');
  const staticRoot = fs.existsSync(sameLevelOut) ? sameLevelOut : fs.existsSync(monorepoOut) ? monorepoOut : null;

  if (staticRoot) {
    app.use(express.static(staticRoot));
    app.use((req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(staticRoot, 'index.html'));
    });
  }

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Resource not found' });
  });

  app.use((err, _req, res, _next) => {
    logger.error({ err: err.message }, 'Unhandled error');
    res.status(500).json({ success: false, message: 'Internal server error' });
  });

  return { app, store, logger };
}

if (require.main === module) {
  const { app, logger } = createApp();
  const server = app.listen(runtime.port, '0.0.0.0', () => {
    logger.info({ port: runtime.port }, 'Yardd Smart Logistics Platform v1.0.0 running');
  });
  const shutdown = (sig) => {
    logger.info({ sig }, 'Shutting down Yardd API');
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

module.exports = { createApp };
