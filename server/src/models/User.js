const mongoose = require('mongoose');
const { ROLES, DEPARTMENTS } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(ROLES), required: true },
    department: {
      type: String,
      enum: DEPARTMENTS,
      required: function () {
        return this.role === ROLES.MANAGER || this.role === ROLES.EMPLOYEE;
      },
      default: null,
    },
    weeklyOtCapHours: { type: Number, default: 12, min: 0, max: 168 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ department: 1, role: 1 });

module.exports = mongoose.model('User', userSchema);
