const express = require('express');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { createLandSchema, validateBody } = require('../middlewares/validate');

module.exports = function buildLandRoutes(controller) {
  const router = express.Router();
  router.get('/', (req, res) => controller.getLands(req, res));
  router.get('/:id', (req, res) => controller.getLandById(req, res));
  router.post('/', authenticate, authorize('SELLER', 'ADMIN'), validateBody(createLandSchema), (req, res) =>
    controller.createLand(req, res)
  );
  router.patch('/:id/verify', authenticate, authorize('VERIFIER', 'ADMIN'), (req, res) =>
    controller.verifyLand(req, res)
  );
  return router;
};
