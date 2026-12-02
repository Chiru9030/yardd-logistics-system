const express = require('express');
const { authenticate } = require('../middlewares/authMiddleware');

module.exports = function buildStatsRoutes(controller) {
  const router = express.Router();
  router.get('/', (req, res) => controller.getStats(req, res));
  router.get('/audit', authenticate, (req, res) => controller.getAuditLogs(req, res));
  return router;
};
