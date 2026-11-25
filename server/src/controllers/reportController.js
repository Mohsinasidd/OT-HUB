const asyncHandler = require('../utils/asyncHandler');
const reportService = require('../services/reportService');

const monthlyReport = asyncHandler(async (req, res) => {
  const report = await reportService.getMonthlyReport(req.user, req.query.month);
  res.json(report);
});

module.exports = { monthlyReport };
