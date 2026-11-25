const AuditLog = require('../models/AuditLog');

async function recordAudit({ action, actor, targetType, targetId, previousValue, newValue }) {
  await AuditLog.create({
    action,
    actor,
    targetType,
    targetId,
    previousValue: previousValue ?? null,
    newValue: newValue ?? null,
  });
}

module.exports = { recordAudit };
