const asyncHandler = require('../utils/asyncHandler');
const signupService = require('../services/signupService');

const createSignup = asyncHandler(async (req, res) => {
  const signup = await signupService.createSignup(req.params.id, req.user);
  res.status(201).json({ signup });
});

const listSignupsForSlot = asyncHandler(async (req, res) => {
  const signups = await signupService.listSignupsForSlot(req.params.id, req.user);
  res.json({ signups });
});

const decideSignup = asyncHandler(async (req, res) => {
  const signup = await signupService.decideSignup(req.params.id, req.body.decision, req.user);
  res.json({ signup });
});

const withdrawSignup = asyncHandler(async (req, res) => {
  const signup = await signupService.withdrawSignup(req.params.id, req.user);
  res.json({ signup });
});

const mySignups = asyncHandler(async (req, res) => {
  const result = await signupService.listMySignups(req.user, req.query);
  res.json(result);
});

const myWeeklySummary = asyncHandler(async (req, res) => {
  const summary = await signupService.getMyWeeklySummary(req.user);
  res.json(summary);
});

module.exports = {
  createSignup,
  listSignupsForSlot,
  decideSignup,
  withdrawSignup,
  mySignups,
  myWeeklySummary,
};
