const Signup = require('../models/Signup');
const Slot = require('../models/Slot');
const ApiError = require('../utils/ApiError');
const { getISTWeekRange, hoursBetween } = require('../utils/dateUtils');
const { SLOT_STATUS, SIGNUP_STATUS } = require('../utils/constants');
const { getPagination, buildPaginatedResult } = require('../utils/pagination');
const { assertManagerOwnsSlot } = require('./slotService');
const { recordAudit } = require('./auditService');

async function getApprovedWeeklyHours(employeeId, weekStart, weekEnd, excludeSignupId = null) {
  const approved = await Signup.find({
    employee: employeeId,
    status: SIGNUP_STATUS.APPROVED,
    _id: { $ne: excludeSignupId },
  }).populate('slot');

  return approved.reduce((total, signup) => {
    const slot = signup.slot;
    if (slot && slot.startAt >= weekStart && slot.startAt < weekEnd) {
      return total + hoursBetween(slot.startAt, slot.endAt);
    }
    return total;
  }, 0);
}

async function hasOverlap(employeeId, candidateSlot) {
  const approved = await Signup.find({
    employee: employeeId,
    status: SIGNUP_STATUS.APPROVED,
  }).populate('slot');

  return approved.some((signup) => {
    const slot = signup.slot;
    if (!slot || slot._id.toString() === candidateSlot._id.toString()) return false;
    return slot.startAt < candidateSlot.endAt && slot.endAt > candidateSlot.startAt;
  });
}

async function createSignup(slotId, employee) {
  const slot = await Slot.findById(slotId);
  if (!slot) {
    throw ApiError.notFound('Slot not found');
  }
  if (slot.department !== employee.department) {
    throw ApiError.forbidden('You can only sign up for slots in your own department');
  }
  if (slot.status !== SLOT_STATUS.OPEN) {
    throw ApiError.badRequest('This slot is not open for signups');
  }

  try {
    const signup = await Signup.create({
      slot: slot._id,
      employee: employee._id,
      status: SIGNUP_STATUS.PENDING,
    });
    return signup;
  } catch (err) {
    if (err.code === 11000) {
      throw ApiError.conflict('You already have an active signup for this slot');
    }
    throw err;
  }
}

async function listSignupsForSlot(slotId, manager) {
  const slot = await Slot.findById(slotId);
  if (!slot) {
    throw ApiError.notFound('Slot not found');
  }
  assertManagerOwnsSlot(manager, slot);

  const signups = await Signup.find({ slot: slot._id })
    .populate('employee', 'name email weeklyOtCapHours')
    .sort({ createdAt: 1 });

  const { weekStart, weekEnd } = getISTWeekRange(slot.date);

  const enriched = [];
  for (const signup of signups) {
    const currentWeeklyHours =
      signup.status === SIGNUP_STATUS.PENDING
        ? await getApprovedWeeklyHours(signup.employee._id, weekStart, weekEnd)
        : null;
    enriched.push({ ...signup.toObject(), currentWeeklyHours });
  }

  return enriched;
}

async function decideSignup(signupId, decision, manager) {
  const signup = await Signup.findById(signupId).populate('slot').populate('employee');
  if (!signup || !signup.slot) {
    throw ApiError.notFound('Signup not found');
  }
  assertManagerOwnsSlot(manager, signup.slot);

  if (signup.status !== SIGNUP_STATUS.PENDING) {
    throw ApiError.conflict('This signup has already been decided');
  }

  if (decision === 'reject') {
    const updated = await Signup.findOneAndUpdate(
      { _id: signup._id, status: SIGNUP_STATUS.PENDING },
      { status: SIGNUP_STATUS.REJECTED, decidedBy: manager._id, decidedAt: new Date() },
      { new: true }
    );
    if (!updated) {
      throw ApiError.conflict('This signup has already been decided');
    }

    await recordAudit({
      action: 'SIGNUP_REJECTED',
      actor: manager._id,
      targetType: 'Signup',
      targetId: signup._id,
      previousValue: { status: SIGNUP_STATUS.PENDING },
      newValue: { status: SIGNUP_STATUS.REJECTED },
    });

    return updated;
  }

  const slot = signup.slot;
  const employee = signup.employee;

  const overlap = await hasOverlap(employee._id, slot);
  if (overlap) {
    throw ApiError.conflict('This employee is already approved for a slot that overlaps this one');
  }

  const { weekStart, weekEnd } = getISTWeekRange(slot.date);
  const currentHours = await getApprovedWeeklyHours(employee._id, weekStart, weekEnd);
  const slotHours = hoursBetween(slot.startAt, slot.endAt);
  const projectedHours = currentHours + slotHours;

  if (projectedHours > employee.weeklyOtCapHours) {
    throw ApiError.conflict(
      `Approving would bring weekly OT to ${projectedHours}h; the cap is ${employee.weeklyOtCapHours}h.`
    );
  }

  const claimedSlot = await Slot.findOneAndUpdate(
    {
      _id: slot._id,
      status: { $ne: SLOT_STATUS.CANCELLED },
      approvedCount: { $lt: slot.headcountRequired },
    },
    { $inc: { approvedCount: 1 } },
    { new: true }
  );

  if (!claimedSlot) {
    throw ApiError.conflict('This slot is already full');
  }

  const updatedSignup = await Signup.findOneAndUpdate(
    { _id: signup._id, status: SIGNUP_STATUS.PENDING },
    { status: SIGNUP_STATUS.APPROVED, decidedBy: manager._id, decidedAt: new Date() },
    { new: true }
  );

  if (!updatedSignup) {
    await Slot.updateOne({ _id: slot._id }, { $inc: { approvedCount: -1 } });
    throw ApiError.conflict('This signup has already been decided');
  }

  if (claimedSlot.approvedCount >= claimedSlot.headcountRequired) {
    claimedSlot.status = SLOT_STATUS.FILLED;
    await claimedSlot.save();
  }

  await recordAudit({
    action: 'SIGNUP_APPROVED',
    actor: manager._id,
    targetType: 'Signup',
    targetId: signup._id,
    previousValue: { status: SIGNUP_STATUS.PENDING },
    newValue: { status: SIGNUP_STATUS.APPROVED },
  });

  return updatedSignup;
}

async function withdrawSignup(signupId, employee) {
  const signup = await Signup.findById(signupId).populate('slot');
  if (!signup) {
    throw ApiError.notFound('Signup not found');
  }
  if (signup.employee.toString() !== employee._id.toString()) {
    throw ApiError.forbidden('You can only withdraw your own signups');
  }

  if (signup.status === SIGNUP_STATUS.PENDING) {
    signup.status = SIGNUP_STATUS.WITHDRAWN;
    signup.decidedAt = new Date();
    await signup.save();
  } else if (signup.status === SIGNUP_STATUS.APPROVED) {
    const hoursUntilStart = hoursBetween(new Date(), signup.slot.startAt);
    if (hoursUntilStart < 24) {
      throw ApiError.conflict('Approved signups can only be withdrawn at least 24 hours before the slot starts');
    }

    signup.status = SIGNUP_STATUS.WITHDRAWN;
    signup.decidedAt = new Date();
    await signup.save();

    await Slot.updateOne({ _id: signup.slot._id }, { $inc: { approvedCount: -1 } });
    await Slot.updateOne(
      { _id: signup.slot._id, status: SLOT_STATUS.FILLED },
      { status: SLOT_STATUS.OPEN }
    );
  } else {
    throw ApiError.badRequest('Only pending or approved signups can be withdrawn');
  }

  await recordAudit({
    action: 'SIGNUP_WITHDRAWN',
    actor: employee._id,
    targetType: 'Signup',
    targetId: signup._id,
    previousValue: null,
    newValue: { status: SIGNUP_STATUS.WITHDRAWN },
  });

  return signup;
}

async function listMySignups(employee, query) {
  const { page, limit, skip } = getPagination(query);
  const filter = { employee: employee._id };

  const [items, total] = await Promise.all([
    Signup.find(filter).populate('slot').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Signup.countDocuments(filter),
  ]);

  return buildPaginatedResult(items, total, page, limit);
}

async function getMyWeeklySummary(employee) {
  const todayIST = new Date();
  const dateStr = todayIST.toISOString().slice(0, 10);
  const { weekStart, weekEnd } = getISTWeekRange(dateStr);
  const currentWeeklyHours = await getApprovedWeeklyHours(employee._id, weekStart, weekEnd);

  return {
    weekStart,
    weekEnd,
    currentWeeklyHours,
    weeklyOtCapHours: employee.weeklyOtCapHours,
  };
}

module.exports = {
  createSignup,
  listSignupsForSlot,
  decideSignup,
  withdrawSignup,
  listMySignups,
  getMyWeeklySummary,
  getApprovedWeeklyHours,
};
