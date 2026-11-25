const mongoose = require('mongoose');
const { DEPARTMENTS, SLOT_STATUS } = require('../utils/constants');

const slotSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, enum: DEPARTMENTS, required: true },
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    headcountRequired: { type: Number, required: true, min: 1, max: 50 },
    approvedCount: { type: Number, default: 0, min: 0 },
    status: { type: String, enum: Object.values(SLOT_STATUS), default: SLOT_STATUS.OPEN },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

slotSchema.index({ department: 1, status: 1, startAt: 1 });
slotSchema.index({ startAt: 1, endAt: 1 });

module.exports = mongoose.model('Slot', slotSchema);
