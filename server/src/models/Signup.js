const mongoose = require('mongoose');
const { SIGNUP_STATUS } = require('../utils/constants');

const signupSchema = new mongoose.Schema(
  {
    slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot', required: true },
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: Object.values(SIGNUP_STATUS),
      default: SIGNUP_STATUS.PENDING,
    },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decidedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

signupSchema.index(
  { slot: 1, employee: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: [SIGNUP_STATUS.PENDING, SIGNUP_STATUS.APPROVED] } },
  }
);
signupSchema.index({ employee: 1, status: 1 });

module.exports = mongoose.model('Signup', signupSchema);
