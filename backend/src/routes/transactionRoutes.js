const express = require('express');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { createTxSchema, updateTxStatusSchema, validateBody } = require('../middlewares/validate');

module.exports = function buildTxRoutes(controller) {
  const router = express.Router();
  router.get('/', authenticate, (req, res) => controller.getTransactions(req, res));
  router.post('/', authenticate, validateBody(createTxSchema), (req, res) => controller.createTransaction(req, res));
  router.patch(
    '/:id/status',
    authenticate,
    authorize('VERIFIER', 'ADMIN'),
    validateBody(updateTxStatusSchema),
    (req, res) => controller.updateStatus(req, res)
  );
  return router;
};
