const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/authService');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const result = await authService.login(email, password);
  res.json(result);
});

const me = asyncHandler(async (req, res) => {
  const safeUser = req.user.toObject();
  delete safeUser.passwordHash;
  res.json({ user: safeUser });
});

module.exports = { login, me };
