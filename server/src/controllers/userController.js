const asyncHandler = require('../utils/asyncHandler');
const userService = require('../services/userService');

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body);
  res.status(201).json({ user });
});

const listUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.user, req.query);
  res.json(result);
});

const updateOtCap = asyncHandler(async (req, res) => {
  const user = await userService.updateWeeklyCap(req.params.id, req.body.weeklyOtCapHours, req.user);
  res.json({ user });
});

module.exports = { createUser, listUsers, updateOtCap };
