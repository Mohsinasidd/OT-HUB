const asyncHandler = require('../utils/asyncHandler');
const AuditLog = require('../models/AuditLog');
const { getPagination, buildPaginatedResult } = require('../utils/pagination');

const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);

  const [items, total] = await Promise.all([
    AuditLog.find()
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    AuditLog.countDocuments(),
  ]);

  res.json(buildPaginatedResult(items, total, page, limit));
});

module.exports = { listAuditLogs };
