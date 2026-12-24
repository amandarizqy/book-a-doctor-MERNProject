const { AuditLog } = require('../models');

// the note is only added. The application does not provide a way to modify or delete it.
module.exports = (actor, action, targetId, reason) =>
  AuditLog.create({ actor, action, targetId, reason });
