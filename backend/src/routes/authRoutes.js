const express = require('express');
const { authenticate } = require('../middlewares/authMiddleware');
const { registerSchema, loginSchema, demoAuthSchema, validateBody } = require('../middlewares/validate');

module.exports = function buildAuthRoutes(controller) {
  const router = express.Router();
  router.post('/register', validateBody(registerSchema), (req, res) => controller.register(req, res));
  router.post('/login', validateBody(loginSchema), (req, res) => controller.login(req, res));
  router.post('/demo', validateBody(demoAuthSchema), (req, res) => controller.demo(req, res));
  router.get('/me', authenticate, (req, res) => controller.getMe(req, res));
  return router;
};
