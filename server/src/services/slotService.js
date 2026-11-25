const Slot = require('../models/Slot');
const Signup = require('../models/Signup');
const ApiError = require('../utils/ApiError');
const { combineDateTimeIST, hoursBetween } = require('../utils/dateUtils');
const { SLOT_STATUS, SIGNUP_STATUS, ROLES } = require('../utils/constants');
const { getPagination, buildPaginatedResult } = require('../utils/pagination');
const { recordAudit } = require('./auditService');

function computeTimes(date, startTime, endTime) {
  const startAt = combineDateTimeIST(date, startTime);
  const endAt = combineDateTimeIST(date, endTime);

  if (startAt <= new Date()) {
    throw ApiError.unprocessable('Slot must start in the future');
  }
  if (endAt <= startAt) {
    throw ApiError.unprocessable('Slot end time must be after start time');
  }
  const duration = hoursBetween(startAt, endAt);
  if (duration > 6) {
    throw ApiError.unprocessable('A slot cannot last more than 6 hours');
  }

  return { startAt, endAt };
}

async function createSlot(data, manager) {
  const { startAt, endAt } = computeTimes(data.date, data.startTime, data.endTime);

  const slot = await Slot.create({
    title: data.title,
    department: manager.department,
    date: data.date,
    startTime: data.startTime,
    endTime: data.endTime,
    startAt,
    endAt,
    headcountRequired: data.headcountRequired,
    status: SLOT_STATUS.OPEN,
    createdBy: manager._id,
  });

  return slot;
}

async function listSlots(requester, query) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};

  if (requester.role !== ROLES.ADMIN) {
    filter.department = requester.department;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.from || query.to) {
    filter.date = {};
    if (query.from) filter.date.$gte = query.from;
    if (query.to) filter.date.$lte = query.to;
  }

  const [slots, total] = await Promise.all([
    Slot.find(filter).sort({ startAt: 1 }).skip(skip).limit(limit),
    Slot.countDocuments(filter),
  ]);

  let items = slots;
  if (requester.role === ROLES.EMPLOYEE) {
    const signups = await Signup.find({
      employee: requester._id,
      slot: { $in: slots.map((s) => s._id) },
      status: { $in: [SIGNUP_STATUS.PENDING, SIGNUP_STATUS.APPROVED] },
    });
    const signupBySlot = new Map(
      signups.map((s) => [s.slot.toString(), { status: s.status, signupId: s._id }])
    );
    items = slots.map((slot) => {
      const obj = slot.toObject();
      const mine = signupBySlot.get(slot._id.toString());
      obj.mySignupStatus = mine ? mine.status : null;
      obj.mySignupId = mine ? mine.signupId : null;
      obj.spotsLeft = slot.headcountRequired - slot.approvedCount;
      return obj;
    });
  } else {
    items = slots.map((slot) => {
      const obj = slot.toObject();
      obj.spotsLeft = slot.headcountRequired - slot.approvedCount;
      return obj;
    });
  }

  return buildPaginatedResult(items, total, page, limit);
}

async function getSlotById(slotId, requester) {
  const slot = await Slot.findById(slotId);
  if (!slot) {
    throw ApiError.notFound('Slot not found');
  }
  if (requester.role !== ROLES.ADMIN && slot.department !== requester.department) {
    throw ApiError.forbidden('You do not have access to this slot');
  }

  const obj = slot.toObject();
  obj.spotsLeft = slot.headcountRequired - slot.approvedCount;
  return obj;
}

function assertManagerOwnsSlot(manager, slot) {
  if (slot.department !== manager.department) {
    throw ApiError.forbidden('You can only manage slots in your own department');
  }
}

async function updateSlot(slotId, data, manager) {
  const slot = await Slot.findById(slotId);
  if (!slot) {
    throw ApiError.notFound('Slot not found');
  }
  assertManagerOwnsSlot(manager, slot);

  if (slot.status === SLOT_STATUS.CANCELLED) {
    throw ApiError.badRequest('Cancelled slots cannot be edited');
  }

  const changingSchedule = data.date || data.startTime || data.endTime;
  if (changingSchedule && slot.approvedCount > 0) {
    throw ApiError.conflict('A slot with approved signups cannot have its date or time changed');
  }

  const nextDate = data.date ?? slot.date;
  const nextStart = data.startTime ?? slot.startTime;
  const nextEnd = data.endTime ?? slot.endTime;

  if (changingSchedule) {
    const { startAt, endAt } = computeTimes(nextDate, nextStart, nextEnd);
    slot.date = nextDate;
    slot.startTime = nextStart;
    slot.endTime = nextEnd;
    slot.startAt = startAt;
    slot.endAt = endAt;
  }

  if (data.title) slot.title = data.title;
  if (data.headcountRequired) {
    if (data.headcountRequired < slot.approvedCount) {
      throw ApiError.unprocessable('Headcount cannot be less than the number already approved');
    }
    slot.headcountRequired = data.headcountRequired;
    if (slot.approvedCount < slot.headcountRequired && slot.status === SLOT_STATUS.FILLED) {
      slot.status = SLOT_STATUS.OPEN;
    }
  }

  await slot.save();
  return slot;
}

async function cancelSlot(slotId, manager) {
  const slot = await Slot.findById(slotId);
  if (!slot) {
    throw ApiError.notFound('Slot not found');
  }
  assertManagerOwnsSlot(manager, slot);

  if (slot.status === SLOT_STATUS.CANCELLED) {
    throw ApiError.badRequest('Slot is already cancelled');
  }

  slot.status = SLOT_STATUS.CANCELLED;
  await slot.save();

  const activeSignups = await Signup.find({
    slot: slot._id,
    status: { $in: [SIGNUP_STATUS.PENDING, SIGNUP_STATUS.APPROVED] },
  });

  for (const signup of activeSignups) {
    const previousStatus = signup.status;
    signup.status = SIGNUP_STATUS.WITHDRAWN;
    signup.decidedBy = manager._id;
    signup.decidedAt = new Date();
    await signup.save();

    await recordAudit({
      action: 'SIGNUP_WITHDRAWN_BY_CANCELLATION',
      actor: manager._id,
      targetType: 'Signup',
      targetId: signup._id,
      previousValue: { status: previousStatus },
      newValue: { status: SIGNUP_STATUS.WITHDRAWN },
    });
  }

  await recordAudit({
    action: 'SLOT_CANCELLED',
    actor: manager._id,
    targetType: 'Slot',
    targetId: slot._id,
    previousValue: { status: SLOT_STATUS.OPEN },
    newValue: { status: SLOT_STATUS.CANCELLED },
  });

  return slot;
}

module.exports = {
  createSlot,
  listSlots,
  getSlotById,
  updateSlot,
  cancelSlot,
  assertManagerOwnsSlot,
};
