const { hashPassword, verifyPassword, issueToken } = require('../middlewares/authMiddleware');

function buildAuthController(store) {
  return {
    register(req, res) {
      const { email, password, role, name } = req.body;
      if (store.findUserByEmail(email)) {
        return res.status(409).json({ success: false, message: 'User with this email already exists.' });
      }
      const created = store.createUser({
        email,
        password_hash: hashPassword(password),
        role,
        name,
      });
      const token = issueToken(created);
      return res.status(201).json({
        success: true,
        token,
        user: { id: created.id, email: created.email, role: created.role, name: created.name },
      });
    },
    login(req, res) {
      const { email, password } = req.body;
      const user = store.findUserByEmail(email);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ success: false, message: 'Invalid credentials.' });
      }
      const token = issueToken(user);
      return res.json({
        success: true,
        token,
        user: { id: user.id, email: user.email, role: user.role, name: user.name },
      });
    },
    demo(req, res) {
      const user = store.findDemoUserByRole(req.body.role);
      if (!user) {
        return res.status(404).json({ success: false, message: 'Demo user profile unavailable' });
      }
      const token = issueToken(user);
      return res.json({
        success: true,
        token,
        user: { id: user.id, email: user.email, role: user.role, name: user.name },
      });
    },
    getMe(req, res) {
      const user = store.findUserById(req.user.id);
      if (!user) return res.status(404).json({ success: false, message: 'User not found' });
      return res.json({
        success: true,
        user: { id: user.id, email: user.email, role: user.role, name: user.name },
      });
    },
  };
}

module.exports = buildAuthController;
