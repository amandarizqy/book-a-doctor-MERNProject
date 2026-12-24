const { DoctorProfile } = require('../models');
const { notify, format } = require('./notify');

// MongoDB filter: doctors whose STR/SIP has not expired
const notExpired = () => ({
  $nor: [{ 'str.expiresAt': { $lt: new Date() } }, { 'sip.expiresAt': { $lt: new Date() } }],
});

// Remind doctors 30 days before their licenses expire
async function licenseReminders() {
  const limit = new Date(Date.now() + 30 * 864e5);
  for (const type of ['str', 'sip']) {
    const list = await DoctorProfile.find({
      status: 'approved', [`${type}.expiresAt`]: { $gt: new Date(), $lte: limit },
    });
    for (const d of list)
      await notify(d.user, `license:${type}:${d._id}:${d[type].expiresAt.getTime()}`,
        `${type.toUpperCase()} will expire soon`, `Valid until ${format(d[type].expiresAt)}. Renew it promptly.`);
  }
}

module.exports = { notExpired, licenseReminders };
