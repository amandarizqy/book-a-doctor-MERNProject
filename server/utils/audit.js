const { AuditLog } = require('../models');

// Catatan hanya ditambah. Aplikasi tidak menyediakan cara mengubah atau menghapusnya.
module.exports = (actor, action, targetId, reason) =>
  AuditLog.create({ actor, action, targetId, reason });
