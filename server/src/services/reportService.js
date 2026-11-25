const Signup = require('../models/Signup');
const { monthRangeUTC } = require('../utils/dateUtils');
const { SIGNUP_STATUS, ROLES } = require('../utils/constants');

async function getMonthlyReport(requester, month) {
  const { start, end } = monthRangeUTC(month);

  const departmentMatch =
    requester.role === ROLES.MANAGER ? { 'slotInfo.department': requester.department } : {};

  const pipeline = [
    { $match: { status: SIGNUP_STATUS.APPROVED } },
    {
      $lookup: {
        from: 'slots',
        localField: 'slot',
        foreignField: '_id',
        as: 'slotInfo',
      },
    },
    { $unwind: '$slotInfo' },
    { $match: { 'slotInfo.startAt': { $gte: start, $lt: end } } },
    { $match: departmentMatch },
    {
      $addFields: {
        hours: {
          $divide: [{ $subtract: ['$slotInfo.endAt', '$slotInfo.startAt'] }, 1000 * 60 * 60],
        },
      },
    },
    {
      $group: {
        _id: '$employee',
        totalHours: { $sum: '$hours' },
        slotCount: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'employeeInfo',
      },
    },
    { $unwind: '$employeeInfo' },
    {
      $project: {
        _id: 0,
        employeeId: '$_id',
        name: '$employeeInfo.name',
        email: '$employeeInfo.email',
        department: '$employeeInfo.department',
        totalHours: 1,
        slotCount: 1,
        weeklyOtCapHours: '$employeeInfo.weeklyOtCapHours',
      },
    },
    { $sort: { totalHours: -1 } },
  ];

  const rows = await Signup.aggregate(pipeline);
  const grandTotalHours = rows.reduce((sum, row) => sum + row.totalHours, 0);

  return { month, rows, grandTotalHours };
}

module.exports = { getMonthlyReport };
