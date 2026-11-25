const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../utils/constants');
const { getPagination, buildPaginatedResult } = require('../utils/pagination');
const { recordAudit } = require('./auditService');

async function createUser(data) {
  const existing = await User.findOne({ email: data.email });
  if (existing) {
    throw ApiError.conflict('A user with this email already exists');
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const user = await User.create({
    name: data.name,
    email: data.email,
    passwordHash,
    role: data.role,
    department: data.role === ROLES.ADMIN ? null : data.department,
    weeklyOtCapHours: data.weeklyOtCapHours ?? 12,
  });

  const safeUser = user.toObject();
  delete safeUser.passwordHash;
  return safeUser;
}

async function listUsers(requester, query) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};

  if (requester.role === ROLES.MANAGER) {
    filter.department = requester.department;
  }

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return buildPaginatedResult(items, total, page, limit);
}

async function updateWeeklyCap(userId, newCap, actor) {
  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.notFound('User not found');
  }
  if (user.role !== ROLES.EMPLOYEE) {
    throw ApiError.badRequest('Only employees have a weekly OT cap');
  }

  const previousValue = user.weeklyOtCapHours;
  user.weeklyOtCapHours = newCap;
  await user.save();

  await recordAudit({
    action: 'CAP_CHANGED',
    actor: actor._id,
    targetType: 'User',
    targetId: user._id,
    previousValue: { weeklyOtCapHours: previousValue },
    newValue: { weeklyOtCapHours: newCap },
  });

  return user;
}

module.exports = { createUser, listUsers, updateWeeklyCap };
