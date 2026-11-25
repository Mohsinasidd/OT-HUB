const asyncHandler = require('../utils/asyncHandler');
const slotService = require('../services/slotService');

const createSlot = asyncHandler(async (req, res) => {
  const slot = await slotService.createSlot(req.body, req.user);
  res.status(201).json({ slot });
});

const listSlots = asyncHandler(async (req, res) => {
  const result = await slotService.listSlots(req.user, req.query);
  res.json(result);
});

const getSlot = asyncHandler(async (req, res) => {
  const slot = await slotService.getSlotById(req.params.id, req.user);
  res.json({ slot });
});

const updateSlot = asyncHandler(async (req, res) => {
  const slot = await slotService.updateSlot(req.params.id, req.body, req.user);
  res.json({ slot });
});

const cancelSlot = asyncHandler(async (req, res) => {
  const slot = await slotService.cancelSlot(req.params.id, req.user);
  res.json({ slot });
});

module.exports = { createSlot, listSlots, getSlot, updateSlot, cancelSlot };
