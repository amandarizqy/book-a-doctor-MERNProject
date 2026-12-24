const { DoctorProfile } = require('../models');
const { notify, format } = require('./notify');

// Filter MongoDB: dokter yang STR/SIP-nya belum kedaluwarsa
const notExpired = () => ({
  $nor: [{ 'str.expiresAt': { $lt: new Date() } }, { 'sip.expiresAt': { $lt: new Date() } }],
});

// Ingatkan dokter 30 hari sebelum izin habis
async function licenseReminders() {
  const limit = new Date(Date.now() + 30 * 864e5);
  for (const type of ['str', 'sip']) {
    const list = await DoctorProfile.find({
      status: 'approved', [`${type}.expiresAt`]: { $gt: new Date(), $lte: limit },
    });
    for (const d of list)
      await notify(d.user, `license:${type}:${d._id}:${d[type].expiresAt.getTime()}`,
        `${type.toUpperCase()} akan kedaluwarsa`, `Berlaku sampai ${format(d[type].expiresAt)}. Segera perpanjang.`);
  }
}

module.exports = { notExpired, licenseReminders };
